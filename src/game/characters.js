import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SKINS } from './constants.js';

const _up = new THREE.Vector3(0, 1, 0);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();

function getSkinPalette(skinId = 'default', role = 'stitch') {
  const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
  return skin[role] || SKINS[0][role];
}

function createShadowDisc(radius = 0.56) {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x05070a,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

function makeArticulatedLimb(upperLen, lowerLen, upperR, lowerR, upperMat, lowerMat, endMat, isLeg = false) {
  const hipOrShoulder = new THREE.Group();
  const upperMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(upperR, Math.max(0.06, upperLen - upperR * 1.4), 4, 10),
    upperMat
  );
  upperMesh.position.y = -upperLen * 0.5;
  upperMesh.castShadow = true;
  hipOrShoulder.add(upperMesh);

  const joint = new THREE.Group();
  joint.position.y = -upperLen;
  hipOrShoulder.add(joint);

  const jointBall = new THREE.Mesh(new THREE.SphereGeometry(upperR * 0.92, 10, 8), lowerMat);
  joint.add(jointBall);

  const lowerMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(lowerR, Math.max(0.06, lowerLen - lowerR * 1.4), 4, 10),
    lowerMat
  );
  lowerMesh.position.y = -lowerLen * 0.5;
  lowerMesh.castShadow = true;
  joint.add(lowerMesh);

  let endCap;
  if (isLeg) {
    endCap = new THREE.Mesh(new RoundedBoxGeometry(lowerR * 2.25, lowerR * 1.45, lowerR * 3.1, 2, lowerR * 0.45), endMat);
    endCap.position.set(0, -lowerLen - lowerR * 0.3, lowerR * 0.55);
  } else {
    endCap = new THREE.Mesh(new THREE.SphereGeometry(lowerR * 1.25, 10, 10), endMat);
    endCap.position.set(0, -lowerLen - lowerR * 0.25, 0);
  }
  endCap.castShadow = true;
  joint.add(endCap);

  return { root: hipOrShoulder, joint, endCap };
}

function createVerletScarf(root, mat, segCount = 5, segLen = 0.14) {
  const segments = [];
  const nodes = [];
  const prevNodes = [];

  for (let i = 0; i <= segCount; i++) {
    const p = new THREE.Vector3(0, 1.15, -0.22 - i * segLen);
    nodes.push(p);
    prevNodes.push(p.clone());
  }

  const group = new THREE.Group();
  for (let i = 0; i < segCount; i++) {
    const width = 0.2 - i * 0.016;
    const thickness = 0.048 - i * 0.004;
    const geo = new RoundedBoxGeometry(width, segLen * 1.18, thickness, 1, 0.015);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);
    segments.push(mesh);
  }
  // Tiny golden tassel tip on the final node
  const tipMat = new THREE.MeshStandardMaterial({ color: '#FFE39C', emissive: '#E09F3E', emissiveIntensity: 0.45, roughness: 0.5 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), tipMat);
  tip.rotation.x = Math.PI;
  group.add(tip);

  root.add(group);
  return { group, segments, tip, nodes, prevNodes, segLen, initialized: false };
}

function updateVerletScarf(scarf, rig, body, dt) {
  if (!scarf) return;
  const s = rig.currentScale;
  const anchorLocal = _vA.set(0.06, 1.14 * s, -0.22 * s);
  anchorLocal.applyAxisAngle(_up, body.yaw);
  const anchorWorldX = body.x + anchorLocal.x;
  const anchorWorldY = body.y + rig.bodyPivot.position.y + anchorLocal.y;
  const anchorWorldZ = body.z + anchorLocal.z;

  const segLen = scarf.segLen * Math.max(0.45, s);
  const nodes = scarf.nodes;
  const prev = scarf.prevNodes;

  // Snap cleanly on spawn or teleport
  if (!scarf.initialized || Math.hypot(nodes[0].x - anchorWorldX, nodes[0].y - anchorWorldY, nodes[0].z - anchorWorldZ) > 4.5) {
    const backX = -Math.sin(body.yaw);
    const backZ = -Math.cos(body.yaw);
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].set(anchorWorldX + backX * i * segLen, anchorWorldY - i * 0.04 * segLen, anchorWorldZ + backZ * i * segLen);
      prev[i].copy(nodes[i]);
    }
    scarf.initialized = true;
  }

  nodes[0].set(anchorWorldX, anchorWorldY, anchorWorldZ);
  prev[0].copy(nodes[0]);

  const stepDt = Math.min(0.033, Math.max(0.004, dt));
  const t = body.animTime || 0;
  const backX = -Math.sin(body.yaw);
  const backZ = -Math.cos(body.yaw);
  const sideX = Math.cos(body.yaw);
  const sideZ = -Math.sin(body.yaw);
  const speed = Math.hypot(body.vx || 0, body.vz || 0);
  const breeze = 1.6 + speed * 0.35;

  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const p = prev[i];
    const vx = (n.x - p.x) * 0.88;
    const vy = (n.y - p.y) * 0.88;
    const vz = (n.z - p.z) * 0.88;
    p.copy(n);

    const flutter = Math.sin(t * 7.5 - i * 0.95) * (0.85 + speed * 0.14);
    const ax = backX * breeze + sideX * flutter;
    const ay = -5.6 + (speed > 2 ? 1.4 : 0.2);
    const az = backZ * breeze + sideZ * flutter;
    n.x += vx + ax * stepDt * stepDt;
    n.y += vy + ay * stepDt * stepDt;
    n.z += vz + az * stepDt * stepDt;
  }

  // Distance constraint solver (3 iterations keeps scarf taut & silky)
  for (let iter = 0; iter < 3; iter++) {
    nodes[0].set(anchorWorldX, anchorWorldY, anchorWorldZ);
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz) || 0.0001;
      const diff = (dist - segLen) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
        b.z -= dz * diff;
      } else {
        a.x += dx * diff * 0.35;
        a.y += dy * diff * 0.35;
        a.z += dz * diff * 0.35;
        b.x -= dx * diff * 0.65;
        b.y -= dy * diff * 0.65;
        b.z -= dz * diff * 0.65;
      }
    }
  }

  // Convert world nodes into rig.root local space
  const rx = rig.root.position.x;
  const ry = rig.root.position.y;
  const rz = rig.root.position.z;

  for (let i = 0; i < scarf.segments.length; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    _vA.set(a.x - rx, a.y - ry, a.z - rz);
    _vB.set(b.x - rx, b.y - ry, b.z - rz);
    const mesh = scarf.segments[i];
    mesh.position.copy(_vA).add(_vB).multiplyScalar(0.5);
    _dir.subVectors(_vB, _vA);
    const len = _dir.length() || 0.0001;
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_up, _dir);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(Math.max(0.5, s), 1, Math.max(0.5, s));
  }
  const last = nodes[nodes.length - 1];
  scarf.tip.position.set(last.x - rx, last.y - ry, last.z - rz);
  scarf.tip.scale.setScalar(Math.max(0.5, s));
}

export function buildStitchRig(textures, skinId = 'default') {
  const palette = getSkinPalette(skinId, 'stitch');
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const feltMat = textures.createMaterial('felt', skinId === 'default' ? null : palette.body);
  const brassMat = textures.createMaterial('brass', skinId === 'default' ? null : palette.accent);
  const darkMat = new THREE.MeshStandardMaterial({ color: '#241814', roughness: 0.72, metalness: 0.12 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#3E271A', roughness: 0.68, metalness: 0.18 });
  const accentColor = palette.accent || '#E09F3E';
  const amberGlow = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const scarfMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.85, metalness: 0.05 });

  // Sculpted plush torso + subtle belly patch
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.36, 8, 16), feltMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const patch = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.26, 0.08, 2, 0.03), darkMat);
  patch.position.set(0, 0.82, 0.27);
  bodyPivot.add(patch);

  // Brass chest buttons
  for (const by of [0.89, 0.76]) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.035, 14), brassMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, by, 0.315);
    bodyPivot.add(btn);
  }

  // Head + stitched cap seam + ears
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), feltMat);
  head.scale.set(1.04, 0.96, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.025, 8, 24), brassMat);
  headband.rotation.x = Math.PI * 0.46;
  headband.position.y = 0.12;
  headGroup.add(headband);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), feltMat);
    ear.position.set(sx * 0.25, 0.26, -0.02);
    ear.scale.set(0.95, 1.15, 0.75);
    ear.castShadow = true;
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), brassMat);
    earInner.position.set(sx * 0.25, 0.26, 0.05);
    earInner.scale.set(0.9, 1.0, 0.4);
    headGroup.add(ear, earInner);
  }

  // Expressive button eyes + blinking eyelids
  const eyeLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.038, 16), darkMat);
  eyeLeft.rotation.x = Math.PI / 2;
  eyeLeft.position.set(-0.115, 0.04, 0.285);
  const eyeRight = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.038, 16), brassMat);
  eyeRight.rotation.x = Math.PI / 2;
  eyeRight.position.set(0.115, 0.04, 0.285);

  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), amberGlow);
  glintL.position.set(-0.115, 0.04, 0.308);
  glintL.rotation.z = 0.65;
  const glintR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), darkMat);
  glintR.position.set(0.115, 0.04, 0.308);
  glintR.rotation.z = -0.65;

  const eyelidL = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.17, 0.05, 1, 0.02), feltMat);
  eyelidL.position.set(-0.115, 0.05, 0.3);
  eyelidL.scale.set(1, 0.08, 1);
  const eyelidR = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.17, 0.05, 1, 0.02), feltMat);
  eyelidR.position.set(0.115, 0.05, 0.3);
  eyelidR.scale.set(1, 0.08, 1);

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI), amberGlow);
  smile.position.set(0, -0.07, 0.295);
  smile.rotation.z = Math.PI;
  headGroup.add(eyeLeft, eyeRight, glintL, glintR, eyelidL, eyelidR, smile);

  // Collar + 5-segment Verlet cloth scarf
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.068, 10, 22), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.15;
  bodyPivot.add(collar);
  const scarf = createVerletScarf(root, scarfMat, 5, 0.145);

  // Golden Chrono-Spool backpack
  const spool = new THREE.Group();
  spool.position.set(0, 0.92, -0.32);
  const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.42, 16), amberGlow);
  spoolCore.rotation.z = Math.PI / 2;
  spool.add(spoolCore);
  for (const sx of [-0.22, 0.22]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.055, 16), brassMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = sx;
    spool.add(cap);
  }
  bodyPivot.add(spool);

  // 2-segment articulated arms & legs
  const armL = makeArticulatedLimb(0.24, 0.24, 0.082, 0.072, feltMat, feltMat, bootMat, false);
  armL.root.position.set(-0.36, 1.04, 0);
  bodyPivot.add(armL.root);

  const armR = makeArticulatedLimb(0.24, 0.24, 0.082, 0.072, brassMat, brassMat, amberGlow, false);
  armR.root.position.set(0.36, 1.04, 0);
  bodyPivot.add(armR.root);

  const legL = makeArticulatedLimb(0.27, 0.28, 0.095, 0.082, feltMat, feltMat, bootMat, true);
  legL.root.position.set(-0.155, 0.56, 0);
  bodyPivot.add(legL.root);

  const legR = makeArticulatedLimb(0.27, 0.28, 0.095, 0.082, feltMat, feltMat, bootMat, true);
  legR.root.position.set(0.155, 0.56, 0);
  bodyPivot.add(legR.root);

  // Downed Heart-Pod bubble
  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#F5C469',
      emissive: '#E09F3E',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
    })
  );
  pod.position.y = 0.9;
  pod.visible = false;
  root.add(pod);

  const shadow = createShadowDisc(0.58);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    role: 'stitch',
    root,
    bodyPivot,
    parts: {
      headGroup,
      armL,
      armR,
      legL,
      legR,
      eyelidL,
      eyelidR,
      smile,
      scarf,
      spool,
      pod,
    },
    currentScale: 1.0,
    blinkTimer: 2.2 + Math.random() * 2.0,
    blinkPhase: 0,
  };
}

export function buildSparkRig(textures, skinId = 'default') {
  const palette = getSkinPalette(skinId, 'spark');
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const ceramicMat = textures.createMaterial('ceramic', skinId === 'default' ? null : palette.body);
  const accentColor = palette.accent || '#0EA5E9';
  const cobaltMat = new THREE.MeshStandardMaterial({
    color: skinId === 'default' ? '#1D5EA8' : palette.body,
    roughness: 0.32,
    metalness: 0.68,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.75,
    roughness: 0.16,
  });
  const glassVisorMat = new THREE.MeshPhysicalMaterial({
    color: '#0D1C2E',
    roughness: 0.08,
    metalness: 0.55,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#192635', roughness: 0.42, metalness: 0.6 });

  // Beveled ceramic exo-torso
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.62, 0.38, 2, 0.09), ceramicMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.025, 8, 18), cobaltMat);
  chestRing.position.set(0, 0.93, 0.195);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), visorMat);
  chestCore.position.set(0, 0.93, 0.21);
  bodyPivot.add(chestRing, chestCore);

  // Shoulder pauldrons
  for (const sx of [-1, 1]) {
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.14, 0.28, 2, 0.05), cobaltMat);
    pad.position.set(sx * 0.34, 1.12, 0);
    pad.rotation.z = sx * -0.22;
    pad.castShadow = true;
    bodyPivot.add(pad);
  }

  // Sculpted helmet + curved visor + luminous LED visor eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.44, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 22, 16), ceramicMat);
  head.scale.set(1.06, 0.94, 1.02);
  head.castShadow = true;
  headGroup.add(head);

  const visorShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 20, 14, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.42),
    glassVisorMat
  );
  visorShell.position.set(0, 0.02, 0.065);
  headGroup.add(visorShell);

  const ledEyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.055, 4, 8), visorMat);
  ledEyeL.rotation.z = Math.PI * 0.5;
  ledEyeL.position.set(-0.095, 0.02, 0.315);
  const ledEyeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.055, 4, 8), visorMat);
  ledEyeR.rotation.z = Math.PI * 0.5;
  ledEyeR.position.set(0.095, 0.02, 0.315);
  headGroup.add(ledEyeL, ledEyeR);

  // Swept exo-fins
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.3, 0.16, 1, 0.015), cobaltMat);
    fin.position.set(sx * 0.31, 0.12, -0.06);
    fin.rotation.z = sx * -0.35;
    fin.rotation.x = -0.32;
    headGroup.add(fin);
  }

  // Twin articulated gimbal jetpack thrusters & plasma cones
  const thrusterPivots = [];
  const flames = [];
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: '#E8FAFF', transparent: true, opacity: 0.92 });
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const sx of [-0.18, 0.18]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.94, -0.25);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.115, 0.42, 12), cobaltMat);
    nozzle.position.y = -0.06;
    nozzle.castShadow = true;
    pivot.add(nozzle);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 14), visorMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.27;
    pivot.add(rim);

    const flameGroup = new THREE.Group();
    flameGroup.position.y = -0.28;
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 10), outerFlameMat);
    outerCone.rotation.x = Math.PI;
    outerCone.position.y = -0.22;
    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 8), innerFlameMat);
    innerCone.rotation.x = Math.PI;
    innerCone.position.y = -0.14;
    flameGroup.add(outerCone, innerCone);
    pivot.add(flameGroup);

    bodyPivot.add(pivot);
    thrusterPivots.push(pivot);
    flames.push(flameGroup);
  }

  // 2-segment articulated arms + Polarity Hammer/Cannon mounted cleanly on right forearm
  const armL = makeArticulatedLimb(0.24, 0.25, 0.078, 0.068, darkMat, ceramicMat, cobaltMat, false);
  armL.root.position.set(-0.37, 1.04, 0);
  bodyPivot.add(armL.root);

  const armR = makeArticulatedLimb(0.24, 0.25, 0.078, 0.068, cobaltMat, ceramicMat, darkMat, false);
  armR.root.position.set(0.37, 1.04, 0);
  const hammerGroup = new THREE.Group();
  hammerGroup.position.set(0, -0.24, 0.05);
  hammerGroup.rotation.x = Math.PI * 0.5;
  const hammerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.68, 10), darkMat);
  hammerShaft.position.y = 0.26;
  const hammerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.12, 12), cobaltMat);
  hammerCollar.position.y = 0.54;
  const hammerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.26, 14), visorMat);
  hammerHead.position.y = 0.68;
  hammerGroup.add(hammerShaft, hammerCollar, hammerHead);
  armR.joint.add(hammerGroup);
  bodyPivot.add(armR.root);

  // 2-segment articulated legs
  const legL = makeArticulatedLimb(0.27, 0.28, 0.092, 0.08, darkMat, ceramicMat, cobaltMat, true);
  legL.root.position.set(-0.155, 0.56, 0);
  bodyPivot.add(legL.root);

  const legR = makeArticulatedLimb(0.27, 0.28, 0.092, 0.08, darkMat, ceramicMat, cobaltMat, true);
  legR.root.position.set(0.155, 0.56, 0);
  bodyPivot.add(legR.root);

  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#67D3FF',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
    })
  );
  pod.position.y = 0.9;
  pod.visible = false;
  root.add(pod);

  const shadow = createShadowDisc(0.58);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    role: 'spark',
    root,
    bodyPivot,
    parts: {
      headGroup,
      armL,
      armR,
      legL,
      legR,
      ledEyeL,
      ledEyeR,
      chestCore,
      thrusterPivots,
      flames,
      pod,
    },
    currentScale: 1.0,
    blinkTimer: 2.6 + Math.random() * 2.0,
    blinkPhase: 0,
  };
}

export function animateCharacterRig(rig, body, dt, targetScale = 1.0, pose = null) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
  rig.root.position.set(body.x, body.y, body.z);
  rig.bodyPivot.rotation.y = body.yaw;

  // Smooth scale transition + volume-preserving squash & stretch
  rig.currentScale += (targetScale - rig.currentScale) * Math.min(1, safeDt * 10);
  const sq = Math.max(-0.35, Math.min(0.5, body.landSquash || 0));
  const sx = rig.currentScale * (1 + sq * 0.34);
  const sy = rig.currentScale * (1 - sq * 0.42);
  rig.bodyPivot.scale.set(sx, sy, sx);

  // Subtle turn banking from turnRate
  const bank = Math.max(-0.26, Math.min(0.26, -(body.turnRate || 0) * 0.04));
  rig.bodyPivot.rotation.z = bank;

  const t = body.animTime || 0;
  const { headGroup, armL, armR, legL, legR, eyelidL, eyelidR, ledEyeL, ledEyeR, smile, chestCore, thrusterPivots, flames, scarf, spool, pod } = rig.parts;

  // Blinking cycle
  rig.blinkTimer -= safeDt;
  if (rig.blinkTimer <= 0) {
    rig.blinkPhase = 0.14;
    rig.blinkTimer = 2.8 + Math.random() * 2.6;
  }
  const isBlinking = rig.blinkPhase > 0;
  if (isBlinking) rig.blinkPhase -= safeDt;

  const activePose = pose || body.pose || null;
  if (eyelidL && eyelidR) {
    const closeAmt = isBlinking ? 1.0 : activePose === 'sad' ? 0.42 : activePose === 'shock' ? 0.02 : 0.08;
    eyelidL.scale.y = closeAmt;
    eyelidR.scale.y = closeAmt;
    if (smile) {
      smile.rotation.z = activePose === 'sad' ? 0 : Math.PI;
      smile.scale.setScalar(activePose === 'shock' ? 0.72 : 1.0);
    }
  }
  if (ledEyeL && ledEyeR) {
    const eyeH = isBlinking ? 0.16 : activePose === 'shock' ? 1.38 : activePose === 'sad' ? 0.65 : 1.0;
    ledEyeL.scale.set(eyeH, 1, 1);
    ledEyeR.scale.set(eyeH, 1, 1);
    ledEyeL.rotation.z = Math.PI * 0.5 + (activePose === 'sad' ? -0.28 : activePose === 'ready' ? 0.2 : activePose === 'celebrate' ? 0.22 : 0);
    ledEyeR.rotation.z = Math.PI * 0.5 + (activePose === 'sad' ? 0.28 : activePose === 'ready' ? -0.2 : activePose === 'celebrate' ? -0.22 : 0);
  }

  pod.visible = Boolean(body.downed);
  if (body.downed) {
    pod.rotation.y += safeDt * 1.4;
    rig.bodyPivot.position.y = Math.sin(t * 3) * 0.08 - 0.18;
    rig.bodyPivot.rotation.x = 0.42;
    armL.root.rotation.x = -0.35;
    armR.root.rotation.x = -0.35;
    armL.joint.rotation.x = -0.7;
    armR.joint.rotation.x = -0.7;
    legL.root.rotation.x = -0.4;
    legR.root.rotation.x = -0.3;
    legL.joint.rotation.x = 0.9;
    legR.joint.rotation.x = 0.9;
    updateVerletScarf(scarf, rig, body, safeDt);
    return;
  }

  // Reset base pivots cleanly
  rig.bodyPivot.rotation.x = 0;
  headGroup.rotation.set(0, 0, 0);
  armL.root.rotation.set(0, 0, 0);
  armR.root.rotation.set(0, 0, 0);
  armL.joint.rotation.set(0, 0, 0);
  armR.joint.rotation.set(0, 0, 0);
  legL.root.rotation.set(0, 0, 0);
  legR.root.rotation.set(0, 0, 0);
  legL.joint.rotation.set(0, 0, 0);
  legR.joint.rotation.set(0, 0, 0);

  if (activePose) {
    const sway = Math.sin(t * 2.5) * 0.04;
    rig.bodyPivot.position.y = sway;
    if (activePose === 'talk') {
      armL.root.rotation.set(-0.45 + Math.sin(t * 6) * 0.18, 0, -0.2);
      armL.joint.rotation.x = -0.85;
      armR.root.rotation.set(-0.35 - Math.cos(t * 5) * 0.15, 0, 0.2);
      armR.joint.rotation.x = -0.6;
      headGroup.rotation.y = Math.sin(t * 2.4) * 0.14;
    } else if (activePose === 'point') {
      armR.root.rotation.set(-1.35, 0, 0.1);
      armR.joint.rotation.x = -0.1;
      armL.root.rotation.x = 0.2;
      headGroup.rotation.x = -0.06;
    } else if (activePose === 'shock') {
      rig.bodyPivot.rotation.x = -0.16;
      armL.root.rotation.set(-2.0, 0, -0.5);
      armR.root.rotation.set(-2.0, 0, 0.5);
      armL.joint.rotation.x = -0.6;
      armR.joint.rotation.x = -0.6;
    } else if (activePose === 'sad') {
      rig.bodyPivot.rotation.x = 0.18;
      headGroup.rotation.x = 0.26;
      armL.root.rotation.z = -0.14;
      armR.root.rotation.z = 0.14;
      armL.joint.rotation.x = -0.45;
      armR.joint.rotation.x = -0.45;
    } else if (activePose === 'ready') {
      rig.bodyPivot.position.y = -0.06;
      rig.bodyPivot.rotation.x = 0.14;
      legL.root.rotation.x = -0.35;
      legL.joint.rotation.x = 0.5;
      legR.root.rotation.x = 0.28;
      legR.joint.rotation.x = 0.35;
      armL.root.rotation.set(-0.65, 0, -0.25);
      armL.joint.rotation.x = -0.9;
      armR.root.rotation.set(-0.8, 0, 0.25);
      armR.joint.rotation.x = -0.8;
    } else if (activePose === 'highfive') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.16;
      armR.root.rotation.set(-2.45, 0, 0.2);
      armR.joint.rotation.x = -0.25;
      armL.root.rotation.set(0.3, 0, -0.35);
    } else if (activePose === 'celebrate') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 8)) * 0.22;
      armL.root.rotation.set(-2.5 + Math.sin(t * 9) * 0.2, 0, -0.38);
      armR.root.rotation.set(-2.5 - Math.sin(t * 9) * 0.2, 0, 0.38);
      armL.joint.rotation.x = -0.3;
      armR.joint.rotation.x = -0.3;
      legL.joint.rotation.x = Math.sin(t * 8) > 0 ? 0.35 : 0;
      legR.joint.rotation.x = Math.sin(t * 8) <= 0 ? 0.35 : 0;
    }
  } else {
    const state = body.animState || 'idle';
    if (state === 'run') {
      const cyc = t * 13.5;
      const s = Math.sin(cyc);
      rig.bodyPivot.position.y = Math.abs(Math.cos(cyc)) * 0.12;
      rig.bodyPivot.rotation.x = 0.16;
      legL.root.rotation.x = s * 0.78;
      legL.joint.rotation.x = Math.max(0.08, -s * 0.75 + 0.32);
      legR.root.rotation.x = -s * 0.78;
      legR.joint.rotation.x = Math.max(0.08, s * 0.75 + 0.32);
      armL.root.rotation.x = -s * 0.62;
      armL.joint.rotation.x = -0.68 - Math.max(0, s * 0.3);
      armR.root.rotation.x = s * 0.56;
      armR.joint.rotation.x = -0.68 - Math.max(0, -s * 0.3);
      headGroup.rotation.x = -0.1;
    } else if (state === 'jump') {
      rig.bodyPivot.position.y = 0;
      legL.root.rotation.x = -0.42;
      legL.joint.rotation.x = 0.62;
      legR.root.rotation.x = 0.36;
      legR.joint.rotation.x = 0.28;
      armL.root.rotation.set(-0.95, 0, -0.22);
      armL.joint.rotation.x = -0.45;
      armR.root.rotation.set(-1.1, 0, 0.22);
      armR.joint.rotation.x = -0.4;
    } else if (state === 'swing' || state === 'grapple') {
      rig.bodyPivot.rotation.x = 0.22;
      armR.root.rotation.set(-2.3, 0, 0.12);
      armR.joint.rotation.x = -0.18;
      armL.root.rotation.set(-0.7, 0, -0.4);
      armL.joint.rotation.x = -0.6;
      legL.root.rotation.x = 0.35;
      legL.joint.rotation.x = 0.65;
      legR.root.rotation.x = -0.22;
      legR.joint.rotation.x = 0.45;
    } else if (state === 'wall_slide') {
      rig.bodyPivot.rotation.x = -0.14;
      armL.root.rotation.set(-1.6, 0, -0.35);
      armL.joint.rotation.x = -0.5;
      armR.root.rotation.set(-1.25, 0, 0.3);
      armR.joint.rotation.x = -0.6;
      legL.root.rotation.x = -0.48;
      legL.joint.rotation.x = 0.92;
      legR.root.rotation.x = 0.2;
      legR.joint.rotation.x = 0.35;
    } else if (state === 'mantle') {
      rig.bodyPivot.rotation.x = 0.36;
      armL.root.rotation.set(-1.85, 0, -0.18);
      armR.root.rotation.set(-1.85, 0, 0.18);
      armL.joint.rotation.x = -0.7;
      armR.joint.rotation.x = -0.7;
      legL.root.rotation.x = -0.5;
      legL.joint.rotation.x = 0.85;
      legR.root.rotation.x = 0.25;
      legR.joint.rotation.x = 0.5;
    } else if (state === 'slam') {
      rig.bodyPivot.rotation.x = 0.28;
      armL.root.rotation.set(-1.4, 0, -0.25);
      armR.root.rotation.set(-1.65, 0, 0.18);
      armL.joint.rotation.x = -0.35;
      armR.joint.rotation.x = -0.2;
      legL.root.rotation.x = -0.35;
      legL.joint.rotation.x = 0.85;
      legR.root.rotation.x = -0.35;
      legR.joint.rotation.x = 0.85;
    } else if (state === 'dash') {
      rig.bodyPivot.rotation.x = 0.5;
      rig.bodyPivot.position.y = 0.08;
      armL.root.rotation.x = 0.95;
      armR.root.rotation.x = 0.8;
      armL.joint.rotation.x = -0.4;
      armR.joint.rotation.x = -0.4;
      legL.root.rotation.x = 0.55;
      legL.joint.rotation.x = 0.5;
      legR.root.rotation.x = 0.35;
      legR.joint.rotation.x = 0.4;
    } else {
      const bob = Math.sin(t * 2.8) * 0.036;
      rig.bodyPivot.position.y = bob;
      armL.root.rotation.set(Math.sin(t * 2.1) * 0.07, 0, -0.1);
      armL.joint.rotation.x = -0.22;
      armR.root.rotation.set(-Math.sin(t * 2.1) * 0.07, 0, 0.1);
      armR.joint.rotation.x = -0.22;
      headGroup.rotation.y = Math.sin(t * 1.1) * 0.06;
    }
  }

  if (spool) spool.rotation.z = t * (body.animState === 'run' ? 2.4 : 0.7);
  if (chestCore) chestCore.rotation.y = t * 2.2;

  if (thrusterPivots && flames) {
    const state = body.animState || 'idle';
    const isBoosting = state === 'jump' || state === 'dash' || state === 'grapple' || state === 'swing' || body.hovering;
    const thrust = state === 'dash' ? 2.2 : isBoosting ? 1.65 : state === 'run' ? 1.05 : 0.55;
    const gimbalPitch = state === 'dash' ? -0.65 : state === 'run' ? -0.28 : 0.05;
    thrusterPivots.forEach((pv, idx) => {
      pv.rotation.x = gimbalPitch + Math.sin(t * 12 + idx) * 0.06;
    });
    flames.forEach((f, idx) => {
      const flicker = Math.sin(t * 30 + idx * 1.7) * 0.24;
      f.scale.set(0.9 + (isBoosting ? 0.25 : 0), Math.max(0.25, thrust + flicker), 0.9 + (isBoosting ? 0.25 : 0));
    });
  }

  updateVerletScarf(scarf, rig, body, safeDt);

  // Invulnerability blink
  rig.bodyPivot.visible = body.invulnTimer > 0 ? Math.floor(t * 18) % 2 === 0 : true;
}

export function buildPage7Guide(textures) {
  const g = new THREE.Group();
  const brassMat = textures.createMaterial('brass');

  const pageCanvas = document.createElement('canvas');
  pageCanvas.width = 128;
  pageCanvas.height = 128;
  const ctx = pageCanvas.getContext('2d');
  ctx.fillStyle = '#F7EDD6';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#C89236';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = '#B87C2A';
  for (let y = 24; y < 104; y += 12) {
    ctx.fillRect(20, y, 88 - (y % 24), 4);
  }
  const pageTex = new THREE.CanvasTexture(pageCanvas);
  pageTex.colorSpace = THREE.SRGBColorSpace;
  const pageMat = new THREE.MeshStandardMaterial({
    map: pageTex,
    emissive: '#E09F3E',
    emissiveIntensity: 0.42,
    roughness: 0.6,
  });
  const lensMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.8, roughness: 0.12 });

  const spine = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.88, 0.22, 2, 0.04), brassMat);
  g.add(spine);

  const wingL = new THREE.Group();
  wingL.position.set(-0.08, 0, 0.04);
  const pageL = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.78, 0.06, 1, 0.015), pageMat);
  pageL.position.set(-0.34, 0, 0.04);
  const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.84, 0.03), brassMat);
  coverL.position.set(-0.35, 0, -0.02);
  wingL.add(pageL, coverL);
  wingL.rotation.y = 0.35;
  g.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(0.08, 0, 0.04);
  const pageR = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.78, 0.06, 1, 0.015), pageMat);
  pageR.position.set(0.34, 0, 0.04);
  const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.84, 0.03), brassMat);
  coverR.position.set(0.35, 0, -0.02);
  wingR.add(pageR, coverR);
  wingR.rotation.y = -0.35;
  g.add(wingR);

  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.042, 10, 22), brassMat);
  monocle.position.set(0, 0.14, 0.26);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), lensMat);
  eye.position.set(0, 0.14, 0.24);
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 6), new THREE.MeshStandardMaterial({ color: '#E09F3E', emissive: '#E09F3E', emissiveIntensity: 0.3 }));
  tassel.position.set(0, -0.56, 0.04);
  tassel.rotation.x = Math.PI;
  g.add(monocle, eye, tassel);

  return {
    group: g,
    wingL,
    wingR,
    eye,
    update(dt, time) {
      const t = time ?? 0;
      wingL.rotation.y = 0.32 + Math.sin(t * 5.2) * 0.22;
      wingR.rotation.y = -0.32 - Math.sin(t * 5.2) * 0.22;
      tassel.rotation.z = Math.sin(t * 3.4) * 0.18;
    },
  };
}

export function buildBossRig(bossKind = 'archivist_prime', textures) {
  const root = new THREE.Group();
  const brassMat = textures.createMaterial('brass');
  const ceramicMat = textures.createMaterial('ceramic');
  const foundryMat = textures.createMaterial('foundry');
  const mossMat = textures.createMaterial('moss');
  const astralMat = textures.createMaterial('astral');
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#242F3D', roughness: 0.42, metalness: 0.72 });

  const shieldGroup = new THREE.Group();
  root.add(shieldGroup);

  let core = null;
  let coreMat = null;
  const extras = {};

  if (bossKind === 'warden_pendulum') {
    coreMat = new THREE.MeshStandardMaterial({ color: '#FFB85C', emissive: '#E07A22', emissiveIntensity: 1.55, roughness: 0.25 });
    core = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.85, 2.4, 16), coreMat);
    core.castShadow = true;
    root.add(core);

    const bellDome = new THREE.Mesh(new THREE.SphereGeometry(1.65, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), brassMat);
    bellDome.position.y = 1.05;
    root.add(bellDome);

    const gearHalo = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.28, 10, 24), brassMat);
    root.add(gearHalo);

    // Sweeping pendulum scythe arms
    const scythes = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(sx * 2.2, 0.8, 0);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 0.32), darkMetal);
      rod.position.y = -1.6;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 4), brassMat);
      blade.rotation.z = sx * Math.PI * 0.5;
      blade.position.set(sx * 0.9, -3.2, 0);
      arm.add(rod, blade);
      root.add(arm);
      scythes.push(arm);
    }

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const plate = new THREE.Mesh(new RoundedBoxGeometry(2.2, 2.8, 0.42, 2, 0.1), brassMat);
      plate.position.set(Math.sin(a) * 3.15, 0, Math.cos(a) * 3.15);
      plate.rotation.y = a;
      shieldGroup.add(plate);
    }

    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24), new THREE.MeshBasicMaterial({ color: '#FFF0C2' }));
    eye.position.set(0, 0.35, 1.62);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.08), darkMetal);
    hand.position.set(0, 0.52, 1.68);
    root.add(eye, hand);
    extras.gearHalo = gearHalo;
    extras.scythes = scythes;
    extras.hand = hand;
  } else if (bossKind === 'volt_goliath') {
    coreMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.75, roughness: 0.18 });
    core = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 1), coreMat);
    core.castShadow = true;
    root.add(core);

    const torsoFrame = new THREE.Mesh(new RoundedBoxGeometry(3.5, 3.1, 2.2, 2, 0.28), ceramicMat);
    torsoFrame.scale.set(1, 0.36, 1);
    torsoFrame.position.y = 1.6;
    const lowerFrame = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.85, 2.1, 2, 0.2), foundryMat);
    lowerFrame.position.y = -1.6;
    root.add(torsoFrame, lowerFrame);

    // Twin shoulder Tesla coils
    const coils = [];
    for (const sx of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.8, 12), darkMetal);
      pylon.position.set(sx * 2.55, 1.4, 0);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.12, 8, 20), coreMat);
      ringA.rotation.x = Math.PI / 2;
      ringA.position.set(sx * 2.55, 1.9, 0);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 8, 20), coreMat);
      ringB.rotation.x = Math.PI / 2;
      ringB.position.set(sx * 2.55, 2.45, 0);
      root.add(pylon, ringA, ringB);
      coils.push(ringA, ringB);
    }

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const plate = new THREE.Mesh(new RoundedBoxGeometry(2.0, 2.5, 0.48, 2, 0.12), foundryMat);
      plate.position.set(Math.sin(a) * 3.25, 0, Math.cos(a) * 3.25);
      plate.rotation.y = a;
      shieldGroup.add(plate);
    }
    extras.coils = coils;
  } else if (bossKind === 'thorn_hydra') {
    coreMat = new THREE.MeshStandardMaterial({ color: '#6CFAD0', emissive: '#22C58B', emissiveIntensity: 1.55, roughness: 0.3 });
    core = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), coreMat);
    core.castShadow = true;
    root.add(core);

    const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 1.6, 10), mossMat);
    rootBase.position.y = -1.6;
    root.add(rootBase);

    // 3 articulated serpent-hydra heads on curved stalks
    const heads = [];
    for (let h = 0; h < 3; h++) {
      const hx = (h - 1) * 2.15;
      const headPivot = new THREE.Group();
      headPivot.position.set(hx * 0.55, 0.2, 0);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 3.0, 10), mossMat);
      neck.position.set(hx * 0.42, 1.35, 0.5);
      neck.rotation.z = -hx * 0.22;
      const maw = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.45, 7), new THREE.MeshStandardMaterial({ color: '#276E57', roughness: 0.65 }));
      maw.position.set(hx * 0.85, 2.75, 1.05);
      maw.rotation.x = Math.PI * 0.55;
      const fang = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), coreMat);
      fang.position.set(hx * 0.85, 2.75, 1.55);
      headPivot.add(neck, maw, fang);
      root.add(headPivot);
      heads.push(headPivot);
    }

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 5), mossMat);
      petal.position.set(Math.sin(a) * 3.0, 0, Math.cos(a) * 3.0);
      petal.rotation.y = a;
      petal.rotation.x = 0.25;
      shieldGroup.add(petal);
    }
    extras.heads = heads;
  } else if (bossKind === 'censor_sentinel') {
    coreMat = new THREE.MeshStandardMaterial({ color: '#FF6B6B', emissive: '#E04848', emissiveIntensity: 1.75, roughness: 0.2 });
    core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), coreMat);
    core.castShadow = true;
    root.add(core);

    const frameOuter = new THREE.Mesh(new RoundedBoxGeometry(3.8, 4.4, 0.55, 2, 0.14), astralMat);
    frameOuter.position.z = -1.2;
    const irisRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.22, 10, 32), brassMat);
    const irisRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 28), new THREE.MeshStandardMaterial({ color: '#7CC6FF', emissive: '#38BDF8', emissiveIntensity: 1.4 }));
    root.add(frameOuter, irisRing, irisRing2);

    // Floating hardcover-page shield tablets
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const tablet = new THREE.Mesh(new RoundedBoxGeometry(2.0, 3.1, 0.32, 2, 0.08), astralMat);
      tablet.position.set(Math.sin(a) * 3.25, 0, Math.cos(a) * 3.25);
      tablet.rotation.y = a;
      const goldBand = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.2, 0.36), brassMat);
      goldBand.position.copy(tablet.position);
      goldBand.rotation.y = a;
      shieldGroup.add(tablet, goldBand);
    }
    extras.irisRing = irisRing;
    extras.irisRing2 = irisRing2;
  } else {
    // 'archivist_prime' — grand split-reality finale boss
    coreMat = new THREE.MeshStandardMaterial({ color: '#FF9A5C', emissive: '#E05A47', emissiveIntensity: 1.65, roughness: 0.22 });
    core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.78, 1), coreMat);
    core.castShadow = true;
    root.add(core);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.24, 12, 36), brassMat);
    crown.rotation.x = Math.PI / 2;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.15, 10, 30), ceramicMat);
    root.add(crown, innerRing);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: '#FFE08A', emissive: '#E09F3E', emissiveIntensity: 2.0 }));
    eyeL.position.set(-0.55, 0.28, 1.52);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 2.1 }));
    eyeR.position.set(0.55, 0.28, 1.52);
    root.add(eyeL, eyeR);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const plate = new THREE.Mesh(new RoundedBoxGeometry(2.35, 3.0, 0.45, 2, 0.12), i % 2 === 0 ? foundryMat : darkMetal);
      plate.position.set(Math.sin(a) * 3.25, 0, Math.cos(a) * 3.25);
      plate.rotation.y = a;
      plate.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.22, 0.52), brassMat);
      trim.position.set(plate.position.x, 1.45, plate.position.z);
      trim.rotation.y = a;
      shieldGroup.add(plate, trim);
    }
    extras.crown = crown;
    extras.innerRing = innerRing;
  }

  return {
    root,
    core,
    crown: extras.crown || null,
    innerRing: extras.innerRing || null,
    shieldGroup,
    coreMat,
    updateVisual(bossState = {}, dt = 0.016, time = 0) {
      const t = time ?? 0;
      const phase = bossState.phase || 1;
      const vulnerable = Boolean(bossState.vulnerable || bossState.stunned || bossState.shieldsDown);
      const shieldsOn = bossState.shieldActive !== undefined ? Boolean(bossState.shieldActive) : !vulnerable;
      shieldGroup.visible = shieldsOn;

      const hover = Math.sin(t * (1.8 + phase * 0.25)) * 0.28;
      core.position.y = hover;
      core.rotation.y += dt * (vulnerable ? 1.8 : 0.7);

      if (vulnerable) {
        coreMat.emissiveIntensity = 2.0 + Math.sin(t * 14) * 0.65;
      } else {
        coreMat.emissiveIntensity = 1.35 + phase * 0.15 + Math.sin(t * 4) * 0.2;
      }

      if (shieldsOn) {
        shieldGroup.rotation.y += dt * (0.55 + phase * 0.2);
      }

      if (extras.gearHalo) extras.gearHalo.rotation.z += dt * (0.6 + phase * 0.25);
      if (extras.hand) extras.hand.rotation.z = -t * 1.6;
      if (extras.scythes) {
        extras.scythes[0].rotation.z = Math.sin(t * 2.1) * 0.45;
        extras.scythes[1].rotation.z = -Math.sin(t * 2.1) * 0.45;
      }
      if (extras.coils) {
        extras.coils.forEach((c, i) => {
          const pulse = 1 + Math.sin(t * 10 + i) * 0.12;
          c.scale.set(pulse, pulse, 1);
        });
      }
      if (extras.heads) {
        extras.heads.forEach((hd, i) => {
          hd.rotation.x = Math.sin(t * 2.2 + i * 1.6) * 0.18;
          hd.rotation.y = Math.cos(t * 1.6 + i * 2.1) * 0.2;
        });
      }
      if (extras.irisRing) extras.irisRing.rotation.z += dt * 0.9;
      if (extras.irisRing2) extras.irisRing2.rotation.z -= dt * 1.4;
      if (extras.crown) extras.crown.rotation.z += dt * 0.75;
      if (extras.innerRing) {
        extras.innerRing.rotation.x = Math.sin(t * 0.8) * 0.5;
        extras.innerRing.rotation.y -= dt * 1.05;
      }
    },
  };
}

export function buildArchivistBoss(textures) {
  return buildBossRig('archivist_prime', textures);
}

export function buildEchoCloneMesh(textures) {
  const group = new THREE.Group();
  const holoMat = new THREE.MeshStandardMaterial({
    color: '#FFE39C',
    emissive: '#F5C469',
    emissiveIntensity: 1.55,
    transparent: true,
    opacity: 0.58,
    roughness: 0.2,
    depthWrite: false,
  });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 6, 12), holoMat);
  torso.position.y = 0.86;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), holoMat);
  head.position.y = 1.42;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), holoMat);
  earL.position.set(-0.22, 1.64, 0);
  const earR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), holoMat);
  earR.position.set(0.22, 1.64, 0);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.04, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#F5C469', transparent: true, opacity: 0.82 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(torso, head, earL, earR, ring);
  // Subtle wireframe echo outline if textures passed
  if (textures) {
    const holoEdge = textures.createMaterial('holo', '#F5C469');
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 6, 20), holoEdge);
    halo.position.y = 1.82;
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
  }
  return group;
}

export function buildLanternProp(textures) {
  const group = new THREE.Group();
  const brassMat = textures.createMaterial('brass');
  const orbMat = new THREE.MeshStandardMaterial({
    color: '#FFF2B8',
    emissive: '#F5C469',
    emissiveIntensity: 1.95,
    roughness: 0.15,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.18, 12), brassMat);
  base.position.y = 0.09;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 12), brassMat);
  cap.position.y = 0.82;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 16), brassMat);
  handle.position.y = 1.0;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), orbMat);
  orb.position.y = 0.48;
  group.add(base, cap, handle, orb);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), brassMat);
    bar.position.set(Math.cos(a) * 0.27, 0.46, Math.sin(a) * 0.27);
    group.add(bar);
  }
  return group;
}

export class ParticleSystem {
  constructor(scene, maxCount = 260) {
    this.scene = scene;
    this.pool = [];
    this.geo = new THREE.IcosahedronGeometry(0.13, 0);
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pool.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 1,
        gravity: -8,
      });
    }
    this.cursor = 0;
  }

  emit(x, y, z, color = '#F5C469', count = 8, speed = 5, life = 0.55, gravity = -8, scale = 1) {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.pool.length;
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mat.color.set(color);
      p.mat.opacity = 1;
      const a = Math.random() * Math.PI * 2;
      const elev = Math.random() * 0.9 + 0.2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(a) * spd;
      p.vy = elev * spd;
      p.vz = Math.sin(a) * spd;
      p.life = 0;
      p.maxLife = life * (0.7 + Math.random() * 0.5);
      p.scale = scale * (0.6 + Math.random() * 0.7);
      p.gravity = gravity;
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * ratio);
      p.mat.opacity = ratio;
    }
  }
}

export class TetherBeamRenderer {
  constructor(scene) {
    this.scene = scene;
    this.beams = new Map();
    this._coreGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    this._haloGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    this._capGeo = new THREE.SphereGeometry(1, 10, 8);
  }

  _ensureBeam(key) {
    if (this.beams.has(key)) return this.beams.get(key);
    const group = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.95 });
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#67D3FF',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const capMat = new THREE.MeshBasicMaterial({ color: '#67D3FF', transparent: true, opacity: 0.85 });

    const core = new THREE.Mesh(this._coreGeo, coreMat);
    const halo = new THREE.Mesh(this._haloGeo, haloMat);
    const startCap = new THREE.Mesh(this._capGeo, capMat);
    const endCap = new THREE.Mesh(this._capGeo, capMat);
    group.add(core, halo, startCap, endCap);
    group.visible = false;
    this.scene.add(group);

    const entry = { group, core, halo, startCap, endCap, coreMat, haloMat, capMat };
    this.beams.set(key, entry);
    return entry;
  }

  updateBeam(key, fromPos, toPos, color = '#67D3FF', active = true, thickness = 0.09) {
    const entry = this._ensureBeam(key);
    if (!active || !fromPos || !toPos) {
      entry.group.visible = false;
      return;
    }
    _vA.set(fromPos.x, fromPos.y, fromPos.z);
    _vB.set(toPos.x, toPos.y, toPos.z);
    _dir.subVectors(_vB, _vA);
    const len = _dir.length();
    if (len < 0.05) {
      entry.group.visible = false;
      return;
    }

    entry.group.visible = true;
    entry.haloMat.color.set(color);
    entry.capMat.color.set(color);
    entry.coreMat.color.set(color).lerp(new THREE.Color('#FFFFFF'), 0.62);

    entry.core.position.copy(_vA).add(_vB).multiplyScalar(0.5);
    entry.halo.position.copy(entry.core.position);

    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_up, _dir);
    entry.core.quaternion.copy(_quat);
    entry.halo.quaternion.copy(_quat);

    entry.core.scale.set(thickness * 0.52, len, thickness * 0.52);
    entry.halo.scale.set(thickness * 1.45, len, thickness * 1.45);

    entry.startCap.position.copy(_vA);
    entry.startCap.scale.setScalar(thickness * 1.35);
    entry.endCap.position.copy(_vB);
    entry.endCap.scale.setScalar(thickness * 1.35);
  }

  hideAll() {
    for (const entry of this.beams.values()) {
      entry.group.visible = false;
    }
  }

  dispose() {
    for (const entry of this.beams.values()) {
      this.scene.remove(entry.group);
      entry.coreMat.dispose();
      entry.haloMat.dispose();
      entry.capMat.dispose();
    }
    this.beams.clear();
    this._coreGeo.dispose();
    this._haloGeo.dispose();
    this._capGeo.dispose();
  }
}

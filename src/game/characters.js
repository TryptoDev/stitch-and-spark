import * as THREE from 'three';

function createShadowDisc(radius = 0.55) {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x05070a,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildStitchRig(textures) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const feltMat = textures.createMaterial('felt');
  const brassMat = textures.createMaterial('brass');
  const darkMat = new THREE.MeshStandardMaterial({ color: '#241814', roughness: 0.7 });
  const amberGlow = new THREE.MeshStandardMaterial({ color: '#F5C469', emissive: '#E09F3E', emissiveIntensity: 1.25 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#E09F3E', roughness: 0.85 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.38, 6, 12), feltMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Brass chest button
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), brassMat);
  btn.rotation.x = Math.PI / 2;
  btn.position.set(0, 0.9, 0.31);
  bodyPivot.add(btn);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14), feltMat);
  head.position.y = 1.42;
  head.castShadow = true;
  bodyPivot.add(head);

  // Rounded felt ears
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), feltMat);
    ear.position.set(sx * 0.24, 1.66, 0);
    ear.castShadow = true;
    bodyPivot.add(ear);
  }

  // Button eyes
  const eyeLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14), darkMat);
  eyeLeft.rotation.x = Math.PI / 2;
  eyeLeft.position.set(-0.11, 1.46, 0.28);
  bodyPivot.add(eyeLeft);

  const eyeRight = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14), brassMat);
  eyeRight.rotation.x = Math.PI / 2;
  eyeRight.position.set(0.11, 1.46, 0.28);
  bodyPivot.add(eyeRight);

  // Eye thread glint
  const sparkL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), amberGlow);
  sparkL.position.set(-0.11, 1.46, 0.3);
  sparkL.rotation.z = 0.65;
  bodyPivot.add(sparkL);

  // Fluttering scarf
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 18), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.16;
  bodyPivot.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.56), scarfMat);
  scarfTail.position.set(0.12, 1.12, -0.34);
  scarfTail.rotation.x = -0.2;
  bodyPivot.add(scarfTail);

  // Golden Chrono-Spool backpack
  const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 14), amberGlow);
  spool.rotation.z = Math.PI / 2;
  spool.position.set(0, 0.92, -0.32);
  bodyPivot.add(spool);
  for (const sx of [-0.22, 0.22]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), brassMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(sx, 0.92, -0.32);
    bodyPivot.add(cap);
  }

  // Limbs
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.32, 4, 8), feltMat);
  armL.position.set(-0.42, 0.88, 0);
  bodyPivot.add(armL);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.32, 4, 8), brassMat);
  armR.position.set(0.42, 0.88, 0);
  bodyPivot.add(armR);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), feltMat);
  legL.position.set(-0.16, 0.3, 0);
  bodyPivot.add(legL);

  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), feltMat);
  legR.position.set(0.16, 0.3, 0);
  bodyPivot.add(legR);

  // Downed Heart-Pod bubble (hidden until downed)
  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#F5C469',
      emissive: '#E09F3E',
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.32,
      wireframe: true,
    })
  );
  pod.position.y = 0.9;
  pod.visible = false;
  root.add(pod);

  const shadow = createShadowDisc(0.56);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    root,
    bodyPivot,
    parts: { armL, armR, legL, legR, scarfTail, spool, pod },
    currentScale: 1.0,
  };
}

export function buildSparkRig(textures) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const ceramicMat = textures.createMaterial('ceramic');
  const cobaltMat = new THREE.MeshStandardMaterial({ color: '#1D5EA8', roughness: 0.35, metalness: 0.62 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#192635', roughness: 0.45, metalness: 0.55 });

  // Torso exo-plate
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.38), ceramicMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), visorMat);
  chestCore.position.set(0, 0.94, 0.21);
  bodyPivot.add(chestCore);

  // Helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), ceramicMat);
  head.position.y = 1.44;
  head.castShadow = true;
  bodyPivot.add(head);

  // Glowing cyan visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), visorMat);
  visor.position.set(0, 1.44, 0.2);
  bodyPivot.add(visor);

  // Swept exo-fins
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.16), cobaltMat);
    fin.position.set(sx * 0.29, 1.54, -0.05);
    fin.rotation.z = sx * -0.35;
    fin.rotation.x = -0.3;
    bodyPivot.add(fin);
  }

  // Twin jetpack thrusters
  const flames = [];
  for (const sx of [-0.17, 0.17]) {
    const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.44, 10), cobaltMat);
    pack.position.set(sx, 0.9, -0.26);
    pack.castShadow = true;
    bodyPivot.add(pack);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 8), visorMat);
    flame.rotation.x = Math.PI;
    flame.position.set(sx, 0.56, -0.26);
    bodyPivot.add(flame);
    flames.push(flame);
  }

  // Arms + Polarity Hammer/Cannon on Right Arm
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 4, 8), darkMat);
  armL.position.set(-0.39, 0.88, 0);
  bodyPivot.add(armL);

  const armRGroup = new THREE.Group();
  armRGroup.position.set(0.39, 0.92, 0);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 4, 8), cobaltMat);
  armR.position.set(0, -0.06, 0.08);
  armR.rotation.x = -0.5;
  armRGroup.add(armR);

  const hammerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8), darkMat);
  hammerShaft.rotation.x = Math.PI / 2;
  hammerShaft.position.set(0.02, -0.1, 0.36);
  armRGroup.add(hammerShaft);

  const hammerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 12), visorMat);
  hammerHead.rotation.x = Math.PI / 2;
  hammerHead.position.set(0.02, -0.1, 0.68);
  armRGroup.add(hammerHead);
  bodyPivot.add(armRGroup);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 4, 8), ceramicMat);
  legL.position.set(-0.15, 0.3, 0);
  bodyPivot.add(legL);

  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 4, 8), ceramicMat);
  legR.position.set(0.15, 0.3, 0);
  bodyPivot.add(legR);

  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#67D3FF',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.32,
      wireframe: true,
    })
  );
  pod.position.y = 0.9;
  pod.visible = false;
  root.add(pod);

  const shadow = createShadowDisc(0.56);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    root,
    bodyPivot,
    parts: { armL, armR: armRGroup, legL, legR, flames, pod },
    currentScale: 1.0,
  };
}

export function animateCharacterRig(rig, body, dt, targetScale = 1.0) {
  rig.root.position.set(body.x, body.y, body.z);
  rig.bodyPivot.rotation.y = body.yaw;

  // Smooth scale transitions (for Giant/Tiny Stitch!)
  rig.currentScale += (targetScale - rig.currentScale) * Math.min(1, dt * 10);
  rig.bodyPivot.scale.setScalar(rig.currentScale);

  const t = body.animTime;
  const { armL, armR, legL, legR, scarfTail, flames, pod } = rig.parts;
  pod.visible = Boolean(body.downed);
  if (body.downed) {
    pod.rotation.y += dt * 1.4;
    rig.bodyPivot.position.y = Math.sin(t * 3) * 0.1 - 0.25;
    rig.bodyPivot.rotation.x = 0.4;
    return;
  }
  rig.bodyPivot.rotation.x = 0;

  if (body.animState === 'run') {
    const s = Math.sin(t * 13);
    legL.rotation.x = s * 0.72;
    legR.rotation.x = -s * 0.72;
    armL.rotation.x = -s * 0.55;
    armR.rotation.x = s * 0.4;
    rig.bodyPivot.position.y = Math.abs(Math.cos(t * 13)) * 0.12;
  } else if (body.animState === 'jump' || body.animState === 'grapple') {
    legL.rotation.x = -0.35;
    legR.rotation.x = 0.45;
    armL.rotation.x = -0.7;
    armR.rotation.x = -0.9;
    rig.bodyPivot.position.y = 0;
  } else if (body.animState === 'slam') {
    legL.rotation.x = 0.3;
    legR.rotation.x = 0.3;
    armL.rotation.x = -1.2;
    armR.rotation.x = -1.2;
    rig.bodyPivot.position.y = 0;
  } else if (body.animState === 'dash') {
    rig.bodyPivot.rotation.x = 0.45;
    legL.rotation.x = 0.6;
    legR.rotation.x = 0.4;
    rig.bodyPivot.position.y = 0.08;
  } else {
    const bob = Math.sin(t * 2.8) * 0.04;
    rig.bodyPivot.position.y = bob;
    legL.rotation.x = 0;
    legR.rotation.x = 0;
    armL.rotation.x = Math.sin(t * 2.0) * 0.08;
    armR.rotation.x = -Math.sin(t * 2.0) * 0.08;
  }

  if (scarfTail) {
    scarfTail.rotation.x = -0.25 - Math.min(0.6, Math.hypot(body.vx, body.vz) * 0.05) + Math.sin(t * 8) * 0.12;
  }
  if (flames) {
    const thrust = body.animState === 'jump' || body.animState === 'dash' || body.animState === 'grapple' ? 1.8 : 0.7;
    flames.forEach((f, idx) => {
      f.scale.set(1, thrust + Math.sin(t * 26 + idx) * 0.25, 1);
    });
  }

  // Invulnerability blink
  rig.bodyPivot.visible = body.invulnTimer > 0 ? Math.floor(t * 18) % 2 === 0 : true;
}

export function buildPage7Guide(textures) {
  const g = new THREE.Group();
  const brassMat = textures.createMaterial('brass');
  const pageMat = new THREE.MeshStandardMaterial({ color: '#F7EDD6', emissive: '#E09F3E', emissiveIntensity: 0.35, roughness: 0.6 });
  const lensMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.5 });

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.2), brassMat);
  g.add(spine);

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.78, 0.07), pageMat);
  wingL.position.set(-0.38, 0, 0.08);
  wingL.rotation.y = 0.35;
  g.add(wingL);

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.78, 0.07), pageMat);
  wingR.position.set(0.38, 0, 0.08);
  wingR.rotation.y = -0.35;
  g.add(wingR);

  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 18), brassMat);
  monocle.position.set(0, 0.14, 0.25);
  g.add(monocle);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), lensMat);
  eye.position.set(0, 0.14, 0.24);
  g.add(eye);

  return { group: g, wingL, wingR };
}

export function buildArchivistBoss(textures) {
  const root = new THREE.Group();
  const ceramicMat = textures.createMaterial('ceramic');
  const brassMat = textures.createMaterial('brass');
  const coreMat = new THREE.MeshStandardMaterial({ color: '#FF9A5C', emissive: '#E05A47', emissiveIntensity: 1.6 });
  const shieldMat = new THREE.MeshStandardMaterial({ color: '#3E5670', roughness: 0.28, metalness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 2.0 });

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), coreMat);
  core.castShadow = true;
  root.add(core);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.24, 12, 32), brassMat);
  crown.rotation.x = Math.PI / 2;
  root.add(crown);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.14, 10, 28), ceramicMat);
  root.add(innerRing);

  const shieldGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.0, 0.45), shieldMat);
    plate.position.set(Math.sin(angle) * 3.15, 0, Math.cos(angle) * 3.15);
    plate.rotation.y = angle;
    plate.castShadow = true;
    shieldGroup.add(plate);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.52), brassMat);
    trim.position.copy(plate.position);
    trim.position.y = 1.45;
    trim.rotation.y = angle;
    shieldGroup.add(trim);
  }
  root.add(shieldGroup);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), eyeMat);
  eye.position.set(0, 0.2, 1.5);
  root.add(eye);

  return { root, core, crown, innerRing, shieldGroup, coreMat, shieldMat };
}

export class ParticleSystem {
  constructor(scene, maxCount = 240) {
    this.scene = scene;
    this.pool = [];
    this.geo = new THREE.SphereGeometry(0.14, 6, 6);
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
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
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * ratio);
      p.mat.opacity = ratio;
    }
  }
}

export class PuzzleWorldBuilder {
  constructor(physics) {
    this.physics = physics;
    this.wheels = [];
    this.ferries = [];
    this.pendulums = [];
    this.gates = [];
    this.syncPads = [];
    this.seesaws = [];
    this.vents = [];
    this.winches = [];
    this.phantomBridges = [];
    this.laserGrates = [];
    this.sporeSockets = [];
    this.gravityWells = [];
    this.relayPuzzles = [];
    this.mirrorTiles = [];
    this.crumbleTiles = [];
    this.breakableSeals = [];
    this.checkpoints = [];
    this.shrines = [];
    this.sidePortals = [];
    this.grappleHooks = [];
    this.propsDecor = [];
    this.exitPortal = null;
    this.boss = null;
    this.customTick = null;
    this.customBotHint = null;
  }

  addDeck(id, x, y, z, w, h, d, material = 'oak', extra = {}) {
    return this.physics.addCollider({ id, x, y, z, w, h, d, material, archStyle: extra.archStyle || 'deck', ...extra });
  }

  addRamp(id, x, y, z, w, h, d, slopeRise, material = 'oak', slopeAxis = 'z') {
    return this.physics.addCollider({ id, x, y, z, w, h, d, material, slopeAxis, slopeRise, archStyle: 'bridge' });
  }

  addWallJumpShaft(id, x, y, z, gapWidth = 5.5, height = 12, depth = 6, material = 'brass') {
    this.physics.addCollider({ id: `${id}_l`, x: x - gapWidth * 0.5 - 0.8, y: y + height * 0.5, z, w: 1.6, h: height, d: depth, material, archStyle: 'wall' });
    this.physics.addCollider({ id: `${id}_r`, x: x + gapWidth * 0.5 + 0.8, y: y + height * 0.5, z, w: 1.6, h: height, d: depth, material, archStyle: 'wall' });
    this.physics.addCollider({ id: `${id}_top`, x, y: y + height, z: z - depth * 0.5 - 3.5, w: gapWidth + 4, h: 1.4, d: 7, material, archStyle: 'deck' });
  }

  addCrumblingTile(id, x, y, z, w = 4.2, d = 4.2, dropDelay = 0.9, respawnTime = 3.2, material = 'hazard') {
    const col = this.physics.addCollider({ id, x, y, z, w, h: 0.7, d, material, archStyle: 'bridge' });
    this.crumbleTiles.push({ id, x, y, z, dropDelay, respawnTime, timer: 0, state: 'solid', col });
    return col;
  }

  addSpinningWheel(id, x, y, z, radius = 4.6, speed = 0.95, withGrappleHooks = true, material = 'brass') {
    const toothA = this.physics.addCollider({ id: `${id}_ta`, x: x - radius, y, z, w: 4.0, h: 0.9, d: 3.4, material, stasisAllowed: true, archStyle: 'bridge' });
    const toothB = this.physics.addCollider({ id: `${id}_tb`, x: x + radius, y, z, w: 4.0, h: 0.9, d: 3.4, material, stasisAllowed: true, archStyle: 'bridge' });
    const hooks = [];
    if (withGrappleHooks) {
      for (let i = 0; i < 2; i++) {
        const h = { id: `${id}_hook_${i}`, x, y: y + radius, z, swing: true };
        this.grappleHooks.push(h);
        hooks.push(h);
      }
    }
    const wheel = { id, x, y, z, radius, speed, angle: 0, toothA, toothB, hooks, frozen: false };
    this.wheels.push(wheel);
    this.propsDecor.push({ kind: 'wall_gear', x, y, z: z - 2.6, r: radius * 1.1 });
    return wheel;
  }

  addMovingFerry(id, x1, y1, z1, x2, y2, z2, w = 5.4, d = 5.4, mode = 'oscillate', speed = 0.85, material = 'ceramic') {
    const col = this.physics.addCollider({ id, x: x1, y: y1, z: z1, w, h: 0.9, d, material, stasisAllowed: true, archStyle: 'bridge' });
    const ferry = { id, x1, y1, z1, x2, y2, z2, mode, speed, t: 0, dir: 1, goal: 0, col };
    this.ferries.push(ferry);
    this.propsDecor.push({ kind: 'mag_rail', x: (x1 + x2) * 0.5, y: (y1 + y2) * 0.5, z: (z1 + z2) * 0.5, w: Math.max(2, Math.abs(x2 - x1) + 4), d: Math.max(0.5, Math.abs(z2 - z1) + 0.5) });
    return ferry;
  }

  addPendulum(id, x, y, z, swingWidth = 5.4, speed = 1.2, material = 'brass') {
    const col = this.physics.addCollider({ id, x, y, z, w: 5.0, h: 0.9, d: 4.5, material, stasisAllowed: true, archStyle: 'bridge' });
    const p = { id, x, y, z, swingWidth, speed, phase: Math.random() * Math.PI * 2, col };
    this.pendulums.push(p);
    return p;
  }

  addGate(id, x, y, z, w = 8, h = 5.2, d = 1.2, material = 'brass', openYDelta = 6.2) {
    const col = this.physics.addCollider({ id, x, y, z, w, h, d, material, stasisAllowed: true, archStyle: 'wall' });
    const gate = { id, baseY: y, currentY: y, openY: y + openYDelta, open: false, col };
    this.gates.push(gate);
    return gate;
  }

  addDualSyncPads(id, padSpecs, targetGateId, holdWindow = 2.8) {
    const pads = padSpecs.map((ps, i) => {
      const tid = `${id}_pad_${i}`;
      this.physics.addTrigger({ id: tid, x: ps.x, y: ps.y, z: ps.z, w: ps.w || 3.0, h: 2.2, d: ps.d || 3.0, tags: ['pad', ps.role || 'coop'] });
      return { id: tid, x: ps.x, y: ps.y, z: ps.z, role: ps.role || 'coop', lit: false };
    });
    const entry = { id, pads, targetGateId, holdWindow, timer: 0, synced: false };
    this.syncPads.push(entry);
    return entry;
  }

  addSeesawLifts(id, liftA, liftB, riseHeight = 5.4) {
    const colA = this.physics.addCollider({ id: `${id}_a`, x: liftA.x, y: liftA.y, z: liftA.z, w: liftA.w || 4.8, h: 0.9, d: liftA.d || 4.8, material: 'brass', archStyle: 'bridge' });
    const colB = this.physics.addCollider({ id: `${id}_b`, x: liftB.x, y: liftB.y, z: liftB.z, w: liftB.w || 4.8, h: 0.9, d: liftB.d || 4.8, material: 'ceramic', archStyle: 'bridge' });
    this.seesaws.push({ id, baseAY: liftA.y, baseBY: liftB.y, curAY: liftA.y, curBY: liftB.y, riseHeight, colA, colB });
  }

  addLowVentAndBreaker(id, ventPos, breakerPos, targetGateId) {
    this.physics.addCollider({ id: `${id}_roof`, x: ventPos.x, y: ventPos.y + 2.3, z: ventPos.z, w: 4.8, h: 2.1, d: 3.2, material: 'ceramic', archStyle: 'wall' });
    this.physics.addCollider({ id: `${id}_floor`, x: ventPos.x, y: ventPos.y - 0.5, z: ventPos.z, w: 5.2, h: 1.0, d: 6.4, material: 'foundry', archStyle: 'deck' });
    const tid = `${id}_breaker`;
    this.physics.addTrigger({ id: tid, x: breakerPos.x, y: breakerPos.y, z: breakerPos.z, w: 3.2, h: 2.4, d: 3.2, tags: ['breaker'] });
    this.vents.push({ id, breakerId: tid, targetGateId, done: false, breakerPos });
  }

  addBreakableSeal(id, x, y, z, w = 2.6, h = 2.6, d = 1.2, breakBy = 'spark_hammer', material = 'breakable') {
    const col = this.physics.addCollider({ id, x, y, z, w, h, d, material, isBreakable: true, breakBy, archStyle: 'wall' });
    this.breakableSeals.push({ id, breakBy, broken: false, col });
    return col;
  }

  addWinchDrawbridge(id, bridgeBox, anvilPos, holdDuration = 3.2) {
    const col = this.physics.addCollider({ id, x: bridgeBox.x, y: bridgeBox.y, z: bridgeBox.z, w: bridgeBox.w, h: bridgeBox.h || 0.9, d: bridgeBox.d, material: 'oak', active: false, stasisAllowed: true, archStyle: 'bridge' });
    this.physics.addCollider({ id: `${id}_anvil`, x: anvilPos.x, y: anvilPos.y - 0.4, z: anvilPos.z, w: 2.6, h: 1.0, d: 2.6, material: 'hazard', archStyle: 'trim' });
    this.winches.push({ id, col, anvilPos, holdDuration, holdTimer: 0, raised: false });
    return col;
  }

  addPhantomBridge(id, x, y, z, w = 5.4, d = 9.0) {
    const col = this.physics.addCollider({ id, x, y, z, w, h: 0.7, d, material: 'phantom', active: false, archStyle: 'bridge' });
    this.phantomBridges.push({ id, x, y, z, col, lit: false });
    return col;
  }

  addLaserGrate(id, x, y, z, w = 8.0, h = 4.6, d = 0.8, breakerPos = null) {
    const col = this.physics.addCollider({ id, x, y, z, w, h, d, material: 'laser', ignoreWhenBlinking: true, noWallJump: true, archStyle: 'plain' });
    let tid = null;
    if (breakerPos) {
      tid = `${id}_brk`;
      this.physics.addTrigger({ id: tid, x: breakerPos.x, y: breakerPos.y, z: breakerPos.z, w: 3.0, h: 2.2, d: 3.0, tags: ['breaker'] });
    }
    this.laserGrates.push({ id, col, breakerId: tid, off: false });
    return col;
  }

  addSporeSocket(id, x, y, z, bounceVy = 21.5) {
    const col = this.physics.addCollider({ id, x, y, z, w: 3.2, h: 0.8, d: 3.2, material: 'moss', bounceVy: 0, archStyle: 'trim' });
    this.sporeSockets.push({ id, x, y, z, targetBounce: bounceVy, sprouted: false, col });
    return col;
  }

  addGravityWell(id, x, y, z, radius = 3.6, height = 14, liftAccel = 46, active = true) {
    const zone = this.physics.addGravityZone({ id, x, y, z, radius, height, liftAccel, maxUpSpeed: 13.5, active });
    this.gravityWells.push(zone);
    return zone;
  }

  addLogicRelayPuzzle(id, nodes, targetGateId, windowSec = 4.2) {
    const mapped = nodes.map((n, i) => {
      const tid = `${id}_node_${i}`;
      this.physics.addTrigger({ id: tid, x: n.x, y: n.y, z: n.z, w: 3.0, h: 2.4, d: 3.0, tags: ['pad', n.role || (i % 2 === 0 ? 'stitch' : 'spark')] });
      return { id: tid, ...n, activated: false };
    });
    this.relayPuzzles.push({ id, nodes: mapped, targetGateId, nextIndex: 0, windowSec, timer: 0, solved: false });
  }

  addMirrorTiles(tiles) {
    for (const t of tiles) {
      const col = this.physics.addCollider({
        id: t.id, x: t.x, y: t.y, z: t.z, w: t.w || 4.0, h: 0.7, d: t.d || 4.0,
        material: t.realSide === 'stitch' ? 'brass' : 'ceramic',
        active: Boolean(t.safe),
        visibleFor: t.realSide,
        archStyle: 'bridge',
      });
      this.mirrorTiles.push({ ...t, col });
    }
  }

  addRigidCube(id, x, y, z, size = 1.6, material = 'brass', magnetic = true) {
    return this.physics.addRigidProp({ id, kind: 'cube', x, y, z, size, mass: 1.0, material, magnetic, stasizable: true });
  }

  addGrappleHook(id, x, y, z, swing = true) {
    const h = { id, x, y, z, swing };
    this.grappleHooks.push(h);
    return h;
  }

  addCheckpoint(id, zoneIndex, x, y, z, w = 14, objectiveText = '', banter = []) {
    this.physics.addTrigger({ id, x, y: y + 1.5, z, w, h: 4.0, d: 4.0, tags: ['checkpoint'] });
    this.checkpoints.push({ id, zoneIndex, x, y: y + 1.2, z, objectiveText, banter, reached: false });
  }

  addMemoryShrine(memoryId, x, y, z) {
    const tid = `shrine_${memoryId}`;
    this.physics.addTrigger({ id: tid, x, y: y + 1.2, z, w: 3.0, h: 2.8, d: 3.0, tags: ['shrine'] });
    this.shrines.push({ id: tid, memoryId, x, y: y + 1.2, z, collected: false });
  }

  addSidePortal(kind, targetId, label, x, y, z) {
    const tid = `side_${kind}_${targetId}`;
    this.physics.addTrigger({ id: tid, x, y: y + 1.6, z, w: 3.8, h: 3.6, d: 3.8, tags: ['side_portal'] });
    this.sidePortals.push({ id: tid, kind, targetId, label, x, y: y + 1.6, z, entered: false });
  }

  addExitPortal(x, y, z) {
    this.physics.addTrigger({ id: 'exit_portal', x, y: y + 1.8, z, w: 6.2, h: 4.4, d: 4.2, tags: ['portal'] });
    this.exitPortal = { x, y: y + 1.8, z };
  }

  setBoss(bossObj, customTick, customBotHint = null) {
    this.boss = bossObj;
    this.customTick = customTick;
    this.customBotHint = customBotHint;
  }

  buildLevel({ chapterId, biome = 'clockwork', kit = 'kit_clockwork', spawns, introObjective = '', banter = [] }) {
    const builder = this;
    const state = {
      chapterId,
      biome,
      kit,
      time: 0,
      completed: false,
      checkpointZone: 1,
      objective: introObjective,
      dialogueQueue: banter.length ? [...banter] : [],
      stats: { revives: 0, memoriesCollected: [], sidePortalTriggered: null },
      spawns: spawns || { stitch: { x: -3, y: 1.4, z: 3 }, spark: { x: 3, y: 1.4, z: 3 } },
      portalPos: this.exitPortal,
      guidePos: { x: 0, y: 3.6, z: -4 },
      props: this.propsDecor,
      boss: this.boss,
      puzzle: builder,
      mechanics: {
        stasisId: null,
        stasisTimer: 0,
        stasisHistory: [],
        lanternActive: true,
        deployedLanternPos: null,
        echoClone: null, // { x, y, z, timer }
        grappleHooks: this.grappleHooks,
      },
      applyBossDamage: null,
    };

    const setGateOpen = (gateId, open) => {
      const g = builder.gates.find((x) => x.id === gateId);
      if (g) g.open = open;
    };

    if (state.boss && typeof state.boss.onDamage === 'function') {
      state.applyBossDamage = (amount) => state.boss.onDamage(amount * builder.physics.modifiers.bossDamageMult);
    }

    return {
      state,
      update(dt, fx = () => {}) {
        state.time += dt;
        const m = state.mechanics;
        const st = builder.physics.bodies.stitch;
        const sp = builder.physics.bodies.spark;
        const speedMult = state.overclockMult || 1.0;

        // Stasis timer countdown
        if (m.stasisId) {
          m.stasisTimer -= dt;
          if (m.stasisTimer <= 0) {
            m.stasisId = null;
            st.stasisTargetId = null;
          }
        }

        // Echo Clone timer
        if (m.echoClone) {
          m.echoClone.timer -= dt;
          if (m.echoClone.timer <= 0) m.echoClone = null;
        }
        const extraPoints = m.echoClone ? [m.echoClone] : [];

        // Wheels
        for (const w of builder.wheels) {
          w.frozen = m.stasisId === w.id;
          if (!w.frozen) w.angle += dt * w.speed * speedMult;
          const ax = w.x + Math.cos(w.angle) * w.radius;
          const ay = w.y + Math.sin(w.angle) * w.radius * 0.65;
          const bx = w.x + Math.cos(w.angle + Math.PI) * w.radius;
          const by = w.y + Math.sin(w.angle + Math.PI) * w.radius * 0.65;
          builder.physics.setColliderPos(w.toothA.id, ax, ay, w.z);
          builder.physics.setColliderPos(w.toothB.id, bx, by, w.z);
          if (w.hooks[0]) { w.hooks[0].x = ax; w.hooks[0].y = ay + 2.8; }
          if (w.hooks[1]) { w.hooks[1].x = bx; w.hooks[1].y = by + 2.8; }
        }

        // Moving Ferries
        for (const f of builder.ferries) {
          if (m.stasisId !== f.id) {
            if (f.mode === 'oscillate') {
              f.t += dt * f.speed * 0.45 * speedMult * f.dir;
              if (f.t >= 1) { f.t = 1; f.dir = -1; }
              if (f.t <= 0) { f.t = 0; f.dir = 1; }
            } else {
              f.t += (f.goal - f.t) * Math.min(1, dt * 2.8 * builder.physics.modifiers.slingshotMult);
            }
          }
          const nx = f.x1 + (f.x2 - f.x1) * f.t;
          const ny = f.y1 + (f.y2 - f.y1) * f.t;
          const nz = f.z1 + (f.z2 - f.z1) * f.t;
          builder.physics.setColliderPos(f.id, nx, ny, nz);
        }

        // Pendulums
        for (const p of builder.pendulums) {
          if (m.stasisId !== p.id) {
            const px = p.x + Math.sin(state.time * p.speed * speedMult + p.phase) * p.swingWidth;
            builder.physics.setColliderPos(p.id, px, p.y, p.z);
          }
        }

        // Gates smooth slide
        for (const g of builder.gates) {
          if (m.stasisId === g.id) continue;
          const target = g.open ? g.openY : g.baseY;
          g.currentY += (target - g.currentY) * Math.min(1, dt * 4.5);
          builder.physics.setColliderPos(g.id, g.col.x, g.currentY, g.col.z);
        }

        // Crumbling tiles
        for (const ct of builder.crumbleTiles) {
          const stepped = (st.grounded && st.groundId === ct.id) || (sp.grounded && sp.groundId === ct.id);
          if (ct.state === 'solid' && stepped) {
            ct.state = 'shaking';
            ct.timer = ct.dropDelay * (state.fragileMult || 1);
          } else if (ct.state === 'shaking') {
            ct.timer -= dt;
            if (ct.timer <= 0) {
              ct.state = 'gone';
              ct.col.active = false;
              ct.timer = ct.respawnTime;
            }
          } else if (ct.state === 'gone') {
            ct.timer -= dt;
            if (ct.timer <= 0) {
              ct.state = 'solid';
              ct.col.active = true;
            }
          }
        }

        // Dual / Triple Sync Pads (checks Stitch, Spark, Echo Clones, AND Rigid Cubes!)
        for (const spGrp of builder.syncPads) {
          let litCount = 0;
          for (const pad of spGrp.pads) {
            pad.lit = builder.physics.isTriggerActive(pad.id, extraPoints);
            if (pad.lit) litCount++;
          }
          if (litCount === spGrp.pads.length && !spGrp.synced) {
            spGrp.synced = true;
            if (spGrp.targetGateId) setGateOpen(spGrp.targetGateId, true);
            fx({ kind: 'checkpoint', pos: spGrp.pads[0], text: 'Mechanism Synchronized!' });
          }
        }

        // Seesaw Hydraulic Lifts
        for (const s of builder.seesaws) {
          const massA =
            (st.grounded && st.groundId === s.colA.id ? builder.physics.getBodyMetrics(st).mass : 0) +
            (sp.grounded && sp.groundId === s.colA.id ? builder.physics.getBodyMetrics(sp).mass : 0);
          const massB =
            (st.grounded && st.groundId === s.colB.id ? builder.physics.getBodyMetrics(st).mass : 0) +
            (sp.grounded && sp.groundId === s.colB.id ? builder.physics.getBodyMetrics(sp).mass : 0);
          let tA = s.baseAY;
          let tB = s.baseBY;
          if (massA > massB + 0.5) { tA = s.baseAY - 0.5; tB = s.baseBY + s.riseHeight; }
          else if (massB > massA + 0.5) { tA = s.baseAY + s.riseHeight; tB = s.baseBY - 0.5; }
          s.curAY += (tA - s.curAY) * Math.min(1, dt * 3.8);
          s.curBY += (tB - s.curBY) * Math.min(1, dt * 3.8);
          builder.physics.setColliderPos(s.colA.id, s.colA.x, s.curAY, s.colA.z);
          builder.physics.setColliderPos(s.colB.id, s.colB.x, s.curBY, s.colB.z);
        }

        // Vents & Breakers
        for (const v of builder.vents) {
          if (!v.done && builder.physics.isTriggerActive(v.breakerId, extraPoints)) {
            v.done = true;
            if (v.targetGateId) setGateOpen(v.targetGateId, true);
            fx({ kind: 'checkpoint', pos: v.breakerPos, text: 'Security Breaker Tripped!' });
          }
        }

        // Laser Grates
        for (const lg of builder.laserGrates) {
          if (lg.breakerId && !lg.off && builder.physics.isTriggerActive(lg.breakerId, extraPoints)) {
            lg.off = true;
            lg.col.active = false;
            fx({ kind: 'checkpoint', pos: { x: lg.col.x, y: lg.col.y, z: lg.col.z }, text: 'Laser Barrier Disabled!' });
          }
        }

        // Winch Drawbridges
        for (const wn of builder.winches) {
          if (wn.holdTimer > 0) {
            if (m.stasisId !== wn.id) wn.holdTimer -= dt;
            wn.raised = true;
          } else if (m.stasisId !== wn.id) {
            wn.raised = false;
          }
          wn.col.active = wn.raised || m.stasisId === wn.id;
        }

        // Phantom Lantern Bridges (solid when Stitch Aura OR Deployed Lantern is nearby!)
        const lanternRadius = 10.0 + builder.physics.modifiers.lanternRadiusBonus;
        for (const pb of builder.phantomBridges) {
          const nearStitch = m.lanternActive && Math.hypot(st.x - pb.x, st.z - pb.z) <= lanternRadius;
          const nearDeployed = m.deployedLanternPos && Math.hypot(m.deployedLanternPos.x - pb.x, m.deployedLanternPos.z - pb.z) <= lanternRadius;
          pb.lit = Boolean(nearStitch || nearDeployed);
          pb.col.active = pb.lit;
        }

        // Logic Relay Chime Sequence
        for (const rp of builder.relayPuzzles) {
          if (rp.solved) continue;
          if (rp.timer > 0) {
            rp.timer -= dt;
            if (rp.timer <= 0) {
              rp.nextIndex = 0;
              rp.nodes.forEach((n) => { n.activated = false; });
            }
          }
          const nextNode = rp.nodes[rp.nextIndex];
          if (nextNode && builder.physics.isTriggerActive(nextNode.id, extraPoints)) {
            nextNode.activated = true;
            rp.nextIndex++;
            rp.timer = rp.windowSec;
            fx({ kind: 'ping', role: nextNode.role, pos: nextNode });
            if (rp.nextIndex >= rp.nodes.length) {
              rp.solved = true;
              if (rp.targetGateId) setGateOpen(rp.targetGateId, true);
              fx({ kind: 'checkpoint', pos: nextNode, text: 'Harmonic Relay Unlocked!' });
            }
          }
        }

        // Checkpoints
        for (const cp of builder.checkpoints) {
          if (!cp.reached && (builder.physics.isInsideTrigger(st, cp.id) || builder.physics.isInsideTrigger(sp, cp.id))) {
            cp.reached = true;
            if (cp.zoneIndex > state.checkpointZone) state.checkpointZone = cp.zoneIndex;
            st.checkpoint = { x: cp.x - 1.8, y: cp.y, z: cp.z };
            sp.checkpoint = { x: cp.x + 1.8, y: cp.y, z: cp.z };
            if (cp.objectiveText) state.objective = cp.objectiveText;
            if (cp.banter?.length) state.dialogueQueue.push(...cp.banter);
            fx({ kind: 'checkpoint', pos: cp, text: `Checkpoint · Zone ${cp.zoneIndex}` });
          }
        }

        // Collectible Memory Shrines
        for (const sh of builder.shrines) {
          if (!sh.collected && (builder.physics.isInsideTrigger(st, sh.id) || builder.physics.isInsideTrigger(sp, sh.id))) {
            sh.collected = true;
            state.stats.memoriesCollected.push(sh.memoryId);
            fx({ kind: 'memory_collected', memoryId: sh.memoryId, pos: sh });
          }
        }

        // Side Rift / Minigame Portals inside Story Chapters
        for (const spPortal of builder.sidePortals) {
          if (!spPortal.entered && (builder.physics.isInsideTrigger(st, spPortal.id) || builder.physics.isInsideTrigger(sp, spPortal.id))) {
            spPortal.entered = true;
            state.stats.sidePortalTriggered = { kind: spPortal.kind, targetId: spPortal.targetId, label: spPortal.label };
            fx({ kind: 'side_portal', portal: spPortal });
          }
        }

        // Step Rigid Props
        builder.physics.stepProps(dt);

        // Update hovering guide position ahead of lead hero
        const leadZ = Math.min(st.z, sp.z);
        state.guidePos = { x: -4.5, y: 3.4 + Math.sin(state.time * 2.2) * 0.35, z: leadZ - 6 };

        // Optional Boss / Minigame custom logic
        if (builder.customTick) {
          builder.customTick(dt, state, builder.physics, fx);
        }

        // Dual Exit Portal completion
        if (builder.exitPortal && !state.completed) {
          if (builder.physics.isInsideTrigger(st, 'exit_portal') && builder.physics.isInsideTrigger(sp, 'exit_portal')) {
            state.completed = true;
          }
        }
      },
      getBotHint(botRole) {
        if (builder.customBotHint) {
          const h = builder.customBotHint(botRole, state, builder.physics);
          if (h) return h;
        }
        // Smart AI partner: go to un-synced pad matching role, or follow exit
        for (const grp of builder.syncPads) {
          if (!grp.synced) {
            const p = grp.pads.find((pd) => pd.role === botRole || pd.role === 'coop');
            if (p) return { x: p.x, z: p.z, action: null };
          }
        }
        if (builder.exitPortal) {
          return { x: builder.exitPortal.x, z: builder.exitPortal.z, action: null };
        }
        return null;
      },
    };
  }
}

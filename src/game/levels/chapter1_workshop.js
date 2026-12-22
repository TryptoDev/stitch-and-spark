export function createChapter1(physics) {
  physics.clear();

  // Zone 1: Courtyard & Dual Gate
  physics.addCollider({ id: 'ch1_start', x: 0, y: 0, z: 0, w: 18, h: 1.5, d: 18, material: 'oak' });
  physics.addCollider({ id: 'ch1_courtyard_bridge', x: 0, y: 0, z: -14, w: 10, h: 1.2, d: 12, material: 'oak' });
  physics.addCollider({
    id: 'ch1_steam_gate',
    x: 0,
    y: 3.0,
    z: -14,
    w: 7.5,
    h: 5.0,
    d: 1.2,
    material: 'brass',
    stasisAllowed: true,
    tags: ['moving'],
  });
  physics.addCollider({
    id: 'ch1_amber_lock',
    x: 0,
    y: 2.0,
    z: -17.5,
    w: 2.2,
    h: 2.2,
    d: 1.2,
    material: 'breakable',
    isBreakable: true,
  });

  // Side decorative oak platforms & pads
  physics.addTrigger({ id: 'ch1_pad_stitch', x: -5.5, y: 1.0, z: -6.5, w: 2.8, h: 1.5, d: 2.8, tags: ['pad', 'stitch'] });
  physics.addTrigger({ id: 'ch1_pad_spark', x: 5.5, y: 1.0, z: -6.5, w: 2.8, h: 1.5, d: 2.8, tags: ['pad', 'spark'] });

  // Zone 2: The Giant Gear Chasm
  physics.addCollider({ id: 'ch1_chasm_entry', x: 0, y: 0, z: -23, w: 16, h: 1.5, d: 8, material: 'oak' });
  physics.addCollider({ id: 'ch1_gear_tooth_a', x: -3.2, y: 2.5, z: -31, w: 4.0, h: 0.9, d: 3.2, material: 'brass', stasisAllowed: true });
  physics.addCollider({ id: 'ch1_gear_tooth_b', x: 3.2, y: 4.0, z: -31, w: 4.0, h: 0.9, d: 3.2, material: 'brass', stasisAllowed: true });
  physics.addCollider({
    id: 'ch1_spool_bridge',
    x: 0,
    y: 0.2,
    z: -31,
    w: 4.8,
    h: 0.8,
    d: 12.0,
    material: 'oak',
    active: false,
  });
  physics.addCollider({ id: 'ch1_far_ledge', x: 0, y: 0.2, z: -41, w: 16, h: 1.5, d: 10, material: 'oak' });

  // Checkpoints
  physics.addTrigger({ id: 'ch1_cp2', x: 0, y: 1.6, z: -22, w: 12, h: 2.5, d: 3, tags: ['checkpoint'] });
  physics.addTrigger({ id: 'ch1_cp3', x: 0, y: 1.6, z: -40, w: 12, h: 2.5, d: 3, tags: ['checkpoint'] });

  // Zone 3: Drawbridge & Clock Pendulum
  physics.addCollider({
    id: 'ch1_drawbridge',
    x: 0,
    y: 0.4,
    z: -51.5,
    w: 7.2,
    h: 0.9,
    d: 11.0,
    material: 'oak',
    stasisAllowed: true,
    active: false,
  });
  physics.addCollider({ id: 'ch1_winch_anvil', x: 5.5, y: 1.4, z: -45, w: 2.4, h: 1.1, d: 2.4, material: 'hazard' });
  physics.addCollider({ id: 'ch1_pendulum_plat', x: -3.0, y: 1.5, z: -61, w: 5.0, h: 1.0, d: 4.5, material: 'brass', stasisAllowed: true });
  physics.addCollider({ id: 'ch1_exit_deck', x: 0, y: 1.0, z: -69, w: 16, h: 1.5, d: 12, material: 'oak' });
  physics.addTrigger({ id: 'ch1_portal', x: 0, y: 2.8, z: -72, w: 5.5, h: 4.0, d: 3.5, tags: ['portal'] });

  const state = {
    chapterId: 'ch1',
    time: 0,
    completed: false,
    checkpointZone: 1,
    objective: 'Zone 1: Step on both Brass Pads, freeze the Steam Gate, and smash the Amber Lock.',
    dialogueQueue: ['ch1_intro'],
    dialogueSeen: new Set(),
    stats: { revives: 0, stasisUses: 0, slams: 0 },
    mechanics: {
      stasisId: null,
      stasisTimer: 0,
      gateOpen: false,
      gateY: 3.0,
      amberLockBroken: false,
      padsSynced: false,
      gearAngle: 0,
      grappleHooks: [
        { id: 'hook_rim_1', x: -3.2, y: 5.8, z: -31 },
        { id: 'hook_rim_2', x: 3.2, y: 5.8, z: -31 },
        { id: 'hook_far', x: 0, y: 4.2, z: -38 },
      ],
      spoolBridgeExtended: false,
      drawbridgeAngle: 1, // 1 = lowered/closed, 0 = flat/raised
      drawbridgeHoldTimer: 0,
      drawbridgeRaised: false,
      pendulumX: -3.0,
      stitchOnPad: false,
      sparkOnPad: false,
    },
    spawns: {
      stitch: { x: -3.0, y: 1.0, z: 3.5 },
      spark: { x: 3.0, y: 1.0, z: 3.5 },
    },
    guidePos: { x: 0, y: 3.2, z: -4.5 },
    portalPos: { x: 0, y: 2.6, z: -72 },
    anvilPos: { x: 5.5, y: 2.0, z: -45 },
    farAnvilPos: { x: 0, y: 1.1, z: -39 },
    props: [
      { kind: 'wall_gear', x: -11, y: 6, z: -15, r: 5.5 },
      { kind: 'wall_gear', x: 11, y: 8, z: -31, r: 6.5 },
      { kind: 'wall_gear', x: -12, y: 7, z: -55, r: 5.2 },
      { kind: 'spool_tower', x: -8, y: 2.5, z: 6 },
      { kind: 'spool_tower', x: 8, y: 2.5, z: -42 },
    ],
  };

  return {
    state,
    update(dt, fx = () => {}) {
      state.time += dt;
      const m = state.mechanics;
      const stitch = physics.bodies.stitch;
      const spark = physics.bodies.spark;

      // Update stasis timer
      if (m.stasisId) {
        m.stasisTimer -= dt;
        if (m.stasisTimer <= 0) {
          m.stasisId = null;
          stitch.stasisTargetId = null;
        }
      }

      // Zone 1: Dual Pads + Oscillating Steam Gate
      m.stitchOnPad = physics.isInsideTrigger(stitch, 'ch1_pad_stitch');
      m.sparkOnPad = physics.isInsideTrigger(spark, 'ch1_pad_spark');
      if (m.stitchOnPad && m.sparkOnPad && !m.padsSynced) {
        m.padsSynced = true;
        fx({ kind: 'checkpoint', pos: { x: 0, y: 2, z: -9 }, text: 'Courtyard Pads Synchronized!' });
      }

      if (m.padsSynced && m.amberLockBroken) {
        m.gateOpen = true;
        m.gateY = Math.min(8.5, m.gateY + dt * 5.0);
      } else if (m.stasisId !== 'steamGate') {
        m.gateY = 2.6 + Math.abs(Math.sin(state.time * 1.15)) * 2.8;
      }
      physics.setColliderPos('ch1_steam_gate', 0, m.gateY, -14);

      // Zone 2: Giant spinning gear wheel carrying rim grapple hooks + moving teeth
      if (m.stasisId !== 'gearWheel') {
        m.gearAngle += dt * 0.95;
      }
      const r = 4.2;
      const h1x = Math.cos(m.gearAngle) * r;
      const h1y = 5.4 + Math.sin(m.gearAngle) * r * 0.8;
      const h2x = Math.cos(m.gearAngle + Math.PI) * r;
      const h2y = 5.4 + Math.sin(m.gearAngle + Math.PI) * r * 0.8;
      m.grappleHooks[0].x = h1x;
      m.grappleHooks[0].y = Math.max(2.6, h1y);
      m.grappleHooks[1].x = h2x;
      m.grappleHooks[1].y = Math.max(2.6, h2y);

      physics.setColliderPos('ch1_gear_tooth_a', Math.cos(m.gearAngle) * 4.4, 2.0 + Math.sin(m.gearAngle) * 1.4, -31);
      physics.setColliderPos('ch1_gear_tooth_b', Math.cos(m.gearAngle + Math.PI) * 4.4, 2.0 + Math.sin(m.gearAngle + Math.PI) * 1.4, -31);

      const bridge = physics.colliders.get('ch1_spool_bridge');
      if (bridge) bridge.active = m.spoolBridgeExtended;

      // Zone 3: Winch-raised drawbridge + pendulum platform
      if (m.drawbridgeHoldTimer > 0) {
        if (m.stasisId !== 'drawbridge') {
          m.drawbridgeHoldTimer -= dt;
        }
        m.drawbridgeRaised = true;
      } else if (m.stasisId !== 'drawbridge') {
        m.drawbridgeRaised = false;
      }
      const dbCol = physics.colliders.get('ch1_drawbridge');
      if (dbCol) {
        dbCol.active = m.drawbridgeRaised || m.stasisId === 'drawbridge';
        m.drawbridgeAngle = dbCol.active ? 0 : 1;
      }

      if (m.stasisId !== 'pendulumA') {
        m.pendulumX = Math.sin(state.time * 1.3) * 5.2;
      }
      physics.setColliderPos('ch1_pendulum_plat', m.pendulumX, 1.5, -61);

      // Checkpoints & zone objectives
      if ((physics.isInsideTrigger(stitch, 'ch1_cp2') || physics.isInsideTrigger(spark, 'ch1_cp2')) && state.checkpointZone < 2) {
        state.checkpointZone = 2;
        stitch.checkpoint = { x: -2.5, y: 1.0, z: -22 };
        spark.checkpoint = { x: 2.5, y: 1.0, z: -22 };
        state.dialogueQueue.push('ch1_gear');
        fx({ kind: 'checkpoint', pos: { x: 0, y: 2, z: -22 }, text: 'Checkpoint: Giant Gear Chasm' });
      }
      if ((physics.isInsideTrigger(stitch, 'ch1_cp3') || physics.isInsideTrigger(spark, 'ch1_cp3')) && state.checkpointZone < 3) {
        state.checkpointZone = 3;
        stitch.checkpoint = { x: -2.5, y: 1.2, z: -40 };
        spark.checkpoint = { x: 2.5, y: 1.2, z: -40 };
        state.dialogueQueue.push('ch1_drawbridge');
        fx({ kind: 'checkpoint', pos: { x: 0, y: 2, z: -40 }, text: 'Checkpoint: Pendulum Drawbridge' });
      }

      if (state.checkpointZone === 1) {
        state.objective = m.padsSynced && !m.amberLockBroken
          ? 'Zone 1: Spark smashes the Amber Lock with Primary!'
          : m.gateOpen
            ? 'Zone 1 Complete — Advance across the Courtyard to the Gear Chasm!'
            : 'Zone 1: Stand on both Brass Pads together, freeze the gate, and smash the Amber Lock.';
      } else if (state.checkpointZone === 2) {
        state.objective = m.spoolBridgeExtended
          ? 'Zone 2 Complete — Cross the Spool Bridge to the Drawbridge!'
          : 'Zone 2: Stitch freezes the Gear Wheel; Spark grapples across and slams the far Anvil!';
      } else {
        state.objective = dbCol && dbCol.active
          ? 'Zone 3: Cross the Drawbridge & Pendulum to enter the Story Portal together!'
          : 'Zone 3: Spark slams the Winch Anvil; Stitch freezes the Drawbridge in gold!';
      }

      // Guide hovers near active zone
      state.guidePos = state.checkpointZone === 1
        ? { x: -3, y: 3.3 + Math.sin(state.time * 2) * 0.3, z: -10 }
        : state.checkpointZone === 2
          ? { x: -5, y: 3.8 + Math.sin(state.time * 2) * 0.3, z: -26 }
          : { x: -5, y: 3.8 + Math.sin(state.time * 2) * 0.3, z: -48 };

      // Dual Exit Portal check (both heroes reach the portal)
      if (physics.isInsideTrigger(stitch, 'ch1_portal') && physics.isInsideTrigger(spark, 'ch1_portal')) {
        state.completed = true;
      }
    },
    getBotHint(botRole) {
      const m = state.mechanics;
      if (state.checkpointZone === 1) {
        if (!m.padsSynced) return botRole === 'stitch' ? { x: -5.5, z: -6.5, action: null } : { x: 5.5, z: -6.5, action: null };
        if (!m.amberLockBroken && botRole === 'spark') return { x: 0, z: -16.0, action: 'primary' };
        return { x: 0, z: -22, action: null };
      }
      if (state.checkpointZone === 2) {
        if (!m.spoolBridgeExtended) {
          return botRole === 'stitch'
            ? { x: -2.5, z: -23, action: 'primary' }
            : { x: 0, z: -39, action: 'secondary' };
        }
        return { x: 0, z: -40, action: null };
      }
      return { x: 0, z: -72, action: botRole === 'stitch' && !m.drawbridgeRaised ? 'primary' : null };
    },
  };
}

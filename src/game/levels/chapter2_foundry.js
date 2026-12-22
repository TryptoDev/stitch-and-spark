export function createChapter2(physics) {
  physics.clear();

  // Zone 1: Paired Hydraulic Sky-Lifts
  physics.addCollider({ id: 'ch2_start', x: 0, y: 0, z: 0, w: 18, h: 1.5, d: 16, material: 'foundry' });
  physics.addCollider({ id: 'ch2_lift_a', x: -5.0, y: 0.4, z: -11.5, w: 4.5, h: 0.9, d: 4.5, material: 'brass' });
  physics.addCollider({ id: 'ch2_lift_b', x: 5.0, y: 0.4, z: -11.5, w: 4.5, h: 0.9, d: 4.5, material: 'ceramic' });
  physics.addCollider({ id: 'ch2_upper_catwalk', x: 5.0, y: 5.0, z: -22, w: 9.0, h: 1.1, d: 14.0, material: 'ceramic' });
  physics.addCollider({ id: 'ch2_lower_west', x: -5.0, y: 0.0, z: -22, w: 9.0, h: 1.1, d: 14.0, material: 'foundry' });

  // Magnetic Rail Ferry connecting west & east sky lanes
  physics.addCollider({ id: 'ch2_mag_ferry', x: 0, y: 1.0, z: -24, w: 5.2, h: 0.8, d: 5.2, material: 'ceramic' });

  // Zone 2: Laser Bulkhead & Low Maintenance Vent (requires Tiny Stitch!)
  physics.addCollider({ id: 'ch2_mid_deck', x: 0, y: 0.8, z: -34, w: 18, h: 1.4, d: 10, material: 'foundry' });
  physics.addCollider({
    id: 'ch2_laser_wall',
    x: 2.0,
    y: 3.4,
    z: -38.5,
    w: 11.5,
    h: 4.4,
    d: 0.8,
    material: 'laser',
  });
  // Vent archway: low ceiling forces Stitch to shrink Tiny to pass under!
  physics.addCollider({ id: 'ch2_vent_roof', x: -6.2, y: 2.6, z: -38.5, w: 4.6, h: 2.2, d: 2.4, material: 'ceramic' });
  physics.addCollider({ id: 'ch2_vent_floor', x: -6.2, y: 0.8, z: -38.5, w: 5.0, h: 1.4, d: 5.5, material: 'foundry' });
  physics.addCollider({ id: 'ch2_post_vent', x: 0, y: 0.8, z: -45, w: 18, h: 1.4, d: 10, material: 'foundry' });
  physics.addTrigger({ id: 'ch2_vent_breaker', x: -6.2, y: 1.8, z: -43, w: 3.4, h: 2.2, d: 3.4, tags: ['breaker'] });

  // Zone 3: Sky-Gap Magnetic Slingshot + Cracked Glass Barrier + Master Ramp
  physics.addCollider({ id: 'ch2_tower_top', x: 0, y: 6.2, z: -62, w: 16, h: 1.4, d: 12, material: 'ceramic' });
  physics.addCollider({
    id: 'ch2_glass_wall',
    x: 0,
    y: 8.6,
    z: -60.5,
    w: 7.0,
    h: 3.8,
    d: 0.9,
    material: 'glass',
    isBreakable: true,
  });
  physics.addCollider({
    id: 'ch2_master_ramp',
    x: 0,
    y: 3.5,
    z: -53.5,
    w: 6.5,
    h: 0.9,
    d: 10.5,
    material: 'brass',
    active: false,
  });
  physics.addTrigger({ id: 'ch2_giant_pad', x: 0, y: 7.3, z: -62, w: 3.8, h: 2.0, d: 3.8, tags: ['giant'] });
  physics.addTrigger({ id: 'ch2_cp2', x: 0, y: 2.2, z: -33, w: 14, h: 3, d: 3, tags: ['checkpoint'] });
  physics.addTrigger({ id: 'ch2_cp3', x: 0, y: 2.2, z: -45, w: 14, h: 3, d: 3, tags: ['checkpoint'] });
  physics.addTrigger({ id: 'ch2_portal', x: 0, y: 8.0, z: -66.5, w: 5.5, h: 4.0, d: 3.5, tags: ['portal'] });

  const state = {
    chapterId: 'ch2',
    time: 0,
    completed: false,
    checkpointZone: 1,
    objective: 'Zone 1: Stitch shifts Giant on Lift A to raise Lift B for Spark, then Spark pulls the Magnetic Ferry!',
    dialogueQueue: ['ch2_intro'],
    dialogueSeen: new Set(),
    stats: { revives: 0 },
    mechanics: {
      liftAY: 0.4,
      liftBY: 0.4,
      ferryX: 0,
      ferryY: 1.0,
      ferryZ: -24,
      ferryGoal: 0,
      laserOff: false,
      glassBroken: false,
      masterRampDown: false,
      slingshotCount: 0,
    },
    spawns: {
      stitch: { x: -3.2, y: 1.1, z: 3.0 },
      spark: { x: 3.2, y: 1.1, z: 3.0 },
    },
    guidePos: { x: 0, y: 3.4, z: -5.5 },
    portalPos: { x: 0, y: 8.0, z: -66.5 },
    breakerPos: { x: -6.2, y: 1.8, z: -43 },
    giantButtonPos: { x: 0, y: 7.0, z: -62 },
    props: [
      { kind: 'foundry_ring', x: 0, y: 7.5, z: -18, r: 9.0 },
      { kind: 'foundry_ring', x: 0, y: 9.5, z: -48, r: 10.5 },
      { kind: 'mag_rail', x: 0, y: 0.9, z: -24, w: 16 },
    ],
  };

  return {
    state,
    update(dt, fx = () => {}) {
      state.time += dt;
      const m = state.mechanics;
      const stitch = physics.bodies.stitch;
      const spark = physics.bodies.spark;

      // Zone 1: Paired hydraulic seesaw lifts driven by character mass (Giant Stitch = 3.2x mass!)
      const onA_S = stitch.grounded && stitch.groundId === 'ch2_lift_a';
      const onA_K = spark.grounded && spark.groundId === 'ch2_lift_a';
      const onB_S = stitch.grounded && stitch.groundId === 'ch2_lift_b';
      const onB_K = spark.grounded && spark.groundId === 'ch2_lift_b';

      const massA = (onA_S ? physics.getBodyMetrics(stitch).mass : 0) + (onA_K ? physics.getBodyMetrics(spark).mass : 0);
      const massB = (onB_S ? physics.getBodyMetrics(stitch).mass : 0) + (onB_K ? physics.getBodyMetrics(spark).mass : 0);

      let targetA = 0.4;
      let targetB = 0.4;
      if (massA > massB + 0.5) {
        targetA = 0.1;
        targetB = 5.2;
      } else if (massB > massA + 0.5) {
        targetA = 5.2;
        targetB = 0.1;
      }
      m.liftAY += (targetA - m.liftAY) * Math.min(1, dt * 3.5);
      m.liftBY += (targetB - m.liftBY) * Math.min(1, dt * 3.5);
      physics.setColliderPos('ch2_lift_a', -5.0, m.liftAY, -11.5);
      physics.setColliderPos('ch2_lift_b', 5.0, m.liftBY, -11.5);

      // Magnetic rail ferry (moves between west lower lane and east upper catwalk)
      const targetFerryX = m.ferryGoal === 0 ? -4.2 : 4.2;
      const targetFerryY = m.ferryGoal === 0 ? 0.6 : 4.9;
      m.ferryX += (targetFerryX - m.ferryX) * Math.min(1, dt * 2.8);
      m.ferryY += (targetFerryY - m.ferryY) * Math.min(1, dt * 2.8);
      physics.setColliderPos('ch2_mag_ferry', m.ferryX, m.ferryY, m.ferryZ);

      // Zone 2: Vent breaker disables laser wall
      if ((physics.isInsideTrigger(stitch, 'ch2_vent_breaker') || physics.isInsideTrigger(spark, 'ch2_vent_breaker')) && !m.laserOff) {
        m.laserOff = true;
        const laser = physics.colliders.get('ch2_laser_wall');
        if (laser) laser.active = false;
        fx({ kind: 'checkpoint', pos: state.breakerPos, text: 'Laser Bulkhead Disabled!' });
      }

      // Zone 3: Giant Stitch standing on tower pad drops the master ramp
      if (physics.isInsideTrigger(stitch, 'ch2_giant_pad') && stitch.scaleMode === 'giant' && !m.masterRampDown) {
        m.masterRampDown = true;
        fx({ kind: 'bridge_extend', pos: { x: 0, y: 3.5, z: -53.5 } });
      }
      const ramp = physics.colliders.get('ch2_master_ramp');
      if (ramp) ramp.active = m.masterRampDown;

      // Checkpoints
      if ((physics.isInsideTrigger(stitch, 'ch2_cp2') || physics.isInsideTrigger(spark, 'ch2_cp2')) && state.checkpointZone < 2) {
        state.checkpointZone = 2;
        stitch.checkpoint = { x: -3.2, y: 2.0, z: -33 };
        spark.checkpoint = { x: 3.2, y: 2.0, z: -33 };
        state.dialogueQueue.push('ch2_vent');
        fx({ kind: 'checkpoint', pos: { x: 0, y: 2.4, z: -33 }, text: 'Checkpoint: Laser Bulkhead Vent' });
      }
      if ((physics.isInsideTrigger(stitch, 'ch2_cp3') || physics.isInsideTrigger(spark, 'ch2_cp3')) && state.checkpointZone < 3) {
        state.checkpointZone = 3;
        stitch.checkpoint = { x: -2.2, y: 2.0, z: -45 };
        spark.checkpoint = { x: 2.2, y: 2.0, z: -45 };
        state.dialogueQueue.push('ch2_slingshot');
        fx({ kind: 'checkpoint', pos: { x: 0, y: 2.4, z: -45 }, text: 'Checkpoint: Sky-Gap Slingshot' });
      }

      if (state.checkpointZone === 1) {
        state.objective = 'Zone 1: Giant Stitch weighs down Lift A to boost Spark up; Spark moves the Magnetic Ferry!';
      } else if (state.checkpointZone === 2) {
        state.objective = m.laserOff
          ? 'Zone 2 Complete — Advance to the Sky-Gap Slingshot!'
          : 'Zone 2: Stitch shrinks Tiny to crawl under the west Vent Shaft and disable the Laser Bulkhead.';
      } else {
        state.objective = m.masterRampDown
          ? 'Zone 3 Complete — Both heroes sprint into the Resonance Portal!'
          : 'Zone 3: Spark slingshots Tiny Stitch to the tower; Stitch grows Giant to drop the Master Ramp!';
      }

      state.guidePos = state.checkpointZone === 1
        ? { x: 0, y: 3.4 + Math.sin(state.time * 2) * 0.25, z: -12 }
        : state.checkpointZone === 2
          ? { x: -6.2, y: 4.5 + Math.sin(state.time * 2) * 0.25, z: -35 }
          : { x: 3.8, y: 3.6 + Math.sin(state.time * 2) * 0.25, z: -49 };

      if (physics.isInsideTrigger(stitch, 'ch2_portal') && physics.isInsideTrigger(spark, 'ch2_portal')) {
        state.completed = true;
      }
    },
    getBotHint(botRole) {
      const m = state.mechanics;
      if (state.checkpointZone === 1) {
        return botRole === 'stitch'
          ? { x: -5.0, z: -11.5, action: 'primary' }
          : { x: 5.0, z: -11.5, action: null };
      }
      if (state.checkpointZone === 2 && !m.laserOff) {
        return botRole === 'stitch' ? { x: -6.2, z: -43, action: 'secondary' } : { x: 0, z: -34, action: null };
      }
      return { x: 0, z: -66.5, action: null };
    },
  };
}

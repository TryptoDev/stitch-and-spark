export const ABILITY_RULES = {
  ch1: {
    stitch: { primary: 'stasis', secondary: 'release_stasis', label: 'Chrono-Thread Beam' },
    spark: { primary: 'grapple_or_smash', secondary: 'anvil_slam', label: 'Kinetic Grapple & Hammer' },
  },
  ch2: {
    stitch: { primary: 'toggle_giant', secondary: 'toggle_tiny', label: 'Size-Shift Core' },
    spark: { primary: 'polarity_pull', secondary: 'polarity_push_or_slingshot', label: 'Polarity Pulse Cannon' },
  },
  ch3: {
    stitch: { primary: 'phase_lock', secondary: 'core_beam', label: 'Phase-Lock Tether' },
    spark: { primary: 'breaker_bolt', secondary: 'core_beam', label: 'Breaker Grapple-Lance' },
  },
};

export function findNearest(list, origin, maxDist, predicate = () => true) {
  let best = null;
  let bestDist = maxDist;
  for (const item of list) {
    if (!predicate(item)) continue;
    const d = Math.hypot(item.x - origin.x, item.y - origin.y, item.z - origin.z);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

export function processAbilities(levelState, physics, inputs, fxCallback = () => {}) {
  const ch = levelState.chapterId;
  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const inStitch = inputs.stitch || {};
  const inSpark = inputs.spark || {};

  // Shared partner revive interaction (tap/hold Interact near downed partner)
  for (const [helper, downedRole, helperIn] of [
    [stitch, 'spark', inStitch],
    [spark, 'stitch', inSpark],
  ]) {
    const downed = physics.bodies[downedRole];
    if (!helper.downed && downed.downed) {
      const dist = Math.hypot(helper.x - downed.x, helper.y - downed.y, helper.z - downed.z);
      if (dist <= 3.6 && (helperIn.interactHeld || helperIn.interactJustPressed)) {
        downed.reviveProgress = Math.min(1, downed.reviveProgress + 0.05);
        if (downed.reviveProgress >= 1) {
          physics.reviveBody(downedRole, true);
          levelState.stats.revives = (levelState.stats.revives || 0) + 1;
          fxCallback({ kind: 'revive', pos: { x: downed.x, y: downed.y + 1, z: downed.z } });
        }
      }
    }
  }

  // Ping markers (helps coordinate timing & commands AI partner in Solo Practice)
  if (inStitch.pingJustPressed) {
    fxCallback({ kind: 'ping', role: 'stitch', pos: { x: stitch.x, y: stitch.y + 1.4, z: stitch.z } });
  }
  if (inSpark.pingJustPressed) {
    fxCallback({ kind: 'ping', role: 'spark', pos: { x: spark.x, y: spark.y + 1.4, z: spark.z } });
  }

  // Chapter-specific asymmetric powers
  if (ch === 'ch1') {
    handleChapter1Abilities(levelState, physics, inStitch, inSpark, fxCallback);
  } else if (ch === 'ch2') {
    handleChapter2Abilities(levelState, physics, inStitch, inSpark, fxCallback);
  } else if (ch === 'ch3') {
    handleChapter3Abilities(levelState, physics, inStitch, inSpark, fxCallback);
  }
}

function handleChapter1Abilities(state, physics, inStitch, inSpark, fx) {
  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const m = state.mechanics;

  // Stitch: Chrono-Thread Beam (Primary freezes nearest stasis target; Secondary releases)
  if (!stitch.downed && inStitch.primaryJustPressed) {
    const candidates = [
      { id: 'steamGate', x: 0, y: 2.2, z: -14, label: 'Steam Gate' },
      { id: 'gearWheel', x: 0, y: 5.5, z: -31, label: 'Giant Gear Wheel' },
      { id: 'drawbridge', x: 0, y: 1.5, z: -53, label: 'Counterweight Drawbridge' },
      { id: 'pendulumA', x: -3, y: 4.5, z: -61, label: 'Clock Pendulum' },
    ];
    const target = findNearest(candidates, { x: stitch.x, y: stitch.y + 1, z: stitch.z }, 24);
    if (target) {
      m.stasisId = target.id;
      m.stasisTimer = 7.5;
      stitch.stasisTargetId = target.id;
      fx({ kind: 'stasis_lock', from: stitch, to: target, label: target.label });
    }
  }
  if (!stitch.downed && inStitch.secondaryJustPressed && m.stasisId) {
    fx({ kind: 'stasis_release', id: m.stasisId });
    m.stasisId = null;
    m.stasisTimer = 0;
    stitch.stasisTargetId = null;
  }

  // Spark: Primary Grapple to cyan hook OR Smash nearby brittle amber lock
  if (!spark.downed && inSpark.primaryJustPressed) {
    const amberLock = physics.colliders.get('ch1_amber_lock');
    const distToLock = amberLock && amberLock.active
      ? Math.hypot(spark.x - amberLock.x, spark.y - amberLock.y, spark.z - amberLock.z)
      : Infinity;

    if (distToLock < 5.5) {
      amberLock.active = false;
      m.amberLockBroken = true;
      fx({ kind: 'smash', pos: { x: amberLock.x, y: amberLock.y, z: amberLock.z } });
    } else {
      const hooks = m.grappleHooks || [];
      const hook = findNearest(hooks, { x: spark.x, y: spark.y + 1, z: spark.z }, 20);
      if (hook) {
        spark.grappleTarget = { x: hook.x, y: hook.y + 0.5, z: hook.z };
        spark.grappleTimer = 0.85;
        fx({ kind: 'grapple', from: spark, to: hook });
      }
    }
  }

  // Spark: Secondary Anvil Ground Slam
  if (!spark.downed && inSpark.secondaryJustPressed) {
    if (!spark.grounded) {
      spark.slamming = true;
      spark.vy = -22;
    } else {
      triggerSparkSlamImpact(state, physics, spark, fx);
    }
  }
  if (spark.events.includes('slam_impact')) {
    triggerSparkSlamImpact(state, physics, spark, fx);
  }
}

function triggerSparkSlamImpact(state, physics, spark, fx) {
  const m = state.mechanics;
  fx({ kind: 'hammer_slam', pos: { x: spark.x, y: spark.y, z: spark.z } });

  const lock = physics.colliders.get('ch1_amber_lock');
  if (lock && lock.active && Math.hypot(spark.x - lock.x, spark.z - lock.z) < 5.5) {
    lock.active = false;
    m.amberLockBroken = true;
    fx({ kind: 'smash', pos: { x: lock.x, y: lock.y, z: lock.z } });
  }

  // Far anvil switch extends the Spool Bridge for Stitch
  if (Math.hypot(spark.x - 0, spark.z - (-39)) < 4.5 && !m.spoolBridgeExtended) {
    m.spoolBridgeExtended = true;
    fx({ kind: 'bridge_extend', pos: { x: 0, y: 1.5, z: -31 } });
  }

  // Drawbridge winch crank raises the counterweight bridge
  if (Math.hypot(spark.x - 5.5, spark.z - (-45)) < 4.8) {
    m.drawbridgeAngle = 0; // Raised flat
    m.drawbridgeHoldTimer = 2.6;
    fx({ kind: 'winch_raise', pos: { x: 0, y: 1.5, z: -53 } });
  }
}

function handleChapter2Abilities(state, physics, inStitch, inSpark, fx) {
  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const m = state.mechanics;

  // Stitch: Size-Shift Core
  if (!stitch.downed && inStitch.primaryJustPressed) {
    const target = stitch.scaleMode === 'giant' ? 'normal' : 'giant';
    if (physics.setBodyScale(stitch, target)) {
      fx({ kind: target === 'giant' ? 'size_giant' : 'size_normal', pos: stitch });
      if (target === 'giant') {
        const glass = physics.colliders.get('ch2_glass_wall');
        if (glass && glass.active && Math.hypot(stitch.x - glass.x, stitch.z - glass.z) < 4.8) {
          glass.active = false;
          m.glassBroken = true;
          fx({ kind: 'smash', pos: glass, color: '#67D3FF' });
        }
        // Master tower giant button
        if (Math.hypot(stitch.x - 0, stitch.z - (-62)) < 5.0 && !m.masterRampDown) {
          m.masterRampDown = true;
          fx({ kind: 'bridge_extend', pos: { x: 0, y: 2.5, z: -51 } });
        }
      }
    }
  }
  if (!stitch.downed && inStitch.secondaryJustPressed) {
    const target = stitch.scaleMode === 'tiny' ? 'normal' : 'tiny';
    if (physics.setBodyScale(stitch, target)) {
      fx({ kind: target === 'tiny' ? 'size_tiny' : 'size_normal', pos: stitch });
    }
  }

  // Spark: Polarity Pulse Cannon (Pull = Primary, Push / Slingshot = Secondary)
  if (!spark.downed && inSpark.primaryJustPressed) {
    m.ferryTargetX = Math.max(-9, Math.min(9, spark.x));
    m.ferryTargetZ = Math.max(-36, Math.min(-18, spark.z - 2.5));
    m.ferryGoal = 0; // Pull toward lower/west rail stop
    fx({ kind: 'magnet_pull', from: spark, to: { x: m.ferryX, y: 2.2, z: m.ferryZ } });
  }
  if (!spark.downed && inSpark.secondaryJustPressed) {
    // Check Co-op Magnetic Slingshot if Stitch is close in front of Spark
    const distPartner = Math.hypot(stitch.x - spark.x, stitch.y - spark.y, stitch.z - spark.z);
    if (distPartner < 7.5 && (stitch.scaleMode === 'tiny' || stitch.scaleMode === 'normal')) {
      stitch.vy = stitch.scaleMode === 'tiny' ? 19.5 : 15.0;
      stitch.vz = -16.5;
      stitch.grounded = false;
      stitch.doubleJumpAvailable = true;
      m.slingshotCount = (m.slingshotCount || 0) + 1;
      fx({ kind: 'slingshot', from: spark, to: stitch });
    } else {
      m.ferryGoal = 1; // Repel toward east/upper rail stop
      fx({ kind: 'magnet_push', from: spark, to: { x: m.ferryX, y: 2.2, z: m.ferryZ } });
    }
  }
}

function handleChapter3Abilities(state, physics, inStitch, inSpark, fx) {
  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const boss = state.boss;
  if (!boss || boss.defeated) return;

  // Phase 3 Dual Core Tug-of-War Overload when Boss is in final beam vulnerability
  boss.stitchChanneling = !stitch.downed && inStitch.secondaryHeld && boss.phase === 3 && boss.coreExposed;
  boss.sparkChanneling = !spark.downed && inSpark.secondaryHeld && boss.phase === 3 && boss.coreExposed;

  // Stitch: Phase-Lock Tether (freezes incoming Volatility Orbs OR locks Boss Shield open!)
  if (!stitch.downed && inStitch.primaryJustPressed) {
    const orb = findNearest(boss.orbs, { x: stitch.x, y: stitch.y + 1, z: stitch.z }, 28, (o) => !o.frozen && !o.reflected);
    if (orb) {
      orb.frozen = true;
      orb.freezeTimer = 6.5;
      fx({ kind: 'stasis_lock', from: stitch, to: orb, label: 'Volatility Orb' });
    } else {
      boss.shieldLocked = true;
      boss.shieldLockTimer = 5.5;
      boss.coreExposed = true;
      fx({ kind: 'stasis_lock', from: stitch, to: { x: boss.x, y: boss.y, z: boss.z }, label: 'Boss Armor Ring' });
    }
  }

  // Spark: Breaker Grapple-Lance (reflects frozen Volatility Orb OR hits exposed Boss core!)
  if (!spark.downed && inSpark.primaryJustPressed) {
    const frozenOrb = findNearest(boss.orbs, { x: spark.x, y: spark.y + 1, z: spark.z }, 32, (o) => o.frozen && !o.reflected);
    if (frozenOrb) {
      frozenOrb.frozen = false;
      frozenOrb.reflected = true;
      fx({ kind: 'orb_reflect', from: spark, to: frozenOrb });
    } else if (boss.coreExposed || boss.shieldLocked) {
      fx({ kind: 'breaker_bolt', from: spark, to: { x: boss.x, y: boss.y, z: boss.z } });
      if (state.applyBossDamage) {
        state.applyBossDamage(boss.phase === 2 ? 12 : 14);
      }
    } else {
      fx({ kind: 'spark_ping_shield', from: spark, to: { x: boss.x, y: boss.y, z: boss.z } });
    }
  }
}

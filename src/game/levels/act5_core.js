import { PuzzleWorldBuilder } from '../puzzle_engine.js';

export function createAct5Ch9(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Zone 1: Threshold of Collision — Spinning Wheel & Breakable Seal (z: 8 -> -21, top y = 0.8)
  b.addDeck('ch9_z1_deck', 0, 0, 0, 20, 1.6, 16, 'core');
  b.addSpinningWheel('ch9_wheel_1', 0, 1.6, -14.5, 4.8, 1.05, true, 'brass');
  b.addMovingFerry('ch9_z1_ferry', -8.8, 0.2, -10.2, -8.8, 0.2, -19.0, 4.6, 4.6, 'oscillate', 0.85, 'ceramic');

  // Zone 2: Pendulum Gauntlet & Grapple-Swing Arcs (z: -21 -> -71)
  b.addDeck('ch9_z2_deck', 0, 0, -28, 18, 1.6, 14, 'foundry');
  b.addBreakableSeal('ch9_seal_1', 0, 2.2, -23.0, 3.2, 2.8, 1.2, 'spark_hammer', 'breakable');
  b.addCheckpoint(
    'ch9_cp2',
    2,
    0,
    0.8,
    -26.2,
    16,
    'Zone 2: Freeze pendulums or chain Spark’s Grapple-Swings across the Loom Chasm!',
    ['ch9_z2_pendulum']
  );

  b.addPendulum('ch9_pend_1', 0, 0.5, -40.0, 6.2, 1.32, 'brass');
  b.addCrumblingTile('ch9_z2_crumb', 0, 0.85, -46.0, 5.2, 4.6, 0.85, 2.9, 'hazard');
  b.addPendulum('ch9_pend_2', 0, 1.15, -52.0, 6.6, 1.48, 'ceramic');
  b.addGrappleHook('ch9_hook_1', 0, 8.6, -40.0, true);
  b.addGrappleHook('ch9_hook_2', 0, 9.2, -46.0, true);
  b.addGrappleHook('ch9_hook_3', 0, 9.6, -52.0, true);

  b.addDeck('ch9_z2_end', 0, 0.8, -64, 18, 1.6, 14, 'core');

  // Zone 3: Gravity Spire Climb & Counterweight Cubes (z: -71 -> -107)
  b.addCheckpoint(
    'ch9_cp3',
    3,
    0,
    1.6,
    -60.2,
    16,
    'Zone 3: Ride twin Gravity Wells up to the Counterweight Deck — grab the west memory alcove!',
    ['ch9_z3_wells']
  );
  b.addDeck('ch9_mem17_deck', -14.6, 1.6, -65.0, 7.0, 1.6, 7.0, 'brass');
  b.addMemoryShrine('mem_17', -14.6, 2.4, -65.0);

  b.addGravityWell('ch9_well_1', -5.0, 1.6, -75.0, 3.6, 12.2, 54, true);
  b.addGravityWell('ch9_well_2', 5.0, 1.6, -75.0, 3.6, 12.2, 54, true);

  b.addDeck('ch9_z3_high', 0, 11.0, -87, 20, 1.6, 16, 'oak');
  b.addRigidCube('ch9_cube_1', -5.0, 12.7, -84.0, 1.6, 'brass', true);
  b.addRigidCube('ch9_cube_2', 5.0, 12.7, -84.0, 1.6, 'ceramic', true);
  b.addDualSyncPads('ch9_z3_sync', [
    { x: -5.5, y: 12.6, z: -91.0, role: 'stitch' },
    { x: 5.5, y: 12.6, z: -91.0, role: 'spark' },
  ], 'ch9_gate_spire1', 3.4);

  b.addDeck('ch9_z3_bridge', 0, 11.0, -101, 12, 1.6, 12, 'brass');
  b.addGate('ch9_gate_spire1', 0, 14.4, -101, 11.4, 5.2, 1.2, 'brass', 6.5);

  // Zone 4: Crumbling Sky-Tile Sprint & Dual-Hook Wheel (z: -107 -> -148)
  b.addDeck('ch9_z4_entry', 0, 11.0, -113, 16, 1.6, 12, 'core');
  b.addCheckpoint(
    'ch9_cp4',
    4,
    0,
    11.8,
    -110.0,
    14,
    'Zone 4: Sprint across crumbling sky-tiles and freeze or swing over the Loom Wheel!',
    ['ch9_z4_sprint']
  );

  b.addCrumblingTile('ch9_crumb_1', -3.6, 11.45, -122.8, 4.6, 4.4, 0.8, 2.8, 'hazard');
  b.addCrumblingTile('ch9_crumb_2', 3.6, 11.45, -127.8, 4.6, 4.4, 0.8, 2.8, 'hazard');
  b.addCrumblingTile('ch9_crumb_3', 0, 11.45, -132.8, 4.8, 4.4, 0.8, 2.8, 'hazard');

  b.addSpinningWheel('ch9_wheel_2', 0, 12.6, -141.5, 4.6, -1.18, true, 'foundry');
  b.addGrappleHook('ch9_hook_z4', 0, 19.6, -141.5, true);

  // Zone 5: Logic Relay Foundry, Winch Drawbridge & mem_18 (z: -148 -> -178)
  b.addDeck('ch9_z5_deck', 0, 11.0, -157, 22, 1.6, 18, 'foundry');
  b.addCheckpoint(
    'ch9_cp5',
    5,
    0,
    11.8,
    -151.0,
    18,
    'Zone 5: Complete the 4-node Core Relay! Slam the east anvil to raise the memory bridge.',
    ['ch9_z5_relay']
  );

  b.addLogicRelayPuzzle('ch9_relay_1', [
    { x: -7.0, y: 12.6, z: -154.0, role: 'stitch' },
    { x: 7.0, y: 12.6, z: -154.0, role: 'spark' },
    { x: -7.0, y: 12.6, z: -161.5, role: 'stitch' },
    { x: 7.0, y: 12.6, z: -161.5, role: 'spark' },
  ], 'ch9_gate_relay', 5.8);

  b.addWinchDrawbridge(
    'ch9_winch_1',
    { x: 13.4, y: 11.35, z: -157.0, w: 4.4, h: 0.9, d: 4.2 },
    { x: 8.6, y: 12.7, z: -160.2 },
    4.5
  );
  b.addDeck('ch9_mem18_island', 19.3, 11.0, -157.0, 7.0, 1.6, 8.0, 'core');
  b.addMemoryShrine('mem_18', 19.3, 11.8, -157.0);

  b.addDeck('ch9_z5_bridge', 0, 11.0, -172, 12, 1.6, 12, 'brass');
  b.addGate('ch9_gate_relay', 0, 14.4, -172, 11.4, 5.2, 1.2, 'hazard', 6.5);

  // Zone 6: Core Horizon Sanctum & Final Ascent (z: -178 -> -214)
  b.addDeck('ch9_z6_entry', 0, 11.0, -184, 18, 1.6, 12, 'core');
  b.addCheckpoint(
    'ch9_cp6',
    6,
    0,
    11.8,
    -181.0,
    16,
    'Zone 6: Ascend the final Core Gravity Shaft to confront Archivist Prime!',
    ['ch9_z6_summit']
  );

  b.addGravityWell('ch9_well_final', 0, 11.8, -194.2, 3.8, 9.6, 55, true);
  b.addMovingFerry('ch9_final_ferry', -7.2, 11.4, -191.0, -7.2, 18.0, -198.0, 4.4, 4.4, 'oscillate', 0.85, 'ceramic');

  b.addDeck('ch9_exit_deck', 0, 18.2, -206, 20, 1.6, 16, 'core');
  b.addExitPortal(0, 19.0, -208.0);

  return b.buildLevel({
    chapterId: 'ch9',
    biome: 'core',
    kit: 'kit_core',
    spawns: {
      stitch: { x: -3.2, y: 1.8, z: 4.5 },
      spark: { x: 3.2, y: 1.8, z: 4.5 },
    },
    introObjective: 'Zone 1: Freeze the Brass Spire Wheel or swing across with Spark’s Grapple-Lance!',
    banter: ['ch9_intro'],
  });
}

export function createAct5Ch10(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Unified Core Finale Stage (splits in Phase 2 when ch10_bridge_mid disables!)
  b.addDeck('ch10_floor_left', -8.25, 0, 0, 12.5, 1.6, 28, 'oak');
  b.addDeck('ch10_floor_right', 8.25, 0, 0, 12.5, 1.6, 28, 'foundry');
  b.addDeck('ch10_bridge_mid', 0, 0, 0, 4.0, 1.6, 28, 'core');

  // Crumbling outer ledges (destabilize in Phase 3!)
  const outerLedges = [];
  for (const [id, x, z] of [
    ['ch10_ledge_l1', -16.8, -6.0],
    ['ch10_ledge_l2', -16.8, 6.0],
    ['ch10_ledge_r1', 16.8, -6.0],
    ['ch10_ledge_r2', 16.8, 6.0],
  ]) {
    b.addCrumblingTile(id, x, 0.45, z, 4.2, 8.0, 0.9, 3.6, 'hazard');
    outerLedges.push(b.crumbleTiles[b.crumbleTiles.length - 1]);
  }

  // Elevated side shrine balconies for mem_19 & mem_20
  b.addGravityWell('ch10_well_w', -16.8, 0.8, -12.8, 2.7, 5.6, 46, true);
  b.addDeck('ch10_balc_west', -23.0, 3.6, -12.5, 7.0, 1.4, 8.0, 'brass');
  b.addMemoryShrine('mem_19', -23.0, 4.3, -12.5);

  b.addGravityWell('ch10_well_e', 16.8, 0.8, -12.8, 2.7, 5.6, 46, true);
  b.addDeck('ch10_balc_east', 23.0, 3.6, -12.5, 7.0, 1.4, 8.0, 'ceramic');
  b.addMemoryShrine('mem_20', 23.0, 4.3, -12.5);

  // Synchronized Dual Overload Pads for Phase 2
  physics.addTrigger({ id: 'ch10_pad_left', x: -9.0, y: 1.6, z: 2.0, w: 3.6, h: 2.2, d: 3.6, tags: ['pad', 'stitch'] });
  physics.addTrigger({ id: 'ch10_pad_right', x: 9.0, y: 1.6, z: 2.0, w: 3.6, h: 2.2, d: 3.6, tags: ['pad', 'spark'] });

  // 4-Phase Grand Finale Boss: Archivist Prime
  const boss = {
    kind: 'archivist_prime',
    name: 'Archivist Prime',
    x: 0,
    y: 4.8,
    z: -10.5,
    hp: 100,
    maxHp: 100,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    coreExposeTimer: 0,
    shockwaveTimer: 3.2,
    doubleRingCooldown: 0,
    shockwaves: [],
    orbTimer: 2.6,
    orbs: [],
    meteors: [],
    meteorTimer: 3.4,
    ledgeShakeTimer: 4.5,
    leftPadLit: false,
    rightPadLit: false,
    padSyncTimer: 0,
    stitchChanneling: false,
    sparkChanneling: false,
    finalOverloadProgress: 0,
    damageFlash: 0,
    orbCounter: 0,
    onDamage(amount) {
      if (boss.defeated) return;
      boss.hp = Math.max(0, boss.hp - amount);
      boss.damageFlash = 0.28;

      if (boss.phase === 1 && boss.hp <= 72) {
        boss.phase = 2;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
      } else if (boss.phase === 2 && boss.hp <= 46) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        boss.meteorTimer = 1.4;
      } else if (boss.phase === 3 && boss.hp <= 14) {
        boss.phase = 4;
        boss.hp = Math.max(1, boss.hp);
        boss.coreExposed = true;
        boss.shieldLocked = true;
        boss.shieldLockTimer = 999;
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        for (const l of outerLedges) {
          l.state = 'solid';
          l.col.active = true;
          l.timer = 0;
        }
      } else if (boss.phase === 4) {
        boss.hp = Math.max(1, boss.hp);
      }
    },
    onSlam(body) {
      if (boss.defeated || boss.phase >= 4) return;
      const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
      if (dist < 10.5) {
        boss.coreExposed = true;
        boss.coreExposeTimer = Math.max(boss.coreExposeTimer, 4.0);
        boss.onDamage(10 * (physics.modifiers?.bossDamageMult || 1.0));
      }
    },
  };

  b.setBoss(
    boss,
    (dt, state, phys, fx) => {
      if (boss.defeated) return;
      const stitch = phys.bodies.stitch;
      const spark = phys.bodies.spark;
      const speedMult = state.overclockMult || 1.0;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);

      // Simultaneous wipe recovery
      if (stitch.downed && spark.downed) {
        phys.reviveBody('stitch', true);
        phys.reviveBody('spark', true);
        phys.respawnBodyAtCheckpoint('stitch');
        phys.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'phase_reset', text: 'Both Pods Fractured — Retrying Revision Zero!' });
        return;
      }

      // Shield rotation & Phase-Lock
      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0 && boss.phase < 4) {
          boss.shieldLocked = false;
          if (boss.coreExposeTimer <= 0) boss.coreExposed = false;
        }
      } else {
        boss.shieldAngle += dt * speedMult * (boss.phase === 1 ? 1.15 : boss.phase === 2 ? 1.5 : 2.05);
      }

      if (boss.coreExposeTimer > 0) {
        boss.coreExposeTimer -= dt;
        boss.coreExposed = true;
        if (boss.coreExposeTimer <= 0 && !boss.shieldLocked && boss.phase < 4) {
          boss.coreExposed = false;
        }
      }

      // Phase 2 Island Split: ch10_bridge_mid disables!
      const midBridge = phys.colliders.get('ch10_bridge_mid');
      if (midBridge) midBridge.active = boss.phase !== 2;

      // Phase 2 Synchronized Overload Pads
      if (boss.phase === 2) {
        boss.leftPadLit = phys.isInsideTrigger(stitch, 'ch10_pad_left') || phys.isInsideTrigger(spark, 'ch10_pad_left');
        boss.rightPadLit = phys.isInsideTrigger(stitch, 'ch10_pad_right') || phys.isInsideTrigger(spark, 'ch10_pad_right');
        if (boss.leftPadLit && boss.rightPadLit) {
          boss.padSyncTimer += dt;
          if (boss.padSyncTimer >= 0.45 && !boss.coreExposed) {
            boss.coreExposed = true;
            boss.coreExposeTimer = 6.5;
            boss.padSyncTimer = 0;
            fx({ kind: 'boss_exposed', text: 'Dual Overload Pads Synced — Core Exposed!' });
          }
        } else {
          boss.padSyncTimer = Math.max(0, boss.padSyncTimer - dt);
        }
      } else {
        boss.leftPadLit = false;
        boss.rightPadLit = false;
      }

      // Jumpable Shockwaves (double rings in Phase 3!)
      if (boss.phase < 4) {
        boss.shockwaveTimer -= dt * speedMult;
        if (boss.shockwaveTimer <= 0) {
          boss.shockwaves.push({ r: 2.0, maxR: 28, y: 1.0, hitStitch: false, hitSpark: false });
          boss.shockwaveTimer = boss.phase === 1 ? 3.8 : boss.phase === 2 ? 3.2 : 2.9;
          if (boss.phase === 3) boss.doubleRingCooldown = 0.48;
          fx({ kind: 'boss_laser', pos: { x: boss.x, y: 1.2, z: boss.z } });
        }
        if (boss.doubleRingCooldown > 0) {
          boss.doubleRingCooldown -= dt * speedMult;
          if (boss.doubleRingCooldown <= 0) {
            boss.shockwaves.push({ r: 2.0, maxR: 28, y: 1.0, hitStitch: false, hitSpark: false });
          }
        }
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * speedMult * (boss.phase === 3 ? 10.8 : 8.2);
        for (const [role, body, key] of [['stitch', stitch, 'hitStitch'], ['spark', spark, 'hitSpark']]) {
          if (sw[key] || body.downed) continue;
          const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
          if (Math.abs(dist - sw.r) < 0.85 && body.y < 1.85) {
            sw[key] = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
      }
      boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

      // Phase 2 & 3 Volatility Orbs (freeze & reflect back!)
      if (boss.phase === 2 || boss.phase === 3) {
        boss.orbTimer -= dt * speedMult;
        if (boss.orbTimer <= 0 && boss.orbs.length < 3) {
          const target = boss.orbCounter % 2 === 0 ? stitch : spark;
          const dx = target.x - boss.x;
          const dz = target.z - boss.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          boss.orbs.push({
            id: `arch_orb_${++boss.orbCounter}`,
            x: boss.x,
            y: 2.6,
            z: boss.z + 2.2,
            vx: (dx / len) * 6.8,
            vy: 0,
            vz: (dz / len) * 6.8,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
          boss.orbTimer = boss.phase === 3 ? 2.4 : 3.0;
        }
      }
      for (const orb of boss.orbs) {
        if (orb.frozen) {
          orb.freezeTimer -= dt;
          if (orb.freezeTimer <= 0) orb.frozen = false;
          continue;
        }
        if (orb.reflected) {
          const dx = boss.x - orb.x;
          const dy = boss.y - orb.y;
          const dz = boss.z - orb.z;
          const len = Math.max(0.1, Math.hypot(dx, dy, dz));
          orb.x += (dx / len) * 24 * dt;
          orb.y += (dy / len) * 24 * dt;
          orb.z += (dz / len) * 24 * dt;
          if (len < 2.7) {
            orb.done = true;
            boss.onDamage(15 * (phys.modifiers?.bossDamageMult || 1.0));
            fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
          }
          continue;
        }
        orb.x += orb.vx * dt;
        orb.z += orb.vz * dt;
        for (const [role, body] of [['stitch', stitch], ['spark', spark]]) {
          if (body.downed) continue;
          if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.3 && Math.abs(body.y + 0.9 - orb.y) < 1.4) {
            orb.done = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
        if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 29) orb.done = true;
      }
      boss.orbs = boss.orbs.filter((o) => !o.done);

      // Phase 3 Meteor Storm + crumbling outer ledges
      if (boss.phase === 3) {
        boss.meteorTimer -= dt * speedMult;
        if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
          const pick = Math.random() < 0.5 ? stitch : spark;
          boss.meteors.push({ x: pick.x, z: pick.z, timer: 0, maxTimer: 1.45, radius: 2.3, detonated: false });
          boss.meteorTimer = 2.3;
        }
        boss.ledgeShakeTimer -= dt * speedMult;
        if (boss.ledgeShakeTimer <= 0) {
          const solid = outerLedges.filter((l) => l.state === 'solid');
          if (solid.length) {
            const pick = solid[Math.floor(Math.random() * solid.length)];
            pick.state = 'shaking';
            pick.timer = 1.0;
          }
          boss.ledgeShakeTimer = 4.2;
        }
      }
      for (const met of boss.meteors) {
        met.timer += dt;
        if (met.timer >= met.maxTimer && !met.detonated) {
          met.detonated = true;
          fx({ kind: 'meteor_blast', pos: { x: met.x, y: 1.0, z: met.z } });
          for (const [role, body] of [['stitch', stitch], ['spark', spark]]) {
            if (!body.downed && Math.hypot(body.x - met.x, body.z - met.z) < met.radius) {
              phys.damageBody(role, 1);
            }
          }
        }
      }
      boss.meteors = boss.meteors.filter((m) => !m.detonated);

      // Phase 4: Dual-Beam Tug-of-War Overload! (0 -> 1 over ~2.6s together)
      if (boss.phase === 4) {
        boss.coreExposed = true;
        boss.shieldLocked = true;
        if (boss.stitchChanneling && boss.sparkChanneling) {
          boss.finalOverloadProgress = Math.min(1, boss.finalOverloadProgress + dt / 2.6);
        } else if (boss.stitchChanneling || boss.sparkChanneling) {
          boss.finalOverloadProgress = Math.min(1, boss.finalOverloadProgress + dt / 6.5);
        }
        if (boss.finalOverloadProgress >= 1) {
          boss.hp = 0;
          boss.defeated = true;
          state.completed = true;
          fx({ kind: 'victory', pos: { x: boss.x, y: boss.y, z: boss.z } });
        }
      }

      // Dynamic objective prompt
      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Armor Ring Locked! Spark blasts Archivist Prime’s Core!'
          : 'Phase 1: Jump shockwaves! Stitch Phase-Locks the rotating Armor Ring (Primary)!';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Bridge Severed! Stand on both Overload Pads OR freeze & hurl Volatility Orbs!';
      } else if (boss.phase === 3) {
        state.objective = 'Phase 3: Meteor Storm & Double Shockwaves! Crumbling ledges — finish its armor!';
      } else {
        state.objective = `Phase 4 FINALE: Hold Secondary Core Beam TOGETHER to shatter Archivist Prime! (${Math.round(boss.finalOverloadProgress * 100)}%)`;
      }

      state.guidePos = { x: -11.5, y: 5.5 + Math.sin(state.time * 2.2) * 0.4, z: -6.0 };
    },
    (botRole) => {
      if (boss.phase === 4) {
        return { x: botRole === 'stitch' ? -4.5 : 4.5, z: 3.0, action: 'secondary_hold' };
      }
      if (boss.phase === 2 && !boss.coreExposed) {
        return botRole === 'stitch'
          ? { x: -9.0, z: 2.0, action: 'primary' }
          : { x: 9.0, z: 2.0, action: 'primary' };
      }
      return {
        x: botRole === 'stitch' ? -5.2 : 5.2,
        z: 6.5,
        action: botRole === 'stitch' ? (!boss.coreExposed ? 'primary' : null) : (boss.coreExposed ? 'primary' : null),
      };
    }
  );

  return b.buildLevel({
    chapterId: 'ch10',
    biome: 'core',
    kit: 'kit_core',
    spawns: {
      stitch: { x: -4.5, y: 1.8, z: 8.5 },
      spark: { x: 4.5, y: 1.8, z: 8.5 },
    },
    introObjective: 'Phase 1: Jump Shockwaves! Stitch Phase-Locks Archivist Prime’s Armor Ring (Primary)!',
    banter: ['ch10_intro'],
  });
}

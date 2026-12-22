import { PuzzleWorldBuilder } from '../puzzle_engine.js';

/**
 * Act II, Chapter 3: Sky-Rail Assembly
 * Biome: foundry | Kit: kit_foundry | 6 polarity/size zones (~265m along -Z)
 * Features: Giant-seal opener, Side Rift portal (rift2: Giant's Workbench Escape),
 * seesaw hydraulic lifts, low vent + security breaker, polarity sky-rail ferries,
 * magnetic cube rail puzzles, slingshot tower, and Memory Shrines mem_05 & mem_06.
 */
export function createAct2Ch3(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Decorative magnetic rail sightlines
  b.propsDecor.push(
    { kind: 'mag_rail', x: -6.0, y: 12.6, z: -173.2, w: 1.6, d: 16.0 },
    { kind: 'mag_rail', x: 6.0, y: 12.6, z: -173.2, w: 1.6, d: 16.0 }
  );

  // ── Zone 1: Assembly Launch Deck & Side Rift (z: +7 to -31.2, yTop: 0 -> 3.0)
  b.addDeck('ch3_f1_start', 0, -0.75, 0, 20, 1.5, 14, 'foundry');
  b.addBreakableSeal('ch3_f1_seal', 0, 1.5, -6.2, 3.4, 3.0, 1.2, 'giant_stitch', 'breakable');
  b.addRamp('ch3_f1_ramp', 0, 1.1, -12.1, 10.0, 0.8, 10.0, -3.0, 'ceramic', 'z');
  b.addDeck('ch3_f1_deck', 0, 2.25, -24.2, 18, 1.5, 14, 'foundry');

  // Side Rift Balcony (rift2: Giant's Workbench Escape)
  b.addDeck('ch3_f1_rift_deck', -14.2, 2.25, -24.2, 9.8, 1.5, 10.0, 'ceramic');
  b.addSidePortal('rift', 'rift2', "Giant's Workbench Escape", -14.5, 3.0, -24.2);

  // ── Zone 2: Hydraulic Seesaw Towers (z: -31.2 to -74.9, yTop: 3.0 -> 8.5) ────
  b.addCheckpoint(
    'ch3_cp_z2',
    2,
    0,
    3.0,
    -29.0,
    14,
    'Zone 2: Toggle Giant Form on one Hydraulic Seesaw pad to launch your partner upward!',
    ['ch3_zone2']
  );
  b.addSeesawLifts(
    'ch3_f2_seesaw',
    { x: -4.2, y: 2.55, z: -38.0, w: 5.2, d: 5.2 },
    { x: 4.2, y: 2.55, z: -38.0, w: 5.2, d: 5.2 },
    5.6
  );
  // Solo/backup oscillating elevator clear of the seesaw platforms
  b.addMovingFerry('ch3_f2_backup_lift', 9.6, 3.0, -38.0, 9.6, 8.4, -38.0, 3.8, 3.8, 'oscillate', 0.72, 'ceramic');
  b.addDeck('ch3_f2_upper', 0, 7.75, -50.0, 18, 1.5, 14, 'foundry');

  // Side floating deck for Memory Shrine mem_05
  b.addDeck('ch3_f2_mem_deck', 15.0, 7.75, -50.0, 6.5, 1.5, 6.5, 'ceramic');
  b.addMemoryShrine('mem_05', 15.0, 8.5, -50.0);

  b.addDeck('ch3_f2_bridge', 0, 7.75, -66.0, 10, 1.5, 17.8, 'foundry', { archStyle: 'bridge' });

  // ── Zone 3: Low Vent & Security Breaker (z: -75 to -102.6, yTop: 8.5) ────────
  b.addCheckpoint(
    'ch3_cp_z3',
    3,
    0,
    8.5,
    -72.0,
    14,
    'Zone 3: Shrink Tiny to slip through the right Coolant Vent and trip the Breaker (or slingshot over the gate)!',
    ['ch2_vent']
  );
  b.addDeck('ch3_f3_entry', 0, 7.75, -81.0, 18, 1.5, 12, 'foundry');
  b.addGate('ch3_f3_gate', 0, 11.4, -86.0, 11.2, 5.6, 1.2, 'ceramic', 6.8);
  b.addDeck('ch3_f3_wall_l', -7.3, 11.4, -86.0, 3.4, 5.6, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDeck('ch3_f3_wall_r', 7.3, 11.4, -86.0, 3.4, 5.6, 1.2, 'foundry', { archStyle: 'wall' });

  // Non-overlapping side deck feeding into the Low Vent & Breaker cutout
  b.addDeck('ch3_f3_vent_ext', 11.8, 7.75, -81.0, 5.0, 1.5, 6.0, 'ceramic');
  b.addLowVentAndBreaker('ch3_f3_vent', { x: 11.8, y: 8.5, z: -87.3 }, { x: 11.8, y: 9.2, z: -93.0 }, 'ch3_f3_gate');
  b.addDeck('ch3_f3_far', 0, 7.75, -96.6, 28, 1.5, 12, 'foundry');

  // ── Zone 4: Sky-Rail Polarity Ferry (z: -102.6 to -156, yTop: 8.5 -> 12.5) ──
  b.addCheckpoint(
    'ch3_cp_z4',
    4,
    0,
    8.5,
    -99.0,
    14,
    'Zone 4: Spark pulses Polarity Attract / Repel to ride the Sky-Rail Ferry across the cloud sea!',
    ['ch3_zone4']
  );
  b.addMovingFerry('ch3_f4_ferry1', 0, 8.2, -108.0, 0, 9.8, -124.0, 6.2, 5.6, 'polarity', 1.0, 'ceramic');
  b.addDeck('ch3_f4_station', 0, 9.5, -132.0, 14, 1.5, 10, 'foundry');

  // Crumbling side jump to Memory Shrine mem_06
  b.addCrumblingTile('ch3_f4_c1', -10.0, 10.0, -132.0, 4.2, 4.2, 1.0, 3.0, 'hazard');
  b.addDeck('ch3_f4_mem_deck', -16.6, 9.75, -132.0, 6.5, 1.5, 7.0, 'ceramic');
  b.addMemoryShrine('mem_06', -16.6, 10.5, -132.0);

  b.addMovingFerry('ch3_f4_ferry2', 0, 10.2, -141.5, 0, 12.1, -152.5, 6.0, 5.6, 'oscillate', 0.9, 'ceramic');

  // ── Zone 5: Magnetic Cube Rail Puzzle (z: -156 to -204.9, yTop: 12.5) ───────
  b.addDeck('ch3_f5_deck', 0, 11.75, -172.0, 22, 1.5, 32, 'foundry');
  b.addCheckpoint(
    'ch3_cp_z5',
    5,
    0,
    12.5,
    -159.5,
    16,
    'Zone 5: Use Spark’s Polarity Pulse (or Giant push) to slide both Magnetic Cubes onto the Rail Pads!',
    ['ch3_zone5']
  );
  b.addRigidCube('ch3_f5_cube1', -6.0, 13.4, -165.5, 1.6, 'ceramic', true);
  b.addRigidCube('ch3_f5_cube2', 6.0, 13.4, -165.5, 1.6, 'ceramic', true);
  b.addGate('ch3_f5_gate', 0, 15.6, -186.5, 12.0, 6.0, 1.2, 'ceramic', 7.0);
  b.addDeck('ch3_f5_wall_l', -8.5, 15.6, -186.5, 5.0, 6.0, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDeck('ch3_f5_wall_r', 8.5, 15.6, -186.5, 5.0, 6.0, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDualSyncPads(
    'ch3_f5_sync',
    [
      { x: -6.0, y: 12.9, z: -180.5, role: 'coop' },
      { x: 6.0, y: 12.9, z: -180.5, role: 'coop' },
    ],
    'ch3_f5_gate',
    3.2
  );
  b.addDeck('ch3_f5_bridge', 0, 11.75, -196.5, 12, 1.5, 16.8, 'foundry', { archStyle: 'bridge' });

  // ── Zone 6: Slingshot Tower & Exit Deck (z: -205 to -258.7, yTop: 12.5 -> 21.5)
  b.addDeck('ch3_f6_base', 0, 11.75, -209.0, 18, 1.5, 8, 'foundry');
  b.addCheckpoint(
    'ch3_cp_z6',
    6,
    0,
    12.5,
    -207.5,
    14,
    'Zone 6: Slingshot Tiny Stitch up to the upper gantry (or balance the seesaw / lift)!',
    ['ch2_slingshot']
  );
  b.addSeesawLifts(
    'ch3_f6_seesaw',
    { x: -5.5, y: 12.05, z: -216.2, w: 4.8, d: 4.8 },
    { x: 5.5, y: 12.05, z: -216.2, w: 4.8, d: 4.8 },
    4.6
  );
  b.addMovingFerry('ch3_f6_lift_up', 10.6, 12.2, -217.0, 10.6, 16.4, -222.0, 4.0, 4.0, 'oscillate', 0.85, 'ceramic');
  b.addDeck('ch3_f6_tier1', 0, 15.75, -225.5, 16, 1.5, 12, 'foundry');
  // Final ramp rising along -Z: 16.5 -> 21.5
  b.addRamp('ch3_f6_ramp', 0, 18.6, -237.6, 9.0, 0.8, 12.0, -5.0, 'ceramic', 'z');
  b.addDeck('ch3_f6_exit', 0, 20.75, -251.2, 18, 1.5, 15, 'foundry');
  b.addExitPortal(0, 21.5, -254.0);

  return b.buildLevel({
    chapterId: 'ch3',
    biome: 'foundry',
    kit: 'kit_foundry',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Smash the Steel Seal in Giant Form and explore the left Workbench Rift!',
    banter: ['ch2_intro'],
  });
}

/**
 * Act II, Chapter 4: Reactor Zero
 * Biome: foundry | Kit: kit_foundry | 5 foundry gantry zones (~212m)
 * Features: Minigame portal (mg2: Orb-Blitz Arena), plasma crumble causeway,
 * dual seesaw coolant stack, broken gantry polarity crossing, Memory Shrines
 * mem_07 & mem_08, and 3-Phase Boss: Volt-Forge Goliath.
 */
export function createAct2Ch4(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  b.propsDecor.push(
    { kind: 'mag_rail', x: 0, y: 9.0, z: -127.0, w: 2.2, d: 18.0 },
    { kind: 'wall_gear', x: -18, y: 18, z: -188, r: 9.5 },
    { kind: 'wall_gear', x: 18, y: 18, z: -188, r: 9.5 }
  );

  // ── Zone 1: Turbine Entry Gantry & Minigame Spur (z: +7 to -29.1, yTop: 0) ──
  b.addDeck('ch4_r1_start', 0, -0.75, 0, 20, 1.5, 14, 'foundry');
  b.addDeck('ch4_r1_walk', 0, -0.75, -18.1, 12, 1.5, 22, 'foundry', { archStyle: 'bridge' });
  b.addBreakableSeal('ch4_r1_seal', 0, 1.5, -26.5, 3.6, 3.0, 1.2, 'giant_stitch', 'breakable');

  // Minigame portal spur (mg2: Orb-Blitz Arena)
  b.addDeck('ch4_r1_mg_deck', -11.2, -0.75, -18.1, 9.8, 1.5, 10.0, 'ceramic');
  b.addSidePortal('minigame', 'mg2', 'Orb-Blitz Arena', -11.5, 0.0, -18.1);

  // ── Zone 2: Plasma Crumble Causeway (z: -29.2 to -77.6, yTop: 0 -> 3.0) ──────
  b.addCheckpoint(
    'ch4_cp_z2',
    2,
    0,
    0,
    -24.0,
    14,
    'Zone 2: Dash across the plasma-crumbling catwalks — watch the right turbine spur for a Memory Shrine!',
    ['ch4_zone2']
  );
  b.addCrumblingTile('ch4_r2_c1', -3.6, -0.35, -34.0, 4.6, 4.6, 1.0, 3.2, 'hazard');
  b.addCrumblingTile('ch4_r2_c2', 3.6, -0.35, -34.0, 4.6, 4.6, 1.0, 3.2, 'hazard');
  b.addDeck('ch4_r2_pier1', 0, -0.75, -43.5, 10.0, 1.5, 7.0, 'foundry');

  // Right floating balcony for Memory Shrine mem_07
  b.addDeck('ch4_r2_mem_deck', 11.5, -0.75, -43.5, 6.5, 1.5, 6.5, 'ceramic');
  b.addMemoryShrine('mem_07', 11.5, 0.0, -43.5);

  b.addCrumblingTile('ch4_r2_c3', 0, -0.35, -52.5, 5.2, 5.0, 0.9, 3.0, 'hazard');
  b.addDeck('ch4_r2_pier2', 0, -0.75, -62.5, 16.0, 1.5, 10.0, 'foundry');
  b.addRamp('ch4_r2_ramp', 0, 1.1, -72.6, 9.0, 0.8, 10.0, -3.0, 'ceramic', 'z');

  // ── Zone 3: Dual Seesaw Coolant Stack (z: -77.7 to -113.5, yTop: 3.0 -> 8.5)
  b.addDeck('ch4_r3_deck', 0, 2.25, -83.7, 18, 1.5, 12, 'foundry');
  b.addCheckpoint(
    'ch4_cp_z3',
    3,
    0,
    3.0,
    -81.0,
    14,
    'Zone 3: Balance Giant mass on the Coolant Seesaw, then sync the Reactor Gate with the Magnetic Cube!',
    ['ch4_zone3']
  );
  b.addSeesawLifts(
    'ch4_r3_seesaw',
    { x: -4.5, y: 2.55, z: -94.0, w: 5.0, d: 5.0 },
    { x: 4.5, y: 2.55, z: -94.0, w: 5.0, d: 5.0 },
    5.6
  );
  b.addMovingFerry('ch4_r3_lift', 10.2, 2.8, -94.0, 10.2, 8.2, -94.0, 4.0, 4.0, 'oscillate', 0.8, 'ceramic');
  b.addDeck('ch4_r3_upper', 0, 7.75, -106.5, 18, 1.5, 14, 'foundry');

  b.addRigidCube('ch4_r3_cube', -5.5, 9.4, -102.0, 1.6, 'ceramic', true);
  b.addGate('ch4_r3_gate', 0, 11.4, -112.0, 11.6, 5.6, 1.2, 'ceramic', 6.8);
  b.addDeck('ch4_r3_wall_l', -7.4, 11.4, -112.0, 3.2, 5.6, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDeck('ch4_r3_wall_r', 7.4, 11.4, -112.0, 3.2, 5.6, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDualSyncPads(
    'ch4_r3_sync',
    [
      { x: -5.5, y: 8.9, z: -107.2, role: 'coop' },
      { x: 5.5, y: 8.9, z: -107.2, role: 'coop' },
    ],
    'ch4_r3_gate',
    3.0
  );

  // ── Zone 4: Broken Gantry Polarity Crossing (z: -113.5 to -162.5, yTop: 8.5 -> 12.0)
  b.addCheckpoint(
    'ch4_cp_z4',
    4,
    0,
    8.5,
    -110.5,
    14,
    'Zone 4: Ride the Polarity Gantry across Reactor Zero’s core shaft — check left for mem_08!',
    ['ch4_zone4']
  );
  b.addMovingFerry('ch4_r4_ferry1', 0, 8.2, -119.0, 0, 10.1, -135.0, 6.2, 5.6, 'polarity', 1.0, 'ceramic');
  b.addDeck('ch4_r4_mid', 0, 9.5, -142.5, 14, 1.5, 8, 'foundry');

  // Left detour for Memory Shrine mem_08
  b.addCrumblingTile('ch4_r4_c1', -10.2, 9.9, -142.5, 4.2, 4.2, 1.0, 3.0, 'hazard');
  b.addDeck('ch4_r4_mem_deck', -16.8, 9.5, -142.5, 6.5, 1.5, 6.5, 'ceramic');
  b.addMemoryShrine('mem_08', -16.8, 10.25, -142.5);

  b.addMovingFerry('ch4_r4_ferry2', 0, 10.2, -151.0, 0, 11.7, -159.0, 6.0, 5.6, 'oscillate', 0.9, 'ceramic');

  // ── Zone 5: Reactor Zero Boss Arena (z: -162.5 to -204.6, yTop: 12.0) ────────
  b.addDeck('ch4_r5_entry', 0, 11.25, -166.5, 14, 1.5, 8, 'foundry');
  b.addDeck('ch4_r5_arena', 0, 11.25, -187.6, 32, 1.5, 34, 'foundry');
  b.addCheckpoint(
    'ch4_cp_boss',
    5,
    0,
    12.0,
    -173.5,
    18,
    'Boss: Volt-Forge Goliath! Jump its Magnetic Floor Slams and hurl Foundry Cubes or reflect Plasma Orbs!',
    ['ch4_boss_intro']
  );
  // Magnetic relay cubes Spark can repel into the Goliath to stagger its voltaic armor
  const cubeL = b.addRigidCube('ch4_r5_cube_l', -9.0, 12.9, -182.0, 1.6, 'ceramic', true);
  const cubeR = b.addRigidCube('ch4_r5_cube_r', 9.0, 12.9, -182.0, 1.6, 'ceramic', true);

  let pendingPhaseFx = null;
  let pendingStateRef = null;
  const arenaY = 12.0;
  const boss = {
    kind: 'volt_goliath',
    name: 'Volt-Forge Goliath',
    x: 0,
    y: arenaY + 4.5,
    z: -196.0,
    hp: 100,
    maxHp: 100,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    shockwaves: [],
    orbs: [],
    meteors: [],
    damageFlash: 0,
    shockwaveTimer: 2.5,
    slamCooldown: 0,
    orbTimer: 2.8,
    meteorTimer: 3.0,
    orbCounter: 0,
    cubeHitCd: 0,
    onDamage(amount) {
      if (boss.defeated) return;
      boss.hp = Math.max(0, boss.hp - amount);
      boss.damageFlash = 0.25;
      if (boss.phase === 1 && boss.hp <= 66) {
        boss.phase = 2;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        pendingPhaseFx = 'Phase 2: Voltaic Surge — Dodge Dual Slams & Reflect Plasma Orbs!';
      } else if (boss.phase === 2 && boss.hp <= 33) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        pendingPhaseFx = 'Phase 3: Reactor Meltdown — Evade Arc-Meteors & Finish the Goliath!';
      }
      if (boss.hp <= 0) {
        boss.hp = 0;
        boss.defeated = true;
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        if (pendingStateRef) pendingStateRef.completed = true;
        pendingPhaseFx = 'VICTORY';
      }
    },
    onSlam(body) {
      if (boss.defeated || !body) return;
      if (Math.hypot(body.x - boss.x, body.z - boss.z) < 15.0) {
        boss.shieldLocked = true;
        boss.shieldLockTimer = 5.0;
        boss.coreExposed = true;
        boss.onDamage(9);
      }
    },
  };

  b.setBoss(
    boss,
    (dt, state, phys, fx) => {
      pendingStateRef = state;
      if (pendingPhaseFx) {
        const msg = pendingPhaseFx;
        pendingPhaseFx = null;
        if (msg === 'VICTORY') {
          state.completed = true;
          fx({ kind: 'victory', pos: { x: boss.x, y: boss.y, z: boss.z } });
        } else {
          state.dialogueQueue.push(boss.phase === 2 ? 'ch4_boss_p2' : 'ch4_boss_p3');
          fx({ kind: 'boss_exposed', text: msg });
        }
      }
      if (boss.defeated) return;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);
      boss.cubeHitCd = Math.max(0, boss.cubeHitCd - dt);
      const st = phys.bodies.stitch;
      const sp = phys.bodies.spark;
      const speedMult = state.overclockMult || 1.0;

      if (st.downed && sp.downed) {
        phys.reviveBody('stitch', true);
        phys.reviveBody('spark', true);
        phys.respawnBodyAtCheckpoint('stitch');
        phys.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'phase_reset', text: 'Both Pods Fractured — Retrying Reactor Phase!' });
        return;
      }

      // Shield rotation & Phase 2+ lateral turbine strafe
      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0) {
          boss.shieldLocked = false;
          boss.coreExposed = false;
        }
      } else {
        boss.shieldAngle += dt * speedMult * (boss.phase === 1 ? 1.15 : boss.phase === 2 ? 1.6 : 2.15);
        if (boss.phase >= 2) {
          boss.x = Math.sin(state.time * 0.72 * speedMult) * 7.2;
        }
      }

      // Repelled magnetic cube overload check!
      if (boss.cubeHitCd <= 0) {
        for (const cube of [cubeL, cubeR]) {
          if (!cube) continue;
          const speed = Math.hypot(cube.vx, cube.vz);
          if (speed > 4.5 && Math.hypot(cube.x - boss.x, cube.z - boss.z) < 5.5) {
            boss.cubeHitCd = 2.2;
            boss.shieldLocked = true;
            boss.shieldLockTimer = 5.0;
            boss.coreExposed = true;
            cube.x = cube.spawnX;
            cube.y = cube.spawnY + 0.5;
            cube.z = cube.spawnZ;
            cube.vx = 0;
            cube.vy = 0;
            cube.vz = 0;
            state.applyBossDamage?.(12);
            fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
            break;
          }
        }
      }

      // Magnetic Floor Slams -> radial shockwaves
      boss.shockwaveTimer -= dt;
      if (boss.shockwaveTimer <= 0) {
        boss.shockwaves.push({ r: 2.2, maxR: 28, y: arenaY + 0.9, hitStitch: false, hitSpark: false });
        if (boss.phase >= 2) {
          boss.slamCooldown = 0.65;
        }
        boss.shockwaveTimer = (boss.phase === 1 ? 3.5 : boss.phase === 2 ? 3.2 : 2.5) / speedMult;
        fx({ kind: 'hammer_slam', pos: { x: boss.x, y: arenaY + 0.6, z: boss.z } });
      }
      if (boss.slamCooldown > 0) {
        boss.slamCooldown -= dt;
        if (boss.slamCooldown <= 0) {
          boss.shockwaves.push({ r: 2.0, maxR: 28, y: arenaY + 0.9, hitStitch: false, hitSpark: false });
        }
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * speedMult * (boss.phase === 3 ? 11.8 : 9.2);
        for (const [role, body, key] of [['stitch', st, 'hitStitch'], ['spark', sp, 'hitSpark']]) {
          if (sw[key] || body.downed) continue;
          const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
          if (Math.abs(dist - sw.r) < 0.95 && body.y < arenaY + 1.85) {
            sw[key] = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
      }
      boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

      // Phase 2 & 3 Plasma Orbs
      if (boss.phase >= 2) {
        boss.orbTimer -= dt;
        const maxOrbs = state.doubleOrbs ? 5 : 3;
        if (boss.orbTimer <= 0 && boss.orbs.length < maxOrbs) {
          const tgt = boss.orbCounter % 2 === 0 ? st : sp;
          const dx = tgt.x - boss.x;
          const dz = tgt.z - boss.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          boss.orbs.push({
            id: `vg_orb_${++boss.orbCounter}`,
            x: boss.x,
            y: arenaY + 2.5,
            z: boss.z + 2.2,
            vx: (dx / len) * 7.0 * speedMult,
            vy: 0,
            vz: (dz / len) * 7.0 * speedMult,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
          boss.orbTimer = boss.phase === 3 ? 2.3 : 3.1;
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
          orb.x += (dx / len) * 25 * dt;
          orb.y += (dy / len) * 25 * dt;
          orb.z += (dz / len) * 25 * dt;
          if (len < 2.9) {
            orb.done = true;
            state.applyBossDamage?.(18);
            fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
          }
          continue;
        }
        orb.x += orb.vx * dt;
        orb.z += orb.vz * dt;
        for (const [role, body] of [['stitch', st], ['spark', sp]]) {
          if (body.downed) continue;
          if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.35 && Math.abs(body.y + 0.9 - orb.y) < 1.5) {
            orb.done = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
        if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 30) orb.done = true;
      }
      boss.orbs = boss.orbs.filter((o) => !o.done);

      // Phase 3 Arc-Meteors
      if (boss.phase === 3) {
        boss.meteorTimer -= dt;
        if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
          const pick = Math.random() < 0.5 ? st : sp;
          boss.meteors.push({ x: pick.x, z: pick.z, timer: 0, maxTimer: 1.5, radius: 2.5, detonated: false });
          boss.meteorTimer = 2.5;
        }
      }
      for (const met of boss.meteors) {
        met.timer += dt;
        if (met.timer >= met.maxTimer && !met.detonated) {
          met.detonated = true;
          fx({ kind: 'meteor_blast', pos: { x: met.x, y: arenaY + 0.8, z: met.z } });
          for (const [role, body] of [['stitch', st], ['spark', sp]]) {
            if (!body.downed && Math.hypot(body.x - met.x, body.z - met.z) < met.radius) {
              phys.damageBody(role, 1);
            }
          }
        }
      }
      boss.meteors = boss.meteors.filter((m) => !m.detonated);

      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Core EXPOSED! Spark blasts it or Giant-slams Volt-Forge Goliath!'
          : 'Phase 1: Jump magnetic floor slams! Lock armor, Giant-stomp, or repel a Foundry Cube!';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Dodge double shockwaves & repel Cubes / reflect Plasma Orbs!';
      } else {
        state.objective = 'Phase 3: Outlast Arc-Meteors & overload Volt-Forge Goliath’s exposed core!';
      }
    },
    (botRole) => {
      if (boss.defeated) return null;
      if (botRole === 'stitch') {
        return { x: -6.5, z: -183.0, action: !boss.coreExposed ? 'primary' : null };
      }
      return { x: 6.5, z: -183.0, action: boss.coreExposed ? 'primary' : null };
    }
  );

  return b.buildLevel({
    chapterId: 'ch4',
    biome: 'foundry',
    kit: 'kit_foundry',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Cross the Turbine Gantry — detour left for Orb-Blitz Arena!',
    banter: ['ch4_intro'],
  });
}

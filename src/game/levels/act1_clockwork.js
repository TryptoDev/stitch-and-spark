import { PuzzleWorldBuilder } from '../puzzle_engine.js';

/**
 * Act I, Chapter 1: The Unstitched Attic
 * Biome: clockwork | Kit: kit_clockwork | 6 handcrafted zones (~266m along -Z)
 * Features: dual sync gate, counterweight cubes, wall-jump shaft (+ backup lift),
 * Side Rift portal (rift1: Paper Glider Canyon), spinning gear chasm, grapple-swing
 * pendulum gap, winch drawbridge, and Memory Shrines mem_01 & mem_02.
 */
export function createAct1Ch1(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Subtle brass wall-gear backdrop accents (non-colliding decor)
  b.propsDecor.push(
    { kind: 'wall_gear', x: -16, y: 8, z: -20, r: 6.5 },
    { kind: 'wall_gear', x: 18, y: 12, z: -58, r: 8.0 },
    { kind: 'wall_gear', x: -18, y: 20, z: -102, r: 7.5 },
    { kind: 'wall_gear', x: 16, y: 24, z: -188, r: 9.0 },
    { kind: 'wall_gear', x: -16, y: 26, z: -242, r: 7.0 }
  );

  // ── Zone 1: Attic Threshold & Dual Sync Gate (z: +7 to -35, yTop = 0) ─────────
  b.addDeck('ch1_z1_entry', 0, -0.75, 0, 20, 1.5, 14, 'oak');
  // Raised left shelf for Memory Shrine mem_01 (step-up + alcove, zero overlap)
  b.addDeck('ch1_z1_mem_step', -12.5, 0.5, 0, 4, 1.0, 4, 'brass');
  b.addDeck('ch1_z1_mem_deck', -16.5, 1.25, -6, 7, 1.5, 8, 'oak');
  b.addMemoryShrine('mem_01', -16.5, 2.0, -6.5);

  b.addDeck('ch1_z1_bridge', 0, -0.6, -15.0, 11, 1.2, 15.8, 'oak', { archStyle: 'bridge' });
  b.addGate('ch1_z1_gate', 0, 2.6, -17.0, 10.6, 5.2, 1.2, 'brass', 6.4);
  b.addDualSyncPads(
    'ch1_z1_sync',
    [
      { x: -6.2, y: 0.4, z: -4.0, role: 'stitch' },
      { x: 6.2, y: 0.4, z: -4.0, role: 'spark' },
    ],
    'ch1_z1_gate',
    3.0
  );
  b.addBreakableSeal('ch1_z1_seal', 0, 1.4, -19.6, 3.2, 2.8, 1.2, 'spark_hammer', 'breakable');
  b.addDeck('ch1_z1_landing', 0, -0.75, -29.0, 18, 1.5, 12, 'oak');

  // ── Zone 2: Counterweight Cube Atelier (z: -35 to -71.2, yTop: 0 -> 3.0) ────
  b.addCheckpoint(
    'ch1_cp_z2',
    2,
    0,
    0,
    -27.0,
    14,
    'Zone 2: Push both Brass Counterweight Cubes onto the twin pads to raise the Vault Gate!',
    ['ch1_zone2']
  );
  // Ramp rising along -Z: t=1 at z=-35.1 (yTop=0), t=0 at z=-47.1 (yTop=3.0)
  b.addRamp('ch1_z2_ramp', 0, 1.1, -41.1, 8.0, 0.8, 12.0, -3.0, 'oak', 'z');
  b.addDeck('ch1_z2_court', 0, 2.25, -59.2, 20, 1.5, 24, 'oak');

  b.addRigidCube('ch1_cw_cube_l', -5.6, 3.9, -52.5, 1.6, 'brass', true);
  b.addRigidCube('ch1_cw_cube_r', 5.6, 3.9, -52.5, 1.6, 'brass', true);
  b.addGate('ch1_z2_vault_gate', 0, 5.8, -70.0, 11.0, 5.6, 1.2, 'brass', 6.8);
  b.addDeck('ch1_z2_wall_l', -7.8, 5.8, -70.0, 4.4, 5.6, 1.2, 'oak', { archStyle: 'wall' });
  b.addDeck('ch1_z2_wall_r', 7.8, 5.8, -70.0, 4.4, 5.6, 1.2, 'oak', { archStyle: 'wall' });
  b.addDualSyncPads(
    'ch1_z2_cw_sync',
    [
      { x: -6.2, y: 3.4, z: -63.0, role: 'coop' },
      { x: 6.2, y: 3.4, z: -63.0, role: 'coop' },
    ],
    'ch1_z2_vault_gate',
    3.2
  );

  // ── Zone 3: Wall-Jump Clock Shaft & Side Rift (z: -71.3 to -112.5, yTop: 3 -> 15.7)
  b.addDeck('ch1_z3_entry', 0, 2.25, -77.3, 16, 1.5, 12, 'oak');
  b.addCheckpoint(
    'ch1_cp_z3',
    3,
    0,
    3.0,
    -75.5,
    14,
    'Zone 3: Wall-jump up the Brass Clock Shaft (or freeze the side lift!) — check the left balcony for a Side Rift!',
    ['ch1_zone3']
  );
  b.addWallJumpShaft('ch1_z3_shaft', 0, 3.0, -86.4, 5.4, 12.0, 6.0, 'brass');
  // Alternate co-op route: side oscillating brass lift clear of shaft wall
  b.addMovingFerry('ch1_z3_lift', 7.6, 3.4, -86.4, 7.6, 15.3, -86.4, 3.8, 3.8, 'oscillate', 0.8, 'brass');
  b.addDeck('ch1_z3_upper', 0, 14.95, -104.5, 18, 1.5, 16, 'oak');

  // Side Rift Balcony (rift1: Paper Glider Canyon)
  b.addDeck('ch1_z3_rift_deck', -14.1, 14.95, -105.0, 9.8, 1.5, 10.0, 'brass');
  b.addSidePortal('rift', 'rift1', 'Paper Glider Canyon', -14.5, 15.7, -105.0);

  // ── Zone 4: Spinning Gear Wheel Chasm (z: -112.5 to -162, yTop: 15.7 -> 17.5) ─
  b.addCheckpoint(
    'ch1_cp_z4',
    4,
    0,
    15.7,
    -110.0,
    14,
    'Zone 4: Freeze spinning Brass Wheels or swing across with Spark’s grapple hooks!',
    ['ch1_gear']
  );
  b.addGrappleHook('ch1_z4_hook1', 0, 22.8, -116.5, true);
  b.addSpinningWheel('ch1_z4_wheel1', 0, 16.5, -121.0, 4.6, 0.85, true, 'brass');
  b.addDeck('ch1_z4_mid_isle', 0, 15.75, -131.0, 8.5, 1.5, 8.0, 'oak');

  // Hidden crumbling-tile detour to Memory Shrine mem_02
  b.addCrumblingTile('ch1_z4_mem_c1', 8.5, 16.85, -131.0, 4.2, 4.2, 1.0, 3.2, 'hazard');
  b.addDeck('ch1_z4_mem_alcove', 15.8, 16.75, -131.0, 6.5, 1.5, 7.0, 'brass');
  b.addMemoryShrine('mem_02', 16.0, 17.5, -131.0);

  b.addGrappleHook('ch1_z4_hook2', 0, 23.2, -139.0, true);
  b.addSpinningWheel('ch1_z4_wheel2', 0, 17.2, -143.0, 4.8, -0.92, true, 'brass');
  b.addDeck('ch1_z4_far', 0, 16.75, -156.0, 18, 1.5, 12, 'oak');

  // ── Zone 5: Grapple-Swing Chasm & Pendulum Scythes (z: -162 to -210, yTop: 17.5)
  b.addCheckpoint(
    'ch1_cp_z5',
    5,
    0,
    17.5,
    -158.0,
    14,
    'Zone 5: Time the swinging Clock Pendulums — Stitch freezes them mid-arc while Spark swings ahead!',
    ['ch1_zone5']
  );
  b.addGrappleHook('ch1_z5_swing1', 0, 25.0, -168.5, true);
  b.addPendulum('ch1_z5_pend1', 0, 17.1, -172.5, 5.2, 1.15, 'brass');
  b.addCrumblingTile('ch1_z5_c1', -11.2, 17.15, -172.5, 4.2, 4.2, 1.0, 3.0, 'hazard');
  b.addDeck('ch1_z5_pillar', 0, 16.75, -180.0, 9.0, 1.5, 6.0, 'oak');
  b.addGrappleHook('ch1_z5_swing2', 0, 25.5, -187.5, true);
  b.addPendulum('ch1_z5_pend2', 0, 17.1, -191.5, 5.8, 1.28, 'brass');
  b.addCrumblingTile('ch1_z5_c2', -11.2, 17.15, -191.5, 4.2, 4.2, 1.0, 3.0, 'hazard');
  b.addDeck('ch1_z5_land', 0, 16.75, -203.0, 18, 1.5, 14, 'oak');

  // ── Zone 6: Grand Drawbridge Winch & Exit Spire (z: -210 to -259.2, yTop: 17.5 -> 20.5)
  b.addCheckpoint(
    'ch1_cp_z6',
    6,
    0,
    17.5,
    -206.0,
    14,
    'Zone 6: Spark slams the Brass Anvil to raise the Drawbridge; Stitch freezes it for both heroes!',
    ['ch1_drawbridge']
  );
  b.addWinchDrawbridge(
    'ch1_z6_bridge',
    { x: 0, y: 17.05, z: -217.5, w: 7.4, h: 0.9, d: 14.0 },
    { x: 6.2, y: 18.42, z: -208.0 },
    5.5
  );
  b.addGrappleHook('ch1_z6_hook', 0, 24.5, -217.5, true);
  b.addDeck('ch1_z6_pre_ramp', 0, 16.75, -231.0, 16, 1.5, 12, 'oak');
  b.addBreakableSeal('ch1_z6_seal', 0, 19.0, -229.0, 3.4, 3.0, 1.2, 'spark_hammer', 'breakable');
  // Ramp up along -Z: 17.5 -> 20.5
  b.addRamp('ch1_z6_ramp', 0, 18.6, -241.1, 8.0, 0.8, 8.0, -3.0, 'oak', 'z');
  b.addDeck('ch1_z6_exit', 0, 19.75, -252.2, 18, 1.5, 14, 'oak');
  b.addExitPortal(0, 20.5, -255.0);

  return b.buildLevel({
    chapterId: 'ch1',
    biome: 'clockwork',
    kit: 'kit_clockwork',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Stand on both Brass Pads, freeze the gate, and smash the Amber Seal!',
    banter: ['ch1_intro'],
  });
}

/**
 * Act I, Chapter 2: The Grand Pendulum Belfry
 * Biome: clockwork | Kit: kit_clockwork | 5 climbing clockwork zones (~212m)
 * Features: Minigame portal (mg1: Spinner Sweepers), Twin Pendulum Chimeway,
 * Wall-jump Clock Shaft, Winch Drawbridge, Memory Shrines mem_03 & mem_04,
 * and 3-Phase Boss: Warden Pendulum.
 */
export function createAct1Ch2(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  b.propsDecor.push(
    { kind: 'wall_gear', x: -17, y: 10, z: -48, r: 7.5 },
    { kind: 'wall_gear', x: 17, y: 16, z: -96, r: 8.5 },
    { kind: 'wall_gear', x: -18, y: 24, z: -188, r: 10.5 },
    { kind: 'wall_gear', x: 18, y: 24, z: -188, r: 10.5 }
  );

  // ── Zone 1: Belfry Foyer & Minigame Spur (z: +7 to -31.2, yTop: 0 -> 2.5) ────
  b.addDeck('ch2_b1_start', 0, -0.75, 0, 20, 1.5, 14, 'oak');
  b.addRamp('ch2_b1_ramp', 0, 0.85, -12.1, 9.0, 0.8, 10.0, -2.5, 'brass', 'z');
  b.addDeck('ch2_b1_hall', 0, 1.75, -24.2, 18, 1.5, 14, 'oak');

  // Minigame portal spur (mg1: Spinner Sweepers)
  b.addDeck('ch2_b1_mg_deck', 14.2, 1.75, -24.2, 9.8, 1.5, 10.0, 'brass');
  b.addSidePortal('minigame', 'mg1', 'Spinner Sweepers', 14.5, 2.5, -24.2);

  // ── Zone 2: Twin Pendulum Chimeway (z: -31.2 to -77, yTop: 2.5 -> 3.5) ───────
  b.addCheckpoint(
    'ch2_cp_z2',
    2,
    0,
    2.5,
    -28.0,
    14,
    'Zone 2: Freeze the swinging Chime Pendulums mid-flight! Detour left for a hidden Memory Shrine.',
    ['ch2_zone2']
  );
  b.addPendulum('ch2_b2_pend1', 0, 2.3, -38.5, 5.6, 1.25, 'brass');
  b.addDeck('ch2_b2_isle', 0, 2.5, -48.0, 10.0, 1.5, 8.0, 'oak');

  // Left detour to Memory Shrine mem_03
  b.addCrumblingTile('ch2_b2_c1', -8.5, 2.9, -48.0, 4.2, 4.2, 1.0, 3.0, 'hazard');
  b.addDeck('ch2_b2_mem_deck', -15.5, 2.75, -48.0, 6.5, 1.5, 6.5, 'brass');
  b.addMemoryShrine('mem_03', -15.5, 3.5, -48.0);

  b.addPendulum('ch2_b2_pend2', 0, 3.0, -59.0, 6.0, 1.4, 'brass');
  b.addDeck('ch2_b2_land', 0, 2.75, -71.0, 18, 1.5, 12, 'oak');

  // ── Zone 3: Belfry Shaft Ascent (z: -77 to -118, yTop: 3.5 -> 16.2) ──────────
  b.addCheckpoint(
    'ch2_cp_z3',
    3,
    0,
    3.5,
    -72.0,
    14,
    'Zone 3: Climb the Belfry Wall-Jump Shaft, then ride the Brass Wheel across!',
    ['ch2_zone3']
  );
  b.addWallJumpShaft('ch2_b3_shaft', 0, 3.5, -80.1, 5.2, 12.0, 6.0, 'brass');
  b.addMovingFerry('ch2_b3_ferry', 7.4, 3.9, -80.1, 7.4, 15.8, -80.1, 3.8, 3.8, 'oscillate', 0.9, 'brass');
  b.addDeck('ch2_b3_deck', 0, 15.45, -97.2, 18, 1.5, 14, 'oak');
  b.addGrappleHook('ch2_b3_hook', 0, 23.0, -108.5, true);
  b.addSpinningWheel('ch2_b3_wheel', 0, 17.0, -112.5, 4.8, 1.0, true, 'brass');

  // ── Zone 4: Belfry Winch Bridge & Memorial Alcove (z: -119.5 to -168.6, yTop: 16.5 -> 20.0)
  b.addDeck('ch2_b4_land', 0, 15.75, -126.5, 18, 1.5, 14, 'oak');
  b.addCheckpoint(
    'ch2_cp_z4',
    4,
    0,
    16.5,
    -124.0,
    14,
    'Zone 4: Raise the final Drawbridge and breach the Amber Seal guarding the Belfry Boss!',
    ['ch2_zone4']
  );
  // Right ramp up to Memory Shrine mem_04
  b.addRamp('ch2_b4_mem_ramp', 11.6, 17.35, -126.5, 5.0, 0.8, 4.0, 2.5, 'brass', 'x');
  b.addDeck('ch2_b4_mem_deck', 17.2, 18.25, -126.5, 6.0, 1.5, 7.0, 'oak');
  b.addMemoryShrine('mem_04', 17.2, 19.0, -126.5);

  b.addWinchDrawbridge(
    'ch2_b4_draw',
    { x: 0, y: 16.05, z: -141.0, w: 7.2, h: 0.9, d: 14.0 },
    { x: -6.0, y: 17.42, z: -130.5 },
    6.0
  );
  b.addGrappleHook('ch2_b4_hook', 0, 23.8, -141.0, true);
  b.addDeck('ch2_b4_pre_ramp', 0, 15.75, -153.5, 14, 1.5, 10, 'oak');
  b.addBreakableSeal('ch2_b4_seal', 0, 18.0, -149.8, 3.6, 3.0, 1.2, 'spark_hammer', 'breakable');
  b.addRamp('ch2_b4_ramp', 0, 17.85, -163.6, 10.0, 0.8, 10.0, -3.5, 'brass', 'z');

  // ── Zone 5: Grand Pendulum Belfry Boss Arena (z: -168.7 to -204.7, yTop: 20.0)
  b.addDeck('ch2_b5_entry', 0, 19.25, -169.7, 12, 1.5, 1.9, 'oak');
  b.addDeck('ch2_b5_arena', 0, 19.25, -187.7, 30, 1.5, 34, 'oak');
  // Raised anvil pedestals Spark can slam to stagger the boss
  b.addDeck('ch2_b5_anvil_l', -9.5, 20.3, -183.0, 2.8, 0.6, 2.8, 'hazard', { archStyle: 'trim' });
  b.addDeck('ch2_b5_anvil_r', 9.5, 20.3, -183.0, 2.8, 0.6, 2.8, 'hazard', { archStyle: 'trim' });
  b.addGrappleHook('ch2_b5_hook_l', -11.0, 27.5, -186.0, true);
  b.addGrappleHook('ch2_b5_hook_r', 11.0, 27.5, -186.0, true);
  b.addCheckpoint(
    'ch2_cp_boss',
    5,
    0,
    20.0,
    -174.0,
    18,
    'Boss: Warden Pendulum! Stitch freezes its swinging shield; Spark blasts the core or slams an anvil!',
    ['ch2_boss_intro']
  );

  // 3-Phase Boss: Warden Pendulum
  let pendingPhaseFx = null;
  let pendingStateRef = null;
  const arenaY = 20.0;
  const boss = {
    kind: 'warden_pendulum',
    name: 'Warden Pendulum',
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
    shockwaveTimer: 2.8,
    orbTimer: 2.6,
    meteorTimer: 3.4,
    orbCounter: 0,
    baseX: 0,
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
        pendingPhaseFx = 'Phase 2: Chrono Orbs Unleashed! Freeze & reflect them back!';
      } else if (boss.phase === 2 && boss.hp <= 33) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        pendingPhaseFx = 'Phase 3: Belfry Overdrive — Dodge Falling Chime Weights!';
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
      const distBoss = Math.hypot(body.x - boss.x, body.z - boss.z);
      const nearAnvilL = Math.hypot(body.x + 9.5, body.z + 183.0) < 4.0;
      const nearAnvilR = Math.hypot(body.x - 9.5, body.z + 183.0) < 4.0;
      if (distBoss < 12.0 || nearAnvilL || nearAnvilR) {
        boss.shieldLocked = true;
        boss.shieldLockTimer = 4.5;
        boss.coreExposed = true;
        boss.onDamage(8);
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
          state.dialogueQueue.push(boss.phase === 2 ? 'ch2_boss_p2' : 'ch2_boss_p3');
          fx({ kind: 'boss_exposed', text: msg });
        }
      }
      if (boss.defeated) return;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);
      const st = phys.bodies.stitch;
      const sp = phys.bodies.spark;
      const speedMult = state.overclockMult || 1.0;

      // Reset fight wave safely if both heroes go down together
      if (st.downed && sp.downed) {
        phys.reviveBody('stitch', true);
        phys.reviveBody('spark', true);
        phys.respawnBodyAtCheckpoint('stitch');
        phys.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'phase_reset', text: 'Both Pods Fractured — Retrying Belfry Phase!' });
        return;
      }

      // Shield rotation / stasis lock + pendulum sway in Phase 2+
      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0) {
          boss.shieldLocked = false;
          boss.coreExposed = false;
        }
      } else {
        boss.shieldAngle += dt * speedMult * (boss.phase === 1 ? 1.2 : boss.phase === 2 ? 1.65 : 2.1);
        if (boss.phase >= 2) {
          boss.x = boss.baseX + Math.sin(state.time * 0.9 * speedMult) * 5.8;
        }
      }

      // Jumpable clock-chime shockwaves
      boss.shockwaveTimer -= dt;
      if (boss.shockwaveTimer <= 0) {
        boss.shockwaves.push({ r: 2.0, maxR: 26, y: arenaY + 0.9, hitStitch: false, hitSpark: false });
        boss.shockwaveTimer = (boss.phase === 1 ? 3.8 : boss.phase === 2 ? 3.0 : 2.3) / speedMult;
        fx({ kind: 'boss_laser', pos: { x: boss.x, y: arenaY + 1.0, z: boss.z } });
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * speedMult * (boss.phase === 3 ? 11.2 : 8.8);
        for (const [role, body, key] of [['stitch', st, 'hitStitch'], ['spark', sp, 'hitSpark']]) {
          if (sw[key] || body.downed) continue;
          const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
          if (Math.abs(dist - sw.r) < 0.9 && body.y < arenaY + 1.85) {
            sw[key] = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
      }
      boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

      // Phase 2 & 3 Chrono Orbs
      if (boss.phase >= 2) {
        boss.orbTimer -= dt;
        const maxOrbs = state.doubleOrbs ? 5 : 3;
        if (boss.orbTimer <= 0 && boss.orbs.length < maxOrbs) {
          const tgt = boss.orbCounter % 2 === 0 ? st : sp;
          const dx = tgt.x - boss.x;
          const dz = tgt.z - boss.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          boss.orbs.push({
            id: `wp_orb_${++boss.orbCounter}`,
            x: boss.x,
            y: arenaY + 2.4,
            z: boss.z + 2.4,
            vx: (dx / len) * 6.8 * speedMult,
            vy: 0,
            vz: (dz / len) * 6.8 * speedMult,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
          boss.orbTimer = boss.phase === 3 ? 2.4 : 3.2;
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
          if (len < 2.8) {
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
          if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.3 && Math.abs(body.y + 0.9 - orb.y) < 1.5) {
            orb.done = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
        if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 30) orb.done = true;
      }
      boss.orbs = boss.orbs.filter((o) => !o.done);

      // Phase 3 telegraphed chime meteors
      if (boss.phase === 3) {
        boss.meteorTimer -= dt;
        if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
          const pick = Math.random() < 0.5 ? st : sp;
          boss.meteors.push({ x: pick.x, z: pick.z, timer: 0, maxTimer: 1.55, radius: 2.4, detonated: false });
          boss.meteorTimer = 2.6;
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

      // Live HUD objective
      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Core EXPOSED! Spark blasts it or slams an Anvil!'
          : 'Phase 1: Jump chime shockwaves! Stitch freezes Warden Pendulum (Primary).';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Freeze Chrono Orbs (Stitch) and hurl them back (Spark)!';
      } else {
        state.objective = 'Phase 3: Evade falling Chime Weights & shatter the Warden’s final gear!';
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
    chapterId: 'ch2',
    biome: 'clockwork',
    kit: 'kit_clockwork',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Enter the Belfry Chimeway — check the right balcony for Spinner Sweepers!',
    banter: ['ch2_intro'],
  });
}

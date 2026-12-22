import { PuzzleWorldBuilder } from '../puzzle_engine.js';

export function createAct4Ch7(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Zone 1: Echo Concourse (z: 8 -> -20, top y = 0.75)
  b.addDeck('ch7_z1_deck', 0, 0, 0, 20, 1.5, 16, 'ceramic');
  b.addDualSyncPads('ch7_z1_sync', [
    { x: -6.2, y: 1.55, z: -4.0, role: 'stitch' },
    { x: 0, y: 1.55, z: -5.2, role: 'coop' },
    { x: 6.2, y: 1.55, z: -4.0, role: 'spark' },
  ], 'ch7_gate_1', 3.5);

  b.addDeck('ch7_z1_bridge', 0, 0, -14, 12, 1.5, 12, 'glass');
  b.addGate('ch7_gate_1', 0, 3.35, -14, 11.4, 5.2, 1.2, 'glass', 6.4);

  // Zone 2: Zero-G Monorail Depot & Echo-Swap Gate Bypass (z: -20 -> -72)
  b.addDeck('ch7_z2_entry', 0, 0, -27, 18, 1.5, 14, 'ceramic');
  b.addCheckpoint(
    'ch7_cp2',
    2,
    0,
    0.75,
    -23,
    16,
    'Zone 2: Ride the Zero-G Monorail across the astral gap — claim the memory alcove on the west!',
    ['ch7_z2_monorail']
  );

  // Monorail moving ferry (gap -34 -> -56 bridged smoothly by ferry + side hover well)
  b.addMovingFerry('ch7_mono_1', 0, 0.3, -37.2, 0, 2.3, -52.8, 6.2, 5.6, 'oscillate', 0.78, 'ceramic');
  b.addGravityWell('ch7_well_mono', 6.8, 0.75, -39.0, 3.4, 7.0, 48, true);
  b.addDeck('ch7_mono_flank', 11.5, 2.0, -47.5, 5.5, 1.2, 8.0, 'glass');

  // West alcove with Memory Shrine mem_13 (reachable via step tile, zero overlap with z2_entry)
  b.addDeck('ch7_mem13_step', -11.5, 0.6, -36.5, 4.4, 1.2, 3.8, 'brass');
  b.addDeck('ch7_mem13_island', -13.5, 1.0, -43.5, 7.2, 1.4, 7.2, 'ceramic');
  b.addMemoryShrine('mem_13', -13.5, 1.7, -43.5);

  // Upper depot with Echo-Swap Laser Gate bypass
  b.addDeck('ch7_z2_upper', 0, 2.0, -64, 18, 1.5, 16, 'ceramic');
  b.addDeck('ch7_z2_bypass', -12.6, 2.0, -64.5, 5.4, 1.4, 14.0, 'brass');
  b.addGravityWell('ch7_well_bypass', -12.6, 2.7, -56.2, 2.6, 5.0, 44, true);
  b.addGate('ch7_gate_2', 0, 5.35, -65.0, 17.6, 5.2, 1.2, 'laser', 6.6);
  b.addDualSyncPads('ch7_z2_echo_sync', [
    { x: -5.8, y: 3.55, z: -60.0, role: 'coop' },
    { x: -12.6, y: 3.5, z: -68.5, role: 'stitch' },
    { x: 5.8, y: 3.55, z: -60.0, role: 'spark' },
  ], 'ch7_gate_2', 3.8);

  // Zone 3: Ascending Gravity Wells (z: -72 -> -113, climbing y=2.75 -> 15.25)
  b.addCheckpoint(
    'ch7_cp3',
    3,
    0,
    2.75,
    -69.5,
    16,
    'Zone 3: Ascend the Gravity Wells! Spark can toggle dormant lifts with Secondary.',
    ['ch7_z3_wells']
  );

  b.addGravityWell('ch7_well_1', 0, 2.75, -77.2, 3.8, 8.8, 52, true);
  b.addDeck('ch7_z3_t1', 0, 8.0, -87, 14, 1.5, 10, 'ceramic');
  b.addGravityWell('ch7_well_2', -5.6, 8.75, -95.2, 3.6, 9.2, 54, true);
  b.addGravityWell('ch7_well_3', 5.6, 8.75, -95.2, 3.6, 9.2, 54, false);
  b.addGrappleHook('ch7_hook_z3l', -4.2, 17.5, -96.0, true);
  b.addGrappleHook('ch7_hook_z3r', 4.2, 17.5, -96.0, true);

  b.addDeck('ch7_z4_deck_entry', 0, 14.5, -106, 18, 1.5, 14, 'ceramic');

  // Zone 4: Shattered Echo Chasm & Side Rift Portal rift4 (z: -113 -> -147)
  b.addCheckpoint(
    'ch7_cp4',
    4,
    0,
    15.25,
    -102.5,
    16,
    'Zone 4: Cross the crumbling astral tiles — detour east for Side Rift: Mirror-Mind Maze!',
    ['ch7_z4_rift']
  );
  b.addRigidCube('ch7_cube_1', -4.8, 16.5, -109.5, 1.6, 'ceramic', true);

  b.addCrumblingTile('ch7_crumb_1', -3.0, 14.9, -117.2, 4.6, 4.4, 0.95, 3.0, 'hazard');
  b.addCrumblingTile('ch7_crumb_2', 3.0, 14.9, -123.0, 4.6, 4.4, 0.95, 3.0, 'hazard');
  b.addCrumblingTile('ch7_crumb_3', 0, 14.9, -128.8, 4.8, 4.4, 0.95, 3.0, 'hazard');

  // East Side Rift platform (rift4: Mirror-Mind Maze) — clean gap from crumb_2 right edge (5.3)
  b.addDeck('ch7_rift4_bridge', 8.6, 14.5, -123.0, 4.8, 1.5, 4.4, 'glass');
  b.addDeck('ch7_rift4_deck', 16.2, 14.5, -123.0, 9.6, 1.5, 9.6, 'ceramic');
  b.addSidePortal('rift', 'rift4', 'Mirror-Mind Maze', 16.2, 15.25, -123.0);

  // Zone 5: Harmonic Chime Logic Relay Vault (z: -133 -> -161)
  b.addDeck('ch7_z5_deck', 0, 14.5, -140, 20, 1.5, 14, 'ceramic');
  b.addCheckpoint(
    'ch7_cp5',
    5,
    0,
    15.25,
    -136.0,
    16,
    'Zone 5: Trigger the Harmonic Chime Relay nodes in alternating Stitch -> Spark sequence!',
    ['ch7_z5_relay']
  );

  b.addLogicRelayPuzzle('ch7_relay_1', [
    { x: -6.5, y: 16.05, z: -139.5, role: 'stitch' },
    { x: 6.5, y: 16.05, z: -139.5, role: 'spark' },
    { x: -6.5, y: 16.05, z: -144.2, role: 'stitch' },
    { x: 6.5, y: 16.05, z: -144.2, role: 'spark' },
  ], 'ch7_gate_relay', 6.5);

  // West shrine balcony with mem_14 (2.0m gap from main deck x=-10)
  b.addDeck('ch7_mem14_deck', -15.6, 15.0, -140.0, 7.2, 1.5, 7.2, 'brass');
  b.addMemoryShrine('mem_14', -15.6, 15.75, -140.0);

  b.addDeck('ch7_z5_bridge', 0, 14.5, -154, 12, 1.5, 14, 'glass');
  b.addGate('ch7_gate_relay', 0, 17.85, -154, 11.4, 5.2, 1.2, 'brass', 6.5);

  // Zone 6: Astral Monorail Terminus & Echo Finale (z: -161 -> -207)
  b.addDeck('ch7_z6_deck', 0, 14.5, -172, 20, 1.5, 22, 'ceramic');
  b.addCheckpoint(
    'ch7_cp6',
    6,
    0,
    15.25,
    -164.5,
    16,
    'Zone 6: Hold all 3 Echo Terminus Pads with Stitch Clone, Cube, and both heroes!',
    ['ch7_z6_terminus']
  );

  b.addRigidCube('ch7_cube_2', 4.6, 16.3, -168.5, 1.6, 'brass', true);
  b.addDualSyncPads('ch7_z6_sync', [
    { x: -6.8, y: 16.05, z: -172.0, role: 'stitch' },
    { x: 0, y: 16.05, z: -177.2, role: 'coop' },
    { x: 6.8, y: 16.05, z: -172.0, role: 'spark' },
  ], 'ch7_gate_exit', 4.0);

  b.addDeck('ch7_z6_exit_bridge', 0, 14.5, -188, 10, 1.5, 10, 'glass');
  b.addGate('ch7_gate_exit', 0, 17.85, -186, 9.6, 5.2, 1.2, 'glass', 6.5);
  b.addDeck('ch7_exit_deck', 0, 14.5, -200, 18, 1.5, 14, 'ceramic');
  b.addExitPortal(0, 15.25, -201.0);

  return b.buildLevel({
    chapterId: 'ch7',
    biome: 'astral',
    kit: 'kit_astral',
    spawns: {
      stitch: { x: -3.2, y: 1.7, z: 4.5 },
      spark: { x: 3.2, y: 1.7, z: 4.5 },
    },
    introObjective: 'Zone 1: Leave Stitch’s Echo Clone on the center pad while both heroes sync the outer pads!',
    banter: ['ch7_intro'],
  });
}

export function createAct4Ch8(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // Zone 1: Pip's Workbench Memory (z: 8 -> -18, top y = 0.75)
  b.addDeck('ch8_z1_deck', 0, 0, 0, 18, 1.5, 16, 'oak');
  b.addDeck('ch8_mem15_shelf', -13.5, 1.4, -2.0, 6.8, 1.4, 6.8, 'brass');
  b.addMemoryShrine('mem_15', -13.5, 2.1, -2.0);
  b.addRamp('ch8_z1_ramp', 0, 1.0, -13, 8, 1.2, 10, -2.0, 'oak', 'z');

  // Zone 2: Nova's Drafting Deck & Minigame Portal mg4 (z: -18 -> -46, top y = 2.6)
  b.addDeck('ch8_z2_deck', 0, 1.85, -27, 20, 1.5, 18, 'ceramic');
  b.addCheckpoint(
    'ch8_cp2',
    2,
    0,
    2.6,
    -21.0,
    16,
    'Zone 2: Sync the Drafting Pads to lift the Studio Seal — visit Sky-Ring Sprint on the east wing!',
    ['ch8_z2_draft']
  );

  // East wing with Minigame Portal mg4 (Sky-Ring Sprint)
  b.addDeck('ch8_mg4_wing', 14.8, 1.85, -27, 8.2, 1.5, 9.2, 'glass');
  b.addSidePortal('minigame', 'mg4', 'Sky-Ring Sprint', 14.8, 2.6, -27.0);

  b.addDualSyncPads('ch8_z2_sync', [
    { x: -6.0, y: 3.4, z: -28.0, role: 'stitch' },
    { x: 0, y: 3.4, z: -31.5, role: 'coop' },
    { x: 6.0, y: 3.4, z: -28.0, role: 'spark' },
  ], 'ch8_gate_studio', 3.5);

  b.addDeck('ch8_z2_bridge', 0, 1.85, -41, 10, 1.5, 10, 'oak');
  b.addGate('ch8_gate_studio', 0, 5.2, -39.5, 9.6, 5.2, 1.2, 'brass', 6.5);

  // Zone 3: Shattered Blueprint Archive (z: -46 -> -68, top y = 2.6)
  b.addDeck('ch8_z3_deck', 0, 1.85, -53, 18, 1.5, 14, 'felt');
  b.addCheckpoint(
    'ch8_cp3',
    3,
    0,
    2.6,
    -49.0,
    16,
    'Zone 3: Ride the twin Blueprint Gravity Wells up into the Forgotten Studio Loft!',
    ['ch8_z3_loft']
  );
  b.addGravityWell('ch8_well_l', -5.4, 2.6, -63.8, 3.5, 8.0, 52, true);
  b.addGravityWell('ch8_well_r', 5.4, 2.6, -63.8, 3.5, 8.0, 52, true);

  // Zone 4: Upper Garage Loft & Logic Relay (z: -68 -> -96, top y = 8.75 -> ramp down to boss floor top 0.8)
  b.addDeck('ch8_z4_deck', 0, 8.0, -77, 20, 1.5, 18, 'oak');
  b.addCheckpoint(
    'ch8_cp4',
    4,
    0,
    8.75,
    -70.5,
    16,
    'Zone 4: Unravel the 3-node studio chime lock & find the hidden prototype sketch!',
    ['ch8_z4_sketch']
  );
  b.addDeck('ch8_mem16_alcove', 14.4, 8.0, -77, 7.0, 1.5, 7.0, 'glass');
  b.addMemoryShrine('mem_16', 14.4, 8.75, -77.0);

  b.addLogicRelayPuzzle('ch8_relay_1', [
    { x: -6.0, y: 9.55, z: -76.5, role: 'stitch' },
    { x: 6.0, y: 9.55, z: -76.5, role: 'spark' },
    { x: 0, y: 9.55, z: -82.0, role: 'stitch' },
  ], 'ch8_gate_boss', 6.5);

  b.addGate('ch8_gate_boss', 0, 11.35, -85.2, 10.5, 5.2, 1.2, 'glass', 6.5);
  // Sweeping descent ramp from studio loft (top 8.75 at z=-86) into the sunken boss stage (top 0.8 at z=-106)
  b.addRamp('ch8_boss_ramp', 0, 4.175, -96, 10, 1.2, 20, 7.95, 'oak', 'z');

  // Zone 5: The Censor Sentinel Arena (z: -106 -> -140, top y = 0.8 so visual rings/orbs match main.js!)
  b.addDeck('ch8_arena_south', 0, 0, -110.5, 24, 1.6, 9, 'oak');
  b.addDeck('ch8_arena_north', 0, 0, -135.5, 24, 1.6, 11, 'ceramic');
  b.addDeck('ch8_arena_west', -15.0, 0, -122.5, 5.2, 1.6, 15, 'brass');
  b.addDeck('ch8_arena_east', 15.0, 0, -122.5, 5.2, 1.6, 15, 'brass');

  // 3x3 grid of erasing crumbling floor tiles covering the core arena (-120..-105 -> shifted to -130..-115)
  const colXs = [-8.1, 0, 8.1];
  const rowZs = [-117.5, -122.5, -127.5];
  const arenaTiles = [];
  for (let r = 0; r < rowZs.length; r++) {
    for (let c = 0; c < colXs.length; c++) {
      b.addCrumblingTile(`ch8_tile_${r}_${c}`, colXs[c], 0.45, rowZs[r], 7.6, 4.7, 1.15, 3.8, 'hazard');
      arenaTiles.push(b.crumbleTiles[b.crumbleTiles.length - 1]);
    }
  }

  b.addCheckpoint(
    'ch8_cp5',
    5,
    0,
    0.8,
    -108.5,
    18,
    'Boss — The Censor Sentinel: Bait Ink-Core shots with Echo Clone & reflect frozen orbs!',
    ['ch8_boss_intro']
  );

  // Boss: The Censor Sentinel (3-Phase Boss)
  const boss = {
    kind: 'censor_sentinel',
    name: 'The Censor Sentinel',
    x: 0,
    y: 4.6,
    z: -134.5,
    hp: 100,
    maxHp: 100,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    coreExposeTimer: 0,
    shockwaveTimer: 3.4,
    shockwaves: [],
    orbTimer: 2.8,
    orbs: [],
    meteors: [],
    meteorTimer: 4.2,
    eraseTimer: 4.5,
    damageFlash: 0,
    stitchChanneling: false,
    sparkChanneling: false,
    finalOverloadProgress: 0,
    orbCounter: 0,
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
        boss.eraseTimer = 1.6;
      } else if (boss.phase === 2 && boss.hp <= 33) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        boss.eraseTimer = 1.2;
      }
    },
    onSlam(body) {
      if (boss.defeated) return;
      const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
      if (dist < 10.0) {
        boss.coreExposed = true;
        boss.coreExposeTimer = Math.max(boss.coreExposeTimer, 4.0);
        boss.onDamage(12 * (physics.modifiers?.bossDamageMult || 1.0));
      }
    },
  };

  let levelStateRef = null;
  const restoreTiles = () => {
    for (const t of arenaTiles) {
      t.state = 'solid';
      t.col.active = true;
      t.timer = 0;
    }
  };

  b.setBoss(
    boss,
    (dt, state, phys, fx) => {
      levelStateRef = state;
      if (boss.defeated) return;
      const stitch = phys.bodies.stitch;
      const spark = phys.bodies.spark;
      const speedMult = state.overclockMult || 1.0;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);

      if (boss.hp <= 0) {
        boss.defeated = true;
        state.completed = true;
        restoreTiles();
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'victory', pos: { x: boss.x, y: boss.y, z: boss.z } });
        return;
      }

      // Wipe recovery resets current phase hazards & restores erased floor
      if (stitch.downed && spark.downed) {
        phys.reviveBody('stitch', true);
        phys.reviveBody('spark', true);
        phys.respawnBodyAtCheckpoint('stitch');
        phys.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        restoreTiles();
        fx({ kind: 'phase_reset', text: 'Studio Draft Restored — Retrying Phase!' });
        return;
      }

      // Shield rotation & phase lock timer
      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0) {
          boss.shieldLocked = false;
          if (boss.coreExposeTimer <= 0) boss.coreExposed = false;
        }
      } else {
        boss.shieldAngle += dt * speedMult * (boss.phase === 1 ? 1.15 : boss.phase === 2 ? 1.55 : 2.0);
      }

      if (boss.coreExposeTimer > 0) {
        boss.coreExposeTimer -= dt;
        boss.coreExposed = true;
        if (boss.coreExposeTimer <= 0 && !boss.shieldLocked) boss.coreExposed = false;
      }

      // Jumpable shockwaves radiating from sentinel dais
      boss.shockwaveTimer -= dt * speedMult;
      if (boss.shockwaveTimer <= 0) {
        boss.shockwaves.push({ r: 2.0, maxR: 28, y: 1.0, hitStitch: false, hitSpark: false });
        boss.shockwaveTimer = boss.phase === 1 ? 3.8 : boss.phase === 2 ? 3.1 : 2.4;
        fx({ kind: 'boss_laser', pos: { x: boss.x, y: 1.2, z: boss.z } });
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * speedMult * (boss.phase === 3 ? 10.6 : 8.2);
        for (const [role, body, key] of [['stitch', stitch, 'hitStitch'], ['spark', spark, 'hitSpark']]) {
          if (sw[key] || body.downed) continue;
          const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
          if (Math.abs(dist - sw.r) < 0.85 && body.y < 1.9) {
            sw[key] = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
      }
      boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

      // Floor-erasing redaction waves (Phases 2 & 3)
      if (boss.phase >= 2) {
        boss.eraseTimer -= dt * speedMult;
        if (boss.eraseTimer <= 0) {
          const solidTiles = arenaTiles.filter((t) => t.state === 'solid');
          const count = Math.min(solidTiles.length, boss.phase === 2 ? 2 : 3);
          for (let i = 0; i < count; i++) {
            const pick = solidTiles.splice(Math.floor(Math.random() * solidTiles.length), 1)[0];
            if (pick) {
              pick.state = 'gone';
              pick.col.active = false;
              pick.timer = boss.phase === 2 ? 4.2 : 3.6;
            }
          }
          boss.eraseTimer = boss.phase === 2 ? 4.4 : 3.4;
          fx({ kind: 'boss_erase', text: 'Censor Sentinel erased floor drafts!' });
        }
      }

      // Ink-Core orbs (baitable with Stitch Echo Clone!)
      const echo = state.mechanics?.echoClone;
      boss.orbTimer -= dt * speedMult;
      const orbCap = boss.phase === 3 ? 4 : 3;
      if (boss.orbTimer <= 0 && boss.orbs.length < orbCap) {
        const target = echo || (boss.orbCounter % 2 === 0 ? stitch : spark);
        const dx = target.x - boss.x;
        const dz = target.z - boss.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        const speed = boss.phase === 3 ? 7.8 : 6.4;
        boss.orbs.push({
          id: `censor_orb_${++boss.orbCounter}`,
          x: boss.x,
          y: 2.3,
          z: boss.z + 2.2,
          vx: (dx / len) * speed,
          vy: 0,
          vz: (dz / len) * speed,
          frozen: false,
          freezeTimer: 0,
          reflected: false,
          baitedByEcho: Boolean(echo),
        });
        boss.orbTimer = boss.phase === 1 ? 3.5 : boss.phase === 2 ? 2.7 : 2.1;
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
            boss.coreExposed = true;
            boss.coreExposeTimer = 5.0;
            boss.onDamage(18 * (phys.modifiers?.bossDamageMult || 1.0));
            fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
          }
          continue;
        }
        orb.x += orb.vx * dt;
        orb.z += orb.vz * dt;

        // If orb hits Stitch's Echo Clone, the Sentinel overcommits and exposes its core!
        if (echo && Math.hypot(echo.x - orb.x, echo.z - orb.z) < 1.8) {
          orb.done = true;
          boss.coreExposed = true;
          boss.coreExposeTimer = 5.5;
          fx({ kind: 'boss_exposed', text: 'Decoy Baited! Sentinel Core Exposed!' });
          continue;
        }

        for (const [role, body] of [['stitch', stitch], ['spark', spark]]) {
          if (body.downed) continue;
          if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.3 && Math.abs(body.y + 0.9 - orb.y) < 1.4) {
            orb.done = true;
            phys.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
        if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 30) orb.done = true;
      }
      boss.orbs = boss.orbs.filter((o) => !o.done);

      // Phase 3 telegraphed redaction meteors
      if (boss.phase === 3) {
        boss.meteorTimer -= dt * speedMult;
        if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
          const pick = Math.random() < 0.5 ? stitch : spark;
          boss.meteors.push({ x: pick.x, z: pick.z, timer: 0, maxTimer: 1.5, radius: 2.3, detonated: false });
          boss.meteorTimer = 2.6;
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

      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Core EXPOSED! Blast the Sentinel or reflect a frozen Ink-Core!'
          : 'Phase 1: Spawn an Echo Clone decoy to bait Ink-Cores, or Phase-Lock the armor ring!';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Sentinel is erasing floor drafts! Stay agile on outer catwalks & reflect Ink-Cores!';
      } else {
        state.objective = 'Phase 3: Redaction Storm! Dodge meteors, jump shockwaves & finish the Sentinel!';
      }

      if (levelStateRef && boss.hp <= 0) {
        boss.defeated = true;
        levelStateRef.completed = true;
      }
    },
    (botRole) => ({
      x: botRole === 'stitch' ? -6.5 : 6.5,
      z: -112.0,
      action: botRole === 'stitch' ? (!boss.coreExposed ? 'primary' : null) : (boss.coreExposed ? 'primary' : null),
    })
  );

  return b.buildLevel({
    chapterId: 'ch8',
    biome: 'astral',
    kit: 'kit_astral',
    spawns: {
      stitch: { x: -3.0, y: 1.7, z: 4.0 },
      spark: { x: 3.0, y: 1.7, z: 4.0 },
    },
    introObjective: 'Zone 1: Walk Pip & Nova’s floating garage memories — claim the drafting alcove memory!',
    banter: ['ch8_intro'],
  });
}

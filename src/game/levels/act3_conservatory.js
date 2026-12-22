import { PuzzleWorldBuilder } from '../puzzle_engine.js';

/**
 * Act III, Chapter 5: The Phantom Greenhouse
 * Biome: verdant | Kit: kit_verdant | 6 luminous conservatory zones (~267m along -Z)
 * Features: Sun-Lantern Phantom Vine bridges, Deployed Lantern dual-crossing,
 * Quantum-Blink laser grates + breakers, Spore-Trampoline canopy ascents (+ backup lifts),
 * Harmonic Logic Relay puzzle, Side Rift portal (rift3: Neon Rhythm Highway),
 * and Memory Shrines mem_09 & mem_10.
 */
export function createAct3Ch5(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // ── Zone 1: Conservatory Atrium & First Phantom Bridge (z: +7 to -31.5, yTop: 0)
  b.addDeck('ch5_v1_start', 0, -0.75, 0, 20, 1.5, 14, 'moss');
  b.addPhantomBridge('ch5_v1_pb1', 0, -0.35, -12.2, 6.4, 10.0);
  b.addDeck('ch5_v1_land', 0, -0.75, -24.5, 18, 1.5, 14, 'moss');

  // Side Rift Balcony (rift3: Neon Rhythm Highway)
  b.addDeck('ch5_v1_rift_deck', 14.2, -0.75, -24.5, 9.8, 1.5, 10.0, 'glass');
  b.addSidePortal('rift', 'rift3', 'Neon Rhythm Highway', 14.5, 0.0, -24.5);

  // ── Zone 2: Quantum-Blink Laser Trellises (z: -31.6 to -69.5, yTop: 0 -> 2.5)
  b.addCheckpoint(
    'ch5_cp_z2',
    2,
    0,
    0,
    -29.0,
    14,
    'Zone 2: Spark Quantum-Blinks through Laser Trellises and trips the Breakers for Stitch!',
    ['ch5_zone2']
  );
  b.addDeck('ch5_v2_hall', 0, -0.75, -45.5, 16, 1.5, 27.8, 'moss');
  b.addLaserGrate('ch5_v2_laser1', 0, 2.3, -40.5, 15.8, 4.6, 0.8, { x: 4.5, y: 1.0, z: -44.5 });

  // Left glass conservatory alcove for Memory Shrine mem_09
  b.addDeck('ch5_v2_mem_deck', -12.5, -0.75, -45.5, 8.5, 1.5, 8.0, 'glass');
  b.addLaserGrate('ch5_v2_mem_grate', -8.3, 2.3, -45.5, 0.8, 4.6, 7.6, null);
  b.addMemoryShrine('mem_09', -13.5, 0.0, -45.5);

  b.addLaserGrate('ch5_v2_laser2', 0, 2.3, -51.5, 15.8, 4.6, 0.8, { x: -4.5, y: 1.0, z: -55.5 });
  b.addRamp('ch5_v2_ramp', 0, 0.85, -64.5, 9.0, 0.8, 10.0, -2.5, 'moss', 'z');

  // ── Zone 3: Deployed Lantern Dual-Crossing (z: -69.6 to -110.5, yTop: 2.5) ──
  b.addDeck('ch5_v3_entry', 0, 1.75, -75.6, 18, 1.5, 12, 'moss');
  b.addCheckpoint(
    'ch5_cp_z3',
    3,
    0,
    2.5,
    -73.0,
    14,
    'Zone 3: Stitch deploys a Sun-Lantern on the left vine bridge while lighting the right one with their Aura!',
    ['ch5_zone3']
  );
  b.addPhantomBridge('ch5_v3_pb_l', -5.2, 2.15, -87.0, 5.2, 10.6);
  b.addPhantomBridge('ch5_v3_pb_r', 5.2, 2.15, -87.0, 5.2, 10.6);
  b.addDeck('ch5_v3_far', 0, 1.75, -101.5, 20, 1.5, 18, 'moss');
  b.addGate('ch5_v3_gate', 0, 5.3, -109.0, 12.0, 5.6, 1.2, 'brass', 6.8);
  b.addDeck('ch5_v3_wall_l', -8.0, 5.3, -109.0, 4.0, 5.6, 1.2, 'glass', { archStyle: 'wall' });
  b.addDeck('ch5_v3_wall_r', 8.0, 5.3, -109.0, 4.0, 5.6, 1.2, 'glass', { archStyle: 'wall' });
  b.addDualSyncPads(
    'ch5_v3_sync',
    [
      { x: -6.0, y: 2.9, z: -102.5, role: 'stitch' },
      { x: 6.0, y: 2.9, z: -102.5, role: 'spark' },
    ],
    'ch5_v3_gate',
    3.0
  );

  // ── Zone 4: Spore-Trampoline Canopy Ascent (z: -110.5 to -152.5, yTop: 2.5 -> 16.5)
  b.addDeck('ch5_v4_base', 0, 1.75, -116.5, 18, 1.5, 12, 'moss');
  b.addCheckpoint(
    'ch5_cp_z4',
    4,
    0,
    2.5,
    -113.0,
    14,
    'Zone 4: Spark sprouts Spore Trampolines to bounce straight into the sunlit glass canopy!',
    ['ch5_zone4']
  );
  b.addSporeSocket('ch5_v4_spore1', 0, 2.92, -120.0, 22.0);
  b.addMovingFerry('ch5_v4_lift1', 10.2, 2.9, -120.5, 10.2, 9.1, -125.0, 3.8, 3.8, 'oscillate', 0.85, 'moss');
  b.addDeck('ch5_v4_tier1', 0, 8.25, -130.0, 16, 1.5, 12, 'moss');

  // Orchid platform detour for Memory Shrine mem_10
  b.addDeck('ch5_v4_mem_deck', -13.5, 8.25, -130.0, 6.5, 1.5, 6.5, 'glass');
  b.addMemoryShrine('mem_10', -13.5, 9.0, -130.0);

  b.addSporeSocket('ch5_v4_spore2', -4.0, 9.42, -133.5, 22.5);
  b.addMovingFerry('ch5_v4_lift2', 10.2, 9.4, -134.5, 10.2, 16.5, -139.0, 3.8, 3.8, 'oscillate', 0.85, 'moss');
  b.addDeck('ch5_v4_tier2', 0, 15.75, -145.5, 18, 1.5, 14, 'moss');

  // ── Zone 5: Harmonic Relay Conservatory (z: -153 to -193, yTop: 16.5) ───────
  b.addCheckpoint(
    'ch5_cp_z5',
    5,
    0,
    16.5,
    -150.0,
    14,
    'Zone 5: Trigger the 4 Harmonic Relay pads in sequence while blinking the mid-hall laser trellis!',
    ['ch5_zone5']
  );
  b.addDeck('ch5_v5_hall', 0, 15.75, -173.0, 22, 1.5, 40, 'moss');
  b.addLaserGrate('ch5_v5_laser', 0, 18.8, -172.5, 21.8, 4.6, 0.8, { x: 0, y: 17.5, z: -176.2 });
  b.addGate('ch5_v5_gate', 0, 19.4, -191.5, 12.0, 5.6, 1.2, 'brass', 6.8);
  b.addDeck('ch5_v5_wall_l', -8.5, 19.4, -191.5, 5.0, 5.6, 1.2, 'glass', { archStyle: 'wall' });
  b.addDeck('ch5_v5_wall_r', 8.5, 19.4, -191.5, 5.0, 5.6, 1.2, 'glass', { archStyle: 'wall' });
  b.addLogicRelayPuzzle(
    'ch5_v5_relay',
    [
      { x: -6.0, y: 16.9, z: -162.0, role: 'stitch' },
      { x: 6.0, y: 16.9, z: -169.0, role: 'spark' },
      { x: -6.0, y: 16.9, z: -176.0, role: 'stitch' },
      { x: 6.0, y: 16.9, z: -183.0, role: 'spark' },
    ],
    'ch5_v5_gate',
    6.0
  );

  // ── Zone 6: Geodesic Canopy Exit (z: -193.1 to -260.0, yTop: 16.5 -> 20.5) ───
  b.addDeck('ch5_v6_entry', 0, 15.75, -199.1, 16, 1.5, 12, 'moss');
  b.addCheckpoint(
    'ch5_cp_z6',
    6,
    0,
    16.5,
    -196.0,
    14,
    'Zone 6: Carry your Sun-Lantern across the twin Phantom Vine bridges to the Greenhouse Exit!',
    ['ch5_zone6']
  );
  b.addPhantomBridge('ch5_v6_pb1', 0, 16.15, -210.5, 6.4, 10.6);
  b.addDeck('ch5_v6_mid', 0, 15.75, -221.0, 10, 1.5, 10, 'moss');
  b.addPhantomBridge('ch5_v6_pb2', 0, 16.15, -231.5, 6.4, 10.6);
  b.addRamp('ch5_v6_ramp', 0, 18.1, -240.9, 9.0, 0.8, 8.0, -4.0, 'moss', 'z');
  b.addDeck('ch5_v6_exit', 0, 19.75, -252.5, 18, 1.5, 15, 'moss');
  b.addExitPortal(0, 20.5, -255.0);

  return b.buildLevel({
    chapterId: 'ch5',
    biome: 'verdant',
    kit: 'kit_verdant',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Illuminate the Phantom Vine bridge with Stitch’s Sun-Lantern and explore the right Rift!',
    banter: ['ch5_intro'],
  });
}

/**
 * Act III, Chapter 6: Heart of the Bramble
 * Biome: verdant | Kit: kit_verdant | 5 twilight canopy zones (~211m)
 * Features: Minigame portal (mg3: Falling Tile Panic), laser trellis blink gauntlet,
 * dual spore ascent, crumbling bramble arch, Memory Shrines mem_11 & mem_12,
 * and 3-Phase Boss: Thorn-Weaver Hydra (lantern-exposed weak cores & sweeping spore orbs!).
 */
export function createAct3Ch6(physics) {
  physics.clear();
  const b = new PuzzleWorldBuilder(physics);

  // ── Zone 1: Twilight Glass Gate & Minigame Spur (z: +7 to -32.5, yTop: 0) ───
  b.addDeck('ch6_h1_start', 0, -0.75, 0, 20, 1.5, 14, 'moss');
  b.addPhantomBridge('ch6_h1_pb', 0, -0.35, -12.2, 6.4, 10.2);
  b.addDeck('ch6_h1_terrace', 0, -0.75, -25.0, 18, 1.5, 15, 'moss');

  // Minigame portal spur (mg3: Falling Tile Panic)
  b.addDeck('ch6_h1_mg_deck', -14.2, -0.75, -25.0, 9.8, 1.5, 10.0, 'glass');
  b.addSidePortal('minigame', 'mg3', 'Falling Tile Panic', -14.5, 0.0, -25.0);

  // ── Zone 2: Trellis Blink Gauntlet (z: -32.6 to -68.5, yTop: 0 -> 2.5) ───────
  b.addCheckpoint(
    'ch6_cp_z2',
    2,
    0,
    0,
    -29.0,
    14,
    'Zone 2: Quantum-Blink through the Laser Trellis — grab mem_11 along the right glass arch!',
    ['ch6_zone2']
  );
  b.addDeck('ch6_h2_walk', 0, -0.75, -45.5, 16, 1.5, 25.8, 'moss');
  b.addLaserGrate('ch6_h2_laser', 0, 2.3, -44.0, 15.8, 4.6, 0.8, { x: 0, y: 1.0, z: -49.5 });

  // Right alcove for Memory Shrine mem_11
  b.addDeck('ch6_h2_mem_deck', 12.6, -0.75, -44.0, 7.6, 1.5, 7.5, 'glass');
  b.addMemoryShrine('mem_11', 12.6, 0.0, -44.0);

  b.addRamp('ch6_h2_ramp', 0, 0.85, -63.5, 9.0, 0.8, 10.0, -2.5, 'moss', 'z');

  // ── Zone 3: Spore Canopy Ascent (z: -68.6 to -113, yTop: 2.5 -> 16.0) ────────
  b.addDeck('ch6_h3_base', 0, 1.75, -75.6, 18, 1.5, 14, 'moss');
  b.addCheckpoint(
    'ch6_cp_z3',
    3,
    0,
    2.5,
    -72.0,
    14,
    'Zone 3: Sprout consecutive Spore Trampolines to rise into the Heart of the Bramble!',
    ['ch6_zone3']
  );
  b.addSporeSocket('ch6_h3_spore1', 0, 2.92, -79.5, 22.0);
  b.addMovingFerry('ch6_h3_lift1', 10.2, 2.9, -80.5, 10.2, 9.1, -85.0, 3.8, 3.8, 'oscillate', 0.85, 'moss');
  b.addDeck('ch6_h3_mid', 0, 8.25, -90.0, 16, 1.5, 12, 'moss');

  b.addSporeSocket('ch6_h3_spore2', 4.0, 9.42, -93.0, 22.5);
  b.addMovingFerry('ch6_h3_lift2', -10.2, 9.4, -94.0, -10.2, 16.1, -99.0, 3.8, 3.8, 'oscillate', 0.85, 'moss');
  b.addDeck('ch6_h3_top', 0, 15.25, -106.0, 18, 1.5, 14, 'moss');

  // ── Zone 4: Crumbling Bramble Arch & Sanctuary (z: -113 to -160.4, yTop: 16 -> 18)
  b.addCheckpoint(
    'ch6_cp_z4',
    4,
    0,
    16.0,
    -109.5,
    14,
    'Zone 4: Leap the crumbling bramble tiles! Detour left via a Phantom Vine for mem_12.',
    ['ch6_zone4']
  );
  b.addCrumblingTile('ch6_h4_c1', -4.0, 15.65, -118.0, 5.0, 4.8, 1.0, 3.2, 'hazard');
  b.addCrumblingTile('ch6_h4_c2', 4.0, 15.65, -124.5, 5.0, 4.8, 1.0, 3.2, 'hazard');
  b.addDeck('ch6_h4_isle', 0, 15.25, -134.5, 14, 1.5, 10, 'moss');

  // Left Phantom Bridge detour to Memory Shrine mem_12
  b.addPhantomBridge('ch6_h4_pb_mem', -11.5, 15.65, -134.5, 8.6, 5.2);
  b.addDeck('ch6_h4_mem_deck', -19.5, 15.25, -134.5, 7.0, 1.5, 7.0, 'glass');
  b.addMemoryShrine('mem_12', -19.5, 16.0, -134.5);

  b.addPhantomBridge('ch6_h4_pb', 0, 15.65, -145.0, 6.6, 10.6);
  b.addRamp('ch6_h4_ramp', 0, 16.6, -155.4, 10.0, 0.8, 10.0, -2.0, 'moss', 'z');

  // ── Zone 5: Heart of the Bramble Boss Arena (z: -160.5 to -204.4, yTop: 18.0)
  b.addDeck('ch6_h5_entry', 0, 17.25, -165.0, 14, 1.5, 9, 'moss');
  b.addDeck('ch6_h5_arena', 0, 17.25, -187.0, 32, 1.5, 34.8, 'moss');
  b.addSporeSocket('ch6_h5_spore_l', -11.0, 18.42, -184.0, 19.5);
  b.addSporeSocket('ch6_h5_spore_r', 11.0, 18.42, -184.0, 19.5);
  b.addCheckpoint(
    'ch6_cp_boss',
    5,
    0,
    18.0,
    -173.0,
    18,
    'Boss: Thorn-Weaver Hydra! Shine or deploy the Sun-Lantern near the Hydra to expose its weak cores!',
    ['ch6_boss_intro']
  );

  let pendingPhaseFx = null;
  let pendingStateRef = null;
  const arenaY = 18.0;
  const boss = {
    kind: 'thorn_hydra',
    name: 'Thorn-Weaver Hydra',
    x: 0,
    y: arenaY + 4.8,
    z: -196.0,
    hp: 100,
    maxHp: 100,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    lanternLit: false,
    shockwaves: [],
    orbs: [],
    meteors: [],
    damageFlash: 0,
    shockwaveTimer: 3.0,
    orbTimer: 2.0,
    meteorTimer: 3.2,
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
        pendingPhaseFx = 'Phase 2: Twin Spore Volley — Keep the Sun-Lantern glowing near the Hydra!';
      } else if (boss.phase === 2 && boss.hp <= 33) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        pendingPhaseFx = 'Phase 3: Bramble Crown Frenzy — Dodge Seed Meteors & Prune the Core!';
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
      if (Math.hypot(body.x - boss.x, body.z - boss.z) < 14.0) {
        boss.shieldLocked = true;
        boss.shieldLockTimer = 4.5;
        boss.coreExposed = true;
        boss.onDamage(7);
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
          state.dialogueQueue.push(boss.phase === 2 ? 'ch6_boss_p2' : 'ch6_boss_p3');
          fx({ kind: 'boss_exposed', text: msg });
        }
      }
      if (boss.defeated) return;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);
      const st = phys.bodies.stitch;
      const sp = phys.bodies.spark;
      const m = state.mechanics;
      const speedMult = state.overclockMult || 1.0;

      if (st.downed && sp.downed) {
        phys.reviveBody('stitch', true);
        phys.reviveBody('spark', true);
        phys.respawnBodyAtCheckpoint('stitch');
        phys.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'phase_reset', text: 'Both Pods Fractured — Retrying Conservatory Phase!' });
        return;
      }

      // Lantern-exposed weak cores: either Stitch aura or Deployed Lantern within 16m opens the blooms!
      const lanternExposeRadius = 16.0 + (phys.modifiers?.lanternRadiusBonus || 0);
      const nearStitchAura = m.lanternActive && Math.hypot(st.x - boss.x, st.z - boss.z) <= lanternExposeRadius;
      const nearDeployed = m.deployedLanternPos && Math.hypot(m.deployedLanternPos.x - boss.x, m.deployedLanternPos.z - boss.z) <= lanternExposeRadius;
      boss.lanternLit = Boolean(nearStitchAura || nearDeployed);

      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0) {
          boss.shieldLocked = false;
        }
      } else {
        boss.shieldAngle += dt * speedMult * (boss.phase === 1 ? 1.05 : boss.phase === 2 ? 1.55 : 2.1);
        if (boss.phase >= 2) {
          boss.x = Math.sin(state.time * 0.85 * speedMult) * 6.5;
        }
      }
      boss.coreExposed = Boolean(boss.shieldLocked || boss.lanternLit);

      // Vine shockwaves (jump or sprout the side Spore Sockets!)
      boss.shockwaveTimer -= dt;
      if (boss.shockwaveTimer <= 0) {
        boss.shockwaves.push({ r: 2.2, maxR: 28, y: arenaY + 0.9, hitStitch: false, hitSpark: false });
        boss.shockwaveTimer = (boss.phase === 1 ? 3.8 : boss.phase === 2 ? 3.1 : 2.4) / speedMult;
        fx({ kind: 'boss_laser', pos: { x: boss.x, y: arenaY + 1.0, z: boss.z } });
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * speedMult * (boss.phase === 3 ? 11.0 : 8.6);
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

      // Sweeping Spore Orbs (active across all 3 phases, fanning across the arena!)
      boss.orbTimer -= dt;
      const maxOrbs = state.doubleOrbs ? 6 : 4;
      if (boss.orbTimer <= 0 && boss.orbs.length < maxOrbs) {
        const shots = boss.phase === 1 ? [0] : boss.phase === 2 ? [-0.32, 0.32] : [-0.45, 0, 0.45];
        const baseTarget = boss.orbCounter % 2 === 0 ? st : sp;
        const baseAngle = Math.atan2(baseTarget.x - boss.x, baseTarget.z - boss.z);
        for (const offset of shots) {
          if (boss.orbs.length >= maxOrbs) break;
          const a = baseAngle + offset;
          boss.orbs.push({
            id: `th_orb_${++boss.orbCounter}`,
            x: boss.x,
            y: arenaY + 2.4,
            z: boss.z + 2.4,
            vx: Math.sin(a) * 6.4 * speedMult,
            vy: 0,
            vz: Math.cos(a) * 6.4 * speedMult,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
        }
        boss.orbTimer = boss.phase === 1 ? 3.2 : boss.phase === 2 ? 2.8 : 2.3;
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

      // Phase 3 Bramble Seed Meteors
      if (boss.phase === 3) {
        boss.meteorTimer -= dt;
        if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
          const pick = Math.random() < 0.5 ? st : sp;
          boss.meteors.push({ x: pick.x, z: pick.z, timer: 0, maxTimer: 1.55, radius: 2.5, detonated: false });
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

      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Hydra blooms EXPOSED! Spark blasts the glowing core!'
          : 'Phase 1: Deploy or bring the Sun-Lantern within 16m of Thorn-Weaver Hydra!';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Dodge sweeping Spore Orbs & keep the Hydra illuminated!';
      } else {
        state.objective = 'Phase 3: Bounce past Bramble shockwaves & prune the final Hydra core!';
      }
    },
    (botRole) => {
      if (boss.defeated) return null;
      if (botRole === 'stitch') {
        return { x: -5.5, z: -183.5, action: !boss.coreExposed ? 'primary' : null };
      }
      return { x: 5.5, z: -183.5, action: boss.coreExposed ? 'primary' : null };
    }
  );

  return b.buildLevel({
    chapterId: 'ch6',
    biome: 'verdant',
    kit: 'kit_verdant',
    spawns: {
      stitch: { x: -3.2, y: 1.2, z: 3.5 },
      spark: { x: 3.2, y: 1.2, z: 3.5 },
    },
    introObjective: 'Zone 1: Cross the twilight Phantom Bridge — check left for Falling Tile Panic!',
    banter: ['ch6_intro'],
  });
}

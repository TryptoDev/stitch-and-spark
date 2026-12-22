import { PuzzleWorldBuilder } from '../puzzle_engine.js';
import { PLOT_TWISTS } from '../constants.js';

const MASTERY_RANKS = [
  { min: 1, max: 10, name: 'Novice Draft' },
  { min: 11, max: 20, name: 'Artisan Weave' },
  { min: 21, max: 30, name: 'Chrono Master' },
  { min: 31, max: 40, name: 'Rift Architect' },
  { min: 41, max: 50, name: 'Grand Loomkeeper' },
];

const BIOME_CONFIGS = {
  clockwork: {
    kit: 'kit_clockwork',
    deck: 'oak',
    accent: 'brass',
    wall: 'brass',
    hazard: 'hazard',
    bridge: 'brass',
  },
  foundry: {
    kit: 'kit_foundry',
    deck: 'foundry',
    accent: 'ceramic',
    wall: 'foundry',
    hazard: 'laser',
    bridge: 'ceramic',
  },
  verdant: {
    kit: 'kit_verdant',
    deck: 'moss',
    accent: 'oak',
    wall: 'moss',
    hazard: 'hazard',
    bridge: 'oak',
  },
  astral: {
    kit: 'kit_astral',
    deck: 'ceramic',
    accent: 'core',
    wall: 'ceramic',
    hazard: 'phantom',
    bridge: 'ceramic',
  },
  core: {
    kit: 'kit_core',
    deck: 'core',
    accent: 'brass',
    wall: 'core',
    hazard: 'laser',
    bridge: 'brass',
  },
};

const BIOME_IDS = Object.keys(BIOME_CONFIGS);

const BOSS_PREFIXES = [
  'Gilded', 'Fractured', 'Clockwork', 'Volt-Forged', 'Bramble',
  'Astral', 'Chrono', 'Prismatic', 'Obsidian', 'Grand',
];

const BOSS_TITLES = [
  'Pendulum Sovereign', 'Furnace Warden', 'Thorn Colossus', 'Echo Archivist',
  'Loom Sentinel', 'Rift Weaver', 'Spire Automaton', 'Core Leviathan',
];

const BOSS_ARCHETYPES = ['warden_pendulum', 'volt_goliath', 'thorn_hydra', 'censor_sentinel', 'archivist_prime'];

// Tracks previously layered plot-twist modifiers per PhysicsWorld instance so
// repeated expedition runs (e.g. retries or determinism checks) never double-stack twists.
const appliedTwistTracker = new WeakMap();

function normalizeTier(tier) {
  const n = Math.floor(Number(tier));
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(50, n));
}

function normalizeSeed(seed) {
  const s = String(seed ?? 'LOOM-1').trim().toUpperCase();
  return s || 'LOOM-1';
}

function getMasteryRank(tier) {
  for (let i = 0; i < MASTERY_RANKS.length; i++) {
    const r = MASTERY_RANKS[i];
    if (tier >= r.min && tier <= r.max) return { rankIndex: i, rankName: r.name };
  }
  return { rankIndex: 0, rankName: MASTERY_RANKS[0].name };
}

function hashSeedString(input) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Extra Murmur-style avalanche mixing so nearby seeds/tiers diverge widely
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function mulberry32(seedInt) {
  let a = seedInt >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(rng, list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function range(rng, min, max) {
  return min + (max - min) * rng();
}

function computeModifierEffects(modifiers) {
  const eff = {
    gravityMult: 1.0,
    overclockMult: 1.0,
    fragileMult: 1.0,
    dashCooldownMult: 1.0,
    speedMult: 1.0,
    doubleOrbs: false,
    eclipse: false,
    bonusMaxHp: 0,
    reviveSpeedMult: 1.0,
    threadMult: 1.0,
    lanternRadiusBonus: 0,
  };
  for (const mod of modifiers) {
    switch (mod.id) {
      case 'low_g': eff.gravityMult *= 0.78; break;
      case 'overclocked': eff.overclockMult *= 1.28; break;
      case 'fragile_tiles': eff.fragileMult *= 0.62; break;
      case 'turbo_thrusters':
        eff.dashCooldownMult *= 0.6;
        eff.speedMult *= 1.12;
        break;
      case 'double_orbs': eff.doubleOrbs = true; break;
      case 'eclipse_lantern':
        eff.eclipse = true;
        eff.lanternRadiusBonus += 2.0;
        break;
      case 'vital_surge':
        eff.bonusMaxHp += 1;
        eff.reviveSpeedMult *= 1.5;
        break;
      case 'thread_rush': eff.threadMult *= 1.5; break;
      default: break;
    }
  }
  return eff;
}

function applyTwistsIdempotently(physics, eff) {
  const cur = physics.modifiers || {};
  const prev = appliedTwistTracker.get(physics);
  const recoverMult = (key) => {
    const c = cur[key] ?? 1.0;
    if (prev && Math.abs(c - prev.result[key]) < 1e-6 && prev.delta[key] !== 0) {
      return c / prev.delta[key];
    }
    return c;
  };
  const recoverAdd = (key) => {
    const c = cur[key] ?? 0;
    if (prev && Math.abs(c - prev.result[key]) < 1e-6) {
      return c - prev.delta[key];
    }
    return c;
  };

  const nextMods = {
    ...cur,
    gravityMult: recoverMult('gravityMult') * eff.gravityMult,
    dashCooldownMult: recoverMult('dashCooldownMult') * eff.dashCooldownMult,
    speedMult: recoverMult('speedMult') * eff.speedMult,
    bonusMaxHp: recoverAdd('bonusMaxHp') + eff.bonusMaxHp,
    reviveSpeedMult: recoverMult('reviveSpeedMult') * eff.reviveSpeedMult,
    threadMult: recoverMult('threadMult') * eff.threadMult,
    lanternRadiusBonus: recoverAdd('lanternRadiusBonus') + eff.lanternRadiusBonus,
  };
  physics.applyModifiers(nextMods);
  appliedTwistTracker.set(physics, {
    delta: {
      gravityMult: eff.gravityMult,
      dashCooldownMult: eff.dashCooldownMult,
      speedMult: eff.speedMult,
      bonusMaxHp: eff.bonusMaxHp,
      reviveSpeedMult: eff.reviveSpeedMult,
      threadMult: eff.threadMult,
      lanternRadiusBonus: eff.lanternRadiusBonus,
    },
    result: {
      gravityMult: physics.modifiers.gravityMult,
      dashCooldownMult: physics.modifiers.dashCooldownMult,
      speedMult: physics.modifiers.speedMult,
      bonusMaxHp: physics.modifiers.bonusMaxHp,
      reviveSpeedMult: physics.modifiers.reviveSpeedMult,
      threadMult: physics.modifiers.threadMult,
      lanternRadiusBonus: physics.modifiers.lanternRadiusBonus,
    },
  });
}

// ---------------------------------------------------------------------------
// 24 Distinct Parameterized Co-op Room Archetype Builders
// Each builds entry deck at (0, y, z) advancing along -Z and returning { nextZ, nextY }.
// ---------------------------------------------------------------------------
function addRoomFrame(b, id, z, y, mat, entryDepth = 6, exitLen = 22, exitDepth = 6, nextY = y, width = 14) {
  b.addDeck(`${id}_entry`, 0, y, z - entryDepth * 0.5, width, 1.2, entryDepth, mat.deck);
  const nextZ = z - exitLen;
  b.addDeck(`${id}_exit`, 0, nextY, nextZ + exitDepth * 0.5, width, 1.2, exitDepth, mat.deck);
  return { nextZ, nextY, midZ: z - exitLen * 0.5 };
}

const ROOM_ARCHETYPES = [
  {
    id: 'spinning_wheels',
    name: 'Gear-Tooth Crossing',
    category: 'kinetic',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const radius = +range(rng, 3.8, 5.2).toFixed(2);
      const speed = +(range(rng, 0.78, 1.15) * (0.9 + diff * 0.35)).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y, 14);
      b.addSpinningWheel(`${id}_w1`, -2.6, y + 0.4, f.midZ + 2.8, radius, speed, true, mat.accent);
      b.addSpinningWheel(`${id}_w2`, 2.6, y + 0.4, f.midZ - 2.8, radius * 0.92, -speed, true, mat.accent);
      // Narrow mid safety rail so any kit can traverse cleanly
      b.addDeck(`${id}_pier`, 0, y, f.midZ, 3.2, 1.0, 12, mat.bridge, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'oscillating_ferries',
    name: 'Twin Sky-Ferry Span',
    category: 'timing',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const speed = +(range(rng, 0.75, 1.25) * (0.85 + diff * 0.4)).toFixed(2);
      const swingX = +range(rng, 4.0, 6.2).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 26, 5, y, 14);
      b.addMovingFerry(`${id}_f1`, -swingX, y, z - 9.5, swingX, y, z - 9.5, 5.2, 5.0, 'oscillate', speed, mat.bridge);
      b.addMovingFerry(`${id}_f2`, swingX, y, z - 16.5, -swingX, y, z - 16.5, 5.2, 5.0, 'oscillate', speed * 1.12, mat.accent);
      b.addDeck(`${id}_mid`, 0, y, f.midZ, 4.6, 1.0, 4.2, mat.deck, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'polarity_ferry',
    name: 'Magnetic Rail Conduit',
    category: 'foundry',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const span = Math.round(range(rng, 22, 28));
      const f = addRoomFrame(b, id, z, y, mat, 5, span, 5, y, 14);
      b.addMovingFerry(`${id}_mag`, -3.0, y, z - 8, -3.0, y, f.nextZ + 8, 5.4, 5.2, 'polarity', 1.0, mat.accent);
      // Flanking narrow stepping stones so non-foundry kits remain 100% completable
      b.addCrumblingTile(`${id}_step1`, 4.0, y, z - 8.5, 3.8, 3.8, 1.15, 2.8, mat.bridge);
      b.addCrumblingTile(`${id}_step2`, 4.0, y, f.midZ, 3.8, 3.8, 1.15, 2.8, mat.bridge);
      b.addCrumblingTile(`${id}_step3`, 4.0, y, f.nextZ + 8.5, 3.8, 3.8, 1.15, 2.8, mat.bridge);
      b.addRigidCube(`${id}_cube`, -3.0, y + 1.8, z - 3.0, 1.5, mat.accent, true);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'grapple_chasm',
    name: 'Pendulum Hook Abyss',
    category: 'traversal',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const hookY = y + range(rng, 6.2, 8.2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y, 14);
      b.addGrappleHook(`${id}_h1`, -3.2, hookY, z - 9.0, true);
      b.addGrappleHook(`${id}_h2`, 3.2, hookY, z - 15.0, true);
      // Mid island + bounce pads for players without grapple hooks
      b.addDeck(`${id}_isl_l`, -3.5, y - 0.5, z - 9.0, 4.2, 1.0, 4.2, mat.bridge, { bounceVy: 13.5, archStyle: 'bridge' });
      b.addDeck(`${id}_isl_m`, 0, y, f.midZ, 4.8, 1.0, 4.8, mat.deck, { archStyle: 'bridge' });
      b.addDeck(`${id}_isl_r`, 3.5, y - 0.5, z - 15.0, 4.2, 1.0, 4.2, mat.bridge, { bounceVy: 13.5, archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'wall_jump_shaft',
    name: 'Chime-Chimney Shaft',
    category: 'vertical',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const rise = Math.round(range(rng, 7, 10));
      const f = addRoomFrame(b, id, z, y, mat, 6, 22, 7, y + rise, 14);
      b.addDeck(`${id}_floor`, 0, y, z - 10, 12, 1.2, 10, mat.deck);
      b.addWallJumpShaft(`${id}_shaft`, 0, y + 0.6, z - 11.5, 5.4, rise + 0.6, 5.5, mat.wall);
      b.addRamp(`${id}_ramp`, -5.0, y + rise * 0.5, z - 11.5, 3.6, 1.0, 11.5, -rise, mat.bridge, 'z');
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'seesaw_lifts',
    name: 'Counterweight Seesaws',
    category: 'coop',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const rise = +range(rng, 4.0, 5.5).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 6, y, 14);
      b.addSeesawLifts(
        `${id}_ss`,
        { x: -3.6, y, z: f.midZ, w: 4.8, d: 6.4 },
        { x: 3.6, y, z: f.midZ, w: 4.8, d: 6.4 },
        rise
      );
      b.addDeck(`${id}_span_l`, -3.6, y, z - 6.5, 4.2, 1.0, 4.2, mat.bridge);
      b.addDeck(`${id}_span_r`, 3.6, y, f.nextZ + 6.5, 4.2, 1.0, 4.2, mat.bridge);
      b.addDeck(`${id}_center`, 0, y + 0.2, f.midZ, 2.2, 1.0, 10.5, mat.accent, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'vent_breaker',
    name: 'Maintenance Vent Relay',
    category: 'coop',
    build(ctx) {
      const { b, id, z, y, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 14);
      b.addDeck(`${id}_mid`, 0, y, f.midZ, 14, 1.2, 14, mat.deck);
      b.addGate(`${id}_gate`, 0, y + 3.0, z - 15.0, 10.5, 5.0, 1.2, mat.wall, 6.2);
      b.addLowVentAndBreaker(
        `${id}_vent`,
        { x: -4.6, y: y + 0.6, z: z - 11.5 },
        { x: 4.6, y: y + 1.5, z: z - 11.5 },
        `${id}_gate`
      );
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'crumbling_gauntlet',
    name: 'Fragile Folio Gauntlet',
    category: 'speed',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const delay = +Math.max(0.45, range(rng, 0.72, 1.15) - diff * 0.16).toFixed(2);
      const respawn = +range(rng, 2.8, 3.8).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 26, 5, y, 14);
      const cols = [-4.2, 0, 4.2];
      const rows = [z - 7.8, z - 13.0, z - 18.2];
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          b.addCrumblingTile(`${id}_ct_${r}_${c}`, cols[c], y, rows[r], 3.8, 4.0, delay, respawn, mat.hazard === 'laser' ? 'hazard' : mat.deck);
        }
      }
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'logic_relay',
    name: 'Harmonic Chime Lock',
    category: 'puzzle',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const windowSec = +range(rng, 4.5, 6.8).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 15);
      b.addDeck(`${id}_court`, 0, y, f.midZ, 15, 1.2, 14, mat.deck);
      b.addGate(`${id}_gate`, 0, y + 3.0, z - 16.0, 12.0, 5.2, 1.2, mat.wall, 6.5);
      const order = shuffle(rng, [-4.5, 0, 4.5]);
      b.addLogicRelayPuzzle(
        `${id}_relay`,
        order.map((nx, idx) => ({
          x: nx,
          y: y + 1.4,
          z: z - 8.2 - idx * 2.2,
          role: idx % 2 === 0 ? 'stitch' : 'spark',
        })),
        `${id}_gate`,
        windowSec
      );
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'mirror_crossing',
    name: 'Split-Reality Mirror Walk',
    category: 'puzzle',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y, 14);
      const tiles = [];
      for (let row = 0; row < 3; row++) {
        const tz = z - 7.5 - row * 4.5;
        const safeLeft = rng() < 0.5;
        tiles.push({ id: `${id}_m_${row}_l`, x: -2.6, y, z: tz, w: 4.4, d: 3.9, safe: safeLeft, realSide: 'stitch' });
        tiles.push({ id: `${id}_m_${row}_r`, x: 2.6, y, z: tz, w: 4.4, d: 3.9, safe: !safeLeft, realSide: 'spark' });
      }
      b.addMirrorTiles(tiles);
      // Narrow center safety beam for solo accessibility while rewarding mirror trust
      b.addDeck(`${id}_spine`, 0, y - 0.15, f.midZ, 1.8, 0.8, 15, mat.accent, { archStyle: 'trim' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'cube_push_pads',
    name: 'Counterweight Cube Vault',
    category: 'coop',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const offsetX = +range(rng, 3.6, 4.8).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 15);
      b.addDeck(`${id}_hall`, 0, y, f.midZ, 15, 1.2, 14, mat.deck);
      b.addGate(`${id}_gate`, 0, y + 3.0, z - 16.0, 12.0, 5.2, 1.2, mat.wall, 6.4);
      b.addDualSyncPads(
        `${id}_sync`,
        [
          { x: -offsetX, y: y + 1.4, z: z - 11.2, role: 'stitch' },
          { x: offsetX, y: y + 1.4, z: z - 11.2, role: 'spark' },
        ],
        `${id}_gate`,
        3.5
      );
      b.addRigidCube(`${id}_cube_l`, -offsetX, y + 1.6, z - 6.8, 1.6, mat.accent, true);
      b.addRigidCube(`${id}_cube_r`, offsetX, y + 1.6, z - 6.8, 1.6, mat.bridge, true);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'phantom_bridge',
    name: 'Lantern-Veil Crossing',
    category: 'verdant',
    build(ctx) {
      const { b, id, z, y, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y, 14);
      b.addPhantomBridge(`${id}_pb1`, -2.8, y, z - 9.0, 4.8, 7.6);
      b.addPhantomBridge(`${id}_pb2`, 2.8, y, z - 15.2, 4.8, 7.6);
      // Fallback stepping ferry for non-verdant kits
      b.addMovingFerry(`${id}_alt`, 0, y, z - 8.5, 0, y, z - 15.5, 4.2, 4.2, 'oscillate', 0.85, mat.bridge);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'laser_grate_gate',
    name: 'Phase-Barrier Corridor',
    category: 'verdant',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const side = rng() < 0.5 ? -4.5 : 4.5;
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 14);
      b.addDeck(`${id}_hall`, 0, y, f.midZ, 14, 1.2, 14, mat.deck);
      b.addLaserGrate(`${id}_lg`, 0, y + 2.8, z - 13.5, 11.5, 4.6, 0.8, { x: side, y: y + 1.4, z: z - 8.5 });
      b.addDeck(`${id}_brk_pad`, side, y + 0.15, z - 8.5, 3.2, 0.8, 3.2, mat.accent, { archStyle: 'trim' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'spore_ascent',
    name: 'Spore-Pod Canopy Lift',
    category: 'vertical',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const rise = Math.round(range(rng, 5.5, 8.0));
      const f = addRoomFrame(b, id, z, y, mat, 6, 22, 7, y + rise, 14);
      b.addDeck(`${id}_base`, 0, y, z - 9.0, 14, 1.2, 8, mat.deck);
      b.addSporeSocket(`${id}_sp1`, -2.8, y + 0.6, z - 9.5, 19.5 + rise * 0.4);
      b.addSporeSocket(`${id}_sp2`, 2.8, y + 0.6, z - 9.5, 19.5 + rise * 0.4);
      // Side ramp fallback so every kit can ascend cleanly
      b.addRamp(`${id}_ramp`, 5.2, y + rise * 0.5, z - 12.0, 3.4, 1.0, 11.0, -rise, mat.bridge, 'z');
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'gravity_chimney',
    name: 'Updraft Gravity Chimney',
    category: 'astral',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const rise = Math.round(range(rng, 6, 9));
      const radius = +range(rng, 3.6, 4.8).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 6, 22, 6, y + rise, 14);
      b.addDeck(`${id}_base`, 0, y, z - 9.5, 12, 1.2, 9, mat.deck);
      b.addGravityWell(`${id}_gw`, 0, y + 0.2, z - 11.0, radius, rise + 8, 52, true);
      b.addDeck(`${id}_ledge`, 0, y + rise, f.nextZ + 7.0, 10, 1.2, 4.5, mat.accent);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'twin_pendulums',
    name: 'Twin Scythe Pendulums',
    category: 'timing',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const swing = +range(rng, 4.2, 6.2).toFixed(2);
      const speed = +(range(rng, 1.0, 1.45) * (0.9 + diff * 0.35)).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y, 14);
      const p1 = b.addPendulum(`${id}_p1`, 0, y, z - 9.2, swing, speed, mat.accent);
      const p2 = b.addPendulum(`${id}_p2`, 0, y, z - 15.2, swing, speed * 1.15, mat.bridge);
      // Overwrite Math.random() phase from PuzzleWorldBuilder for strict determinism!
      p1.phase = rng() * Math.PI * 2;
      p2.phase = rng() * Math.PI * 2;
      b.addDeck(`${id}_rest`, 0, y, f.midZ, 5.2, 1.0, 3.6, mat.deck, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'winch_drawbridge',
    name: 'Anvil-Slam Drawbridge',
    category: 'clockwork',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const hold = +range(rng, 4.0, 6.5).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 6, 22, 5, y, 14);
      b.addWinchDrawbridge(
        `${id}_wb`,
        { x: -1.8, y, z: f.midZ, w: 6.0, h: 0.9, d: 11.2 },
        { x: -4.2, y: y + 0.6, z: z - 4.0 },
        hold
      );
      // Narrow crumbling side catwalk for non-hammer kits
      b.addCrumblingTile(`${id}_cat1`, 4.2, y, z - 8.5, 3.2, 4.0, 1.2, 2.8, mat.bridge);
      b.addCrumblingTile(`${id}_cat2`, 4.2, y, z - 13.5, 3.2, 4.0, 1.2, 2.8, mat.bridge);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'breakable_seal_gate',
    name: 'Crystal Seal Archway',
    category: 'combat',
    build(ctx) {
      const { b, id, z, y, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 14);
      b.addDeck(`${id}_hall`, 0, y, f.midZ, 14, 1.2, 14, mat.deck);
      b.addBreakableSeal(`${id}_seal_l`, -3.0, y + 2.0, f.midZ, 3.6, 3.2, 1.2, 'spark_hammer', 'breakable');
      b.addBreakableSeal(`${id}_seal_r`, 3.0, y + 2.0, f.midZ, 3.6, 3.2, 1.2, 'giant_slam', 'breakable');
      // Bounce pad bypass above the seal line for alternate kits
      b.addDeck(`${id}_vault`, 0, y + 0.25, z - 6.8, 3.2, 0.8, 3.2, mat.accent, { bounceVy: 14.5, archStyle: 'trim' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'ramp_climb_switchback',
    name: 'Switchback Foundry Ramp',
    category: 'vertical',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const rise = Math.round(range(rng, 4.5, 7.0));
      const f = addRoomFrame(b, id, z, y, mat, 5, 24, 5, y + rise, 14);
      b.addRamp(`${id}_r1`, -3.5, y + rise * 0.25, z - 8.5, 4.8, 1.0, 9.0, -rise * 0.5, mat.bridge, 'z');
      b.addDeck(`${id}_turn`, 0, y + rise * 0.5, f.midZ - 1.0, 12.0, 1.2, 5.0, mat.deck);
      b.addRamp(`${id}_r2`, 3.5, y + rise * 0.75, z - 16.0, 4.8, 1.0, 8.5, -rise * 0.5, mat.accent, 'z');
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'sync_pad_lock',
    name: 'Dual-Pressure Bulkhead',
    category: 'coop',
    build(ctx) {
      const { b, id, z, y, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 22, 5, y, 14);
      b.addDeck(`${id}_floor`, 0, y, f.midZ, 14, 1.2, 14, mat.deck);
      b.addGate(`${id}_gate`, 0, y + 3.0, z - 15.8, 12.0, 5.2, 1.2, mat.wall, 6.2);
      b.addDualSyncPads(
        `${id}_pads`,
        [
          { x: -4.2, y: y + 1.4, z: z - 9.0, role: 'stitch' },
          { x: 4.2, y: y + 1.4, z: z - 9.0, role: 'spark' },
        ],
        `${id}_gate`,
        3.2
      );
      b.addRigidCube(`${id}_helper_cube`, -4.2, y + 1.5, z - 6.0, 1.4, mat.accent, true);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'bounce_stepping_stones',
    name: 'Spring-Piston Canyon',
    category: 'speed',
    build(ctx) {
      const { b, id, z, y, rng, mat } = ctx;
      const bounce = +range(rng, 13.8, 16.5).toFixed(2);
      const f = addRoomFrame(b, id, z, y, mat, 5, 26, 5, y, 14);
      b.addDeck(`${id}_b1`, -3.2, y + 0.1, z - 8.5, 4.0, 0.9, 4.0, mat.accent, { bounceVy: bounce, archStyle: 'trim' });
      b.addDeck(`${id}_b2`, 3.2, y + 0.4, z - 13.5, 4.0, 0.9, 4.0, mat.bridge, { bounceVy: bounce, archStyle: 'trim' });
      b.addDeck(`${id}_b3`, -1.8, y + 0.2, z - 18.2, 4.0, 0.9, 4.0, mat.accent, { bounceVy: bounce * 0.95, archStyle: 'trim' });
      b.addDeck(`${id}_safe`, 0, y, f.midZ, 3.2, 0.9, 3.2, mat.deck, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'stasis_bridge_gauntlet',
    name: 'Chrono-Lock Pendulum Span',
    category: 'clockwork',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 26, 5, y, 14);
      const wSpeed = +(range(rng, 0.9, 1.3) * (0.9 + diff * 0.3)).toFixed(2);
      b.addSpinningWheel(`${id}_wheel`, 0, y + 0.6, z - 9.8, 4.2, wSpeed, true, mat.accent);
      const p = b.addPendulum(`${id}_pend`, 0, y, z - 17.2, 5.4, wSpeed * 1.1, mat.bridge);
      p.phase = rng() * Math.PI * 2;
      b.addDeck(`${id}_mid`, 0, y, z - 13.4, 5.6, 1.0, 3.8, mat.deck, { archStyle: 'bridge' });
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'split_lane_rivalry',
    name: 'Dual-Track Gauntlet',
    category: 'speed',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const f = addRoomFrame(b, id, z, y, mat, 5, 26, 5, y, 16);
      // Left lane: crumbling tiles
      b.addCrumblingTile(`${id}_l1`, -4.6, y, z - 8.5, 4.0, 4.0, Math.max(0.5, 0.95 - diff * 0.15), 3.0, mat.deck);
      b.addCrumblingTile(`${id}_l2`, -4.6, y, z - 13.5, 4.0, 4.0, Math.max(0.5, 0.95 - diff * 0.15), 3.0, mat.deck);
      b.addCrumblingTile(`${id}_l3`, -4.6, y, z - 18.5, 4.0, 4.0, Math.max(0.5, 0.95 - diff * 0.15), 3.0, mat.deck);
      // Right lane: swinging pendulum over narrow catwalk
      b.addDeck(`${id}_r_walk`, 4.6, y, f.midZ, 4.4, 1.0, 16, mat.bridge, { archStyle: 'bridge' });
      const p = b.addPendulum(`${id}_rp`, 4.6, y + 0.15, f.midZ, 2.8, 1.25 + diff * 0.4, mat.accent);
      p.phase = rng() * Math.PI * 2;
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
  {
    id: 'gravity_ferry_nexus',
    name: 'Astral Ferry Nexus',
    category: 'astral',
    build(ctx) {
      const { b, id, z, y, rng, diff, mat } = ctx;
      const rise = Math.round(range(rng, 4.0, 6.0));
      const f = addRoomFrame(b, id, z, y, mat, 5, 25, 5, y + rise, 14);
      b.addDeck(`${id}_pad`, 0, y, z - 7.8, 7.5, 1.2, 4.5, mat.deck);
      b.addGravityWell(`${id}_gw`, -3.0, y + 0.2, z - 8.5, 3.6, rise + 7, 50, true);
      b.addGravityWell(`${id}_gw2`, 3.0, y + 0.2, z - 8.5, 3.6, rise + 7, 50, true);
      b.addMovingFerry(`${id}_ferry`, -4.5, y + rise, z - 15.8, 4.5, y + rise, z - 15.8, 5.4, 4.8, 'oscillate', 0.9 + diff * 0.35, mat.accent);
      return { nextZ: f.nextZ, nextY: f.nextY };
    },
  },
];

function generateExpeditionBlueprint(tier = 1, seed = 'LOOM-1') {
  const cleanTier = normalizeTier(tier);
  const cleanSeed = normalizeSeed(seed);
  const seedHash = hashSeedString(`${cleanTier}::${cleanSeed}`);
  const rng = mulberry32(seedHash);

  const { rankIndex, rankName } = getMasteryRank(cleanTier);
  const biome = pick(rng, BIOME_IDS);
  const biomeCfg = BIOME_CONFIGS[biome];

  // 1 to 3 active Plot-Twist Modifiers scaling with Tier
  const modCount = cleanTier <= 10 ? 1 : cleanTier <= 25 ? 2 : 3;
  const modifiers = shuffle(rng, PLOT_TWISTS).slice(0, modCount).map((m) => ({
    id: m.id,
    label: m.label,
    desc: m.desc,
  }));
  const modifierIds = modifiers.map((m) => m.id);
  const modifierEffects = computeModifierEffects(modifiers);

  // 6 to 10 chained co-op rooms scaling smoothly with Tier
  let minRooms = 6;
  let maxRooms = 7;
  if (cleanTier >= 11 && cleanTier <= 20) { minRooms = 7; maxRooms = 8; }
  else if (cleanTier >= 21 && cleanTier <= 35) { minRooms = 8; maxRooms = 9; }
  else if (cleanTier >= 36) { minRooms = 9; maxRooms = 10; }
  const roomCount = minRooms + (rng() >= 0.5 ? (maxRooms - minRooms) : 0);

  const selectedArchetypes = shuffle(rng, ROOM_ARCHETYPES).slice(0, roomCount);
  const rooms = selectedArchetypes.map((arch, idx) => ({
    index: idx + 1,
    id: arch.id,
    name: arch.name,
    category: arch.category,
  }));

  // Randomized Collectible Relic/Thread Bonus Shrine room
  const shrineRoomIndex = Math.floor(rng() * roomCount);
  const shrineRoom = shrineRoomIndex + 1;
  const shrineSide = rng() < 0.5 ? -1 : 1;
  const shrineId = `exp_t${cleanTier}_${cleanSeed}_shrine`;

  // Scaled Procedural Boss Finale
  const t = (cleanTier - 1) / 49;
  const bossPrefix = pick(rng, BOSS_PREFIXES);
  const bossTitle = pick(rng, BOSS_TITLES);
  const bossArchetype = pick(rng, BOSS_ARCHETYPES);
  const bossName = `${bossPrefix} ${bossTitle}`;
  const bossMaxHp = Math.round(90 + (cleanTier - 1) * 8 + Math.pow(cleanTier - 1, 1.35) * 1.4);
  const bossSpeedMult = +((0.9 + t * 0.95) * modifierEffects.overclockMult).toFixed(2);
  const baseRewardThreads = 60 + cleanTier * 12;
  const rewardThreads = Math.round(baseRewardThreads * modifierEffects.threadMult);

  return {
    tier: cleanTier,
    seed: cleanSeed,
    seedHash,
    rankIndex,
    rankName,
    biome,
    kit: biomeCfg.kit,
    modifiers,
    modifierIds,
    modifierEffects,
    roomCount,
    rooms,
    shrineRoom,
    shrineRoomIndex,
    shrineSide,
    shrineId,
    bossName,
    bossArchetype,
    bossMaxHp,
    bossSpeedMult,
    baseRewardThreads,
    rewardThreads,
  };
}

export function getExpeditionPreview(tier = 1, seed = 'LOOM-1') {
  const bp = generateExpeditionBlueprint(tier, seed);
  return {
    tier: bp.tier,
    seed: bp.seed,
    seedHash: bp.seedHash,
    rankIndex: bp.rankIndex,
    rankName: bp.rankName,
    biome: bp.biome,
    kit: bp.kit,
    modifiers: bp.modifiers,
    modifierIds: bp.modifierIds,
    modifierEffects: bp.modifierEffects,
    roomCount: bp.roomCount,
    rooms: bp.rooms,
    shrineRoom: bp.shrineRoom,
    shrineId: bp.shrineId,
    bossName: bp.bossName,
    bossArchetype: bp.bossArchetype,
    bossMaxHp: bp.bossMaxHp,
    bossSpeedMult: bp.bossSpeedMult,
    baseRewardThreads: bp.baseRewardThreads,
    rewardThreads: bp.rewardThreads,
  };
}

export function createExpeditionRun(tier = 1, seed = 'LOOM-1', physics) {
  const bp = generateExpeditionBlueprint(tier, seed);
  const biomeCfg = BIOME_CONFIGS[bp.biome];
  const diff = (bp.tier - 1) / 49;

  physics.clear();
  applyTwistsIdempotently(physics, bp.modifierEffects);

  const b = new PuzzleWorldBuilder(physics);
  const rng = mulberry32((bp.seedHash ^ 0x9e3779b9) >>> 0);
  const runtimeRng = mulberry32((bp.seedHash ^ 0x85ebca6b) >>> 0);

  // Starting plaza
  const spawns = {
    stitch: { x: -2.8, y: 1.5, z: 3.0 },
    spark: { x: 2.8, y: 1.5, z: 3.0 },
  };
  b.addDeck('exp_start', 0, 0, 2.0, 16, 1.2, 12, biomeCfg.deck);

  let curZ = -4.0;
  let curY = 0;
  let checkpointZone = 1;

  for (let i = 0; i < bp.rooms.length; i++) {
    const roomMeta = bp.rooms[i];
    const arch = ROOM_ARCHETYPES.find((a) => a.id === roomMeta.id);
    const roomStartZ = curZ;
    const roomStartY = curY;

    const result = arch.build({
      b,
      id: `exp_r${i + 1}_${arch.id}`,
      index: i,
      z: curZ,
      y: curY,
      rng,
      diff,
      mat: biomeCfg,
    });

    // Attach Collectible Relic / Thread Bonus Shrine alcove on selected room
    if (i === bp.shrineRoomIndex) {
      const sideX = bp.shrineSide * 10.5;
      const shrineZ = roomStartZ - 3.0;
      b.addDeck(`exp_shrine_bridge`, bp.shrineSide * 6.8, roomStartY, shrineZ, 6.2, 1.0, 4.4, biomeCfg.accent, { archStyle: 'bridge' });
      b.addDeck(`exp_shrine_alcove`, sideX, roomStartY, shrineZ, 5.2, 1.2, 5.2, biomeCfg.accent, { archStyle: 'deck' });
      b.addMemoryShrine(bp.shrineId, sideX, roomStartY + 0.6, shrineZ);
    }

    curZ = result.nextZ;
    curY = result.nextY;

    // Checkpoint every 2 rooms
    if ((i + 1) % 2 === 0 && i < bp.rooms.length - 1) {
      checkpointZone++;
      b.addCheckpoint(
        `exp_cp_${checkpointZone}`,
        checkpointZone,
        0,
        curY,
        curZ + 2.5,
        14,
        `Tier ${bp.tier} · Room ${i + 2}/${bp.roomCount}: ${bp.rooms[i + 1].name}`,
        []
      );
    }
  }

  // Boss Finale Staging & Arena Deck
  checkpointZone++;
  const arenaZ = curZ - 16.0;
  const arenaY = curY;
  b.addDeck('exp_boss_bridge', 0, arenaY, curZ - 2.0, 10, 1.2, 6.0, biomeCfg.accent, { archStyle: 'bridge' });
  b.addCheckpoint(
    'exp_cp_boss',
    checkpointZone,
    0,
    arenaY,
    curZ - 2.5,
    12,
    `BOSS FINALE · ${bp.bossName} (Tier ${bp.tier} ${bp.rankName})`,
    []
  );

  // Main Boss Arena (28m x 28m)
  b.addDeck('exp_boss_arena', 0, arenaY, arenaZ, 28, 1.6, 28, biomeCfg.deck);
  b.addDeck('exp_boss_trim_l', -13.6, arenaY + 0.1, arenaZ, 1.4, 1.6, 28, biomeCfg.accent, { archStyle: 'trim', noWallJump: true });
  b.addDeck('exp_boss_trim_r', 13.6, arenaY + 0.1, arenaZ, 1.4, 1.6, 28, biomeCfg.accent, { archStyle: 'trim', noWallJump: true });

  // Co-op Boss Exposure Sync Pads inside Boss Arena
  const bossPadL = { x: -8.5, y: arenaY + 1.4, z: arenaZ + 4.0 };
  const bossPadR = { x: 8.5, y: arenaY + 1.4, z: arenaZ + 4.0 };
  physics.addTrigger({ id: 'exp_boss_pad_l', x: bossPadL.x, y: bossPadL.y, z: bossPadL.z, w: 3.4, h: 2.2, d: 3.4, tags: ['pad', 'stitch'] });
  physics.addTrigger({ id: 'exp_boss_pad_r', x: bossPadR.x, y: bossPadR.y, z: bossPadR.z, w: 3.4, h: 2.2, d: 3.4, tags: ['pad', 'spark'] });

  // Exit portal behind boss (completes expedition on boss defeat AND/OR portal entry)
  b.addExitPortal(0, arenaY + 0.8, arenaZ - 11.5);

  // Scaled Procedural Boss Finale Object
  const maxOrbs = bp.modifierEffects.doubleOrbs ? 6 : 3;
  const orbDamage = Math.max(16, Math.round(bp.bossMaxHp * 0.14));
  const slamDamage = Math.max(10, Math.round(bp.bossMaxHp * 0.08));

  const boss = {
    name: bp.bossName,
    archetype: bp.bossArchetype,
    isExpeditionBoss: true,
    tier: bp.tier,
    x: 0,
    y: arenaY + 4.8,
    z: arenaZ - 6.5,
    hp: bp.bossMaxHp,
    maxHp: bp.bossMaxHp,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    coreExposeTimer: 0,
    shockwaveTimer: Math.max(1.6, 3.6 / bp.bossSpeedMult),
    shockwaves: [],
    orbTimer: Math.max(1.3, 3.0 / bp.bossSpeedMult),
    orbs: [],
    meteors: [],
    meteorTimer: Math.max(1.5, 3.4 / bp.bossSpeedMult),
    damageFlash: 0,
    orbCounter: 0,
    leftPadLit: false,
    rightPadLit: false,
    padSyncTimer: 0,
    stitchChanneling: false,
    sparkChanneling: false,
    finalOverloadProgress: 0,
    onDamage: null,
    onSlam: null,
  };

  let levelStateRef = null;
  let victoryEmitted = false;

  boss.onDamage = (amount) => {
    if (boss.defeated || !levelStateRef) return;
    boss.hp = Math.max(0, boss.hp - amount);
    boss.damageFlash = 0.25;
    const hpRatio = boss.hp / boss.maxHp;

    if (boss.phase === 1 && hpRatio <= 0.66) {
      boss.phase = 2;
      boss.shieldLocked = false;
      boss.coreExposed = false;
      boss.shockwaves = [];
      boss.orbs = [];
    } else if (boss.phase === 2 && hpRatio <= 0.33) {
      boss.phase = 3;
      boss.shieldLocked = false;
      boss.coreExposed = false;
      boss.shockwaves = [];
      boss.orbs = [];
    }

    if (boss.hp <= 0) {
      boss.hp = 0;
      boss.defeated = true;
      boss.coreExposed = false;
      boss.shockwaves = [];
      boss.orbs = [];
      boss.meteors = [];
      levelStateRef.completed = true;
      levelStateRef.objective = `Expedition Tier ${bp.tier} Cleared! +${bp.rewardThreads} Loom Threads`;
    }
  };

  boss.onSlam = (body) => {
    if (boss.defeated || !levelStateRef) return;
    const d = Math.hypot(body.x - boss.x, body.z - boss.z);
    if (d < 13.5) {
      boss.coreExposed = true;
      boss.coreExposeTimer = Math.max(boss.coreExposeTimer, 5.0);
      levelStateRef.applyBossDamage?.(slamDamage);
    }
  };

  const bossCustomTick = (dt, state, phys, fx) => {
    const st = phys.bodies.stitch;
    const sp = phys.bodies.spark;
    if (boss.defeated) {
      if (!victoryEmitted) {
        victoryEmitted = true;
        fx({ kind: 'victory', pos: { x: boss.x, y: boss.y, z: boss.z }, rewardThreads: bp.rewardThreads });
      }
      return;
    }

    // Activate boss encounter once either hero approaches the boss arena bridge
    const bossEngaged = Math.min(st.z, sp.z) < arenaZ + 17.5;
    if (!bossEngaged) return;

    boss.damageFlash = Math.max(0, boss.damageFlash - dt);

    // Shield rotation & Phase-Lock timer
    if (boss.shieldLocked) {
      boss.shieldLockTimer -= dt;
      if (boss.shieldLockTimer <= 0) {
        boss.shieldLocked = false;
        boss.coreExposed = false;
      }
    } else {
      boss.shieldAngle += dt * (1.0 + boss.phase * 0.32) * bp.bossSpeedMult;
    }

    if (boss.coreExposeTimer > 0) {
      boss.coreExposeTimer -= dt;
      boss.coreExposed = true;
      if (boss.coreExposeTimer <= 0 && !boss.shieldLocked) boss.coreExposed = false;
    }

    // Dual arena sync pads expose boss core
    boss.leftPadLit = phys.isInsideTrigger(st, 'exp_boss_pad_l') || phys.isInsideTrigger(sp, 'exp_boss_pad_l');
    boss.rightPadLit = phys.isInsideTrigger(st, 'exp_boss_pad_r') || phys.isInsideTrigger(sp, 'exp_boss_pad_r');
    if (boss.leftPadLit && boss.rightPadLit) {
      boss.padSyncTimer += dt;
      if (boss.padSyncTimer >= 0.4 && !boss.coreExposed) {
        boss.coreExposed = true;
        boss.coreExposeTimer = 6.0;
        boss.padSyncTimer = 0;
        fx({ kind: 'boss_exposed', text: `${boss.name} Core Exposed!` });
      }
    } else {
      boss.padSyncTimer = Math.max(0, boss.padSyncTimer - dt);
    }

    // Expanding jumpable shockwaves
    boss.shockwaveTimer -= dt;
    if (boss.shockwaveTimer <= 0) {
      boss.shockwaves.push({ r: 2.0, maxR: 25, y: arenaY + 1.0, hitStitch: false, hitSpark: false });
      boss.shockwaveTimer = Math.max(1.4, (4.0 - boss.phase * 0.5) / bp.bossSpeedMult);
      fx({ kind: 'boss_laser', pos: { x: boss.x, y: arenaY + 1.2, z: boss.z } });
    }
    const waveSpeed = (7.2 + boss.phase * 1.4) * Math.min(1.85, bp.bossSpeedMult);
    for (const sw of boss.shockwaves) {
      sw.r += dt * waveSpeed;
      for (const [role, body, key] of [['stitch', st, 'hitStitch'], ['spark', sp, 'hitSpark']]) {
        if (sw[key] || body.downed) continue;
        const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
        if (Math.abs(dist - sw.r) < 0.85 && body.y < arenaY + 1.85) {
          sw[key] = true;
          phys.damageBody(role, 1);
          fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
        }
      }
    }
    boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

    // Volatility Orbs (spawn twice as many with Echo Storm / double_orbs twist!)
    if (boss.phase >= 2 || bp.modifierEffects.doubleOrbs) {
      boss.orbTimer -= dt;
      if (boss.orbTimer <= 0 && boss.orbs.length < maxOrbs) {
        const volleyCount = bp.modifierEffects.doubleOrbs ? 2 : 1;
        for (let v = 0; v < volleyCount && boss.orbs.length < maxOrbs; v++) {
          const target = (boss.orbCounter + v) % 2 === 0 ? st : sp;
          const dx = target.x - boss.x;
          const dz = target.z - boss.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          const spd = Math.min(12.5, (5.8 + diff * 3.0) * bp.bossSpeedMult);
          boss.orbs.push({
            id: `exp_orb_${++boss.orbCounter}`,
            x: boss.x + (v === 0 ? -0.9 : 0.9),
            y: arenaY + 2.4,
            z: boss.z + 2.0,
            vx: (dx / len) * spd,
            vy: 0,
            vz: (dz / len) * spd,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
        }
        boss.orbTimer = Math.max(1.2, (3.4 - boss.phase * 0.35) / bp.bossSpeedMult);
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
        if (len < 2.6) {
          orb.done = true;
          state.applyBossDamage?.(orbDamage);
          fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
        }
        continue;
      }
      orb.x += orb.vx * dt;
      orb.z += orb.vz * dt;
      for (const [role, body] of [['stitch', st], ['spark', sp]]) {
        if (body.downed) continue;
        if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.3 && Math.abs(body.y + 0.9 - orb.y) < 1.4) {
          orb.done = true;
          phys.damageBody(role, 1);
          fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
        }
      }
      if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 28) orb.done = true;
    }
    boss.orbs = boss.orbs.filter((o) => !o.done);

    // Phase 3 telegraphed meteor circles
    if (boss.phase === 3) {
      boss.meteorTimer -= dt;
      if (boss.meteorTimer <= 0 && boss.meteors.length < 3) {
        const pickBody = runtimeRng() < 0.5 ? st : sp;
        boss.meteors.push({ x: pickBody.x, z: pickBody.z, timer: 0, maxTimer: Math.max(0.95, 1.55 / bp.bossSpeedMult), radius: 2.3, detonated: false });
        boss.meteorTimer = Math.max(1.3, 2.7 / bp.bossSpeedMult);
      }
    }
    for (const met of boss.meteors) {
      met.timer += dt;
      if (met.timer >= met.maxTimer && !met.detonated) {
        met.detonated = true;
        fx({ kind: 'meteor_blast', pos: { x: met.x, y: arenaY + 1.0, z: met.z } });
        for (const [role, body] of [['stitch', st], ['spark', sp]]) {
          if (!body.downed && Math.hypot(body.x - met.x, body.z - met.z) < met.radius) {
            phys.damageBody(role, 1);
          }
        }
      }
    }
    boss.meteors = boss.meteors.filter((m) => !m.detonated);

    state.objective = boss.coreExposed
      ? `${boss.name} [Tier ${bp.tier}] Phase ${boss.phase}: CORE EXPOSED (${Math.ceil(boss.hp)}/${boss.maxHp} HP)`
      : `${boss.name} [Tier ${bp.tier}] Phase ${boss.phase}: Lock Armor, Sync Pads, or Reflect Orbs! (${Math.ceil(boss.hp)}/${boss.maxHp} HP)`;
  };

  const bossBotHint = (botRole, state, phys) => {
    const leadZ = Math.min(phys.bodies.stitch.z, phys.bodies.spark.z);
    if (leadZ >= arenaZ + 17.5 || boss.defeated) return null;
    if (!boss.coreExposed) {
      return botRole === 'stitch'
        ? { x: bossPadL.x, z: bossPadL.z, action: 'primary' }
        : { x: bossPadR.x, z: bossPadR.z, action: 'primary' };
    }
    return {
      x: botRole === 'stitch' ? -4.5 : 4.5,
      z: arenaZ + 6.5,
      action: botRole === 'spark' ? 'primary' : null,
    };
  };

  b.setBoss(boss, bossCustomTick, bossBotHint);

  const level = b.buildLevel({
    chapterId: `exp_t${bp.tier}_${bp.seed}`,
    biome: bp.biome,
    kit: bp.kit,
    spawns,
    introObjective: `Tier ${bp.tier} · ${bp.rankName} (${bp.seed}) · ${bp.roomCount} Rooms → ${bp.bossName}`,
    banter: [],
  });

  levelStateRef = level.state;

  // Apply real Plot-Twist gameplay flags onto level state (consumed by PuzzleWorldBuilder & renderers)
  level.state.overclockMult = bp.modifierEffects.overclockMult;
  level.state.fragileMult = bp.modifierEffects.fragileMult;
  level.state.gravityMult = bp.modifierEffects.gravityMult;
  level.state.doubleOrbs = bp.modifierEffects.doubleOrbs;
  level.state.eclipse = bp.modifierEffects.eclipse;
  level.state.modifierEffects = bp.modifierEffects;

  // Required expedition metadata summary
  level.state.expedition = {
    tier: bp.tier,
    seed: bp.seed,
    rankName: bp.rankName,
    rankIndex: bp.rankIndex,
    biome: bp.biome,
    kit: bp.kit,
    modifiers: bp.modifiers,
    modifierIds: bp.modifierIds,
    roomCount: bp.roomCount,
    rooms: bp.rooms,
    shrineRoom: bp.shrineRoom,
    shrineId: bp.shrineId,
    baseRewardThreads: bp.baseRewardThreads,
    rewardThreads: bp.rewardThreads,
    bossName: bp.bossName,
    bossArchetype: bp.bossArchetype,
    bossMaxHp: bp.bossMaxHp,
    bossSpeedMult: bp.bossSpeedMult,
  };

  return level;
}

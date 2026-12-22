export const GAME_VERSION = '2.0.0';
export const PEER_PREFIX = 'stitch-spark-v2-';

export const PALETTE = {
  bgDeep: '#11161D',
  bgPanel: '#181F28',
  bgElevated: '#212B37',
  borderMuted: '#2E3B4A',
  textPrimary: '#F2ECE1',
  textMuted: '#9FB0C3',
  stitchAmber: '#E09F3E',
  stitchTerracotta: '#C86D44',
  stitchGlow: '#F5C469',
  sparkCyan: '#0EA5E9',
  sparkCobalt: '#1D5EA8',
  sparkGlow: '#67D3FF',
  coopGold: '#E8C66D',
  verdantMoss: '#34B48C',
  astralIce: '#7CC6FF',
  danger: '#E05A47',
  success: '#34B48C',
};

export const PHYSICS = {
  fixedDt: 1 / 60,
  gravity: -28.0,
  runSpeed: 9.0,
  airAccel: 28.0,
  groundAccel: 58.0,
  groundFriction: 44.0,
  airDrag: 2.0,
  jumpImpulse: 12.9,
  doubleJumpImpulse: 11.8,
  wallSlideSpeed: -3.8,
  wallJumpUp: 12.6,
  wallJumpOut: 10.2,
  mantleBoostY: 9.4,
  coyoteTime: 0.14,
  jumpBufferTime: 0.14,
  dashSpeed: 21.5,
  dashDuration: 0.18,
  dashCooldown: 0.62,
  stepHeight: 0.42,
  baseRadius: 0.42,
  baseHeight: 1.75,
  killY: -22,
  maxHp: 4,
  reviveDuration: 12.0,
  reviveRange: 3.6,
  coopReviveSpeed: 2.8,
  selfReviveMashGain: 0.18,
};

export const SCALE_MODES = {
  normal: { scale: 1.0, radius: 0.42, height: 1.75, mass: 1.0, speedMult: 1.0, jumpMult: 1.0 },
  giant: { scale: 1.75, radius: 0.72, height: 2.95, mass: 3.4, speedMult: 0.76, jumpMult: 0.9 },
  tiny: { scale: 0.48, radius: 0.24, height: 0.92, mass: 0.35, speedMult: 1.2, jumpMult: 0.96 },
};

export const ABILITY_KITS = {
  kit_clockwork: {
    id: 'kit_clockwork',
    name: 'Chrono & Kinetic Kit',
    stitch: {
      name: 'Chrono-Thread Loom',
      primaryLabel: 'Freeze Gear / Prop',
      secondaryLabel: 'Rewind / Release',
      color: PALETTE.stitchAmber,
    },
    spark: {
      name: 'Grapple-Swing & Hammer',
      primaryLabel: 'Swing / Smash Lock',
      secondaryLabel: 'Anvil Ground Slam',
      color: PALETTE.sparkCyan,
    },
  },
  kit_foundry: {
    id: 'kit_foundry',
    name: 'Scale & Polarity Kit',
    stitch: {
      name: 'Size-Shift Core',
      primaryLabel: 'Toggle Giant Form',
      secondaryLabel: 'Toggle Tiny Form',
      color: PALETTE.stitchAmber,
    },
    spark: {
      name: 'Polarity Pulse Cannon',
      primaryLabel: 'Attract Ferry / Cube',
      secondaryLabel: 'Repel / Slingshot',
      color: PALETTE.sparkCyan,
    },
  },
  kit_verdant: {
    id: 'kit_verdant',
    name: 'Sun-Lantern & Blink Kit',
    stitch: {
      name: 'Sun-Thread Lantern',
      primaryLabel: 'Bloom Aura Toggle',
      secondaryLabel: 'Deploy Lantern',
      color: '#F5C469',
    },
    spark: {
      name: 'Quantum Blink & Spores',
      primaryLabel: 'Phase-Blink Grates',
      secondaryLabel: 'Launch Spore-Pod',
      color: '#4CE0B3',
    },
  },
  kit_astral: {
    id: 'kit_astral',
    name: 'Echo & Gravity Kit',
    stitch: {
      name: 'Echo-Decoy Weave',
      primaryLabel: 'Spawn / Move Clone',
      secondaryLabel: 'Swap to Clone',
      color: '#F2B861',
    },
    spark: {
      name: 'Grav-Inverter Rig',
      primaryLabel: 'Hover-Surge',
      secondaryLabel: 'Toggle Gravity Well',
      color: '#67D3FF',
    },
  },
  kit_core: {
    id: 'kit_core',
    name: 'Omni-Loom Finale Kit',
    stitch: {
      name: 'Phase-Lock & Echo',
      primaryLabel: 'Lock Shield / Orb',
      secondaryLabel: 'Channel Core Beam',
      color: PALETTE.stitchAmber,
    },
    spark: {
      name: 'Breaker Grapple-Lance',
      primaryLabel: 'Breaker / Hurl Orb',
      secondaryLabel: 'Channel Core Beam',
      color: PALETTE.sparkCyan,
    },
  },
  kit_minigame: {
    id: 'kit_minigame',
    name: 'Arena Showdown Kit',
    stitch: {
      name: 'Bump & Dash',
      primaryLabel: 'Power Shove',
      secondaryLabel: 'Hop Boost',
      color: PALETTE.stitchAmber,
    },
    spark: {
      name: 'Bump & Dash',
      primaryLabel: 'Power Shove',
      secondaryLabel: 'Hop Boost',
      color: PALETTE.sparkCyan,
    },
  },
};

export const ACTS = [
  { id: 'act1', roman: 'Act I', title: 'Clockwork Fractures', biome: 'clockwork', kit: 'kit_clockwork', chapters: ['ch1', 'ch2'] },
  { id: 'act2', roman: 'Act II', title: 'Sky-Forge Collision', biome: 'foundry', kit: 'kit_foundry', chapters: ['ch3', 'ch4'] },
  { id: 'act3', roman: 'Act III', title: 'The Glass Conservatory', biome: 'verdant', kit: 'kit_verdant', chapters: ['ch5', 'ch6'] },
  { id: 'act4', roman: 'Act IV', title: 'Echoes of Loomworks', biome: 'astral', kit: 'kit_astral', chapters: ['ch7', 'ch8'] },
  { id: 'act5', roman: 'Act V', title: 'Revision Zero', biome: 'core', kit: 'kit_core', chapters: ['ch9', 'ch10'] },
];

export const CHAPTERS = [
  {
    id: 'ch1', index: 0, act: 'act1', biome: 'clockwork', kit: 'kit_clockwork',
    shortTitle: 'Ch. 1 · Attic', title: 'The Unstitched Attic',
    subtitle: 'Act I · Clockwork Workshop',
    description: 'Freeze steam gates, swing across giant brass wheels, move physics counterweight cubes, and discover your first Side Rift.',
    openingCutscene: 'cs_prologue', closingCutscene: 'cs_ch1_end', nextChapterId: 'ch2',
    sideRiftId: 'rift1', minigameId: null, bossKind: null, estimatedMins: 35,
  },
  {
    id: 'ch2', index: 1, act: 'act1', biome: 'clockwork', kit: 'kit_clockwork',
    shortTitle: 'Ch. 2 · Belfry', title: 'The Grand Pendulum Belfry',
    subtitle: 'Act I Boss · Warden Pendulum',
    description: 'Ascend clockwork wall-jump shafts, freeze swinging scythes, and confront Warden Pendulum across three brutal phases.',
    openingCutscene: null, closingCutscene: 'cs_ch2_boss', nextChapterId: 'ch3',
    sideRiftId: null, minigameId: 'mg1', bossKind: 'warden_pendulum', estimatedMins: 45,
  },
  {
    id: 'ch3', index: 2, act: 'act2', biome: 'foundry', kit: 'kit_foundry',
    shortTitle: 'Ch. 3 · Sky-Rail', title: 'Sky-Rail Assembly',
    subtitle: 'Act II · Neon Gravity Foundry',
    description: 'Pair Giant Brass mass on hydraulic lifts with Tiny vent infiltration and polarity rail ferries suspended above a cloud sea.',
    openingCutscene: 'cs_act2_intro', closingCutscene: null, nextChapterId: 'ch4',
    sideRiftId: 'rift2', minigameId: null, bossKind: null, estimatedMins: 45,
  },
  {
    id: 'ch4', index: 3, act: 'act2', biome: 'foundry', kit: 'kit_foundry',
    shortTitle: 'Ch. 4 · Reactor', title: 'Reactor Zero',
    subtitle: 'Act II Boss · Volt-Forge Goliath',
    description: 'Shield your partner through plasma turbines, slingshot across broken gantries, and topple Volt-Forge Goliath.',
    openingCutscene: null, closingCutscene: 'cs_ch4_boss', nextChapterId: 'ch5',
    sideRiftId: null, minigameId: 'mg2', bossKind: 'volt_goliath', estimatedMins: 50,
  },
  {
    id: 'ch5', index: 4, act: 'act3', biome: 'verdant', kit: 'kit_verdant',
    shortTitle: 'Ch. 5 · Greenhouse', title: 'The Phantom Greenhouse',
    subtitle: 'Act III · Glass Conservatory',
    description: 'Manifest vanished vine-bridges with the Sun-Thread Lantern while Spark Quantum-Blinks laser trellises and sprouts Spore Trampolines.',
    openingCutscene: 'cs_act3_intro', closingCutscene: null, nextChapterId: 'ch6',
    sideRiftId: 'rift3', minigameId: null, bossKind: null, estimatedMins: 50,
  },
  {
    id: 'ch6', index: 5, act: 'act3', biome: 'verdant', kit: 'kit_verdant',
    shortTitle: 'Ch. 6 · Bramble', title: 'Heart of the Bramble',
    subtitle: 'Act III Boss · Thorn-Weaver Hydra',
    description: 'Climb sunlit geodesic arches to illuminate and prune the three-headed Thorn-Weaver Hydra.',
    openingCutscene: null, closingCutscene: 'cs_ch6_boss', nextChapterId: 'ch7',
    sideRiftId: null, minigameId: 'mg3', bossKind: 'thorn_hydra', estimatedMins: 55,
  },
  {
    id: 'ch7', index: 6, act: 'act4', biome: 'astral', kit: 'kit_astral',
    shortTitle: 'Ch. 7 · Echo Halls', title: 'Zero-G Monorail & Echo Halls',
    subtitle: 'Act IV · Astral Archive',
    description: 'Solve 3-pad puzzles using Stitch’s Echo Clone while Spark rides upward Gravity Wells through shattered studio memories.',
    openingCutscene: 'cs_act4_fallout', closingCutscene: null, nextChapterId: 'ch8',
    sideRiftId: 'rift4', minigameId: null, bossKind: null, estimatedMins: 55,
  },
  {
    id: 'ch8', index: 7, act: 'act4', biome: 'astral', kit: 'kit_astral',
    shortTitle: 'Ch. 8 · Studio', title: 'The Forgotten Studio',
    subtitle: 'Act IV Trial · Censor Sentinel',
    description: 'Walk across Pip and Nova’s reconstructed garage and bait the Censor Sentinel with Echo decoys and inverted Ink-Cores.',
    openingCutscene: null, closingCutscene: 'cs_ch8_trial', nextChapterId: 'ch9',
    sideRiftId: null, minigameId: 'mg4', bossKind: 'censor_sentinel', estimatedMins: 55,
  },
  {
    id: 'ch9', index: 8, act: 'act5', biome: 'core', kit: 'kit_core',
    shortTitle: 'Ch. 9 · Spire', title: 'Ascent of the Loom Spire',
    subtitle: 'Act V · Colliding Core Gauntlet',
    description: 'A relentless vertical mashup combining stasis, grapple swings, gravity wells, crumbling sky-tiles, and logic relays.',
    openingCutscene: 'cs_act5_reconcile', closingCutscene: null, nextChapterId: 'ch10',
    sideRiftId: null, minigameId: null, bossKind: null, estimatedMins: 60,
  },
  {
    id: 'ch10', index: 9, act: 'act5', biome: 'core', kit: 'kit_core',
    shortTitle: 'Ch. 10 · Finale', title: 'Revision Zero',
    subtitle: 'Act V Finale · Archivist Prime',
    description: 'Confront Archivist Prime in a 4-phase split-reality battle culminating in a synchronized Dual-Beam Core Overload.',
    openingCutscene: 'cs_ch10_boss_intro', closingCutscene: 'cs_ending_epilogue', nextChapterId: null,
    sideRiftId: null, minigameId: null, bossKind: 'archivist_prime', estimatedMins: 65,
  },
];

export const SIDE_RIFTS = [
  { id: 'rift1', title: 'Paper Glider Canyon', subtitle: 'Act I Side Rift', biome: 'clockwork', kit: 'kit_clockwork', rewardThreads: 85, desc: 'Ride golden origami updrafts and freeze wind-gates above a sea of torn drafts.' },
  { id: 'rift2', title: "Giant's Workbench Escape", subtitle: 'Act II Side Rift', biome: 'foundry', kit: 'kit_foundry', rewardThreads: 95, desc: 'Navigate colossal soldering irons, rolling bolts, and hydraulic magnets while shrinking Tiny.' },
  { id: 'rift3', title: 'Neon Rhythm Highway', subtitle: 'Act III Side Rift', biome: 'verdant', kit: 'kit_verdant', rewardThreads: 105, desc: 'Dash across beat-synced crumbling light tiles, spore trampolines, and blink gates.' },
  { id: 'rift4', title: 'Mirror-Mind Maze', subtitle: 'Act IV Side Rift', biome: 'astral', kit: 'kit_astral', rewardThreads: 120, desc: 'True split-screen trust test: only your partner can see your safe crystal tiles!' },
];

export const MINIGAMES = [
  { id: 'mg1', title: 'Spinner Sweepers', biome: 'clockwork', desc: 'Dodge escalating brass sweeper arms — last creator standing wins the crown!' },
  { id: 'mg2', title: 'Orb-Blitz Arena', biome: 'foundry', desc: 'Shove and launch glowing polarity orbs into the rival’s scoring goal!' },
  { id: 'mg3', title: 'Falling Tile Panic', biome: 'verdant', desc: 'Every step crumbles the canopy floor beneath you — shove rivals into the void!' },
  { id: 'mg4', title: 'Sky-Ring Sprint', biome: 'astral', desc: 'First hero to boost through 6 floating astral checkpoints takes the trophy!' },
];

export const PLOT_TWISTS = [
  { id: 'low_g', label: 'Low-G Draft', desc: 'Gravity reduced by 22% with higher airtime.' },
  { id: 'overclocked', label: 'Overclocked Gears', desc: 'Moving mechanisms & bosses run 28% faster.' },
  { id: 'fragile_tiles', label: 'Fragile Pages', desc: 'Deck platforms crumble sooner under heavy jumps.' },
  { id: 'turbo_thrusters', label: 'Turbo Thrusters', desc: 'Dash cooldown cut by 40% with speed burst.' },
  { id: 'double_orbs', label: 'Echo Storm', desc: 'Boss spawns twice as many Volatility Orbs.' },
  { id: 'eclipse_lantern', label: 'Eclipse Shadow', desc: 'Darker sky atmosphere with boosted bloom glow.' },
  { id: 'vital_surge', label: 'Second Wind', desc: 'Faster partner revives and +1 max HP.' },
  { id: 'thread_rush', label: 'Gilded Draft', desc: 'Earn +50% bonus Loom Threads on clear!' },
];

export const RELICS = [
  { id: 'feather_boots', name: 'Feather-Stitch Boots', cost: 80, desc: '+1 extra mid-air jump for both heroes.' },
  { id: 'chrono_capacitor', name: 'Chrono Capacitor', cost: 100, desc: '+4s Stasis lock duration on gears & shields.' },
  { id: 'turbo_grapple', name: 'Turbo Grapple Coil', cost: 110, desc: '+30% grapple & blink targeting range.' },
  { id: 'vital_weave', name: 'Vital Thread Weave', cost: 120, desc: '+2 bonus Max HP segments.' },
  { id: 'quick_stitch', name: 'Quick-Stitch Patch', cost: 90, desc: '2x faster Heart-Pod partner revive speed.' },
  { id: 'dash_dynamo', name: 'Dash Dynamo', cost: 105, desc: '-35% air-dash cooldown.' },
  { id: 'magnet_amp', name: 'Polarity Amplifier', cost: 115, desc: 'Stronger slingshot launch & ferry speed.' },
  { id: 'lantern_prism', name: 'Lantern Prism Lens', cost: 125, desc: '+4m Sun-Lantern Phantom Bridge radius.' },
  { id: 'echo_battery', name: 'Echo Cell Matrix', cost: 130, desc: 'Echo Clone persists longer & boosts sync window.' },
  { id: 'grav_stabilizer', name: 'Gravity Stabilizer', cost: 140, desc: 'Smoother low-G hangtime & stronger lift wells.' },
  { id: 'thread_harvester', name: 'Thread Harvester', cost: 160, desc: '+35% Loom Threads earned from all runs.' },
  { id: 'overdrive_lens', name: 'Overdrive Core Lens', cost: 185, desc: '+25% boss weak-core damage.' },
];

export const SKINS = [
  { id: 'default', name: 'Original Craft', cost: 0, stitch: { body: '#C86D44', accent: '#E09F3E' }, spark: { body: '#DCE5EE', accent: '#0EA5E9' } },
  { id: 'gilded_brass', name: 'Gilded Clockwork', cost: 150, stitch: { body: '#B8842E', accent: '#FFE082' }, spark: { body: '#2E3A4A', accent: '#F0B84B' } },
  { id: 'midnight_cobalt', name: 'Midnight Blueprint', cost: 180, stitch: { body: '#2B4C7E', accent: '#7CC6FF' }, spark: { body: '#1A2433', accent: '#38BDF8' } },
  { id: 'astral_ember', name: 'Astral Ember', cost: 240, stitch: { body: '#8C3B2B', accent: '#FFB067' }, spark: { body: '#F0F4F8', accent: '#FF7D45' } },
];

export const GLYPH_SETS = {
  xbox: {
    name: 'Xbox Controller', jump: 'A', dash: 'B', primary: 'RT / X', secondary: 'LT / Y',
    interact: 'Y / X', ping: 'LB', view: 'View', swap: 'D-Up', pause: 'Menu', move: 'LS', camera: 'RS', confirm: 'A', back: 'B',
  },
  playstation: {
    name: 'PlayStation Controller', jump: '✕', dash: '○', primary: 'R2 / □', secondary: 'L2 / △',
    interact: '△ / □', ping: 'L1', view: 'Create', swap: 'D-Up', pause: 'Options', move: 'L3', camera: 'R3', confirm: '✕', back: '○',
  },
  kbm: {
    name: 'Keyboard & Mouse', jump: 'Space', dash: 'Shift', primary: 'E / LMB', secondary: 'Q / RMB',
    interact: 'F', ping: 'G', view: 'V', swap: 'Tab', pause: 'Esc', move: 'WASD', camera: 'Mouse', confirm: 'Enter', back: 'Esc',
  },
};

export function getKitForLevel(kitId) {
  return ABILITY_KITS[kitId] || ABILITY_KITS.kit_clockwork;
}

export function getChapterMeta(chapterId) {
  return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
}

export function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

export function createEmptyInput() {
  return {
    moveX: 0, moveZ: 0, camX: 0, camY: 0,
    jumpHeld: false, jumpJustPressed: false, dashJustPressed: false,
    primaryHeld: false, primaryJustPressed: false,
    secondaryHeld: false, secondaryJustPressed: false,
    interactHeld: false, interactJustPressed: false,
    pingJustPressed: false, viewJustPressed: false, swapJustPressed: false, pauseJustPressed: false,
  };
}

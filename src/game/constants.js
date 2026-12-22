export const GAME_VERSION = '1.0.0';
export const PEER_PREFIX = 'stitch-spark-v1-';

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
  danger: '#E05A47',
  success: '#34B48C',
};

export const PHYSICS = {
  fixedDt: 1 / 60,
  gravity: -28.0,
  runSpeed: 8.6,
  airAccel: 26.0,
  groundAccel: 54.0,
  groundFriction: 42.0,
  airDrag: 2.2,
  jumpImpulse: 12.6,
  doubleJumpImpulse: 11.4,
  coyoteTime: 0.14,
  jumpBufferTime: 0.14,
  dashSpeed: 20.5,
  dashDuration: 0.18,
  dashCooldown: 0.65,
  stepHeight: 0.38,
  baseRadius: 0.42,
  baseHeight: 1.75,
  killY: -18,
  maxHp: 4,
  reviveDuration: 12.0,
  reviveRange: 3.4,
  coopReviveSpeed: 2.8,
  selfReviveMashGain: 0.18,
};

export const SCALE_MODES = {
  normal: { scale: 1.0, radius: 0.42, height: 1.75, mass: 1.0, speedMult: 1.0, jumpMult: 1.0 },
  giant: { scale: 1.75, radius: 0.72, height: 2.95, mass: 3.2, speedMult: 0.74, jumpMult: 0.88 },
  tiny: { scale: 0.48, radius: 0.24, height: 0.92, mass: 0.35, speedMult: 1.18, jumpMult: 0.94 },
};

export const CHAPTERS = [
  {
    id: 'ch1',
    index: 0,
    title: 'The Clockwork Workshop',
    subtitle: 'Fantasy Draft — Brass & Thread',
    shortTitle: 'Ch. 1 · Workshop',
    description: 'Freeze spinning brass wheels and swing across towering pendulum gears to breach the Courtyard Vault.',
    stitchAbility: {
      name: 'Chrono-Thread Beam',
      primaryLabel: 'Freeze Mechanism',
      secondaryLabel: 'Release Stasis',
      color: PALETTE.stitchAmber,
    },
    sparkAbility: {
      name: 'Kinetic Grapple & Hammer',
      primaryLabel: 'Grapple / Smash Lock',
      secondaryLabel: 'Anvil Ground Slam',
      color: PALETTE.sparkCyan,
    },
  },
  {
    id: 'ch2',
    index: 1,
    title: 'Neon Gravity Foundry',
    subtitle: 'Sci-Fi Draft — Polarity & Scale',
    shortTitle: 'Ch. 2 · Foundry',
    description: 'Shift between Giant Brass and Tiny Button forms while launching sky-ferries and your partner across magnetic rails.',
    stitchAbility: {
      name: 'Size-Shift Core',
      primaryLabel: 'Toggle Giant Form',
      secondaryLabel: 'Toggle Tiny Form',
      color: PALETTE.stitchAmber,
    },
    sparkAbility: {
      name: 'Polarity Pulse Cannon',
      primaryLabel: 'Attract Ferry / Pull',
      secondaryLabel: 'Repel / Slingshot Partner',
      color: PALETTE.sparkCyan,
    },
  },
  {
    id: 'ch3',
    index: 2,
    title: 'The Colliding Core',
    subtitle: 'Finale Boss — Archivist Prime',
    shortTitle: 'Ch. 3 · Boss Core',
    description: 'Lock Archivist Prime’s armor rings, slam frozen volatility orbs back at its core, and survive the 3-phase finale together.',
    stitchAbility: {
      name: 'Phase-Lock Tether',
      primaryLabel: 'Lock Shield / Orb',
      secondaryLabel: 'Channel Core Beam',
      color: PALETTE.stitchAmber,
    },
    sparkAbility: {
      name: 'Breaker Grapple-Lance',
      primaryLabel: 'Breaker Bolt / Hurl Orb',
      secondaryLabel: 'Channel Core Beam',
      color: PALETTE.sparkCyan,
    },
  },
];

export const DIALOGUE_LINES = {
  ch1_intro: [
    { speaker: 'Page-7', role: 'guide', text: 'Warning: two drafts collided inside the Story-Loom. Try not to unravel the plot.' },
    { speaker: 'Stitch', role: 'stitch', text: 'Spark, that giant brass wheel was NOT supposed to be spinning that fast.' },
    { speaker: 'Spark', role: 'spark', text: 'Freeze it with your Chrono-Thread and I’ll grapple straight across!' },
  ],
  ch1_gear: [
    { speaker: 'Page-7', role: 'guide', text: 'Zone 2: The Gear Chasm. Stitch locks the wheel at top-center; Spark grapples the rim hook.' },
  ],
  ch1_drawbridge: [
    { speaker: 'Spark', role: 'spark', text: 'I’ll slam the winch anvil to raise the drawbridge — lock it in gold before it snaps down!' },
  ],
  ch2_intro: [
    { speaker: 'Page-7', role: 'guide', text: 'Welcome to Spark’s Gravity Foundry. New chapter, fresh gear — try pressing your ability keys.' },
    { speaker: 'Stitch', role: 'stitch', text: 'I can shift Giant or Tiny now? Hand me that sky-bridge.' },
    { speaker: 'Spark', role: 'spark', text: 'Stay tiny near the rail and I’ll polarity-launch you into orbit. Probably safely.' },
  ],
  ch2_vent: [
    { speaker: 'Page-7', role: 'guide', text: 'Tiny Stitch slips right under the bulkhead vent to hit the interior breaker.' },
  ],
  ch2_slingshot: [
    { speaker: 'Spark', role: 'spark', text: 'Stand right ahead of me while Tiny — firing Magnetic Slingshot on three!' },
  ],
  ch3_intro: [
    { speaker: 'Archivist Prime', role: 'boss', text: 'UNSANCTIONED COLLABORATION DETECTED. PREPARING REVISION ZERO.' },
    { speaker: 'Stitch', role: 'stitch', text: 'One giant metal critic. Lock the shields, Spark breaks the core!' },
    { speaker: 'Spark', role: 'spark', text: 'Three phases — stay on your feet and keep an eye on my screen!' },
  ],
  ch3_phase2: [
    { speaker: 'Page-7', role: 'guide', text: 'Phase 2! Freeze the Volatility Orbs mid-air so Spark can hurl them straight back!' },
  ],
  ch3_phase3: [
    { speaker: 'Page-7', role: 'guide', text: 'Final Phase! Shatter its armor and both of you HOLD your beams together to overload the Core!' },
  ],
  partner_down: [
    { speaker: 'Page-7', role: 'guide', text: 'Partner pod fractured! Run over and revive, or mash Jump to self-rebuild!' },
  ],
  victory: [
    { speaker: 'Stitch', role: 'stitch', text: 'We actually fixed the Loom. Want to rewrite the ending?' },
    { speaker: 'Spark', role: 'spark', text: 'Only if you promise not to drop me off another clock-gear.' },
  ],
};

export const GLYPH_SETS = {
  xbox: {
    name: 'Xbox Controller',
    jump: 'A',
    dash: 'B',
    primary: 'RT / X',
    secondary: 'LT / Y',
    interact: 'Y / X',
    ping: 'LB',
    view: 'View',
    swap: 'D-Up',
    pause: 'Menu',
    move: 'LS',
    camera: 'RS',
    confirm: 'A',
    back: 'B',
  },
  playstation: {
    name: 'PlayStation Controller',
    jump: '✕',
    dash: '○',
    primary: 'R2 / □',
    secondary: 'L2 / △',
    interact: '△ / □',
    ping: 'L1',
    view: 'Create',
    swap: 'D-Up',
    pause: 'Options',
    move: 'L3',
    camera: 'R3',
    confirm: '✕',
    back: '○',
  },
  kbm: {
    name: 'Keyboard & Mouse',
    jump: 'Space',
    dash: 'Shift',
    primary: 'E / LMB',
    secondary: 'Q / RMB',
    interact: 'F',
    ping: 'G',
    view: 'V',
    swap: 'Tab',
    pause: 'Esc',
    move: 'WASD',
    camera: 'Mouse',
    confirm: 'Enter',
    back: 'Esc',
  },
};

export function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function createEmptyInput() {
  return {
    moveX: 0,
    moveZ: 0,
    camX: 0,
    camY: 0,
    jumpHeld: false,
    jumpJustPressed: false,
    dashJustPressed: false,
    primaryHeld: false,
    primaryJustPressed: false,
    secondaryHeld: false,
    secondaryJustPressed: false,
    interactHeld: false,
    interactJustPressed: false,
    pingJustPressed: false,
    viewJustPressed: false,
    swapJustPressed: false,
    pauseJustPressed: false,
  };
}

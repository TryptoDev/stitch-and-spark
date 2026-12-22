import { PuzzleWorldBuilder } from '../puzzle_engine.js';

function buildRift1PaperGliderCanyon(physics) {
  const b = new PuzzleWorldBuilder(physics);

  // Start origami launch deck (z: 8 -> -8, top y = 0.75)
  b.addDeck('rift1_start', 0, 0, 0, 16, 1.5, 16, 'oak');

  // Canyon Leap 1: Origami Updraft Gravity Well + Wind-Gate
  b.addGravityWell('rift1_updraft_1', 0, 0.75, -13.0, 4.0, 9.0, 50, true);
  b.addGrappleHook('rift1_hook_1', -4.5, 9.5, -16.5, true);
  b.addDeck('rift1_mesa_1', 0, 4.5, -24.0, 14, 1.5, 12, 'brass');
  b.addGate('rift1_windgate_1', 0, 7.85, -26.0, 13.5, 5.2, 1.2, 'glass', 6.4);
  b.addDualSyncPads('rift1_sync_1', [
    { x: -4.2, y: 6.05, z: -21.5, role: 'stitch' },
    { x: 4.2, y: 6.05, z: -21.5, role: 'spark' },
  ], 'rift1_windgate_1', 3.0);

  // Checkpoint 2 + Leap 2: Freezeable wind-gates & swing hooks
  b.addCheckpoint(
    'rift1_cp2',
    2,
    0,
    5.25,
    -28.5,
    12,
    'Ride the golden updrafts and grapple across the Origami Chasm!',
    []
  );
  b.addGravityWell('rift1_updraft_2', -4.8, 5.25, -35.5, 3.8, 10.0, 52, true);
  b.addGravityWell('rift1_updraft_3', 4.8, 5.25, -42.5, 3.8, 10.5, 52, true);
  b.addGrappleHook('rift1_hook_2', 0, 14.5, -39.0, true);
  b.addDeck('rift1_mesa_2', 0, 9.2, -52.0, 14, 1.5, 12, 'oak');

  // Oscillating paper glider ferry & freezeable wind-gate 2
  b.addMovingFerry('rift1_glider', 0, 9.5, -61.5, 0, 11.2, -74.5, 6.2, 5.8, 'oscillate', 0.85, 'ceramic');
  b.addGrappleHook('rift1_hook_3', -5.2, 17.5, -68.0, true);
  b.addGrappleHook('rift1_hook_4', 5.2, 17.5, -68.0, true);
  b.addGate('rift1_windgate_2', 0, 14.2, -80.5, 13.0, 5.2, 1.2, 'brass', 6.4);
  b.addDeck('rift1_mesa_3', 0, 10.6, -84.0, 14, 1.5, 12, 'brass');
  b.addWinchDrawbridge(
    'rift1_drawbridge',
    { x: 0, y: 10.9, z: -94.0, w: 5.6, h: 0.9, d: 7.4 },
    { x: 4.8, y: 12.25, z: -87.0 },
    4.5
  );
  b.addGravityWell('rift1_updraft_4', -4.2, 11.35, -94.0, 3.4, 7.0, 48, true);

  b.addDeck('rift1_exit', 0, 10.6, -104.0, 16, 1.5, 12, 'oak');
  b.addExitPortal(0, 11.35, -105.0);

  return b.buildLevel({
    chapterId: 'rift1',
    biome: 'clockwork',
    kit: 'kit_clockwork',
    spawns: {
      stitch: { x: -2.8, y: 1.7, z: 4.0 },
      spark: { x: 2.8, y: 1.7, z: 4.0 },
    },
    introObjective: 'Paper Glider Canyon: Soar up golden origami updrafts, freeze wind-gates & grapple across!',
    banter: [],
  });
}

function buildRift2GiantsWorkbench(physics) {
  const b = new PuzzleWorldBuilder(physics);

  // Towering workbench sprint deck (z: 8 -> -10, top y = 0.8)
  b.addDeck('rift2_start', 0, 0, 0, 18, 1.6, 16, 'foundry');
  b.addRigidCube('rift2_cube_1', -4.5, 1.8, -3.5, 1.7, 'brass', true);
  b.addRigidCube('rift2_cube_2', 4.5, 1.8, -3.5, 1.7, 'ceramic', true);

  // Seesaw Tool #1 (Giant weight raises partner across soldering gap!)
  b.addSeesawLifts(
    'rift2_seesaw_1',
    { x: -4.2, y: 0.35, z: -12.0, w: 5.2, d: 5.2 },
    { x: 4.2, y: 0.35, z: -12.0, w: 5.2, d: 5.2 },
    5.0
  );
  b.addDeck('rift2_bench_1', 0, 2.2, -23.0, 18, 1.6, 14, 'oak');
  b.addCheckpoint(
    'rift2_cp2',
    2,
    0,
    3.0,
    -19.5,
    14,
    'Giant vs Tiny! Shrink Tiny to slip under the vise vent and hit the breaker!',
    []
  );

  // Low Vent & Breaker (Stitch shrinks Tiny to crawl under; floor sits flush north of bench_1 at z=-30)
  b.addLowVentAndBreaker(
    'rift2_vent_1',
    { x: -5.5, y: 3.0, z: -33.2 },
    { x: -5.5, y: 3.8, z: -40.5 },
    'rift2_gate_1'
  );
  b.addDeck('rift2_vent_alcove', -5.5, 2.2, -40.2, 6.2, 1.6, 7.6, 'brass');
  b.addDeck('rift2_main_bridge', 3.5, 2.2, -35.0, 8.6, 1.6, 10.0, 'foundry');
  b.addGate('rift2_gate_1', 3.5, 5.6, -35.0, 8.4, 5.2, 1.2, 'hazard', 6.5);

  // Workbench sprint deck with polarity ferry & magnetic counterweight cube
  b.addDeck('rift2_bench_2', 0, 2.2, -52.0, 18, 1.6, 16, 'foundry');
  b.addMovingFerry('rift2_mag_ferry', -5.5, 2.55, -64.0, 5.5, 2.55, -64.0, 6.0, 5.8, 'polarity', 1.1, 'ceramic');
  b.addRigidCube('rift2_cube_3', 0, 3.8, -55.0, 1.8, 'brass', true);

  // Seesaw Tool #2 + Giant Glass Seal right before Exit Portal
  b.addDeck('rift2_bench_3', 0, 2.2, -76.0, 18, 1.6, 16, 'oak');
  b.addCheckpoint(
    'rift2_cp3',
    3,
    0,
    3.0,
    -71.5,
    14,
    'Launch across the final hydraulic tool & shatter the Giant Glass Seal!',
    []
  );
  b.addSeesawLifts(
    'rift2_seesaw_2',
    { x: -4.2, y: 2.55, z: -88.0, w: 5.0, d: 5.0 },
    { x: 4.2, y: 2.55, z: -88.0, w: 5.0, d: 5.0 },
    4.6
  );

  b.addDeck('rift2_exit', 0, 4.2, -100.5, 18, 1.6, 16, 'foundry');
  b.addBreakableSeal('rift2_glass_seal', 0, 7.25, -96.0, 6.8, 4.5, 1.2, 'spark_hammer', 'glass');
  b.addExitPortal(0, 5.0, -103.5);

  return b.buildLevel({
    chapterId: 'rift2',
    biome: 'foundry',
    kit: 'kit_foundry',
    spawns: {
      stitch: { x: -3.0, y: 1.8, z: 4.0 },
      spark: { x: 3.0, y: 1.8, z: 4.0 },
    },
    introObjective: "Giant's Workbench Escape: Combine Giant mass, Tiny vents & magnetic cubes to escape!",
    banter: [],
  });
}

function buildRift3NeonRhythmHighway(physics) {
  const b = new PuzzleWorldBuilder(physics);

  // Start deck (z: 8 -> -8, top y = 0.75)
  b.addDeck('rift3_start', 0, 0, 0, 16, 1.5, 16, 'foundry');

  // Beat-lane 1: Alternating crumbling neon tiles
  b.addCrumblingTile('rift3_b1_0', -3.0, 0.4, -11.5, 4.2, 4.2, 0.75, 2.4, 'hazard');
  b.addCrumblingTile('rift3_b1_1', 3.0, 0.4, -16.5, 4.2, 4.2, 0.75, 2.4, 'hazard');
  b.addCrumblingTile('rift3_b1_2', -3.0, 0.4, -21.5, 4.2, 4.2, 0.75, 2.4, 'hazard');
  b.addCrumblingTile('rift3_b1_3', 3.0, 0.4, -26.5, 4.2, 4.2, 0.75, 2.4, 'hazard');

  // Deck 2: Spore trampoline bounce up + Blink Laser Hurdle #1
  b.addDeck('rift3_d2', 0, 0, -35.5, 16, 1.5, 12, 'ceramic');
  b.addCheckpoint(
    'rift3_cp2',
    2,
    0,
    0.75,
    -32.5,
    12,
    'Launch a Spore-Pod into the socket to bounce skyward — then Blink the Laser Hurdle!',
    []
  );
  b.addSporeSocket('rift3_spore_1', 0, 1.15, -39.0, 22.0);
  b.addDeck('rift3_d3', 0, 5.2, -52.0, 16, 1.5, 14, 'foundry');
  b.addLaserGrate('rift3_laser_1', 0, 8.25, -52.0, 15.6, 4.6, 0.8, { x: -5.8, y: 6.75, z: -48.2 });

  // Phantom Vine Bridges kept solid by Stitch's Sun-Thread Lantern!
  b.addPhantomBridge('rift3_vine_1', 0, 5.6, -64.0, 5.6, 9.6);
  b.addPhantomBridge('rift3_vine_2', 0, 5.6, -74.5, 5.6, 9.6);

  b.addDeck('rift3_d4', 0, 5.2, -85.5, 16, 1.5, 12, 'ceramic');
  b.addCheckpoint(
    'rift3_cp3',
    3,
    0,
    5.95,
    -82.5,
    12,
    'Sprint the final Beat-Lane, sprout the Spore Pad & Blink to the exit!',
    []
  );

  // Beat-lane 2: Fast double rhythm tiles + Blink hurdle #2
  b.addCrumblingTile('rift3_b2_0', -3.4, 5.6, -94.8, 4.0, 4.0, 0.72, 2.3, 'hazard');
  b.addCrumblingTile('rift3_b2_1', 3.4, 5.6, -94.8, 4.0, 4.0, 0.72, 2.3, 'hazard');
  b.addCrumblingTile('rift3_b2_2', 0, 5.6, -100.0, 4.4, 4.0, 0.72, 2.3, 'hazard');
  b.addSporeSocket('rift3_spore_2', 0, 6.0, -105.5, 21.5);

  b.addDeck('rift3_exit', 0, 9.4, -119.5, 16, 1.5, 14, 'foundry');
  b.addLaserGrate('rift3_laser_2', 0, 12.45, -116.5, 15.6, 4.6, 0.8, { x: 5.8, y: 10.95, z: -114.2 });
  b.addExitPortal(0, 10.15, -122.0);

  return b.buildLevel({
    chapterId: 'rift3',
    biome: 'verdant',
    kit: 'kit_verdant',
    spawns: {
      stitch: { x: -2.8, y: 1.7, z: 4.0 },
      spark: { x: 2.8, y: 1.7, z: 4.0 },
    },
    introObjective: 'Neon Rhythm Highway: Dash beat-lanes, deploy Sun-Lantern vine bridges & Blink laser gates!',
    banter: [],
  });
}

function buildRift4MirrorMindMaze(physics) {
  const b = new PuzzleWorldBuilder(physics);

  // Starting sanctuary explaining the split-screen callout mechanic
  b.addDeck('rift4_start', 0, 0, 0, 16, 1.5, 12, 'ceramic');

  // 20 paired Mirror Tiles (10 rows before midpoint checkpoint, 10 rows after):
  // Exactly 10 safe tiles marked realSide: 'stitch' and 10 safe tiles marked realSide: 'spark'.
  const safeSideCols = [
    0, 1, 1, 0, 1, 0, 0, 1, 1, 0,
    1, 0, 0, 1, 0, 1, 1, 0, 1, 0,
  ];
  const mirrorSpecs = [];
  for (let i = 0; i < 20; i++) {
    const safeOwner = i % 2 === 0 ? 'stitch' : 'spark';
    const decoyOwner = safeOwner === 'stitch' ? 'spark' : 'stitch';
    const safeCol = safeSideCols[i];
    const rowOffset = i >= 10 ? 11.0 : 0.0;
    const z = -9.2 - i * 4.8 - rowOffset;
    const safeX = safeCol === 0 ? -3.0 : 3.0;
    const decoyX = safeCol === 0 ? 3.0 : -3.0;

    mirrorSpecs.push({
      id: `rift4_pair_${i}_safe`,
      x: safeX,
      y: 0.4,
      z,
      w: 4.2,
      d: 4.2,
      realSide: safeOwner,
      safe: true,
    });
    mirrorSpecs.push({
      id: `rift4_pair_${i}_fake`,
      x: decoyX,
      y: 0.4,
      z,
      w: 4.2,
      d: 4.2,
      realSide: decoyOwner,
      safe: false,
    });
  }
  b.addMirrorTiles(mirrorSpecs);

  // Midpoint checkpoint platform cleanly seated between row 9 (z=-52.4) and row 10 (z=-68.2)
  b.addDeck('rift4_mid_deck', 0, 0, -60.3, 16, 1.5, 10.6, 'brass');
  b.addCheckpoint(
    'rift4_cp2',
    2,
    0,
    0.75,
    -60.3,
    14,
    'Halfway! Keep calling out left/right — odd rows belong to Stitch (brass), even to Spark (ceramic)!',
    []
  );

  // Exit sanctuary cleanly past row 19 (z=-111.4, edge at -113.5)
  b.addDeck('rift4_exit', 0, 0, -120.5, 16, 1.5, 12, 'ceramic');
  b.addExitPortal(0, 0.75, -122.0);

  return b.buildLevel({
    chapterId: 'rift4',
    biome: 'astral',
    kit: 'kit_astral',
    spawns: {
      stitch: { x: -2.8, y: 1.7, z: 3.0 },
      spark: { x: 2.8, y: 1.7, z: 3.0 },
    },
    introObjective: 'Mirror-Mind Maze: Odd rows = Stitch sees safe brass tile; Even rows = Spark sees safe ceramic tile!',
    banter: [],
  });
}

export function createSideRift(riftId, physics) {
  physics.clear();
  if (riftId === 'rift2') return buildRift2GiantsWorkbench(physics);
  if (riftId === 'rift3') return buildRift3NeonRhythmHighway(physics);
  if (riftId === 'rift4') return buildRift4MirrorMindMaze(physics);
  return buildRift1PaperGliderCanyon(physics);
}

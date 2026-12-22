import assert from 'node:assert/strict';
import { PhysicsWorld } from '../src/game/physics.js';
import { loadChapter } from '../src/game/levels/index.js';
import { processAbilities } from '../src/game/abilities.js';
import { createEmptyInput } from '../src/game/constants.js';

const DT = 1 / 60;

function tick(world, chapter, inputs, frames = 1) {
  for (let i = 0; i < frames; i++) {
    world.beginStep();
    chapter.update(DT);
    processAbilities(chapter.state, world, inputs);
    world.stepBody('stitch', inputs.stitch, DT);
    world.stepBody('spark', inputs.spark, DT);
    // Clear one-shot pulses after first frame
    if (inputs.stitch) {
      inputs.stitch.jumpJustPressed = false;
      inputs.stitch.dashJustPressed = false;
      inputs.stitch.primaryJustPressed = false;
      inputs.stitch.secondaryJustPressed = false;
      inputs.stitch.interactJustPressed = false;
    }
    if (inputs.spark) {
      inputs.spark.jumpJustPressed = false;
      inputs.spark.dashJustPressed = false;
      inputs.spark.primaryJustPressed = false;
      inputs.spark.secondaryJustPressed = false;
      inputs.spark.interactJustPressed = false;
    }
  }
}

console.log('--- Running Stitch & Spark headless simulation tests ---');

// 1. Physics: landing, jump, double-jump, air-dash, moving platform carry
{
  const world = new PhysicsWorld();
  world.addCollider({ id: 'floor', x: 0, y: 0, z: 0, w: 12, h: 1, d: 12 });
  const s = world.bodies.stitch;
  s.x = 0; s.y = 1.5; s.z = 0;
  for (let i = 0; i < 60; i++) world.stepBody('stitch', createEmptyInput(), DT);
  assert.equal(s.grounded, true, 'Character should land cleanly on floor');

  // Jump + double jump
  const jumpIn = createEmptyInput();
  jumpIn.jumpJustPressed = true;
  world.stepBody('stitch', jumpIn, DT);
  assert.ok(s.vy > 10, 'Initial jump impulse expected');
  jumpIn.jumpJustPressed = true;
  world.stepBody('stitch', jumpIn, DT);
  assert.equal(s.doubleJumpAvailable, false, 'Double jump should consume charge');

  // Moving platform delta carry
  world.addCollider({ id: 'mover', x: 10, y: 0, z: 0, w: 6, h: 1, d: 6 });
  s.x = 10; s.y = 0.5; s.z = 0; s.vx = 0; s.vy = 0; s.vz = 0;
  world.stepBody('stitch', createEmptyInput(), DT);
  assert.equal(s.groundId, 'mover');
  world.beginStep();
  world.setColliderPos('mover', 12.5, 0, 0);
  world.stepBody('stitch', createEmptyInput(), DT);
  assert.ok(Math.abs(s.x - 12.5) < 0.05, `Character should ride moving platform (got x=${s.x})`);
  console.log('PASS: PhysicsWorld jump, double-jump, and moving platform carry');
}

// 2. Chapter 1: Dual Pads + Stasis Gear Freeze + Amber Lock Smash + Drawbridge + Portal
{
  const world = new PhysicsWorld();
  const ch1 = loadChapter('ch1', world);
  const s = world.bodies.stitch;
  const k = world.bodies.spark;

  // Stand on both pads simultaneously
  s.x = -5.5; s.y = 0.75; s.z = -6.5;
  k.x = 5.5; k.y = 0.75; k.z = -6.5;
  tick(world, ch1, { stitch: createEmptyInput(), spark: createEmptyInput() }, 5);
  assert.equal(ch1.state.mechanics.padsSynced, true, 'Chapter 1 dual pads should synchronize');

  // Stitch freezes gear wheel
  s.x = -2; s.y = 0.75; s.z = -24;
  const freezeIn = createEmptyInput();
  freezeIn.primaryJustPressed = true;
  tick(world, ch1, { stitch: freezeIn, spark: createEmptyInput() }, 2);
  assert.equal(ch1.state.mechanics.stasisId, 'gearWheel', 'Stitch should freeze the Giant Gear Wheel');
  const frozenAngle = ch1.state.mechanics.gearAngle;
  tick(world, ch1, { stitch: createEmptyInput(), spark: createEmptyInput() }, 30);
  assert.equal(ch1.state.mechanics.gearAngle, frozenAngle, 'Frozen gear wheel should not rotate');

  // Spark smashes Amber Lock
  k.x = 0; k.y = 0.75; k.z = -15.5;
  const smashIn = createEmptyInput();
  smashIn.primaryJustPressed = true;
  tick(world, ch1, { stitch: createEmptyInput(), spark: smashIn }, 2);
  assert.equal(ch1.state.mechanics.amberLockBroken, true, 'Spark should smash brittle Amber Lock');

  // Spark slams far anvil to extend Spool Bridge
  k.x = 0; k.y = 1.0; k.z = -39;
  const slamIn = createEmptyInput();
  slamIn.secondaryJustPressed = true;
  tick(world, ch1, { stitch: createEmptyInput(), spark: slamIn }, 3);
  assert.equal(ch1.state.mechanics.spoolBridgeExtended, true, 'Far anvil slam should extend Spool Bridge');

  // Both enter dual exit portal
  s.x = 0; s.y = 1.8; s.z = -72;
  k.x = 0; k.y = 1.8; k.z = -72;
  tick(world, ch1, { stitch: createEmptyInput(), spark: createEmptyInput() }, 2);
  assert.equal(ch1.state.completed, true, 'Chapter 1 completes when both heroes enter the portal');
  console.log('PASS: Chapter 1 Workshop co-op puzzles & completion');
}

// 3. Chapter 2: Giant Seesaw Lift + Tiny Vent Breaker + Magnetic Slingshot + Portal
{
  const world = new PhysicsWorld();
  const ch2 = loadChapter('ch2', world);
  const s = world.bodies.stitch;
  const k = world.bodies.spark;

  // Stitch shifts Giant on Lift A to drive Lift B up
  s.x = -5.0; s.y = 0.9; s.z = -11.5;
  k.x = 5.0; k.y = 0.9; k.z = -11.5;
  const giantIn = createEmptyInput();
  giantIn.primaryJustPressed = true;
  tick(world, ch2, { stitch: giantIn, spark: createEmptyInput() }, 2);
  assert.equal(s.scaleMode, 'giant', 'Stitch should enter Giant form');
  tick(world, ch2, { stitch: createEmptyInput(), spark: createEmptyInput() }, 80);
  assert.ok(ch2.state.mechanics.liftBY > 3.5, `Lift B should rise when Giant Stitch weighs down Lift A (got ${ch2.state.mechanics.liftBY})`);

  // Stitch shifts Tiny and passes low vent to disable laser bulkhead
  const tinyIn = createEmptyInput();
  tinyIn.secondaryJustPressed = true;
  tick(world, ch2, { stitch: tinyIn, spark: createEmptyInput() }, 2);
  assert.equal(s.scaleMode, 'tiny', 'Stitch should enter Tiny form');
  s.x = -6.2; s.y = 1.6; s.z = -43;
  tick(world, ch2, { stitch: createEmptyInput(), spark: createEmptyInput() }, 4);
  assert.equal(ch2.state.mechanics.laserOff, true, 'Vent breaker should disable Laser Bulkhead');

  // Spark slingshots Tiny Stitch
  s.x = 0; s.y = 1.6; s.z = -46;
  k.x = 0; k.y = 1.6; k.z = -44;
  const slingIn = createEmptyInput();
  slingIn.secondaryJustPressed = true;
  tick(world, ch2, { stitch: createEmptyInput(), spark: slingIn }, 2);
  assert.ok(s.vy > 14, 'Magnetic slingshot should launch Tiny Stitch skyward');

  // Giant Stitch drops Master Ramp
  s.x = 0; s.y = 6.95; s.z = -62;
  const giantAgain = createEmptyInput();
  giantAgain.primaryJustPressed = true;
  tick(world, ch2, { stitch: giantAgain, spark: createEmptyInput() }, 5);
  assert.equal(ch2.state.mechanics.masterRampDown, true, 'Giant Stitch should trigger Master Ramp');
  console.log('PASS: Chapter 2 Foundry scale shifts, seesaw lifts, vent, and magnetic slingshot');
}

// 4. Chapter 3: 3-Phase Boss Fight + Heart-Pod Co-op Revive + Dual-Beam Victory
{
  const world = new PhysicsWorld();
  const ch3 = loadChapter('ch3', world);
  const s = world.bodies.stitch;
  const k = world.bodies.spark;
  const boss = ch3.state.boss;

  // Test Heart-Pod co-op revive
  world.damageBody('stitch', 4);
  assert.equal(s.downed, true, 'Stitch should enter downed Heart-Pod at 0 HP');
  k.x = s.x + 1.0; k.y = s.y; k.z = s.z;
  const revIn = createEmptyInput();
  revIn.interactHeld = true;
  tick(world, ch3, { stitch: createEmptyInput(), spark: revIn }, 35);
  assert.equal(s.downed, false, 'Partner Interact should revive downed Heart-Pod');
  assert.ok(ch3.state.stats.revives >= 1, 'Revive stat should increment');

  // Phase 1 -> Phase 2 via Phase-Lock + Breaker Bolts
  const lockIn = createEmptyInput();
  lockIn.primaryJustPressed = true;
  tick(world, ch3, { stitch: lockIn, spark: createEmptyInput() }, 2);
  assert.equal(boss.coreExposed, true, 'Stitch Phase-Lock exposes Boss Core');
  for (let i = 0; i < 4; i++) {
    const boltIn = createEmptyInput();
    boltIn.primaryJustPressed = true;
    tick(world, ch3, { stitch: createEmptyInput(), spark: boltIn }, 2);
  }
  assert.equal(boss.phase, 2, `Boss should transition to Phase 2 (hp=${boss.hp})`);

  // Phase 2 -> Phase 3 via Synchronized Overload Pads + Breaker Bolts
  s.x = -9.0; s.y = 0.8; s.z = 2.0;
  k.x = 9.0; k.y = 0.8; k.z = 2.0;
  tick(world, ch3, { stitch: createEmptyInput(), spark: createEmptyInput() }, 35);
  assert.equal(boss.coreExposed, true, 'Synchronized Overload Pads should expose Boss Core');
  for (let i = 0; i < 4; i++) {
    const boltIn = createEmptyInput();
    boltIn.primaryJustPressed = true;
    tick(world, ch3, { stitch: createEmptyInput(), spark: boltIn }, 2);
  }
  assert.equal(boss.phase, 3, `Boss should transition to Phase 3 (hp=${boss.hp})`);

  // Drive HP down to final stand (<= 10) then hold Dual Core Beams together!
  ch3.state.applyBossDamage(25);
  assert.ok(boss.hp <= 10 && boss.coreExposed, 'Boss enters final dual-beam stand');
  const beamS = createEmptyInput();
  const beamK = createEmptyInput();
  beamS.secondaryHeld = true;
  beamK.secondaryHeld = true;
  tick(world, ch3, { stitch: beamS, spark: beamK }, 180);
  assert.equal(boss.defeated, true, 'Boss should be shattered after Dual-Beam overload');
  assert.equal(ch3.state.completed, true, 'Chapter 3 should mark completed on boss defeat');
  console.log('PASS: Chapter 3 Boss 3-phase defeat & Heart-Pod co-op revive');
}

console.log('ALL SIMULATION TESTS PASSED!');

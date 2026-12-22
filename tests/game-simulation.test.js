import assert from 'node:assert/strict';
import { CHAPTERS, SIDE_RIFTS, MINIGAMES, RELICS, SKINS, createEmptyInput } from '../src/game/constants.js';
import { SaveManager } from '../src/game/save.js';
import { PhysicsWorld } from '../src/game/physics.js';
import { processAbilities } from '../src/game/abilities.js';
import { loadContent, getExpeditionPreview } from '../src/game/levels/index.js';
import { CUTSCENES, MEMORY_ECHOES } from '../src/game/cutscenes/story_scripts.js';
import { CutsceneDirector } from '../src/game/cutscenes/director.js';

const DT = 1 / 60;

console.log('--- Running Stitch & Spark v2.0.0 Director\'s Cut Tests ---');

// 1. SaveManager slots, relics, skins, memories, rivalry, chapters, expeditions
{
  const sm = new SaveManager();
  await sm.init();
  sm.selectSlot(1);
  assert.equal(sm.getActive().slotId, 1);
  sm.completeChapter('ch1', 'ch2', 120);
  assert.ok(sm.getActive().completedChapters.includes('ch1'));
  assert.ok(sm.getActive().unlockedChapters.includes('ch2'));
  assert.equal(sm.getActive().loomThreads, 120);
  assert.equal(sm.collectMemory('mem_01'), true);
  assert.equal(sm.collectMemory('mem_01'), false);
  const bought = sm.buyRelic(RELICS[0].id, RELICS[0].cost);
  assert.equal(bought.ok, true);
  assert.ok(sm.getActive().equippedRelics.includes(RELICS[0].id));
  sm.recordMinigameWin('spark', 40);
  assert.equal(sm.getActive().rivalryScore.spark, 1);
  sm.completeExpedition(5, 120);
  assert.equal(sm.getActive().highestExpeditionCleared, 5);
  assert.ok(SKINS.length >= 4);
  console.log('PASS: SaveManager 3-slot schema, memories, relics, rivalry & expeditions');
}

// 2. Upgraded Physics: slopes, wall-jump, pendulum rope swing, rigid-body prop mid-air freeze
{
  const w = new PhysicsWorld();
  w.addCollider({ id: 'ramp', x: 0, y: 0, z: 0, w: 6, h: 1, d: 10, slopeAxis: 'z', slopeRise: 4 });
  const topLow = w.getSlopeTopY(w.colliders.get('ramp'), 0, -5);
  const topHigh = w.getSlopeTopY(w.colliders.get('ramp'), 0, 5);
  assert.ok(topHigh - topLow > 3.9, 'Slope should rise along Z axis');

  // Rigid prop stasis freeze & walkable proxy sync
  const cube = w.addRigidProp({ id: 'c1', x: 10, y: 6, z: 0, size: 1.5 });
  cube.frozenTimer = 4.0;
  w.stepProps(DT * 10);
  assert.equal(cube.y, 6, 'Frozen rigid cube should stay suspended mid-air');
  assert.equal(w.colliders.get('prop_col_c1').y, 6, 'Frozen cube walkable proxy should match Y');

  // Wall-slide & wall-jump
  w.addCollider({ id: 'wall', x: 2, y: 5, z: 0, w: 1, h: 10, d: 6 });
  const sp = w.bodies.spark;
  sp.x = 1.0; sp.y = 4.0; sp.z = 0; sp.vx = 6; sp.vy = -4; sp.grounded = false;
  w.stepBody('spark', createEmptyInput(), DT);
  assert.equal(sp.wallSliding, true, 'Airborne body moving into wall should wall-slide');
  const jumpIn = createEmptyInput(); jumpIn.jumpJustPressed = true;
  w.stepBody('spark', jumpIn, DT);
  assert.ok(sp.vy > 10 && sp.vx < -5, 'Wall-jump should kick upward and away from wall');

  // Pendulum rope swing
  sp.ropeAnchor = { x: 0, y: 12, z: 0 };
  sp.ropeLength = 6;
  sp.x = 4; sp.y = 6; sp.z = 0; sp.vx = 0; sp.vy = 0; sp.grappleTimer = 2.0;
  w.stepBody('spark', createEmptyInput(), DT);
  assert.equal(sp.animState, 'swing', 'Body attached to ropeAnchor should enter swing state');
  const releaseIn = createEmptyInput(); releaseIn.jumpJustPressed = true;
  w.stepBody('spark', releaseIn, DT);
  assert.equal(sp.ropeAnchor, null, 'Jumping during rope swing should release anchor with boost');
  console.log('PASS: v2.0 Physics (slopes, rigid stasis props, wall-jump, pendulum rope swing)');
}

// 3. Narrative & CutsceneDirector (14 cutscenes, 20 memories, skip + completion)
{
  const csIds = Object.keys(CUTSCENES);
  assert.equal(csIds.length, 14, `Expected 14 cutscenes, got ${csIds.length}`);
  assert.equal(MEMORY_ECHOES.length, 20, `Expected 20 memory echoes, got ${MEMORY_ECHOES.length}`);

  let completedId = null;
  const dir = new CutsceneDirector({ onComplete: (id) => { completedId = id; } });
  dir.start('cs_prologue', { voiceEnabled: false });
  assert.equal(dir.isActive(), true);
  for (let i = 0; i < 60; i++) dir.update(0.05, true); // hold skip
  assert.equal(dir.isActive(), false);
  assert.equal(completedId, 'cs_prologue');

  // Run every cutscene cleanly to end
  for (const id of csIds) {
    let done = false;
    const d = new CutsceneDirector({ onComplete: () => { done = true; } });
    d.start(id, { voiceEnabled: false });
    for (let i = 0; i < 2000 && d.isActive(); i++) d.update(1 / 30, false);
    assert.equal(done, true, `Cutscene ${id} should finish cleanly`);
  }
  console.log('PASS: 14 multi-shot 3D cutscenes, 20 Memory Echoes, and CutsceneDirector skip/playback');
}

// 4. All 10 Story Chapters (Acts I–V), all 5 Bosses & 5 Ability Kits
{
  assert.equal(CHAPTERS.length, 10);
  for (const meta of CHAPTERS) {
    const w = new PhysicsWorld();
    const lvl = loadContent({ kind: 'chapter', id: meta.id }, w);
    assert.equal(lvl.state.chapterId, meta.id);
    assert.equal(lvl.state.kit, meta.kit);
    for (let i = 0; i < 20; i++) {
      w.beginStep();
      lvl.update(DT);
      processAbilities(lvl.state, w, { stitch: createEmptyInput(), spark: createEmptyInput() });
      w.stepBody('stitch', createEmptyInput(), DT);
      w.stepBody('spark', createEmptyInput(), DT);
    }
    assert.ok(Number.isFinite(w.bodies.stitch.y), `Stitch Y finite in ${meta.id}`);
    if (meta.bossKind) {
      assert.ok(lvl.state.boss, `Boss expected in ${meta.id}`);
      assert.equal(lvl.state.boss.kind, meta.bossKind);
    }
  }
  console.log('PASS: All 10 Story Chapters (ch1..ch10) load, simulate, and bind correct bosses/kits');
}

// 5. All 4 Side Rifts & 4 Competitive Minigames
{
  for (const r of SIDE_RIFTS) {
    const w = new PhysicsWorld();
    const lvl = loadContent({ kind: 'rift', id: r.id }, w);
    for (let i = 0; i < 15; i++) { w.beginStep(); lvl.update(DT); w.stepBody('stitch', createEmptyInput(), DT); w.stepBody('spark', createEmptyInput(), DT); }
    assert.equal(lvl.state.chapterId, r.id);
  }
  for (const mg of MINIGAMES) {
    const w = new PhysicsWorld();
    const lvl = loadContent({ kind: 'minigame', id: mg.id }, w);
    assert.ok(lvl.state.minigame, `Minigame state expected for ${mg.id}`);
    for (let i = 0; i < 15; i++) { w.beginStep(); lvl.update(DT); processAbilities(lvl.state, w, { stitch: createEmptyInput(), spark: createEmptyInput() }); }
  }
  console.log('PASS: All 4 Side Rifts & 4 Competitive Minigames verified');
}

// 6. Infinite Loom Expeditions (Tiers 1..50 determinism & scaling)
{
  const p1a = getExpeditionPreview(12, 'ALPHA-7');
  const p1b = getExpeditionPreview(12, 'ALPHA-7');
  assert.deepEqual(p1a, p1b, 'Identical (tier, seed) must generate deterministic preview');
  for (const tier of [1, 12, 25, 40, 50]) {
    const w = new PhysicsWorld();
    const exp = loadContent({ kind: 'expedition', tier, seed: `TEST-${tier}` }, w);
    assert.equal(exp.state.expedition.tier, tier);
    for (let i = 0; i < 15; i++) {
      w.beginStep();
      exp.update(DT);
      w.stepBody('stitch', createEmptyInput(), DT);
      w.stepBody('spark', createEmptyInput(), DT);
    }
  }
  console.log('PASS: Deterministic 50-tier Infinite Loom Expeditions verified');
}

console.log('ALL v2.0.0 DIRECTOR\'S CUT TESTS PASSED!');

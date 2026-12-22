import { createAct1Ch1, createAct1Ch2 } from './act1_clockwork.js';
import { createAct2Ch3, createAct2Ch4 } from './act2_foundry.js';
import { createAct3Ch5, createAct3Ch6 } from './act3_conservatory.js';
import { createAct4Ch7, createAct4Ch8 } from './act4_archive.js';
import { createAct5Ch9, createAct5Ch10 } from './act5_core.js';
import { createSideRift } from './side_rifts.js';
import { createMinigame } from './minigames.js';
import { createExpeditionRun, getExpeditionPreview } from './expedition_generator.js';

export { getExpeditionPreview };

const CHAPTER_FACTORIES = {
  ch1: createAct1Ch1,
  ch2: createAct1Ch2,
  ch3: createAct2Ch3,
  ch4: createAct2Ch4,
  ch5: createAct3Ch5,
  ch6: createAct3Ch6,
  ch7: createAct4Ch7,
  ch8: createAct4Ch8,
  ch9: createAct5Ch9,
  ch10: createAct5Ch10,
};

function resetBodiesToSpawns(physics, spawns) {
  const sSpawn = spawns?.stitch || { x: -2.5, y: 1.4, z: 3 };
  const kSpawn = spawns?.spark || { x: 2.5, y: 1.4, z: 3 };

  Object.assign(physics.bodies.stitch, {
    x: sSpawn.x, y: sSpawn.y, z: sSpawn.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, camYaw: 0, camPitch: 0.34,
    scaleMode: 'normal', hp: physics.bodies.stitch.maxHp, downed: false,
    reviveProgress: 0, grappleTarget: null, ropeAnchor: null, slamming: false,
    wallSliding: false, hovering: false, lanternOn: true,
    checkpoint: { ...sSpawn },
  });
  Object.assign(physics.bodies.spark, {
    x: kSpawn.x, y: kSpawn.y, z: kSpawn.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, camYaw: 0, camPitch: 0.34,
    scaleMode: 'normal', hp: physics.bodies.spark.maxHp, downed: false,
    reviveProgress: 0, grappleTarget: null, ropeAnchor: null, slamming: false,
    wallSliding: false, hovering: false, blinkingTimer: 0,
    checkpoint: { ...kSpawn },
  });
}

export function loadContent(request, physics) {
  const req = typeof request === 'string' ? { kind: 'chapter', id: request } : (request || { kind: 'chapter', id: 'ch1' });
  let level;
  if (req.kind === 'rift') {
    level = createSideRift(req.id, physics);
  } else if (req.kind === 'minigame') {
    level = createMinigame(req.id, physics);
  } else if (req.kind === 'expedition') {
    level = createExpeditionRun(req.tier || 1, req.seed || 'LOOM-1', physics);
  } else {
    const factory = CHAPTER_FACTORIES[req.id] || CHAPTER_FACTORIES.ch1;
    level = factory(physics);
  }
  resetBodiesToSpawns(physics, level.state.spawns);
  return level;
}

export function loadChapter(chapterId, physics) {
  return loadContent({ kind: 'chapter', id: chapterId }, physics);
}

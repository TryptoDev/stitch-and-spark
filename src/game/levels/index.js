import { createChapter1 } from './chapter1_workshop.js';
import { createChapter2 } from './chapter2_foundry.js';
import { createChapter3 } from './chapter3_boss.js';

export function loadChapter(chapterId, physics) {
  let chapter;
  if (chapterId === 'ch2') chapter = createChapter2(physics);
  else if (chapterId === 'ch3') chapter = createChapter3(physics);
  else chapter = createChapter1(physics);

  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const sSpawn = chapter.state.spawns.stitch;
  const kSpawn = chapter.state.spawns.spark;

  Object.assign(stitch, {
    x: sSpawn.x, y: sSpawn.y, z: sSpawn.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, camYaw: 0, camPitch: 0.34,
    scaleMode: 'normal', hp: stitch.maxHp, downed: false,
    reviveProgress: 0, grappleTarget: null, slamming: false,
    checkpoint: { ...sSpawn },
  });
  Object.assign(spark, {
    x: kSpawn.x, y: kSpawn.y, z: kSpawn.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, camYaw: 0, camPitch: 0.34,
    scaleMode: 'normal', hp: spark.maxHp, downed: false,
    reviveProgress: 0, grappleTarget: null, slamming: false,
    checkpoint: { ...kSpawn },
  });

  return chapter;
}

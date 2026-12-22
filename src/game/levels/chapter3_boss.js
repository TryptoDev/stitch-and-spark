export function createChapter3(physics) {
  physics.clear();

  // Main unified arena deck (splits visually into left Clockwork & right Foundry during Phase 2!)
  physics.addCollider({ id: 'ch3_floor_left', x: -7.75, y: 0, z: 0, w: 12, h: 1.6, d: 28, material: 'oak' });
  physics.addCollider({ id: 'ch3_floor_right', x: 7.75, y: 0, z: 0, w: 12, h: 1.6, d: 28, material: 'foundry' });
  physics.addCollider({ id: 'ch3_floor_center', x: 0, y: 0, z: 0, w: 3.5, h: 1.6, d: 28, material: 'core' });

  // Synchronized Overload Pads for Phase 2
  physics.addTrigger({ id: 'ch3_pad_left', x: -9.0, y: 1.2, z: 2.0, w: 3.6, h: 2.0, d: 3.6, tags: ['pad', 'stitch'] });
  physics.addTrigger({ id: 'ch3_pad_right', x: 9.0, y: 1.2, z: 2.0, w: 3.6, h: 2.0, d: 3.6, tags: ['pad', 'spark'] });

  const boss = {
    x: 0,
    y: 4.8,
    z: -10.5,
    hp: 100,
    maxHp: 100,
    phase: 1,
    defeated: false,
    shieldAngle: 0,
    shieldLocked: false,
    shieldLockTimer: 0,
    coreExposed: false,
    coreExposeTimer: 0,
    shockwaveTimer: 3.2,
    shockwaves: [], // { r, maxR, y, hitStitch, hitSpark }
    orbTimer: 2.6,
    orbs: [], // { id, x, y, z, vx, vy, vz, frozen, freezeTimer, reflected }
    meteors: [], // { x, z, timer, maxTimer, radius, detonated }
    meteorTimer: 4.0,
    leftPadLit: false,
    rightPadLit: false,
    padSyncTimer: 0,
    stitchChanneling: false,
    sparkChanneling: false,
    finalOverloadProgress: 0, // 0 -> 1 over 3.0s dual beam hold in Phase 3 final stand
    damageFlash: 0,
    orbCounter: 0,
  };

  const state = {
    chapterId: 'ch3',
    time: 0,
    completed: false,
    checkpointZone: 1,
    objective: 'Phase 1: Stitch Phase-Locks the Armor Ring; Spark strikes the exposed core!',
    dialogueQueue: ['ch3_intro'],
    dialogueSeen: new Set(),
    stats: { revives: 0, orbsReflected: 0, shockwavesDodged: 0 },
    boss,
    spawns: {
      stitch: { x: -4.5, y: 1.2, z: 8.5 },
      spark: { x: 4.5, y: 1.2, z: 8.5 },
    },
    guidePos: { x: -11.5, y: 5.5, z: -6.0 },
    applyBossDamage(amount) {
      if (boss.defeated) return;
      boss.hp = Math.max(0, boss.hp - amount);
      boss.damageFlash = 0.25;

      if (boss.phase === 1 && boss.hp <= 66) {
        boss.phase = 2;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        state.dialogueQueue.push('ch3_phase2');
      } else if (boss.phase === 2 && boss.hp <= 33) {
        boss.phase = 3;
        boss.shieldLocked = false;
        boss.coreExposed = false;
        boss.shockwaves = [];
        boss.orbs = [];
        state.dialogueQueue.push('ch3_phase3');
      } else if (boss.phase === 3 && boss.hp <= 10) {
        // Hold core exposed for final Dual Beam Overload!
        boss.hp = Math.max(1, boss.hp);
        boss.coreExposed = true;
        boss.shieldLocked = true;
        boss.shieldLockTimer = 999;
      }
    },
  };

  return {
    state,
    update(dt, fx = () => {}) {
      state.time += dt;
      const stitch = physics.bodies.stitch;
      const spark = physics.bodies.spark;
      if (boss.defeated) return;

      boss.damageFlash = Math.max(0, boss.damageFlash - dt);

      // Both players downed simultaneously -> phase checkpoint reset
      if (stitch.downed && spark.downed) {
        physics.reviveBody('stitch', true);
        physics.reviveBody('spark', true);
        physics.respawnBodyAtCheckpoint('stitch');
        physics.respawnBodyAtCheckpoint('spark');
        boss.shockwaves = [];
        boss.orbs = [];
        boss.meteors = [];
        fx({ kind: 'phase_reset', text: 'Both Pods Fractured — Retrying Phase!' });
        return;
      }

      // Shield rotation & Phase-Lock timer
      if (boss.shieldLocked) {
        boss.shieldLockTimer -= dt;
        if (boss.shieldLockTimer <= 0 && boss.hp > 10) {
          boss.shieldLocked = false;
          boss.coreExposed = false;
        }
      } else {
        boss.shieldAngle += dt * (boss.phase === 1 ? 1.1 : boss.phase === 2 ? 1.45 : 1.9);
      }

      if (boss.coreExposeTimer > 0) {
        boss.coreExposeTimer -= dt;
        boss.coreExposed = true;
        if (boss.coreExposeTimer <= 0 && !boss.shieldLocked) {
          boss.coreExposed = false;
        }
      }

      // Arena island split during Phase 2
      const bridge = physics.colliders.get('ch3_floor_center');
      if (bridge) bridge.active = boss.phase !== 2;

      // Phase 2 synchronized overload pads
      if (boss.phase === 2) {
        boss.leftPadLit = physics.isInsideTrigger(stitch, 'ch3_pad_left') || physics.isInsideTrigger(spark, 'ch3_pad_left');
        boss.rightPadLit = physics.isInsideTrigger(stitch, 'ch3_pad_right') || physics.isInsideTrigger(spark, 'ch3_pad_right');
        if (boss.leftPadLit && boss.rightPadLit) {
          boss.padSyncTimer += dt;
          if (boss.padSyncTimer >= 0.45 && !boss.coreExposed) {
            boss.coreExposed = true;
            boss.coreExposeTimer = 6.0;
            boss.padSyncTimer = 0;
            fx({ kind: 'boss_exposed', text: 'Overload Pads Synced — Core Exposed!' });
          }
        } else {
          boss.padSyncTimer = Math.max(0, boss.padSyncTimer - dt);
        }
      }

      // Boss Shockwaves (jumpable rings radiating from boss center)
      boss.shockwaveTimer -= dt;
      if (boss.shockwaveTimer <= 0) {
        boss.shockwaves.push({ r: 2.0, maxR: 26, y: 1.0, hitStitch: false, hitSpark: false });
        boss.shockwaveTimer = boss.phase === 1 ? 3.8 : boss.phase === 2 ? 3.2 : 2.5;
        fx({ kind: 'boss_laser', pos: { x: boss.x, y: 1.2, z: boss.z } });
      }
      for (const sw of boss.shockwaves) {
        sw.r += dt * (boss.phase === 3 ? 10.5 : 8.2);
        for (const [role, body, key] of [['stitch', stitch, 'hitStitch'], ['spark', spark, 'hitSpark']]) {
          if (sw[key] || body.downed) continue;
          const dist = Math.hypot(body.x - boss.x, body.z - boss.z);
          if (Math.abs(dist - sw.r) < 0.85 && body.y < 1.85) {
            sw[key] = true;
            physics.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
      }
      boss.shockwaves = boss.shockwaves.filter((sw) => sw.r < sw.maxR);

      // Phase 2 & 3 Volatility Orbs
      if (boss.phase >= 2 && boss.hp > 10) {
        boss.orbTimer -= dt;
        if (boss.orbTimer <= 0 && boss.orbs.length < 3) {
          const target = boss.orbCounter % 2 === 0 ? stitch : spark;
          const dx = target.x - boss.x;
          const dz = target.z - boss.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          boss.orbs.push({
            id: `orb_${++boss.orbCounter}`,
            x: boss.x,
            y: 2.6,
            z: boss.z + 2.2,
            vx: (dx / len) * 6.5,
            vy: 0,
            vz: (dz / len) * 6.5,
            frozen: false,
            freezeTimer: 0,
            reflected: false,
          });
          boss.orbTimer = boss.phase === 3 ? 2.6 : 3.2;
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
            state.stats.orbsReflected++;
            state.applyBossDamage(16);
            fx({ kind: 'boss_hit', pos: { x: boss.x, y: boss.y, z: boss.z } });
          }
          continue;
        }
        orb.x += orb.vx * dt;
        orb.z += orb.vz * dt;
        for (const [role, body] of [['stitch', stitch], ['spark', spark]]) {
          if (body.downed) continue;
          if (Math.hypot(body.x - orb.x, body.z - orb.z) < 1.3 && Math.abs(body.y + 0.9 - orb.y) < 1.4) {
            orb.done = true;
            physics.damageBody(role, 1);
            fx({ kind: 'player_hit', pos: { x: body.x, y: body.y + 1, z: body.z } });
          }
        }
        if (Math.hypot(orb.x - boss.x, orb.z - boss.z) > 28) orb.done = true;
      }
      boss.orbs = boss.orbs.filter((o) => !o.done);

      // Phase 3 telegraphed meteor circles
      if (boss.phase === 3 && boss.hp > 10) {
        boss.meteorTimer -= dt;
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
              physics.damageBody(role, 1);
            }
          }
        }
      }
      boss.meteors = boss.meteors.filter((m) => !m.detonated);

      // Phase 3 Dual Core Tug-of-War Overload (final finish!)
      if (boss.phase === 3 && boss.hp <= 10) {
        if (boss.stitchChanneling && boss.sparkChanneling) {
          boss.finalOverloadProgress = Math.min(1, boss.finalOverloadProgress + dt / 2.6);
        } else if (boss.stitchChanneling || boss.sparkChanneling) {
          boss.finalOverloadProgress = Math.min(1, boss.finalOverloadProgress + dt / 6.5);
        }
        if (boss.finalOverloadProgress >= 1) {
          boss.hp = 0;
          boss.defeated = true;
          state.completed = true;
          fx({ kind: 'victory', pos: { x: boss.x, y: boss.y, z: boss.z } });
        }
      }

      // Dynamic objective banner
      if (boss.phase === 1) {
        state.objective = boss.coreExposed
          ? 'Phase 1: Core EXPOSED! Spark blasts it with Breaker Lance (Primary)!'
          : 'Phase 1: Jump Shockwaves! Stitch Phase-Locks Boss Armor (Primary) so Spark can hit!';
      } else if (boss.phase === 2) {
        state.objective = 'Phase 2: Arena Split! Freeze Orbs & hurl them back — OR stand on both Overload Pads!';
      } else if (boss.hp <= 10) {
        state.objective = `FINALE: Hold Secondary Beam together to overload Archivist Prime! (${Math.round(boss.finalOverloadProgress * 100)}%)`;
      } else {
        state.objective = 'Phase 3: Dodge Meteors & double Shockwaves — shatter the remaining armor!';
      }

      state.guidePos = { x: -11.5, y: 5.5 + Math.sin(state.time * 2.2) * 0.4, z: -6.0 };
    },
    getBotHint(botRole) {
      if (boss.phase === 3 && boss.hp <= 10) {
        return { x: botRole === 'stitch' ? -4.5 : 4.5, z: 3.0, action: 'secondary_hold' };
      }
      if (boss.phase === 2 && !boss.coreExposed) {
        return botRole === 'stitch'
          ? { x: -9.0, z: 2.0, action: 'primary' }
          : { x: 9.0, z: 2.0, action: 'primary' };
      }
      return {
        x: botRole === 'stitch' ? -5.0 : 5.0,
        z: 6.5,
        action: botRole === 'stitch' ? (!boss.coreExposed ? 'primary' : null) : (boss.coreExposed ? 'primary' : null),
      };
    },
  };
}

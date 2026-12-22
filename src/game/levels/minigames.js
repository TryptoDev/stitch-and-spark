import { PuzzleWorldBuilder } from '../puzzle_engine.js';

function resetPlayerToSpawn(body, spawn) {
  body.x = spawn.x;
  body.y = spawn.y;
  body.z = spawn.z;
  body.vx = 0;
  body.vy = 0;
  body.vz = 0;
  body.grounded = false;
  body.groundId = null;
  body.ropeAnchor = null;
  body.grappleTarget = null;
  body.grappleTimer = 0;
  body.slamming = false;
  body.wallSliding = false;
  body.downed = false;
  body.hp = body.maxHp || 4;
  body.reviveProgress = 0;
  body.invulnTimer = 1.0;
  body.checkpoint = { x: spawn.x, y: spawn.y, z: spawn.z };
}

function finalizeMinigame(state, winnerRole, reason, fx) {
  const mg = state.minigame;
  if (mg.finished) return;
  mg.finished = true;
  mg.winnerRole = winnerRole;
  mg.finishReason = reason;
  state.completed = true;

  if (winnerRole === 'stitch') {
    state.objective = `${mg.title}: STITCH WINS! (${mg.scores.stitch} – ${mg.scores.spark})`;
  } else if (winnerRole === 'spark') {
    state.objective = `${mg.title}: SPARK WINS! (${mg.scores.spark} – ${mg.scores.stitch})`;
  } else {
    state.objective = `${mg.title}: DRAW! (${mg.scores.stitch} – ${mg.scores.spark})`;
  }

  fx({
    kind: 'victory',
    winnerRole,
    scores: { ...mg.scores },
    minigameId: mg.id,
    pos: { x: 0, y: 2.5, z: 0 },
    text: state.objective,
  });
}

function awardPoint(state, scorer, amount, targetScore, note, fx) {
  const mg = state.minigame;
  if (mg.finished) return;
  mg.scores[scorer] = (mg.scores[scorer] || 0) + amount;
  mg.lastEvent = note;
  fx({
    kind: 'minigame_score',
    scorer,
    scores: { ...mg.scores },
    text: note,
    pos: { x: 0, y: 2.2, z: 0 },
  });
  if (mg.scores[scorer] >= targetScore) {
    finalizeMinigame(state, scorer, 'score', fx);
  }
}

function finalizeByScore(state, fx) {
  const { stitch, spark } = state.minigame.scores;
  const winner = stitch > spark ? 'stitch' : spark > stitch ? 'spark' : 'draw';
  finalizeMinigame(state, winner, 'timer', fx);
}

function pointToSegmentDist2D(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const abLenSq = abx * abx + abz * abz;
  const t = abLenSq > 1e-6 ? Math.max(0, Math.min(1, (apx * abx + apz * abz) / abLenSq)) : 0;
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return { dist: Math.hypot(px - cx, pz - cz), cx, cz, t };
}

function buildSpinnerSweepers(physics) {
  const b = new PuzzleWorldBuilder(physics);
  const spawns = {
    stitch: { x: -5.5, y: 1.4, z: 4.5 },
    spark: { x: 5.5, y: 1.4, z: -4.5 },
  };

  // Octagonal arena deck built cleanly from overlapping slabs (top surface y = 0.6)
  b.addDeck('mg1_core', 0, 0, 0, 16, 1.2, 16, 'oak');
  b.addDeck('mg1_bar_x', 0, 0, 0, 22, 1.2, 10, 'brass', { archStyle: 'trim' });
  b.addDeck('mg1_bar_z', 0, 0, 0, 10, 1.2, 22, 'brass', { archStyle: 'trim' });
  b.addDeck('mg1_ch_nw', -5.4, 0, -5.4, 7.2, 1.2, 7.2, 'oak', { archStyle: 'deck' });
  b.addDeck('mg1_ch_ne', 5.4, 0, -5.4, 7.2, 1.2, 7.2, 'oak', { archStyle: 'deck' });
  b.addDeck('mg1_ch_sw', -5.4, 0, 5.4, 7.2, 1.2, 7.2, 'oak', { archStyle: 'deck' });
  b.addDeck('mg1_ch_se', 5.4, 0, 5.4, 7.2, 1.2, 7.2, 'oak', { archStyle: 'deck' });

  // Central turret hub
  b.addDeck('mg1_hub', 0, 1.9, 0, 2.4, 3.0, 2.4, 'brass', { archStyle: 'pillar', noWallJump: true });
  b.propsDecor.push({ kind: 'wall_gear', x: 0, y: 0.7, z: 0, r: 10.8 });

  // 2 escalating rotating sweeper arms (each built as opposing collider beams for accurate rendering & physics)
  const armLength = 9.8;
  const lowArmCols = [];
  const highArmCols = [];
  const segments = [
    { suffix: 'p', sign: 1 },
    { suffix: 'n', sign: -1 },
  ];
  for (const s of segments) {
    const lc = physics.addCollider({
      id: `mg1_sweep_low_${s.suffix}`,
      x: s.sign * (armLength * 0.5),
      y: 1.32,
      z: 0,
      w: armLength,
      h: 0.72,
      d: 0.95,
      material: 'brass',
      noWallJump: true,
      archStyle: 'trim',
    });
    lowArmCols.push({ col: lc, sign: s.sign });

    const hc = physics.addCollider({
      id: `mg1_sweep_high_${s.suffix}`,
      x: 0,
      y: 1.65,
      z: s.sign * (armLength * 0.5),
      w: 0.85,
      h: 0.65,
      d: armLength,
      material: 'hazard',
      noWallJump: true,
      archStyle: 'trim',
    });
    highArmCols.push({ col: hc, sign: s.sign });
  }

  const maxTimer = 60;
  const targetScore = 3;
  const hitCooldown = { stitch: 0, spark: 0 };
  const sweepers = [
    { id: 'low', angle: 0, baseSpeed: 1.05, maxSpeed: 2.7, y: 1.32, hitHeight: 1.85, length: armLength, cols: lowArmCols },
    { id: 'high', angle: Math.PI * 0.5, baseSpeed: -0.78, maxSpeed: -2.2, y: 1.65, hitHeight: 2.1, length: armLength, cols: highArmCols },
  ];

  const updateSweeperMeshes = (sw) => {
    const cos = Math.cos(sw.angle);
    const sin = Math.sin(sw.angle);
    for (const seg of sw.cols) {
      const r = seg.sign * (sw.length * 0.5);
      if (sw.id === 'low') {
        physics.setColliderPos(seg.col.id, cos * r, sw.y, sin * r, -sw.angle);
      } else {
        // High beam uses d=armLength, oriented along local Z rotated by angle
        physics.setColliderPos(seg.col.id, sin * r, sw.y, cos * r, sw.angle);
      }
    }
  };
  sweepers.forEach(updateSweeperMeshes);

  b.customTick = (dt, state, phys, fx) => {
    const mg = state.minigame;
    if (mg.finished) return;

    mg.timer = Math.max(0, mg.timer - dt);
    const progress = 1 - mg.timer / maxTimer;
    const st = phys.bodies.stitch;
    const sp = phys.bodies.spark;

    hitCooldown.stitch = Math.max(0, hitCooldown.stitch - dt);
    hitCooldown.spark = Math.max(0, hitCooldown.spark - dt);

    // Rotate both sweeper arms with escalating angular velocity
    for (const sw of sweepers) {
      const omega = sw.baseSpeed + (sw.maxSpeed - sw.baseSpeed) * progress;
      sw.angle += omega * dt;
      sw.omega = omega;
      updateSweeperMeshes(sw);

      // Exact segment endpoints for anti-tunnel knockback check
      const ex = sw.id === 'low' ? Math.cos(sw.angle) * sw.length : Math.sin(sw.angle) * sw.length;
      const ez = sw.id === 'low' ? Math.sin(sw.angle) * sw.length : Math.cos(sw.angle) * sw.length;

      for (const [role, body] of [['stitch', st], ['spark', sp]]) {
        if (hitCooldown[role] > 0) continue;
        if (body.y > sw.hitHeight || body.y + 1.6 < sw.y - 0.55) continue;
        const { dist } = pointToSegmentDist2D(body.x, body.z, -ex, -ez, ex, ez);
        if (dist < 1.05) {
          hitCooldown[role] = 0.65;
          const rDist = Math.max(0.5, Math.hypot(body.x, body.z));
          const radX = body.x / rDist;
          const radZ = body.z / rDist;
          const tanSign = omega >= 0 ? 1 : -1;
          const tanX = -radZ * tanSign;
          const tanZ = radX * tanSign;
          const knock = 11.5 + progress * 9.5;
          body.vx = radX * knock * 0.72 + tanX * knock * 0.68;
          body.vz = radZ * knock * 0.72 + tanZ * knock * 0.68;
          body.vy = Math.max(body.vy, 7.6);
          body.grounded = false;
          body.cameraShake = 0.58;
          fx({ kind: 'hammer_slam', pos: { x: body.x, y: body.y + 0.9, z: body.z } });
        }
      }
    }

    // Ring-out / knock-down scoring
    for (const [role, body] of [['stitch', st], ['spark', sp]]) {
      if (body.y < -6.0 || body.downed) {
        const rival = role === 'stitch' ? 'spark' : 'stitch';
        resetPlayerToSpawn(body, spawns[role]);
        awardPoint(
          state,
          rival,
          1,
          targetScore,
          `${rival.toUpperCase()} scores! ${role.toUpperCase()} knocked off the Spinner!`,
          fx
        );
        if (mg.finished) return;
      }
    }

    state.objective = `Spinner Sweepers · First to ${targetScore} · Stitch ${mg.scores.stitch} – ${mg.scores.spark} Spark · ${Math.ceil(mg.timer)}s`;
    if (mg.timer <= 0) finalizeByScore(state, fx);
  };

  b.customBotHint = (botRole, state, phys) => {
    const bot = phys.bodies[botRole];
    const r = Math.hypot(bot.x, bot.z);
    if (r > 6.4) return { x: 0, z: 0, action: 'secondary' };
    const perpX = -bot.z / Math.max(1, r);
    const perpZ = bot.x / Math.max(1, r);
    return { x: bot.x + perpX * 3.0, z: bot.z + perpZ * 3.0, action: null };
  };

  const level = b.buildLevel({
    chapterId: 'mg1',
    biome: 'clockwork',
    kit: 'kit_minigame',
    spawns,
    introObjective: 'Spinner Sweepers · Dodge rotating brass arms & shove your rival off! First to 3!',
    banter: [],
  });
  level.state.minigame = {
    id: 'mg1',
    title: 'Spinner Sweepers',
    subtitle: 'First to 3 Ring-Outs or 60s',
    timer: maxTimer,
    maxTimer,
    targetScore,
    scores: { stitch: 0, spark: 0 },
    winnerRole: null,
    finished: false,
    sweepers: sweepers.map((s) => ({ id: s.id, angle: s.angle, y: s.y, length: s.length })),
    lastEvent: null,
  };
  return level;
}

function buildOrbBlitzArena(physics) {
  const b = new PuzzleWorldBuilder(physics);
  const spawns = {
    stitch: { x: -9.5, y: 1.4, z: 0 },
    spark: { x: 9.5, y: 1.4, z: 0 },
  };

  // Foundry stadium deck: 32m (X) x 18m (Z), top y = 0.6
  b.addDeck('mg2_pitch', 0, 0, 0, 32, 1.2, 18, 'foundry');
  b.addDeck('mg2_center_line', 0, 0.04, 0, 0.8, 1.2, 18, 'brass', { archStyle: 'trim', noWallJump: true });
  b.addDeck('mg2_goal_zone_amber', -14.8, 0.03, 0, 2.6, 1.2, 8.2, 'hazard', { archStyle: 'trim', noWallJump: true });
  b.addDeck('mg2_goal_zone_cyan', 14.8, 0.03, 0, 2.6, 1.2, 8.2, 'ceramic', { archStyle: 'trim', noWallJump: true });

  // Side retaining walls
  b.addDeck('mg2_wall_n', 0, 1.8, -9.6, 33.2, 2.8, 1.2, 'foundry', { archStyle: 'wall' });
  b.addDeck('mg2_wall_s', 0, 1.8, 9.6, 33.2, 2.8, 1.2, 'foundry', { archStyle: 'wall' });

  // End walls with 8m goal openings (z in [-4, 4])
  for (const [side, sx] of [['w', -16.6], ['e', 16.6]]) {
    b.addDeck(`mg2_end_${side}_n`, sx, 1.8, -6.9, 1.2, 2.8, 5.8, 'foundry', { archStyle: 'wall' });
    b.addDeck(`mg2_end_${side}_s`, sx, 1.8, 6.9, 1.2, 2.8, 5.8, 'foundry', { archStyle: 'wall' });
    b.addDeck(`mg2_bar_${side}`, sx, 3.6, 0, 1.0, 0.6, 8.6, side === 'w' ? 'hazard' : 'ceramic', { archStyle: 'trim' });
    // Backnet recess floor so orbs visibly roll in
    b.addDeck(`mg2_net_floor_${side}`, sx + (side === 'w' ? -1.4 : 1.4), 0, 0, 3.2, 1.2, 8.6, side === 'w' ? 'hazard' : 'ceramic', { archStyle: 'deck' });
  }

  // Two side bounce pads for aerial plays
  b.addDeck('mg2_bounce_n', 0, 0.3, -6.8, 3.2, 0.8, 3.2, 'ceramic', { bounceVy: 13.8, archStyle: 'trim' });
  b.addDeck('mg2_bounce_s', 0, 0.3, 6.8, 3.2, 0.8, 3.2, 'brass', { bounceVy: 13.8, archStyle: 'trim' });

  // Goal Triggers: Amber (-X) defends Stitch -> Spark scores! Cyan (+X) defends Spark -> Stitch scores!
  physics.addTrigger({ id: 'mg2_goal_amber', x: -16.8, y: 1.6, z: 0, w: 3.0, h: 3.4, d: 8.0, tags: ['goal', 'amber'] });
  physics.addTrigger({ id: 'mg2_goal_cyan', x: 16.8, y: 1.6, z: 0, w: 3.0, h: 3.4, d: 8.0, tags: ['goal', 'cyan'] });

  // 3 loose pushable/shovable rigid energy orbs
  const orbSpecs = [
    { id: 'mg2_orb_0', x: 0, y: 2.0, z: -4.2, size: 1.5, mass: 0.72, color: '#F5C469', material: 'brass' },
    { id: 'mg2_orb_1', x: 0, y: 2.2, z: 0.0, size: 1.7, mass: 0.82, color: '#67D3FF', material: 'core' },
    { id: 'mg2_orb_2', x: 0, y: 2.0, z: 4.2, size: 1.5, mass: 0.72, color: '#E8C66D', material: 'ceramic' },
  ];
  const orbs = orbSpecs.map((spec) =>
    physics.addRigidProp({
      ...spec,
      kind: 'orb',
      magnetic: true,
      stasizable: false,
    })
  );

  const maxTimer = 60;
  const targetScore = 5;

  const resetOrb = (orb) => {
    orb.x = orb.spawnX;
    orb.y = orb.spawnY + 1.0;
    orb.z = orb.spawnZ;
    orb.vx = 0;
    orb.vy = 4.2;
    orb.vz = 0;
  };

  b.customTick = (dt, state, phys, fx) => {
    const mg = state.minigame;
    if (mg.finished) return;

    mg.timer = Math.max(0, mg.timer - dt);
    const st = phys.bodies.stitch;
    const sp = phys.bodies.spark;

    // Keep heroes inside arena even if shoved wildly
    for (const [role, body] of [['stitch', st], ['spark', sp]]) {
      if (body.y < -6.0 || body.downed) resetPlayerToSpawn(body, spawns[role]);
    }

    // Horizontal bounce physics + orb-to-orb collisions + goal trigger checks
    for (let i = 0; i < orbs.length; i++) {
      const orb = orbs[i];
      const r = orb.size * 0.5;

      // Side walls
      if (orb.z < -8.8 + r) { orb.z = -8.8 + r; orb.vz = Math.abs(orb.vz) * 0.78; }
      if (orb.z > 8.8 - r) { orb.z = 8.8 - r; orb.vz = -Math.abs(orb.vz) * 0.78; }

      // Non-goal end wall bounce
      const inGoalMouth = Math.abs(orb.z) < 4.0 - r * 0.4;
      if (!inGoalMouth) {
        if (orb.x < -15.8 + r) { orb.x = -15.8 + r; orb.vx = Math.abs(orb.vx) * 0.78; }
        if (orb.x > 15.8 - r) { orb.x = 15.8 - r; orb.vx = -Math.abs(orb.vx) * 0.78; }
      }

      // Orb-vs-Orb elastic bump
      for (let j = i + 1; j < orbs.length; j++) {
        const other = orbs[j];
        const dx = other.x - orb.x;
        const dz = other.z - orb.z;
        const dist = Math.hypot(dx, dz);
        const minDist = (orb.size + other.size) * 0.52;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          orb.x -= nx * overlap; orb.z -= nz * overlap;
          other.x += nx * overlap; other.z += nz * overlap;
          const rvx = other.vx - orb.vx;
          const rvz = other.vz - orb.vz;
          const velAlong = rvx * nx + rvz * nz;
          if (velAlong < 0) {
            const impulse = -velAlong * 0.85;
            orb.vx -= nx * impulse; orb.vz -= nz * impulse;
            other.vx += nx * impulse; other.vz += nz * impulse;
          }
        }
      }

      // Goal scoring checks!
      if (phys.isPointInTrigger(orb, 'mg2_goal_cyan', orb.size * 0.45) || orb.x > 16.0) {
        resetOrb(orb);
        awardPoint(state, 'stitch', 1, targetScore, 'GOAL! Stitch blasted an orb into the Cyan net!', fx);
        if (mg.finished) return;
      } else if (phys.isPointInTrigger(orb, 'mg2_goal_amber', orb.size * 0.45) || orb.x < -16.0) {
        resetOrb(orb);
        awardPoint(state, 'spark', 1, targetScore, 'GOAL! Spark blasted an orb into the Amber net!', fx);
        if (mg.finished) return;
      }
    }

    state.objective = `Orb-Blitz · Stitch → Cyan (+X) | Spark → Amber (-X) · ${mg.scores.stitch} – ${mg.scores.spark} (First to ${targetScore}) · ${Math.ceil(mg.timer)}s`;
    if (mg.timer <= 0) finalizeByScore(state, fx);
  };

  b.customBotHint = (botRole, state, phys) => {
    const bot = phys.bodies[botRole];
    let nearest = orbs[0];
    let bestD = Infinity;
    for (const o of orbs) {
      const d = Math.hypot(o.x - bot.x, o.z - bot.z);
      if (d < bestD) { bestD = d; nearest = o; }
    }
    const pushDir = botRole === 'stitch' ? 1 : -1;
    if (bestD < 3.4) {
      return { x: nearest.x + pushDir * 2.5, z: nearest.z, action: 'primary' };
    }
    return { x: nearest.x - pushDir * 1.4, z: nearest.z, action: null };
  };

  const level = b.buildLevel({
    chapterId: 'mg2',
    biome: 'foundry',
    kit: 'kit_minigame',
    spawns,
    introObjective: 'Orb-Blitz Arena · Shove 3 energy orbs into your rival’s goal! First to 5!',
    banter: [],
  });
  level.state.minigame = {
    id: 'mg2',
    title: 'Orb-Blitz Arena',
    subtitle: 'First to 5 Goals or 60s',
    timer: maxTimer,
    maxTimer,
    targetScore,
    scores: { stitch: 0, spark: 0 },
    winnerRole: null,
    finished: false,
    goals: {
      amber: { x: -16.8, y: 1.6, z: 0, defender: 'stitch', scorer: 'spark' },
      cyan: { x: 16.8, y: 1.6, z: 0, defender: 'spark', scorer: 'stitch' },
    },
    orbIds: orbs.map((o) => o.id),
    lastEvent: null,
  };
  return level;
}

function buildFallingTilePanic(physics) {
  const b = new PuzzleWorldBuilder(physics);
  const tileSize = 4.2;
  const spacing = 4.65;
  const offset = spacing * 1.5;

  const spawns = {
    stitch: { x: -spacing * 1.5, y: 1.4, z: spacing * 1.5 },
    spark: { x: spacing * 1.5, y: 1.4, z: -spacing * 1.5 },
  };

  // 4x4 grid of crumbling canopy tiles above the void
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = col * spacing - offset;
      const tz = row * spacing - offset;
      const mat = (row + col) % 2 === 0 ? 'moss' : 'oak';
      b.addCrumblingTile(`mg3_tile_${row}_${col}`, tx, 0, tz, tileSize, tileSize, 0.72, 11.5, mat);
    }
  }

  const maxTimer = 60;
  const targetScore = 3;
  let roundGrace = 0.9;

  const resetGrid = () => {
    for (const ct of b.crumbleTiles) {
      ct.state = 'solid';
      ct.timer = 0;
      ct.col.active = true;
      physics.setColliderPos(ct.id, ct.x, ct.y, ct.z);
    }
    roundGrace = 0.9;
  };

  b.customTick = (dt, state, phys, fx) => {
    const mg = state.minigame;
    if (mg.finished) return;

    mg.timer = Math.max(0, mg.timer - dt);
    const st = phys.bodies.stitch;
    const sp = phys.bodies.spark;

    // Brief grace window right after round reset so players don't drop their starting tile immediately
    if (roundGrace > 0) {
      roundGrace = Math.max(0, roundGrace - dt);
      for (const ct of b.crumbleTiles) {
        if (ct.state !== 'solid') {
          ct.state = 'solid';
          ct.timer = 0;
          ct.col.active = true;
        }
      }
    }

    const stOut = st.y < -6.0 || st.downed;
    const spOut = sp.y < -6.0 || sp.downed;

    if (stOut && spOut) {
      resetGrid();
      resetPlayerToSpawn(st, spawns.stitch);
      resetPlayerToSpawn(sp, spawns.spark);
      mg.lastEvent = 'Double fall! Canopy grid restored!';
      fx({ kind: 'phase_reset', text: mg.lastEvent });
    } else if (stOut || spOut) {
      const victim = stOut ? 'stitch' : 'spark';
      const rival = stOut ? 'spark' : 'stitch';
      resetGrid();
      resetPlayerToSpawn(st, spawns.stitch);
      resetPlayerToSpawn(sp, spawns.spark);
      awardPoint(
        state,
        rival,
        1,
        targetScore,
        `${rival.toUpperCase()} outlasted ${victim.toUpperCase()}! Canopy reset!`,
        fx
      );
      if (mg.finished) return;
    }

    state.objective = `Falling Tile Panic · First to ${targetScore} · Stitch ${mg.scores.stitch} – ${mg.scores.spark} Spark · ${Math.ceil(mg.timer)}s`;
    if (mg.timer <= 0) finalizeByScore(state, fx);
  };

  b.customBotHint = (botRole, state, phys) => {
    const bot = phys.bodies[botRole];
    let best = null;
    let bestScore = Infinity;
    for (const ct of b.crumbleTiles) {
      if (ct.state !== 'solid') continue;
      const d = Math.hypot(ct.x - bot.x, ct.z - bot.z);
      if (d > 0.6 && d < bestScore) {
        bestScore = d;
        best = ct;
      }
    }
    return best ? { x: best.x, z: best.z, action: null } : { x: 0, z: 0, action: 'secondary' };
  };

  const level = b.buildLevel({
    chapterId: 'mg3',
    biome: 'verdant',
    kit: 'kit_minigame',
    spawns,
    introObjective: 'Falling Tile Panic · Outlast or shove your rival off the 4×4 canopy! First to 3!',
    banter: [],
  });
  level.state.minigame = {
    id: 'mg3',
    title: 'Falling Tile Panic',
    subtitle: 'First to 3 Round Wins or 60s',
    timer: maxTimer,
    maxTimer,
    targetScore,
    scores: { stitch: 0, spark: 0 },
    winnerRole: null,
    finished: false,
    gridSize: 4,
    lastEvent: null,
  };
  return level;
}

function buildSkyRingSprint(physics) {
  const b = new PuzzleWorldBuilder(physics);
  const spawns = {
    stitch: { x: -3.2, y: 1.4, z: 16 },
    spark: { x: 3.2, y: 1.4, z: 16 },
  };

  // Start platform
  b.addDeck('mg4_start', 0, 0, 14, 18, 1.2, 14, 'ceramic');
  b.addDeck('mg4_start_pad_l', -3.6, 0.25, 7.6, 3.2, 0.8, 3.2, 'brass', { bounceVy: 15.2, archStyle: 'trim' });
  b.addDeck('mg4_start_pad_r', 3.6, 0.25, 7.6, 3.2, 0.8, 3.2, 'ceramic', { bounceVy: 15.2, archStyle: 'trim' });

  // Segment 1: Twin sprint decks + central launch pad -> Ring 1
  b.addDeck('mg4_seg1_l', -4.8, 0, -4, 6.2, 1.2, 16, 'ceramic');
  b.addDeck('mg4_seg1_r', 4.8, 0, -4, 6.2, 1.2, 16, 'ceramic');
  b.addDeck('mg4_seg1_mid', 0, 0.2, -3.2, 3.8, 0.9, 5.2, 'brass', { bounceVy: 16.0, archStyle: 'trim' });

  // Segment 2: Flanking Gravity Wells lifting to Ring 2
  b.addDeck('mg4_seg2_base', 0, 0, -21, 16, 1.2, 12, 'ceramic');
  b.addGravityWell('mg4_gw_1l', -4.6, 0.2, -19, 3.9, 14, 52, true);
  b.addGravityWell('mg4_gw_1r', 4.6, 0.2, -19, 3.9, 14, 52, true);
  b.addDeck('mg4_seg2_pad', 0, 0.25, -18, 3.4, 0.8, 3.4, 'brass', { bounceVy: 16.5, archStyle: 'trim' });

  // Segment 3: Raised astral bridge -> Ring 3
  b.addDeck('mg4_seg3_deck', 0, 3.4, -38, 15, 1.2, 18, 'core');
  b.addMovingFerry('mg4_ferry_1', -5.5, 3.4, -29, 5.5, 3.4, -29, 4.8, 4.2, 'oscillate', 1.1, 'ceramic');

  // Segment 4: Jump-pad canyon -> Ring 4
  b.addDeck('mg4_seg4_pad_l', -4.4, 3.55, -50, 3.6, 0.8, 3.6, 'ceramic', { bounceVy: 17.5, archStyle: 'trim' });
  b.addDeck('mg4_seg4_pad_r', 4.4, 3.55, -50, 3.6, 0.8, 3.6, 'brass', { bounceVy: 17.5, archStyle: 'trim' });
  b.addDeck('mg4_seg4_mid', 0, 5.2, -58, 10, 1.2, 11, 'ceramic');

  // Segment 5: Double Gravity Well Ascent -> Ring 5
  b.addGravityWell('mg4_gw_2l', -4.2, 4.5, -69, 4.0, 14, 54, true);
  b.addGravityWell('mg4_gw_2r', 4.2, 4.5, -69, 4.0, 14, 54, true);
  b.addDeck('mg4_seg5_deck', 0, 6.4, -76, 14, 1.2, 10, 'core');

  // Segment 6: Final sprint straightaway -> Ring 6
  b.addDeck('mg4_seg6_pad_l', -3.6, 6.65, -83.5, 3.4, 0.8, 3.4, 'brass', { bounceVy: 14.8, archStyle: 'trim' });
  b.addDeck('mg4_seg6_pad_r', 3.6, 6.65, -83.5, 3.4, 0.8, 3.4, 'ceramic', { bounceVy: 14.8, archStyle: 'trim' });
  b.addDeck('mg4_finish', 0, 6.4, -95, 18, 1.2, 18, 'ceramic');

  // 6 independent floating astral ring triggers (first hero to collect all 6 wins!)
  const ringSpecs = [
    { x: 0, y: 4.0, z: -6, respawn: { x: 0, y: 1.4, z: 12 } },
    { x: 0, y: 5.8, z: -22, respawn: { x: 0, y: 1.4, z: -17 } },
    { x: 0, y: 5.6, z: -38, respawn: { x: 0, y: 4.8, z: -32 } },
    { x: 0, y: 7.8, z: -58, respawn: { x: 0, y: 6.6, z: -56 } },
    { x: 0, y: 9.0, z: -74, respawn: { x: 0, y: 7.8, z: -74 } },
    { x: 0, y: 8.8, z: -96, respawn: { x: 0, y: 7.8, z: -89 } },
  ];

  const rings = ringSpecs.map((r, i) => {
    const id = `mg4_ring_${i + 1}`;
    physics.addTrigger({ id, x: r.x, y: r.y, z: r.z, w: 6.4, h: 5.2, d: 3.4, tags: ['ring', 'astral'] });
    return {
      id,
      index: i + 1,
      x: r.x,
      y: r.y,
      z: r.z,
      respawn: r.respawn,
      collectedBy: { stitch: false, spark: false },
    };
  });

  const maxTimer = 75;
  const targetScore = 6;

  b.customTick = (dt, state, phys, fx) => {
    const mg = state.minigame;
    if (mg.finished) return;

    mg.timer = Math.max(0, mg.timer - dt);
    const st = phys.bodies.stitch;
    const sp = phys.bodies.spark;

    for (const [role, body] of [['stitch', st], ['spark', sp]]) {
      for (const ring of rings) {
        if (!ring.collectedBy[role] && phys.isInsideTrigger(body, ring.id)) {
          ring.collectedBy[role] = true;
          body.checkpoint = {
            x: ring.respawn.x + (role === 'stitch' ? -1.8 : 1.8),
            y: ring.respawn.y,
            z: ring.respawn.z,
          };
          awardPoint(
            state,
            role,
            1,
            targetScore,
            `${role.toUpperCase()} cleared Sky-Ring #${ring.index}/6!`,
            fx
          );
          fx({ kind: 'ping', role, pos: { x: ring.x, y: ring.y, z: ring.z } });
          if (mg.finished) return;
        }
      }

      if (body.y < -8.0 || body.downed) {
        const cp = body.checkpoint || spawns[role];
        resetPlayerToSpawn(body, cp);
      }
    }

    state.objective = `Sky-Ring Sprint · First to 6 Rings · Stitch ${mg.scores.stitch}/6 – ${mg.scores.spark}/6 Spark · ${Math.ceil(mg.timer)}s`;
    if (mg.timer <= 0) finalizeByScore(state, fx);
  };

  b.customBotHint = (botRole) => {
    const nextRing = rings.find((r) => !r.collectedBy[botRole]);
    if (nextRing) return { x: nextRing.x, z: nextRing.z, action: 'secondary' };
    return { x: 0, z: -96, action: null };
  };

  const level = b.buildLevel({
    chapterId: 'mg4',
    biome: 'astral',
    kit: 'kit_minigame',
    spawns,
    introObjective: 'Sky-Ring Sprint · Race gravity wells & jump pads through 6 floating astral rings!',
    banter: [],
  });
  level.state.minigame = {
    id: 'mg4',
    title: 'Sky-Ring Sprint',
    subtitle: 'First to 6 Astral Rings!',
    timer: maxTimer,
    maxTimer,
    targetScore,
    scores: { stitch: 0, spark: 0 },
    winnerRole: null,
    finished: false,
    rings,
    lastEvent: null,
  };
  return level;
}

export function createMinigame(mgId, physics) {
  physics.clear();
  if (mgId === 'mg2') return buildOrbBlitzArena(physics);
  if (mgId === 'mg3') return buildFallingTilePanic(physics);
  if (mgId === 'mg4') return buildSkyRingSprint(physics);
  return buildSpinnerSweepers(physics);
}

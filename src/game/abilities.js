export function findNearest(list, origin, maxDist, predicate = () => true) {
  let best = null;
  let bestDist = maxDist;
  for (const item of list) {
    if (!predicate(item)) continue;
    const d = Math.hypot((item.x ?? 0) - origin.x, (item.y ?? 0) - origin.y, (item.z ?? 0) - origin.z);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

export function processAbilities(levelState, physics, inputs, fx = () => {}) {
  const kit = levelState.kit || 'kit_clockwork';
  const stitch = physics.bodies.stitch;
  const spark = physics.bodies.spark;
  const inStitch = inputs.stitch || {};
  const inSpark = inputs.spark || {};
  const rangeMult = physics.modifiers?.rangeMult || 1.0;

  // Shared partner revive (with Relic speed boost!)
  for (const [helper, downedRole, helperIn] of [[stitch, 'spark', inStitch], [spark, 'stitch', inSpark]]) {
    const downed = physics.bodies[downedRole];
    if (!helper.downed && downed.downed) {
      const dist = Math.hypot(helper.x - downed.x, helper.y - downed.y, helper.z - downed.z);
      if (dist <= 3.8 && (helperIn.interactHeld || helperIn.interactJustPressed)) {
        downed.reviveProgress = Math.min(1, downed.reviveProgress + 0.055 * (physics.modifiers?.reviveSpeedMult || 1));
        if (downed.reviveProgress >= 1) {
          physics.reviveBody(downedRole, true);
          levelState.stats.revives = (levelState.stats.revives || 0) + 1;
          fx({ kind: 'revive', pos: { x: downed.x, y: downed.y + 1, z: downed.z } });
        }
      }
    }
  }

  // Pings
  if (inStitch.pingJustPressed) fx({ kind: 'ping', role: 'stitch', pos: { x: stitch.x, y: stitch.y + 1.4, z: stitch.z } });
  if (inSpark.pingJustPressed) fx({ kind: 'ping', role: 'spark', pos: { x: spark.x, y: spark.y + 1.4, z: spark.z } });

  if (kit === 'kit_clockwork') handleClockworkKit(levelState, physics, inStitch, inSpark, rangeMult, fx);
  else if (kit === 'kit_foundry') handleFoundryKit(levelState, physics, inStitch, inSpark, rangeMult, fx);
  else if (kit === 'kit_verdant') handleVerdantKit(levelState, physics, inStitch, inSpark, rangeMult, fx);
  else if (kit === 'kit_astral') handleAstralKit(levelState, physics, inStitch, inSpark, rangeMult, fx);
  else if (kit === 'kit_core') handleCoreKit(levelState, physics, inStitch, inSpark, rangeMult, fx);
  else if (kit === 'kit_minigame') handleMinigameKit(levelState, physics, inStitch, inSpark, fx);

  // Shared Boss Stasis & Breaker Support across Acts I–IV Boss Chapters!
  if (levelState.boss && !levelState.boss.defeated && kit !== 'kit_core') {
    handleActBossInteractions(levelState, physics, inStitch, inSpark, rangeMult, fx);
  }
}

function handleClockworkKit(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const m = state.mechanics;
  const pz = state.puzzle;
  const stasisBonus = physics.modifiers?.stasisBonusSec || 0;

  // Stitch Primary: Freeze nearest gear, ferry, pendulum, gate, winch, OR rigid prop mid-air!
  if (!st.downed && inStitch.primaryJustPressed) {
    const candidates = [];
    if (pz) {
      pz.wheels.forEach((w) => candidates.push({ id: w.id, x: w.x, y: w.y, z: w.z, label: 'Brass Gear Wheel' }));
      pz.ferries.forEach((f) => candidates.push({ id: f.id, x: f.col.x, y: f.col.y, z: f.col.z, label: 'Moving Ferry' }));
      pz.pendulums.forEach((p) => candidates.push({ id: p.id, x: p.col.x, y: p.col.y, z: p.col.z, label: 'Clock Pendulum' }));
      pz.gates.forEach((g) => candidates.push({ id: g.id, x: g.col.x, y: g.col.y, z: g.col.z, label: 'Clockwork Gate' }));
      pz.winches.forEach((wn) => candidates.push({ id: wn.id, x: wn.col.x, y: wn.col.y, z: wn.col.z, label: 'Drawbridge' }));
    }
    for (const p of physics.props.values()) {
      if (p.stasizable) candidates.push({ id: `prop:${p.id}`, propId: p.id, x: p.x, y: p.y, z: p.z, label: 'Floating Cube' });
    }
    const target = findNearest(candidates, { x: st.x, y: st.y + 1, z: st.z }, 28 * rangeMult);
    if (target) {
      if (target.propId) {
        const prop = physics.props.get(target.propId);
        if (prop) prop.frozenTimer = 7.5 + stasisBonus;
      } else {
        m.stasisId = target.id;
        m.stasisTimer = 7.5 + stasisBonus;
        st.stasisTargetId = target.id;
      }
      fx({ kind: 'stasis_lock', from: st, to: target, label: target.label });
    }
  }

  // Stitch Secondary: Release stasis OR recall rigid prop back toward safe spot
  if (!st.downed && inStitch.secondaryJustPressed) {
    if (m.stasisId) {
      fx({ kind: 'stasis_release', id: m.stasisId });
      m.stasisId = null;
      m.stasisTimer = 0;
      st.stasisTargetId = null;
    } else {
      for (const p of physics.props.values()) {
        if (Math.hypot(p.x - st.x, p.z - st.z) < 20) {
          p.x = p.spawnX; p.y = p.spawnY + 0.5; p.z = p.spawnZ;
          p.vx = 0; p.vy = 0; p.vz = 0; p.frozenTimer = 0;
        }
      }
      fx({ kind: 'stasis_release', id: 'rewind' });
    }
  }

  // Spark Primary: Pendulum Rope Swing / Zip Grapple OR Smash Breakable Seal
  if (!sp.downed && inSpark.primaryJustPressed) {
    const seal = pz ? findNearest(pz.breakableSeals.filter((s) => !s.broken).map((s) => ({ ...s, x: s.col.x, y: s.col.y, z: s.col.z })), sp, 6.2) : null;
    if (seal) {
      seal.broken = true;
      seal.col.active = false;
      fx({ kind: 'smash', pos: { x: seal.col.x, y: seal.col.y, z: seal.col.z } });
    } else {
      const hooks = m.grappleHooks || pz?.grappleHooks || [];
      const hook = findNearest(hooks, { x: sp.x, y: sp.y + 1, z: sp.z }, 24 * rangeMult);
      if (hook) {
        if (hook.swing) {
          sp.ropeAnchor = { x: hook.x, y: hook.y, z: hook.z };
          sp.ropeLength = Math.max(4.5, Math.min(10.5, Math.hypot(sp.x - hook.x, (sp.y + 1) - hook.y, sp.z - hook.z) * 0.92));
          sp.grappleTimer = 2.4;
        } else {
          sp.grappleTarget = { x: hook.x, y: hook.y + 0.5, z: hook.z };
          sp.grappleTimer = 0.9;
        }
        fx({ kind: 'grapple', from: sp, to: hook });
      }
    }
  }

  // Spark Secondary: Anvil Ground Slam
  if (!sp.downed && inSpark.secondaryJustPressed) {
    if (!sp.grounded) { sp.slamming = true; sp.vy = -24; }
    else triggerSparkSlam(state, physics, sp, fx);
  }
  if (sp.events.includes('slam_impact')) {
    triggerSparkSlam(state, physics, sp, fx);
  }
}

function triggerSparkSlam(state, physics, sp, fx) {
  const pz = state.puzzle;
  fx({ kind: 'hammer_slam', pos: { x: sp.x, y: sp.y, z: sp.z } });
  if (!pz) return;
  for (const s of pz.breakableSeals) {
    if (!s.broken && Math.hypot(sp.x - s.col.x, sp.z - s.col.z) < 6.2) {
      s.broken = true;
      s.col.active = false;
      fx({ kind: 'smash', pos: { x: s.col.x, y: s.col.y, z: s.col.z } });
    }
  }
  for (const wn of pz.winches) {
    if (Math.hypot(sp.x - wn.anvilPos.x, sp.z - wn.anvilPos.z) < 5.5) {
      wn.holdTimer = wn.holdDuration;
      wn.raised = true;
      wn.col.active = true;
      fx({ kind: 'winch_raise', pos: wn.anvilPos });
    }
  }
  if (state.boss && state.boss.onSlam) state.boss.onSlam(sp);
}

function handleFoundryKit(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const pz = state.puzzle;
  const mult = physics.modifiers?.slingshotMult || 1.0;

  if (!st.downed && inStitch.primaryJustPressed) {
    const next = st.scaleMode === 'giant' ? 'normal' : 'giant';
    if (physics.setBodyScale(st, next)) {
      fx({ kind: next === 'giant' ? 'size_giant' : 'size_normal', pos: st });
      if (next === 'giant' && pz) {
        for (const s of pz.breakableSeals) {
          if (!s.broken && Math.hypot(st.x - s.col.x, st.z - s.col.z) < 6.0) {
            s.broken = true; s.col.active = false;
            fx({ kind: 'smash', pos: { x: s.col.x, y: s.col.y, z: s.col.z }, color: '#67D3FF' });
          }
        }
        if (state.boss?.onSlam) state.boss.onSlam(st);
      }
    }
  }
  if (!st.downed && inStitch.secondaryJustPressed) {
    const next = st.scaleMode === 'tiny' ? 'normal' : 'tiny';
    if (physics.setBodyScale(st, next)) {
      fx({ kind: next === 'tiny' ? 'size_tiny' : 'size_normal', pos: st });
    }
  }

  // Spark Primary: Polarity Pull ferries & magnetic props toward Spark
  if (!sp.downed && inSpark.primaryJustPressed) {
    if (pz) pz.ferries.forEach((f) => { if (f.mode === 'polarity') f.goal = 0; });
    for (const p of physics.props.values()) {
      if (!p.magnetic) continue;
      const dx = sp.x - p.x;
      const dz = sp.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 1 && d < 24 * rangeMult) {
        p.vx = (dx / d) * 14 * mult;
        p.vz = (dz / d) * 14 * mult;
        p.vy = 4.5;
      }
    }
    fx({ kind: 'magnet_pull', from: sp, to: { x: sp.x, y: sp.y + 1, z: sp.z - 5 } });
  }

  // Spark Secondary: Repel ferries/props OR Co-op Magnetic Slingshot partner!
  if (!sp.downed && inSpark.secondaryJustPressed) {
    const distPartner = Math.hypot(st.x - sp.x, st.y - sp.y, st.z - sp.z);
    if (distPartner < 8.5) {
      st.vy = (st.scaleMode === 'tiny' ? 20.5 : 15.8) * mult;
      st.vx = Math.sin(sp.yaw) * 15.5 * mult;
      st.vz = Math.cos(sp.yaw) * 15.5 * mult;
      st.grounded = false;
      st.airJumpsLeft = st.maxAirJumps;
      fx({ kind: 'slingshot', from: sp, to: st });
    } else {
      if (pz) pz.ferries.forEach((f) => { if (f.mode === 'polarity') f.goal = 1; });
      for (const p of physics.props.values()) {
        if (!p.magnetic) continue;
        const dx = p.x - sp.x;
        const dz = p.z - sp.z;
        const d = Math.hypot(dx, dz);
        if (d < 20 * rangeMult) {
          const nd = Math.max(0.2, d);
          p.vx = (dx / nd) * 16 * mult;
          p.vz = (dz / nd) * 16 * mult;
          p.vy = 6.5;
        }
      }
      fx({ kind: 'magnet_push', from: sp, to: { x: sp.x, y: sp.y + 1, z: sp.z - 6 } });
    }
  }
}

function handleVerdantKit(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const m = state.mechanics;
  const pz = state.puzzle;

  // Stitch Primary: Toggle Sun-Lantern Bloom Aura
  if (!st.downed && inStitch.primaryJustPressed) {
    m.lanternActive = !m.lanternActive;
    st.lanternOn = m.lanternActive;
    fx({ kind: 'lantern_toggle', pos: st, active: m.lanternActive });
  }
  // Stitch Secondary: Deploy floating Sun-Lantern at current spot (keeps Phantom Bridges solid!)
  if (!st.downed && inStitch.secondaryJustPressed) {
    m.deployedLanternPos = { x: st.x, y: st.y + 1.8, z: st.z };
    fx({ kind: 'lantern_deploy', pos: m.deployedLanternPos });
  }

  // Spark Primary: Quantum Phase-Blink (passes cleanly through Laser Grates!)
  if (!sp.downed && inSpark.primaryJustPressed) {
    sp.blinkingTimer = 0.36;
    const fxDir = Math.sin(sp.yaw);
    const fzDir = Math.cos(sp.yaw);
    sp.x += fxDir * 5.8 * rangeMult;
    sp.z += fzDir * 5.8 * rangeMult;
    sp.vy = Math.max(sp.vy, 3.0);
    fx({ kind: 'blink', pos: sp });
  }

  // Spark Secondary: Launch Spore-Pod to sprout nearby Spore Trampoline sockets!
  if (!sp.downed && inSpark.secondaryJustPressed && pz) {
    const sock = findNearest(pz.sporeSockets, sp, 18 * rangeMult);
    if (sock) {
      sock.sprouted = true;
      sock.col.bounceVy = sock.targetBounce;
      fx({ kind: 'spore_sprout', from: sp, to: sock });
    } else {
      fx({ kind: 'magnet_push', from: sp, to: { x: sp.x + Math.sin(sp.yaw) * 6, y: sp.y + 1, z: sp.z + Math.cos(sp.yaw) * 6 } });
    }
  }
}

function handleAstralKit(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const m = state.mechanics;
  const pz = state.puzzle;

  // Stitch Primary: Spawn / relocate Echo Clone decoy (holds sync pads!)
  if (!st.downed && inStitch.primaryJustPressed) {
    m.echoClone = { x: st.x, y: st.y, z: st.z, timer: 18.0 + (physics.modifiers?.stasisBonusSec || 0) };
    fx({ kind: 'echo_spawn', pos: m.echoClone });
  }
  // Stitch Secondary: Swap places instantly with Echo Clone!
  if (!st.downed && inStitch.secondaryJustPressed && m.echoClone) {
    const oldX = st.x, oldY = st.y, oldZ = st.z;
    st.x = m.echoClone.x; st.y = m.echoClone.y + 0.2; st.z = m.echoClone.z;
    m.echoClone.x = oldX; m.echoClone.y = oldY; m.echoClone.z = oldZ;
    fx({ kind: 'echo_swap', pos: st });
  }

  // Spark Primary: Hover-Surge upward boost
  sp.hovering = !sp.downed && Boolean(inSpark.primaryHeld) && !sp.grounded;
  if (!sp.downed && inSpark.primaryJustPressed) {
    sp.vy = Math.max(sp.vy, 9.8);
    fx({ kind: 'grav_pulse', pos: sp });
  }

  // Spark Secondary: Toggle nearest Gravity Well ON/OFF + push rigid props upward
  if (!sp.downed && inSpark.secondaryJustPressed) {
    const gz = pz ? findNearest(pz.gravityWells, sp, 22 * rangeMult) : null;
    if (gz) {
      gz.active = !gz.active;
      fx({ kind: 'grav_pulse', pos: gz });
    }
    for (const p of physics.props.values()) {
      if (Math.hypot(p.x - sp.x, p.z - sp.z) < 16) p.vy = 14;
    }
  }
}

function handleCoreKit(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const boss = state.boss;

  // Allow Echo Clone + Grapple in Ch. 9 spire mashup as well!
  handleClockworkKit(state, physics, inStitch, inSpark, rangeMult, fx);

  if (!boss || boss.defeated) return;
  boss.stitchChanneling = !st.downed && Boolean(inStitch.secondaryHeld) && boss.phase >= 4 && boss.coreExposed;
  boss.sparkChanneling = !sp.downed && Boolean(inSpark.secondaryHeld) && boss.phase >= 4 && boss.coreExposed;

  if (!st.downed && inStitch.primaryJustPressed) {
    const orb = findNearest(boss.orbs || [], { x: st.x, y: st.y + 1, z: st.z }, 32, (o) => !o.frozen && !o.reflected);
    if (orb) {
      orb.frozen = true; orb.freezeTimer = 7.0;
      fx({ kind: 'stasis_lock', from: st, to: orb, label: 'Volatility Orb' });
    } else {
      boss.shieldLocked = true;
      boss.shieldLockTimer = 6.0 + (physics.modifiers?.stasisBonusSec || 0);
      boss.coreExposed = true;
      fx({ kind: 'stasis_lock', from: st, to: { x: boss.x, y: boss.y, z: boss.z }, label: 'Boss Armor Ring' });
    }
  }

  if (!sp.downed && inSpark.primaryJustPressed) {
    const frozenOrb = findNearest(boss.orbs || [], { x: sp.x, y: sp.y + 1, z: sp.z }, 34, (o) => o.frozen && !o.reflected);
    if (frozenOrb) {
      frozenOrb.frozen = false; frozenOrb.reflected = true;
      fx({ kind: 'orb_reflect', from: sp, to: frozenOrb });
    } else if (boss.coreExposed || boss.shieldLocked) {
      fx({ kind: 'breaker_bolt', from: sp, to: { x: boss.x, y: boss.y, z: boss.z } });
      state.applyBossDamage?.(14);
    }
  }
}

function handleActBossInteractions(state, physics, inStitch, inSpark, rangeMult, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;
  const boss = state.boss;

  if (!st.downed && inStitch.primaryJustPressed) {
    const orb = findNearest(boss.orbs || [], { x: st.x, y: st.y + 1, z: st.z }, 28 * rangeMult, (o) => !o.frozen && !o.reflected);
    if (orb) {
      orb.frozen = true; orb.freezeTimer = 6.5;
      fx({ kind: 'stasis_lock', from: st, to: orb, label: 'Energy Core' });
    } else {
      boss.shieldLocked = true;
      boss.shieldLockTimer = 5.5;
      boss.coreExposed = true;
      fx({ kind: 'stasis_lock', from: st, to: { x: boss.x, y: boss.y, z: boss.z }, label: boss.name || 'Boss Armor' });
    }
  }

  if (!sp.downed && (inSpark.primaryJustPressed || inSpark.secondaryJustPressed)) {
    const frozenOrb = findNearest(boss.orbs || [], { x: sp.x, y: sp.y + 1, z: sp.z }, 30 * rangeMult, (o) => o.frozen && !o.reflected);
    if (frozenOrb) {
      frozenOrb.frozen = false; frozenOrb.reflected = true;
      fx({ kind: 'orb_reflect', from: sp, to: frozenOrb });
    } else if (boss.coreExposed || boss.shieldLocked) {
      fx({ kind: 'breaker_bolt', from: sp, to: { x: boss.x, y: boss.y, z: boss.z } });
      state.applyBossDamage?.(14);
    }
  }
}

function handleMinigameKit(state, physics, inStitch, inSpark, fx) {
  const st = physics.bodies.stitch;
  const sp = physics.bodies.spark;

  // Power Shove pushes opponent hero & loose arena orbs!
  const checkShove = (attacker, victim, btn) => {
    if (!btn.primaryJustPressed) return;
    const dx = victim.x - attacker.x;
    const dz = victim.z - attacker.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.5 && dist > 0.05) {
      victim.vx += (dx / dist) * 18.0;
      victim.vz += (dz / dist) * 18.0;
      victim.vy = Math.max(victim.vy, 7.5);
      victim.cameraShake = 0.5;
      fx({ kind: 'hammer_slam', pos: { x: (attacker.x + victim.x) * 0.5, y: attacker.y + 1, z: (attacker.z + victim.z) * 0.5 } });
    }
    for (const p of physics.props.values()) {
      const pdx = p.x - attacker.x;
      const pdz = p.z - attacker.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 5.0 && pd > 0.05) {
        p.vx += (pdx / pd) * 20;
        p.vz += (pdz / pd) * 20;
        p.vy = 5;
      }
    }
  };
  checkShove(st, sp, inStitch);
  checkShove(sp, st, inSpark);
  if (inStitch.secondaryJustPressed && st.grounded) st.vy = 14.5;
  if (inSpark.secondaryJustPressed && sp.grounded) sp.vy = 14.5;
}

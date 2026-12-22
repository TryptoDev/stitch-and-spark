import { PHYSICS, SCALE_MODES } from './constants.js';

export function createCharacterBody(role, spawn = { x: 0, y: 2, z: 0 }) {
  return {
    role,
    x: spawn.x, y: spawn.y, z: spawn.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI,
    camYaw: 0,
    camPitch: 0.34,
    grounded: false,
    groundId: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    doubleJumpAvailable: true,
    maxAirJumps: 1,
    airJumpsLeft: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: 1,
    blinkingTimer: 0,
    wallSliding: false,
    wallNormalX: 0,
    wallNormalZ: 0,
    wallJumpLockTimer: 0,
    mantleTimer: 0,
    scaleMode: 'normal',
    hp: PHYSICS.maxHp,
    maxHp: PHYSICS.maxHp,
    downed: false,
    reviveTimer: PHYSICS.reviveDuration,
    reviveProgress: 0,
    invulnTimer: 0,
    animState: 'idle',
    animTime: 0,
    turnRate: 0,
    prevYaw: Math.PI,
    landSquash: 0,
    cameraShake: 0,
    activeAbility: null,
    stasisTargetId: null,
    grappleTarget: null,
    grappleTimer: 0,
    ropeAnchor: null,
    ropeLength: 0,
    slamming: false,
    hovering: false,
    lanternOn: true,
    checkpoint: { x: spawn.x, y: spawn.y, z: spawn.z },
    events: [],
    lastSafePos: { x: spawn.x, y: spawn.y, z: spawn.z },
  };
}

export class PhysicsWorld {
  constructor() {
    this.colliders = new Map();
    this.triggers = new Map();
    this.props = new Map();
    this.gravityZones = [];
    this.modifiers = {
      gravityMult: 1.0,
      dashCooldownMult: 1.0,
      extraAirJumps: 0,
      bonusMaxHp: 0,
      reviveSpeedMult: 1.0,
      speedMult: 1.0,
      rangeMult: 1.0,
      slingshotMult: 1.0,
      lanternRadiusBonus: 0,
      stasisBonusSec: 0,
      bossDamageMult: 1.0,
      threadMult: 1.0,
    };
    this.bodies = {
      stitch: createCharacterBody('stitch', { x: -2.5, y: 2, z: 0 }),
      spark: createCharacterBody('spark', { x: 2.5, y: 2, z: 0 }),
    };
  }

  applyModifiers(mods = {}) {
    this.modifiers = {
      gravityMult: mods.gravityMult ?? 1.0,
      dashCooldownMult: mods.dashCooldownMult ?? 1.0,
      extraAirJumps: mods.extraAirJumps ?? 0,
      bonusMaxHp: mods.bonusMaxHp ?? 0,
      reviveSpeedMult: mods.reviveSpeedMult ?? 1.0,
      speedMult: mods.speedMult ?? 1.0,
      rangeMult: mods.rangeMult ?? 1.0,
      slingshotMult: mods.slingshotMult ?? 1.0,
      lanternRadiusBonus: mods.lanternRadiusBonus ?? 0,
      stasisBonusSec: mods.stasisBonusSec ?? 0,
      bossDamageMult: mods.bossDamageMult ?? 1.0,
      threadMult: mods.threadMult ?? 1.0,
    };
    const nextMaxHp = PHYSICS.maxHp + this.modifiers.bonusMaxHp;
    for (const b of Object.values(this.bodies)) {
      b.maxHp = nextMaxHp;
      b.hp = Math.min(nextMaxHp, Math.max(b.hp, nextMaxHp));
      b.maxAirJumps = 1 + this.modifiers.extraAirJumps;
      b.airJumpsLeft = b.maxAirJumps;
    }
  }

  clear() {
    this.colliders.clear();
    this.triggers.clear();
    this.props.clear();
    this.gravityZones.length = 0;
  }

  addCollider(col) {
    const entry = {
      id: col.id,
      x: col.x ?? 0,
      y: col.y ?? 0,
      z: col.z ?? 0,
      w: col.w ?? 2,
      h: col.h ?? 1,
      d: col.d ?? 2,
      active: col.active !== false,
      tags: col.tags || [],
      deltaX: 0, deltaY: 0, deltaZ: 0,
      prevX: col.x ?? 0, prevY: col.y ?? 0, prevZ: col.z ?? 0,
      color: col.color || '#55606e',
      material: col.material || 'default',
      rotY: col.rotY || 0, prevRotY: col.rotY || 0, deltaRotY: 0,
      isBreakable: Boolean(col.isBreakable),
      breakBy: col.breakBy || null,
      requiresTiny: Boolean(col.requiresTiny),
      ignoreForTiny: Boolean(col.ignoreForTiny),
      ignoreWhenBlinking: Boolean(col.ignoreWhenBlinking),
      stasisAllowed: Boolean(col.stasisAllowed),
      slopeAxis: col.slopeAxis || null, // 'z' | 'x' | null
      slopeRise: col.slopeRise || 0,    // surface height rises from negative end to positive end
      bounceVy: col.bounceVy || 0,
      noWallJump: Boolean(col.noWallJump),
      archStyle: col.archStyle || 'deck', // 'deck' | 'bridge' | 'pillar' | 'wall' | 'trim' | 'plain'
      visibleFor: col.visibleFor || null, // null | 'stitch' | 'spark' (for Mirror-Mind Maze!)
      crumble: col.crumble || null,
    };
    this.colliders.set(entry.id, entry);
    return entry;
  }

  addTrigger(trig) {
    const entry = {
      id: trig.id,
      x: trig.x, y: trig.y, z: trig.z,
      w: trig.w, h: trig.h, d: trig.d,
      tags: trig.tags || [],
      active: trig.active !== false,
    };
    this.triggers.set(entry.id, entry);
    return entry;
  }

  addRigidProp(prop) {
    const size = prop.size ?? 1.4;
    const entry = {
      id: prop.id,
      kind: prop.kind || 'cube', // 'cube' | 'orb'
      x: prop.x ?? 0,
      y: prop.y ?? 2,
      z: prop.z ?? 0,
      spawnX: prop.x ?? 0,
      spawnY: prop.y ?? 2,
      spawnZ: prop.z ?? 0,
      vx: 0, vy: 0, vz: 0,
      size,
      mass: prop.mass ?? 1.0,
      color: prop.color || '#E09F3E',
      material: prop.material || 'brass',
      magnetic: prop.magnetic !== false,
      stasizable: prop.stasizable !== false,
      frozenTimer: 0,
      grounded: false,
      rotY: 0,
    };
    this.props.set(entry.id, entry);
    // Walkable top proxy collider synced automatically while standing still or frozen mid-air!
    this.addCollider({
      id: `prop_col_${entry.id}`,
      x: entry.x, y: entry.y, z: entry.z,
      w: size, h: size, d: size,
      material: entry.material,
      tags: ['prop_proxy'],
      archStyle: 'plain',
      noWallJump: true,
    });
    return entry;
  }

  addGravityZone(zone) {
    const entry = {
      id: zone.id,
      x: zone.x, y: zone.y, z: zone.z,
      radius: zone.radius ?? 3.2,
      height: zone.height ?? 14,
      liftAccel: zone.liftAccel ?? 42.0,
      maxUpSpeed: zone.maxUpSpeed ?? 12.5,
      active: zone.active !== false,
    };
    this.gravityZones.push(entry);
    return entry;
  }

  setColliderPos(id, x, y, z, rotY = null) {
    const c = this.colliders.get(id);
    if (!c) return;
    c.deltaX = x - c.x;
    c.deltaY = y - c.y;
    c.deltaZ = z - c.z;
    c.prevX = c.x; c.prevY = c.y; c.prevZ = c.z;
    c.x = x; c.y = y; c.z = z;
    if (rotY !== null) {
      c.prevRotY = c.rotY;
      c.deltaRotY = rotY - c.rotY;
      c.rotY = rotY;
    }
  }

  getSlopeTopY(c, worldX, worldZ) {
    const baseTop = c.y + c.h * 0.5;
    if (!c.slopeAxis || !c.slopeRise) return baseTop;
    let t = 0.5;
    if (c.slopeAxis === 'z') {
      t = Math.max(0, Math.min(1, (worldZ - (c.z - c.d * 0.5)) / Math.max(0.01, c.d)));
    } else if (c.slopeAxis === 'x') {
      t = Math.max(0, Math.min(1, (worldX - (c.x - c.w * 0.5)) / Math.max(0.01, c.w)));
    }
    return c.y - c.h * 0.5 + c.h + (t - 0.5) * c.slopeRise;
  }

  beginStep() {
    for (const c of this.colliders.values()) {
      c.deltaX = 0; c.deltaY = 0; c.deltaZ = 0; c.deltaRotY = 0;
    }
  }

  getBodyMetrics(body) {
    return SCALE_MODES[body.scaleMode] || SCALE_MODES.normal;
  }

  isInsideTrigger(body, triggerId) {
    const t = this.triggers.get(triggerId);
    if (!t || !t.active) return false;
    const m = this.getBodyMetrics(body);
    const by = body.y + m.height * 0.5;
    return (
      Math.abs(body.x - t.x) <= t.w * 0.5 + m.radius * 0.65 &&
      Math.abs(body.z - t.z) <= t.d * 0.5 + m.radius * 0.65 &&
      Math.abs(by - t.y) <= t.h * 0.5 + m.height * 0.55
    );
  }

  isPointInTrigger(pt, triggerId, pad = 0.5) {
    const t = this.triggers.get(triggerId);
    if (!t || !t.active || !pt) return false;
    return (
      Math.abs(pt.x - t.x) <= t.w * 0.5 + pad &&
      Math.abs(pt.z - t.z) <= t.d * 0.5 + pad &&
      Math.abs((pt.y ?? t.y) - t.y) <= t.h * 0.5 + pad + 1.0
    );
  }

  isTriggerActive(triggerId, extraPoints = []) {
    if (this.isInsideTrigger(this.bodies.stitch, triggerId)) return true;
    if (this.isInsideTrigger(this.bodies.spark, triggerId)) return true;
    for (const p of this.props.values()) {
      if (this.isPointInTrigger(p, triggerId, p.size * 0.45)) return true;
    }
    for (const pt of extraPoints) {
      if (this.isPointInTrigger(pt, triggerId, 0.55)) return true;
    }
    return false;
  }

  setBodyScale(body, nextMode) {
    if (!SCALE_MODES[nextMode]) return false;
    if (body.scaleMode === 'tiny' && nextMode !== 'tiny') {
      const targetH = SCALE_MODES[nextMode].height;
      const targetR = SCALE_MODES[nextMode].radius * 0.85;
      for (const c of this.colliders.values()) {
        if (!c.active || c.ignoreForTiny || c.tags.includes('prop_proxy')) continue;
        const overlapXZ =
          Math.abs(body.x - c.x) < c.w * 0.5 + targetR &&
          Math.abs(body.z - c.z) < c.d * 0.5 + targetR;
        if (!overlapXZ) continue;
        const colMinY = c.y - c.h * 0.5;
        if (colMinY > body.y + 0.3 && colMinY < body.y + targetH) {
          return false;
        }
      }
    }
    body.scaleMode = nextMode;
    body.landSquash = nextMode === 'giant' ? 0.35 : -0.25;
    return true;
  }

  damageBody(role, amount = 1) {
    const b = this.bodies[role];
    if (!b || b.downed || b.invulnTimer > 0) return false;
    b.hp = Math.max(0, b.hp - amount);
    b.invulnTimer = 1.1;
    b.cameraShake = Math.max(b.cameraShake, 0.65);
    b.events.push('hurt');
    if (b.hp <= 0) {
      b.downed = true;
      b.reviveTimer = PHYSICS.reviveDuration;
      b.reviveProgress = 0;
      b.vx = 0; b.vz = 0; b.ropeAnchor = null;
      b.events.push('downed');
    }
    return true;
  }

  reviveBody(role, full = true) {
    const b = this.bodies[role];
    if (!b) return;
    b.downed = false;
    b.hp = full ? b.maxHp : Math.max(2, Math.ceil(b.maxHp * 0.5));
    b.reviveTimer = PHYSICS.reviveDuration;
    b.reviveProgress = 0;
    b.invulnTimer = 1.6;
    b.events.push('revived');
  }

  respawnBodyAtCheckpoint(role) {
    const b = this.bodies[role];
    if (!b) return;
    b.x = b.checkpoint.x;
    b.y = b.checkpoint.y + 0.7;
    b.z = b.checkpoint.z;
    b.vx = 0; b.vy = 0; b.vz = 0;
    b.grappleTarget = null;
    b.grappleTimer = 0;
    b.ropeAnchor = null;
    b.slamming = false;
    b.wallSliding = false;
    if (b.hp <= 0) this.reviveBody(role, true);
  }

  stepProps(dt) {
    const g = PHYSICS.gravity * this.modifiers.gravityMult;
    for (const p of this.props.values()) {
      if (p.frozenTimer > 0) {
        p.frozenTimer = Math.max(0, p.frozenTimer - dt);
        p.vx = 0; p.vy = 0; p.vz = 0;
        this.setColliderPos(`prop_col_${p.id}`, p.x, p.y, p.z);
        continue;
      }

      // Apply gravity & air/ground drag
      p.vy += g * dt;
      p.vy = Math.max(-36, p.vy);
      p.vx *= p.grounded ? Math.max(0, 1 - dt * 5.2) : Math.max(0, 1 - dt * 0.8);
      p.vz *= p.grounded ? Math.max(0, 1 - dt * 5.2) : Math.max(0, 1 - dt * 0.8);

      // Gravity zones lift rigid props too!
      for (const gz of this.gravityZones) {
        if (!gz.active) continue;
        if (Math.hypot(p.x - gz.x, p.z - gz.z) <= gz.radius && p.y >= gz.y - 1 && p.y <= gz.y + gz.height) {
          p.vy = Math.min(gz.maxUpSpeed, p.vy + gz.liftAccel * dt);
        }
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;
      p.grounded = false;

      const half = p.size * 0.5;
      for (const c of this.colliders.values()) {
        if (!c.active || c.tags.includes('prop_proxy')) continue;
        const ox = Math.abs(p.x - c.x) < c.w * 0.5 + half;
        const oz = Math.abs(p.z - c.z) < c.d * 0.5 + half;
        if (!ox || !oz) continue;
        const top = this.getSlopeTopY(c, p.x, p.z);
        if (p.vy <= 0 && p.y - half <= top && p.y - half >= top - Math.max(1.2, Math.abs(p.vy) * dt + 0.5)) {
          p.y = top + half;
          if (c.bounceVy > 0) p.vy = c.bounceVy * 0.72;
          else {
            p.vy = 0;
            p.grounded = true;
            p.x += c.deltaX;
            p.z += c.deltaZ;
          }
        }
      }

      // Respawn if knocked off map
      if (p.y < PHYSICS.killY) {
        p.x = p.spawnX; p.y = p.spawnY + 0.6; p.z = p.spawnZ;
        p.vx = 0; p.vy = 0; p.vz = 0;
      }

      // Sync walkable collider proxy
      this.setColliderPos(`prop_col_${p.id}`, p.x, p.y, p.z);
    }
  }

  stepBody(role, input, dt) {
    const b = this.bodies[role];
    if (!b) return;
    b.events.length = 0;
    b.animTime += dt;
    b.invulnTimer = Math.max(0, b.invulnTimer - dt);
    b.dashCooldown = Math.max(0, b.dashCooldown - dt);
    b.blinkingTimer = Math.max(0, b.blinkingTimer - dt);
    b.wallJumpLockTimer = Math.max(0, b.wallJumpLockTimer - dt);
    b.mantleTimer = Math.max(0, b.mantleTimer - dt);
    b.landSquash *= Math.max(0, 1 - dt * 10);
    b.cameraShake = Math.max(0, b.cameraShake - dt * 2.4);

    // Track turn banking rate
    let yawDiff = b.yaw - b.prevYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    b.turnRate = Math.max(-1.5, Math.min(1.5, yawDiff / Math.max(dt, 0.008) * 0.14));
    b.prevYaw = b.yaw;

    if (input) {
      b.camYaw -= (input.camX || 0) * dt * 1.48;
      b.camPitch = Math.min(1.22, Math.max(-0.28, b.camPitch + (input.camY || 0) * dt * 1.12));
    }

    // Carry standing character along moving platform
    if (b.grounded && b.groundId) {
      const plat = this.colliders.get(b.groundId);
      if (plat && plat.active) {
        b.x += plat.deltaX;
        b.y += plat.deltaY;
        b.z += plat.deltaZ;
      }
    }

    if (b.downed) {
      b.reviveTimer = Math.max(0, b.reviveTimer - dt);
      if (input?.jumpJustPressed) {
        b.reviveProgress = Math.min(1, b.reviveProgress + PHYSICS.selfReviveMashGain);
        b.events.push('revive_tick');
      }
      if (b.reviveProgress >= 1) this.reviveBody(role, false);
      b.animState = 'downed';
      return;
    }

    const metrics = this.getBodyMetrics(b);
    const moveX = input?.moveX || 0;
    const moveZ = input?.moveZ || 0;
    const forwardX = -Math.sin(b.camYaw);
    const forwardZ = -Math.cos(b.camYaw);
    const rightX = Math.cos(b.camYaw);
    const rightZ = -Math.sin(b.camYaw);
    let wishX = rightX * moveX - forwardX * moveZ;
    let wishZ = rightZ * moveX - forwardZ * moveZ;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    // Pendulum Rope Swing Physics!
    if (b.ropeAnchor && b.grappleTimer > 0) {
      b.grappleTimer -= dt;
      const a = b.ropeAnchor;
      const g = PHYSICS.gravity * this.modifiers.gravityMult;
      b.vy += g * dt;
      if (wishLen > 0.1) {
        b.vx += wishX * 20 * dt;
        b.vz += wishZ * 20 * dt;
        b.yaw = Math.atan2(wishX, wishZ);
      }
      // Pull slightly upward toward rope anchor if below reel threshold
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const rx = b.x - a.x;
      const ry = (b.y + 1.0) - a.y;
      const rz = b.z - a.z;
      const dist = Math.hypot(rx, ry, rz) || 0.001;
      const nx = rx / dist;
      const ny = ry / dist;
      const nz = rz / dist;
      if (dist > b.ropeLength) {
        b.x = a.x + nx * b.ropeLength;
        b.y = a.y + ny * b.ropeLength - 1.0;
        b.z = a.z + nz * b.ropeLength;
        const radialVel = b.vx * nx + b.vy * ny + b.vz * nz;
        if (radialVel > 0) {
          b.vx -= radialVel * nx;
          b.vy -= radialVel * ny;
          b.vz -= radialVel * nz;
        }
      }
      // Release with juicy tangential launch!
      if (input?.jumpJustPressed || b.grappleTimer <= 0) {
        b.ropeAnchor = null;
        b.vy = Math.max(b.vy + 7.2, 11.4);
        b.vx *= 1.18;
        b.vz *= 1.18;
        b.airJumpsLeft = b.maxAirJumps;
        b.doubleJumpAvailable = true;
        b.events.push('grapple_end');
      } else {
        b.grounded = false;
        b.animState = 'swing';
        return;
      }
    }

    // Direct Grapple Zip (short-range lock-on pull)
    if (b.grappleTarget && b.grappleTimer > 0) {
      const gt = b.grappleTarget;
      const dx = gt.x - b.x;
      const dy = gt.y - (b.y + 0.8);
      const dz = gt.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      b.grappleTimer -= dt;
      if (dist < 1.3 || b.grappleTimer <= 0) {
        b.grappleTarget = null;
        b.vy = 9.8;
        b.airJumpsLeft = b.maxAirJumps;
        b.doubleJumpAvailable = true;
        b.events.push('grapple_end');
      } else {
        const speed = 28.0;
        b.vx = (dx / dist) * speed;
        b.vy = (dy / dist) * speed;
        b.vz = (dz / dist) * speed;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.yaw = Math.atan2(dx, dz);
        b.grounded = false;
        b.animState = 'grapple';
        return;
      }
    }

    if (b.grounded) {
      b.coyoteTimer = PHYSICS.coyoteTime;
      b.airJumpsLeft = b.maxAirJumps;
      b.doubleJumpAvailable = true;
      b.wallSliding = false;
      b.lastSafePos = { x: b.x, y: b.y, z: b.z };
    } else {
      b.coyoteTimer = Math.max(0, b.coyoteTimer - dt);
    }

    if (input?.jumpJustPressed) b.jumpBufferTimer = PHYSICS.jumpBufferTime;
    else b.jumpBufferTimer = Math.max(0, b.jumpBufferTimer - dt);

    // Air-dash
    if (input?.dashJustPressed && b.dashCooldown <= 0 && b.dashTimer <= 0 && !b.slamming) {
      b.dashTimer = PHYSICS.dashDuration;
      b.dashCooldown = PHYSICS.dashCooldown * this.modifiers.dashCooldownMult;
      if (wishLen > 0.15) {
        b.dashDirX = wishX / wishLen;
        b.dashDirZ = wishZ / wishLen;
      } else {
        b.dashDirX = Math.sin(b.yaw);
        b.dashDirZ = Math.cos(b.yaw);
      }
      b.yaw = Math.atan2(b.dashDirX, b.dashDirZ);
      b.vy = Math.max(b.vy, 1.4);
      b.landSquash = -0.22;
      b.events.push('dash');
    }

    if (b.dashTimer > 0) {
      b.dashTimer = Math.max(0, b.dashTimer - dt);
      const dashSpd = PHYSICS.dashSpeed * metrics.speedMult * this.modifiers.speedMult;
      b.vx = b.dashDirX * dashSpd;
      b.vz = b.dashDirZ * dashSpd;
    } else if (b.wallJumpLockTimer <= 0) {
      const targetSpeed = PHYSICS.runSpeed * metrics.speedMult * this.modifiers.speedMult;
      const targetVx = wishX * targetSpeed;
      const targetVz = wishZ * targetSpeed;
      const accel = b.grounded ? PHYSICS.groundAccel : PHYSICS.airAccel;
      const drag = b.grounded ? PHYSICS.groundFriction : PHYSICS.airDrag;

      if (wishLen > 0.05) {
        b.vx += (targetVx - b.vx) * Math.min(1, accel * dt / Math.max(1, targetSpeed));
        b.vz += (targetVz - b.vz) * Math.min(1, accel * dt / Math.max(1, targetSpeed));
        b.yaw = Math.atan2(wishX, wishZ);
      } else {
        const horiz = Math.hypot(b.vx, b.vz);
        const drop = drag * dt;
        if (horiz <= drop) { b.vx = 0; b.vz = 0; }
        else { const s = (horiz - drop) / horiz; b.vx *= s; b.vz *= s; }
      }
    }

    // Jump, Wall-Jump & Multi-Air-Jump
    if (b.jumpBufferTimer > 0) {
      if (b.coyoteTimer > 0) {
        b.vy = PHYSICS.jumpImpulse * metrics.jumpMult;
        b.grounded = false; b.groundId = null; b.coyoteTimer = 0; b.jumpBufferTimer = 0; b.slamming = false;
        b.landSquash = -0.26;
        b.events.push('jump');
      } else if (b.wallSliding) {
        b.vy = PHYSICS.wallJumpUp;
        b.vx = b.wallNormalX * PHYSICS.wallJumpOut;
        b.vz = b.wallNormalZ * PHYSICS.wallJumpOut;
        b.yaw = Math.atan2(b.wallNormalX, b.wallNormalZ);
        b.wallSliding = false;
        b.wallJumpLockTimer = 0.16;
        b.jumpBufferTimer = 0;
        b.airJumpsLeft = b.maxAirJumps;
        b.landSquash = -0.24;
        b.events.push('wall_jump');
      } else if (b.airJumpsLeft > 0) {
        b.vy = PHYSICS.doubleJumpImpulse * metrics.jumpMult;
        b.airJumpsLeft--;
        b.doubleJumpAvailable = b.airJumpsLeft > 0;
        b.jumpBufferTimer = 0;
        b.slamming = false;
        b.landSquash = -0.2;
        b.events.push('double_jump');
      }
    }

    // Gravity + Active Gravity Wells + Hover Surge
    let gravMult = (b.slamming ? 2.5 : b.hovering ? 0.25 : 1.0) * this.modifiers.gravityMult;
    let inGravWell = false;
    for (const gz of this.gravityZones) {
      if (!gz.active) continue;
      if (Math.hypot(b.x - gz.x, b.z - gz.z) <= gz.radius && b.y >= gz.y - 1 && b.y <= gz.y + gz.height) {
        b.vy = Math.min(gz.maxUpSpeed, b.vy + gz.liftAccel * dt);
        inGravWell = true;
        b.airJumpsLeft = b.maxAirJumps;
      }
    }
    if (!inGravWell) {
      b.vy += PHYSICS.gravity * gravMult * dt;
      b.vy = Math.max(b.wallSliding ? PHYSICS.wallSlideSpeed : -44, b.vy);
    }

    // Axis-separated collision with slopes, wall-slide, ledge-mantle, bounce pads & prop pushing
    const wasGrounded = b.grounded;
    const prevVy = b.vy;
    this._moveAndCollide(b, metrics, dt);

    if (!wasGrounded && b.grounded) {
      if (b.slamming) {
        b.slamming = false;
        b.landSquash = 0.45;
        b.cameraShake = Math.max(b.cameraShake, 0.72);
        b.events.push('slam_impact');
      } else if (prevVy < -5) {
        b.landSquash = Math.min(0.32, Math.abs(prevVy) * 0.015);
        b.events.push('land');
      }
    }

    // Player pushing dynamic rigid-body cubes/orbs
    for (const p of this.props.values()) {
      if (p.frozenTimer > 0) continue;
      const minD = metrics.radius + p.size * 0.52;
      const dx = p.x - b.x;
      const dz = p.z - b.z;
      const dy = Math.abs((b.y + metrics.height * 0.5) - p.y);
      if (dy < p.size * 0.65 && Math.hypot(dx, dz) < minD) {
        const pushForce = (metrics.mass / Math.max(0.4, p.mass)) * 6.5;
        const d = Math.max(0.05, Math.hypot(dx, dz));
        p.vx += (dx / d) * pushForce * dt;
        p.vz += (dz / d) * pushForce * dt;
      }
    }

    if (b.y < PHYSICS.killY) {
      this.damageBody(role, 1);
      if (!b.downed) this.respawnBodyAtCheckpoint(role);
      else { b.x = b.checkpoint.x; b.y = b.checkpoint.y + 0.6; b.z = b.checkpoint.z; }
    }

    const horizSpeed = Math.hypot(b.vx, b.vz);
    if (b.mantleTimer > 0) b.animState = 'mantle';
    else if (b.wallSliding) b.animState = 'wall_slide';
    else if (b.slamming) b.animState = 'slam';
    else if (b.dashTimer > 0 || b.blinkingTimer > 0) b.animState = 'dash';
    else if (!b.grounded) b.animState = b.vy > 0 ? 'jump' : 'fall';
    else if (horizSpeed > 0.6) b.animState = 'run';
    else b.animState = 'idle';
  }

  _canCollide(body, c) {
    if (!c.active) return false;
    if (c.ignoreForTiny && body.scaleMode === 'tiny') return false;
    if (c.ignoreWhenBlinking && body.blinkingTimer > 0) return false;
    return true;
  }

  _moveAndCollide(b, metrics, dt) {
    const r = metrics.radius;
    const h = metrics.height;
    let touchedWall = false;
    let wallNx = 0;
    let wallNz = 0;
    let mantleTop = null;

    // Move X
    b.x += b.vx * dt;
    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c) || c.slopeAxis) continue;
      if (b.y + h <= c.y - c.h * 0.5 + 0.04 || b.y >= c.y + c.h * 0.5 - 0.04) continue;
      if (Math.abs(b.z - c.z) >= c.d * 0.5 + r - 0.01) continue;
      const minDist = c.w * 0.5 + r;
      const dx = b.x - c.x;
      if (Math.abs(dx) < minDist) {
        const top = c.y + c.h * 0.5;
        if (top - b.y <= PHYSICS.stepHeight && b.vy <= 2.5) { b.y = top; continue; }
        // Auto Ledge-Mantle when airborne near lip!
        if (!b.grounded && top - b.y > PHYSICS.stepHeight && top - b.y <= 1.25 && b.vy > -6 && !c.tags.includes('prop_proxy')) {
          mantleTop = top;
        }
        b.x = dx >= 0 ? c.x + minDist : c.x - minDist;
        b.vx = 0;
        if (!b.grounded && !c.noWallJump) {
          touchedWall = true;
          wallNx = dx >= 0 ? 1 : -1;
          wallNz = 0;
        }
      }
    }

    // Move Z
    b.z += b.vz * dt;
    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c) || c.slopeAxis) continue;
      if (b.y + h <= c.y - c.h * 0.5 + 0.04 || b.y >= c.y + c.h * 0.5 - 0.04) continue;
      if (Math.abs(b.x - c.x) >= c.w * 0.5 + r - 0.01) continue;
      const minDist = c.d * 0.5 + r;
      const dz = b.z - c.z;
      if (Math.abs(dz) < minDist) {
        const top = c.y + c.h * 0.5;
        if (top - b.y <= PHYSICS.stepHeight && b.vy <= 2.5) { b.y = top; continue; }
        if (!b.grounded && top - b.y > PHYSICS.stepHeight && top - b.y <= 1.25 && b.vy > -6 && !c.tags.includes('prop_proxy')) {
          mantleTop = top;
        }
        b.z = dz >= 0 ? c.z + minDist : c.z - minDist;
        b.vz = 0;
        if (!b.grounded && !c.noWallJump) {
          touchedWall = true;
          wallNx = 0;
          wallNz = dz >= 0 ? 1 : -1;
        }
      }
    }

    // Trigger Ledge-Mantle boost cleanly
    if (mantleTop !== null && b.mantleTimer <= 0 && b.y < mantleTop) {
      b.y = mantleTop + 0.05;
      b.vy = PHYSICS.mantleBoostY * 0.45;
      b.mantleTimer = 0.2;
      b.grounded = false;
      b.events.push('mantle');
      touchedWall = false;
    }

    // Move Y (supports continuous slopes + bounce pads!)
    b.y += b.vy * dt;
    b.grounded = false;
    b.groundId = null;

    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c)) continue;
      const overlapX = Math.abs(b.x - c.x) < c.w * 0.5 + r - 0.03;
      const overlapZ = Math.abs(b.z - c.z) < c.d * 0.5 + r - 0.03;
      if (!overlapX || !overlapZ) continue;

      const top = this.getSlopeTopY(c, b.x, b.z);
      const bot = c.y - c.h * 0.5;
      const snapWindow = c.slopeAxis ? 1.4 : Math.max(0.8, Math.abs(b.vy) * dt + 0.38);

      if (b.vy <= 0.6 && b.y <= top + (c.slopeAxis ? 0.35 : 0.0) && b.y >= top - snapWindow) {
        if (c.bounceVy > 0) {
          b.y = top + 0.1;
          b.vy = c.bounceVy;
          b.airJumpsLeft = b.maxAirJumps;
          b.landSquash = -0.35;
          b.events.push('bounce');
          continue;
        }
        b.y = top;
        b.vy = 0;
        b.grounded = true;
        b.groundId = c.id;
      } else if (!c.slopeAxis && b.vy > 0 && b.y + h >= bot && b.y + h <= bot + Math.max(0.65, b.vy * dt + 0.3)) {
        b.y = bot - h;
        b.vy = 0;
      }
    }

    b.wallSliding = touchedWall && !b.grounded && b.vy < 0;
    if (b.wallSliding) {
      b.wallNormalX = wallNx;
      b.wallNormalZ = wallNz;
      b.events.push('wall_slide');
    }
  }

  raycast(origin, dir, maxDist = 28, filterFn = null) {
    let bestT = maxDist;
    let bestId = null;
    let bestPoint = null;
    const { x: dx, y: dy, z: dz } = dir;

    for (const c of this.colliders.values()) {
      if (!c.active || c.tags.includes('prop_proxy')) continue;
      if (filterFn && !filterFn(c)) continue;
      const minX = c.x - c.w * 0.5, maxX = c.x + c.w * 0.5;
      const minY = c.y - c.h * 0.5, maxY = c.y + c.h * 0.5;
      const minZ = c.z - c.d * 0.5, maxZ = c.z + c.d * 0.5;
      let tmin = -Infinity, tmax = Infinity;
      for (const [o, d, mn, mx] of [[origin.x, dx, minX, maxX], [origin.y, dy, minY, maxY], [origin.z, dz, minZ, maxZ]]) {
        if (Math.abs(d) < 1e-6) {
          if (o < mn || o > mx) { tmin = Infinity; break; }
        } else {
          let t1 = (mn - o) / d, t2 = (mx - o) / d;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) break;
        }
      }
      if (tmin >= 0 && tmin <= tmax && tmin < bestT) {
        bestT = tmin;
        bestId = c.id;
        bestPoint = { x: origin.x + dx * tmin, y: origin.y + dy * tmin, z: origin.z + dz * tmin };
      }
    }
    if (!bestId) return null;
    return { id: bestId, dist: bestT, point: bestPoint };
  }
}

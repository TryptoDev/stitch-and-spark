import { PHYSICS, SCALE_MODES } from './constants.js';

export function createCharacterBody(role, spawn = { x: 0, y: 2, z: 0 }) {
  return {
    role,
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    camYaw: 0,
    camPitch: 0.34,
    grounded: false,
    groundId: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    doubleJumpAvailable: true,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: 1,
    scaleMode: 'normal',
    hp: PHYSICS.maxHp,
    maxHp: PHYSICS.maxHp,
    downed: false,
    reviveTimer: PHYSICS.reviveDuration,
    reviveProgress: 0,
    invulnTimer: 0,
    animState: 'idle',
    animTime: 0,
    activeAbility: null,
    stasisTargetId: null,
    grappleTarget: null,
    grappleTimer: 0,
    slamming: false,
    checkpoint: { x: spawn.x, y: spawn.y, z: spawn.z },
    events: [],
  };
}

export class PhysicsWorld {
  constructor() {
    this.colliders = new Map();
    this.triggers = new Map();
    this.bodies = {
      stitch: createCharacterBody('stitch', { x: -2, y: 2, z: 0 }),
      spark: createCharacterBody('spark', { x: 2, y: 2, z: 0 }),
    };
  }

  clear() {
    this.colliders.clear();
    this.triggers.clear();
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
      deltaX: 0,
      deltaY: 0,
      deltaZ: 0,
      prevX: col.x ?? 0,
      prevY: col.y ?? 0,
      prevZ: col.z ?? 0,
      color: col.color || '#55606e',
      material: col.material || 'default',
      rotY: col.rotY || 0,
      prevRotY: col.rotY || 0,
      deltaRotY: 0,
      isBreakable: Boolean(col.isBreakable),
      requiresTiny: Boolean(col.requiresTiny),
      ignoreForTiny: Boolean(col.ignoreForTiny),
      stasisAllowed: Boolean(col.stasisAllowed),
    };
    this.colliders.set(entry.id, entry);
    return entry;
  }

  addTrigger(trig) {
    const entry = {
      id: trig.id,
      x: trig.x,
      y: trig.y,
      z: trig.z,
      w: trig.w,
      h: trig.h,
      d: trig.d,
      tags: trig.tags || [],
      active: trig.active !== false,
    };
    this.triggers.set(entry.id, entry);
    return entry;
  }

  setColliderPos(id, x, y, z, rotY = null) {
    const c = this.colliders.get(id);
    if (!c) return;
    c.deltaX = x - c.x;
    c.deltaY = y - c.y;
    c.deltaZ = z - c.z;
    c.prevX = c.x;
    c.prevY = c.y;
    c.prevZ = c.z;
    c.x = x;
    c.y = y;
    c.z = z;
    if (rotY !== null) {
      c.prevRotY = c.rotY;
      c.deltaRotY = rotY - c.rotY;
      c.rotY = rotY;
    }
  }

  beginStep() {
    for (const c of this.colliders.values()) {
      c.deltaX = 0;
      c.deltaY = 0;
      c.deltaZ = 0;
      c.deltaRotY = 0;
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
      Math.abs(body.x - t.x) <= t.w * 0.5 + m.radius * 0.6 &&
      Math.abs(body.z - t.z) <= t.d * 0.5 + m.radius * 0.6 &&
      Math.abs(by - t.y) <= t.h * 0.5 + m.height * 0.5
    );
  }

  setBodyScale(body, nextMode) {
    if (!SCALE_MODES[nextMode]) return false;
    // Prevent growing into a low ceiling
    if (body.scaleMode === 'tiny' && nextMode !== 'tiny') {
      const targetH = SCALE_MODES[nextMode].height;
      const targetR = SCALE_MODES[nextMode].radius * 0.85;
      for (const c of this.colliders.values()) {
        if (!c.active || c.ignoreForTiny) continue;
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
    return true;
  }

  damageBody(role, amount = 1) {
    const b = this.bodies[role];
    if (!b || b.downed || b.invulnTimer > 0) return false;
    b.hp = Math.max(0, b.hp - amount);
    b.invulnTimer = 1.1;
    b.events.push('hurt');
    if (b.hp <= 0) {
      b.downed = true;
      b.reviveTimer = PHYSICS.reviveDuration;
      b.reviveProgress = 0;
      b.vx = 0;
      b.vz = 0;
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
    b.y = b.checkpoint.y + 0.6;
    b.z = b.checkpoint.z;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.grappleTarget = null;
    b.grappleTimer = 0;
    b.slamming = false;
    if (b.hp <= 0) {
      this.reviveBody(role, true);
    }
  }

  stepBody(role, input, dt) {
    const b = this.bodies[role];
    if (!b) return;
    b.events.length = 0;
    b.animTime += dt;
    b.invulnTimer = Math.max(0, b.invulnTimer - dt);
    b.dashCooldown = Math.max(0, b.dashCooldown - dt);

    // Camera orbit update from analog stick / mouse
    if (input) {
      b.camYaw -= (input.camX || 0) * dt * 1.45;
      b.camPitch = Math.min(1.18, Math.max(-0.25, b.camPitch + (input.camY || 0) * dt * 1.1));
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

    // Downed Heart-Pod state: player can mash Jump to self-rebuild
    if (b.downed) {
      b.reviveTimer = Math.max(0, b.reviveTimer - dt);
      if (input && input.jumpJustPressed) {
        b.reviveProgress = Math.min(1, b.reviveProgress + PHYSICS.selfReviveMashGain);
        b.events.push('revive_tick');
      }
      if (b.reviveProgress >= 1) {
        this.reviveBody(role, false);
      }
      b.animState = 'downed';
      return;
    }

    // Grapple flight override
    if (b.grappleTarget && b.grappleTimer > 0) {
      const gt = b.grappleTarget;
      const dx = gt.x - b.x;
      const dy = gt.y - (b.y + 0.8);
      const dz = gt.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      b.grappleTimer -= dt;
      if (dist < 1.2 || b.grappleTimer <= 0) {
        b.grappleTarget = null;
        b.vy = 9.2;
        b.doubleJumpAvailable = true;
        b.events.push('grapple_end');
      } else {
        const speed = 26.0;
        b.vx = (dx / dist) * speed;
        b.vy = (dy / dist) * speed;
        b.vz = (dz / dist) * speed;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.yaw = Math.atan2(dx, dz);
        b.grounded = false;
        b.animState = 'grapple';
        return;
      }
    }

    const metrics = this.getBodyMetrics(b);
    const moveX = input?.moveX || 0;
    const moveZ = input?.moveZ || 0;

    // Camera-relative horizontal direction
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

    // Timers for responsive platforming
    if (b.grounded) {
      b.coyoteTimer = PHYSICS.coyoteTime;
      b.doubleJumpAvailable = true;
    } else {
      b.coyoteTimer = Math.max(0, b.coyoteTimer - dt);
    }

    if (input?.jumpJustPressed) {
      b.jumpBufferTimer = PHYSICS.jumpBufferTime;
    } else {
      b.jumpBufferTimer = Math.max(0, b.jumpBufferTimer - dt);
    }

    // Air-dash
    if (input?.dashJustPressed && b.dashCooldown <= 0 && b.dashTimer <= 0 && !b.slamming) {
      b.dashTimer = PHYSICS.dashDuration;
      b.dashCooldown = PHYSICS.dashCooldown;
      if (wishLen > 0.15) {
        b.dashDirX = wishX / wishLen;
        b.dashDirZ = wishZ / wishLen;
      } else {
        b.dashDirX = Math.sin(b.yaw);
        b.dashDirZ = Math.cos(b.yaw);
      }
      b.yaw = Math.atan2(b.dashDirX, b.dashDirZ);
      b.vy = Math.max(b.vy, 1.2);
      b.events.push('dash');
    }

    if (b.dashTimer > 0) {
      b.dashTimer = Math.max(0, b.dashTimer - dt);
      b.vx = b.dashDirX * PHYSICS.dashSpeed * metrics.speedMult;
      b.vz = b.dashDirZ * PHYSICS.dashSpeed * metrics.speedMult;
    } else {
      const targetSpeed = PHYSICS.runSpeed * metrics.speedMult;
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
        if (horiz <= drop) {
          b.vx = 0;
          b.vz = 0;
        } else {
          const s = (horiz - drop) / horiz;
          b.vx *= s;
          b.vz *= s;
        }
      }
    }

    // Jump & double jump
    if (b.jumpBufferTimer > 0) {
      if (b.coyoteTimer > 0) {
        b.vy = PHYSICS.jumpImpulse * metrics.jumpMult;
        b.grounded = false;
        b.groundId = null;
        b.coyoteTimer = 0;
        b.jumpBufferTimer = 0;
        b.slamming = false;
        b.events.push('jump');
      } else if (b.doubleJumpAvailable) {
        b.vy = PHYSICS.doubleJumpImpulse * metrics.jumpMult;
        b.doubleJumpAvailable = false;
        b.jumpBufferTimer = 0;
        b.slamming = false;
        b.events.push('double_jump');
      }
    }

    // Gravity
    const gravMult = b.slamming ? 2.4 : 1.0;
    b.vy += PHYSICS.gravity * gravMult * dt;
    b.vy = Math.max(-42, b.vy);

    // Axis-separated swept AABB collision resolution
    const wasGrounded = b.grounded;
    this._moveAndCollide(b, metrics, dt);

    if (!wasGrounded && b.grounded) {
      if (b.slamming) {
        b.slamming = false;
        b.events.push('slam_impact');
      } else {
        b.events.push('land');
      }
    }

    // Kill plane respawn
    if (b.y < PHYSICS.killY) {
      this.damageBody(role, 1);
      if (!b.downed) {
        this.respawnBodyAtCheckpoint(role);
      } else {
        b.x = b.checkpoint.x;
        b.y = b.checkpoint.y + 0.5;
        b.z = b.checkpoint.z;
      }
    }

    // Animation state classification
    const horizSpeed = Math.hypot(b.vx, b.vz);
    if (b.slamming) b.animState = 'slam';
    else if (b.dashTimer > 0) b.animState = 'dash';
    else if (!b.grounded) b.animState = b.vy > 0 ? 'jump' : 'fall';
    else if (horizSpeed > 0.6) b.animState = 'run';
    else b.animState = 'idle';
  }

  _canCollide(body, c) {
    if (!c.active) return false;
    if (c.ignoreForTiny && body.scaleMode === 'tiny') return false;
    return true;
  }

  _moveAndCollide(b, metrics, dt) {
    const r = metrics.radius;
    const h = metrics.height;

    // Move X
    b.x += b.vx * dt;
    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c)) continue;
      if (b.y + h <= c.y - c.h * 0.5 + 0.04 || b.y >= c.y + c.h * 0.5 - 0.04) continue;
      const overlapZ = Math.abs(b.z - c.z) < c.d * 0.5 + r - 0.01;
      if (!overlapZ) continue;
      const minDist = c.w * 0.5 + r;
      const dx = b.x - c.x;
      if (Math.abs(dx) < minDist) {
        // Check step-up if near top surface
        const top = c.y + c.h * 0.5;
        if (top - b.y <= PHYSICS.stepHeight && b.vy <= 2) {
          b.y = top;
          continue;
        }
        b.x = dx >= 0 ? c.x + minDist : c.x - minDist;
        b.vx = 0;
      }
    }

    // Move Z
    b.z += b.vz * dt;
    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c)) continue;
      if (b.y + h <= c.y - c.h * 0.5 + 0.04 || b.y >= c.y + c.h * 0.5 - 0.04) continue;
      const overlapX = Math.abs(b.x - c.x) < c.w * 0.5 + r - 0.01;
      if (!overlapX) continue;
      const minDist = c.d * 0.5 + r;
      const dz = b.z - c.z;
      if (Math.abs(dz) < minDist) {
        const top = c.y + c.h * 0.5;
        if (top - b.y <= PHYSICS.stepHeight && b.vy <= 2) {
          b.y = top;
          continue;
        }
        b.z = dz >= 0 ? c.z + minDist : c.z - minDist;
        b.vz = 0;
      }
    }

    // Move Y
    b.y += b.vy * dt;
    b.grounded = false;
    b.groundId = null;

    for (const c of this.colliders.values()) {
      if (!this._canCollide(b, c)) continue;
      const overlapX = Math.abs(b.x - c.x) < c.w * 0.5 + r - 0.03;
      const overlapZ = Math.abs(b.z - c.z) < c.d * 0.5 + r - 0.03;
      if (!overlapX || !overlapZ) continue;

      const top = c.y + c.h * 0.5;
      const bot = c.y - c.h * 0.5;
      if (b.vy <= 0 && b.y <= top && b.y >= top - Math.max(0.75, Math.abs(b.vy) * dt + 0.35)) {
        b.y = top;
        b.vy = 0;
        b.grounded = true;
        b.groundId = c.id;
      } else if (b.vy > 0 && b.y + h >= bot && b.y + h <= bot + Math.max(0.6, b.vy * dt + 0.3)) {
        b.y = bot - h;
        b.vy = 0;
      }
    }
  }

  raycast(origin, dir, maxDist = 24, filterFn = null) {
    let bestT = maxDist;
    let bestId = null;
    let bestPoint = null;

    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;

    for (const c of this.colliders.values()) {
      if (!c.active) continue;
      if (filterFn && !filterFn(c)) continue;

      const minX = c.x - c.w * 0.5;
      const maxX = c.x + c.w * 0.5;
      const minY = c.y - c.h * 0.5;
      const maxY = c.y + c.h * 0.5;
      const minZ = c.z - c.d * 0.5;
      const maxZ = c.z + c.d * 0.5;

      let tmin = -Infinity;
      let tmax = Infinity;

      for (const [o, d, mn, mx] of [
        [origin.x, dx, minX, maxX],
        [origin.y, dy, minY, maxY],
        [origin.z, dz, minZ, maxZ],
      ]) {
        if (Math.abs(d) < 1e-6) {
          if (o < mn || o > mx) {
            tmin = Infinity;
            break;
          }
        } else {
          let t1 = (mn - o) / d;
          let t2 = (mx - o) / d;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) break;
        }
      }

      if (tmin >= 0 && tmin <= tmax && tmin < bestT) {
        bestT = tmin;
        bestId = c.id;
        bestPoint = {
          x: origin.x + dx * tmin,
          y: origin.y + dy * tmin,
          z: origin.z + dz * tmin,
        };
      }
    }

    if (!bestId) return null;
    return { id: bestId, dist: bestT, point: bestPoint };
  }
}

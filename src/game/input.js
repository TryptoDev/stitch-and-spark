import { createEmptyInput, GLYPH_SETS } from './constants.js';

function applyRadialDeadzone(x, y, deadzone = 0.16) {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

function detectGamepadFamily(pad) {
  if (!pad || !pad.id) return 'xbox';
  const id = pad.id.toLowerCase();
  if (id.includes('playstation') || id.includes('dualsense') || id.includes('dualshock') || id.includes('054c') || id.includes('wireless controller')) {
    return 'playstation';
  }
  return 'xbox';
}

export class InputManager {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressedKeys = new Set();
    this.mouseDown = new Set();
    this.justPressedMouse = new Set();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.pointerLocked = false;
    this.gameplayActive = false;

    this.prevPadButtons = [new Map(), new Map()];
    this.padAxesLook = [0, 0];
    this.connectedPads = [];
    this.primaryFamily = 'kbm';
    this.padFamilies = ['kbm', 'kbm'];
    this.lastActiveDevice = 'kbm';

    this.sensitivity = options.sensitivity ?? 1.0;
    this.invertY = Boolean(options.invertY);

    this.onDeviceChange = options.onDeviceChange || (() => {});
    this.onMenuAction = options.onMenuAction || (() => {});
    this.onUserGesture = options.onUserGesture || (() => {});

    this.menuNavCooldown = 0;
    this.lastNavDir = 0;
    this.lastGamepadButtonStamp = 0;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        if (this.gameplayActive || e.target?.tagName !== 'INPUT') {
          e.preventDefault();
        }
      }
      if (!e.repeat) {
        this.justPressedKeys.add(e.code);
      }
      this.keys.add(e.code);
      if (this.lastActiveDevice !== 'kbm' && !this.connectedPads.length) {
        this.lastActiveDevice = 'kbm';
        this.onDeviceChange(this.getDeviceSummary());
      } else if (this.gameplayActive) {
        this.lastActiveDevice = 'kbm';
      }
      this.onUserGesture();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown.clear();
    });

    window.addEventListener('mousedown', (e) => {
      this.mouseDown.add(e.button);
      this.justPressedMouse.add(e.button);
      this.onUserGesture();
      if (this.gameplayActive && e.target === this.canvas && !this.pointerLocked) {
        try {
          this.canvas.requestPointerLock?.();
        } catch (_) {}
      }
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseDown.delete(e.button);
    });

    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked || this.mouseDown.has(2)) {
        this.mouseDeltaX += e.movementX || 0;
        this.mouseDeltaY += e.movementY || 0;
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.gameplayActive) e.preventDefault();
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.refreshGamepads();
      const fam = detectGamepadFamily(e.gamepad);
      this.lastActiveDevice = fam;
      this.onDeviceChange(this.getDeviceSummary());
      this.rumble(e.gamepad.index, 140, 0.25, 0.4);
    });

    window.addEventListener('gamepaddisconnected', () => {
      this.refreshGamepads();
      if (this.connectedPads.length === 0) {
        this.lastActiveDevice = 'kbm';
      }
      this.onDeviceChange(this.getDeviceSummary());
    });
  }

  setGameplayActive(active) {
    this.gameplayActive = active;
    if (!active && document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock?.();
      } catch (_) {}
    }
  }

  refreshGamepads() {
    if (typeof navigator.getGamepads !== 'function') {
      this.connectedPads = [];
      return [];
    }
    const raw = navigator.getGamepads();
    const list = [];
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      if (p && p.connected) list.push(p);
    }
    this.connectedPads = list;
    this.padFamilies[0] = list[0] ? detectGamepadFamily(list[0]) : 'kbm';
    this.padFamilies[1] = list[1] ? detectGamepadFamily(list[1]) : 'kbm';
    this.primaryFamily = list[0] ? this.padFamilies[0] : 'kbm';
    return list;
  }

  getGlyphs(slot = 0) {
    if (slot === 1 && this.connectedPads[1]) return GLYPH_SETS[this.padFamilies[1]];
    if (slot === 0 && this.connectedPads[0] && this.lastActiveDevice !== 'kbm') {
      return GLYPH_SETS[this.padFamilies[0]];
    }
    if (slot === 0 && this.connectedPads[0]) {
      return GLYPH_SETS[this.padFamilies[0]];
    }
    return GLYPH_SETS.kbm;
  }

  getDeviceSummary() {
    this.refreshGamepads();
    const count = this.connectedPads.length;
    if (count === 0) {
      return {
        connected: 0,
        label: 'Keyboard & Mouse Ready',
        family: 'kbm',
        pads: [],
      };
    }
    const firstFam = this.padFamilies[0] === 'playstation' ? 'PlayStation' : 'Xbox';
    const label = count === 1
      ? `${firstFam} Controller Connected`
      : `${count} Controllers Connected (${firstFam} + P2)`;
    return {
      connected: count,
      label,
      family: this.padFamilies[0],
      pads: this.connectedPads.map((p) => ({
        index: p.index,
        id: p.id,
        family: detectGamepadFamily(p),
      })),
    };
  }

  rumble(padIndex = 0, durationMs = 150, weakMag = 0.25, strongMag = 0.5) {
    const pads = this.refreshGamepads();
    const pad = pads.find((p) => p.index === padIndex) || pads[padIndex];
    if (!pad) return;
    try {
      const act = pad.vibrationActuator;
      if (act && typeof act.playEffect === 'function') {
        act.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, Math.max(0, weakMag)),
          strongMagnitude: Math.min(1, Math.max(0, strongMag)),
        }).catch(() => {});
      }
    } catch (_) {}
  }

  _readPadButtons(pad, slot) {
    const prev = this.prevPadButtons[slot] || new Map();
    const cur = new Map();
    const isPressed = (idx) => {
      const b = pad.buttons[idx];
      if (!b) return false;
      return b.pressed || b.value > 0.35;
    };
    const justPressed = (idx) => isPressed(idx) && !prev.get(idx);

    for (let i = 0; i < pad.buttons.length; i++) {
      const pressed = isPressed(i);
      cur.set(i, pressed);
      if (pressed && !prev.get(i)) {
        this.lastActiveDevice = detectGamepadFamily(pad);
        this.onUserGesture();
      }
    }
    this.prevPadButtons[slot] = cur;
    return { isPressed, justPressed };
  }

  pollMenuNavigation(dt) {
    this.refreshGamepads();
    this.menuNavCooldown = Math.max(0, this.menuNavCooldown - dt);
    const pad = this.connectedPads[0];
    if (!pad) {
      this.endFrame();
      return;
    }

    const { isPressed, justPressed } = this._readPadButtons(pad, 0);
    const ls = applyRadialDeadzone(pad.axes[0] || 0, pad.axes[1] || 0, 0.45);
    const up = isPressed(12) || ls.y < -0.5;
    const down = isPressed(13) || ls.y > 0.5;
    const left = isPressed(14) || ls.x < -0.5;
    const right = isPressed(15) || ls.x > 0.5;

    let dir = null;
    if (up) dir = 'up';
    else if (down) dir = 'down';
    else if (left) dir = 'left';
    else if (right) dir = 'right';

    if (dir && (this.menuNavCooldown <= 0 || this.lastNavDir !== dir)) {
      this.onMenuAction(dir);
      this.menuNavCooldown = this.lastNavDir === dir ? 0.16 : 0.24;
      this.lastNavDir = dir;
    } else if (!dir) {
      this.lastNavDir = null;
    }

    if (justPressed(0)) this.onMenuAction('confirm');
    if (justPressed(1)) this.onMenuAction('back');
    if (justPressed(9)) this.onMenuAction('start');
    if (justPressed(4)) this.onMenuAction('prevTab');
    if (justPressed(5)) this.onMenuAction('nextTab');

    this.endFrame();
  }

  sampleSlot(slot = 0, allowKeyboardFallback = false, isLocalCoop = false) {
    this.refreshGamepads();
    const out = createEmptyInput();
    const pad = this.connectedPads[slot];

    if (pad) {
      const { isPressed, justPressed } = this._readPadButtons(pad, slot);
      const ls = applyRadialDeadzone(pad.axes[0] || 0, pad.axes[1] || 0, 0.16);
      const rs = applyRadialDeadzone(pad.axes[2] || 0, pad.axes[3] || 0, 0.16);

      out.moveX = ls.x;
      out.moveZ = ls.y;
      out.camX = rs.x * 2.8 * this.sensitivity;
      out.camY = rs.y * 2.1 * this.sensitivity * (this.invertY ? -1 : 1);

      // Standard Xbox / DualSense mapping:
      // 0: A/Cross (Jump), 1: B/Circle (Dash), 2: X/Square (Primary alt), 3: Y/Triangle (Interact/Secondary alt)
      // 4: LB/L1 (Ping), 5: RB/R1 (Secondary alt), 6: LT/L2 (Secondary), 7: RT/R2 (Primary)
      // 8: View/Create (Split-Screen Toggle), 9: Menu/Options (Pause), 12: D-Pad Up (Swap/Bot)
      out.jumpHeld = isPressed(0);
      out.jumpJustPressed = justPressed(0);
      out.dashJustPressed = justPressed(1);
      out.primaryHeld = isPressed(7) || isPressed(2);
      out.primaryJustPressed = justPressed(7) || justPressed(2);
      out.secondaryHeld = isPressed(6) || isPressed(5);
      out.secondaryJustPressed = justPressed(6) || justPressed(5);
      out.interactHeld = isPressed(3) || isPressed(2);
      out.interactJustPressed = justPressed(3);
      out.pingJustPressed = justPressed(4);
      out.viewJustPressed = justPressed(8);
      out.swapJustPressed = justPressed(12);
      out.pauseJustPressed = justPressed(9);
    }

    // Slot 0 Keyboard + Mouse overlay (always responsive when not in local dual-pad-only conflict)
    if (slot === 0 && (allowKeyboardFallback || !pad)) {
      let kx = 0;
      let kz = 0;
      if (this.keys.has('KeyA')) kx -= 1;
      if (this.keys.has('KeyD')) kx += 1;
      if (this.keys.has('KeyW')) kz -= 1;
      if (this.keys.has('KeyS')) kz += 1;
      if (!isLocalCoop) {
        if (this.keys.has('ArrowLeft')) kx -= 1;
        if (this.keys.has('ArrowRight')) kx += 1;
        if (this.keys.has('ArrowUp')) kz -= 1;
        if (this.keys.has('ArrowDown')) kz += 1;
      }
      if (kx !== 0 || kz !== 0) {
        const len = Math.hypot(kx, kz);
        out.moveX = kx / len;
        out.moveZ = kz / len;
        this.lastActiveDevice = 'kbm';
      }

      const mouseLookScale = 0.0032 * this.sensitivity;
      if (Math.abs(this.mouseDeltaX) > 0 || Math.abs(this.mouseDeltaY) > 0) {
        out.camX += this.mouseDeltaX * mouseLookScale * 60;
        out.camY += this.mouseDeltaY * mouseLookScale * 60 * (this.invertY ? -1 : 1);
      }

      out.jumpHeld = out.jumpHeld || this.keys.has('Space');
      out.jumpJustPressed = out.jumpJustPressed || this.justPressedKeys.has('Space');
      out.dashJustPressed = out.dashJustPressed || this.justPressedKeys.has('ShiftLeft') || this.justPressedKeys.has('ShiftRight');
      out.primaryHeld = out.primaryHeld || this.keys.has('KeyE') || this.mouseDown.has(0);
      out.primaryJustPressed = out.primaryJustPressed || this.justPressedKeys.has('KeyE') || this.justPressedMouse.has(0);
      out.secondaryHeld = out.secondaryHeld || this.keys.has('KeyQ') || this.mouseDown.has(2);
      out.secondaryJustPressed = out.secondaryJustPressed || this.justPressedKeys.has('KeyQ') || this.justPressedMouse.has(2);
      out.interactHeld = out.interactHeld || this.keys.has('KeyF');
      out.interactJustPressed = out.interactJustPressed || this.justPressedKeys.has('KeyF');
      out.pingJustPressed = out.pingJustPressed || this.justPressedKeys.has('KeyG');
      out.viewJustPressed = out.viewJustPressed || this.justPressedKeys.has('KeyV');
      out.swapJustPressed = out.swapJustPressed || this.justPressedKeys.has('Tab');
      out.pauseJustPressed = out.pauseJustPressed || this.justPressedKeys.has('Escape');
    }

    // Slot 1 secondary keyboard fallback for Local Co-op testing on 1 PC without 2 controllers
    if (slot === 1 && isLocalCoop && !pad) {
      let kx = 0;
      let kz = 0;
      if (this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('ArrowRight')) kx += 1;
      if (this.keys.has('ArrowUp')) kz -= 1;
      if (this.keys.has('ArrowDown')) kz += 1;
      if (kx !== 0 || kz !== 0) {
        const len = Math.hypot(kx, kz);
        out.moveX = kx / len;
        out.moveZ = kz / len;
      }
      out.jumpHeld = this.keys.has('Enter') || this.keys.has('Numpad0');
      out.jumpJustPressed = this.justPressedKeys.has('Enter') || this.justPressedKeys.has('Numpad0');
      out.dashJustPressed = this.justPressedKeys.has('NumpadDecimal') || this.justPressedKeys.has('Slash');
      out.primaryHeld = this.keys.has('KeyO') || this.keys.has('Numpad1');
      out.primaryJustPressed = this.justPressedKeys.has('KeyO') || this.justPressedKeys.has('Numpad1');
      out.secondaryHeld = this.keys.has('KeyP') || this.keys.has('Numpad2');
      out.secondaryJustPressed = this.justPressedKeys.has('KeyP') || this.justPressedKeys.has('Numpad2');
      out.interactHeld = this.keys.has('KeyL') || this.keys.has('Numpad3');
      out.interactJustPressed = this.justPressedKeys.has('KeyL') || this.justPressedKeys.has('Numpad3');
      out.pingJustPressed = this.justPressedKeys.has('KeyK');
    }

    return out;
  }

  endFrame() {
    this.justPressedKeys.clear();
    this.justPressedMouse.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
  }
}

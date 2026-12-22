import * as THREE from 'three';

const TEX_SIZE = 512;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function makeCanvas(w = TEX_SIZE, h = TEX_SIZE) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalCanvasFromHeight(heightField, size = TEX_SIZE, strength = 2.6) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  const sample = (x, y) => {
    const wx = isPow2 ? x & mask : ((x % size) + size) % size;
    const wy = isPow2 ? y & mask : ((y % size) + size) % size;
    return heightField[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function buildGrayCanvas(field, size = TEX_SIZE) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(clamp01(field[i]) * 255);
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function drawCircle(ctx, x, y, r, fillStyle = null, strokeStyle = null, lineWidth = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function stampDiscField(field, size, cx, cy, radius, delta, falloff = 1.6) {
  const rCeil = Math.ceil(radius);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const r2 = radius * radius;
  for (let dy = -rCeil; dy <= rCeil; dy++) {
    const py = ((y0 + dy) % size + size) % size;
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      const dist2 = dx * dx + dy * dy;
      if (dist2 > r2) continue;
      const px = ((x0 + dx) % size + size) % size;
      const t = 1 - Math.sqrt(dist2) / radius;
      const i = py * size + px;
      field[i] = clamp01(field[i] + delta * Math.pow(t, falloff));
    }
  }
}

function buildOakSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(101);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.56);
  rField.fill(0.68);

  const planks = 6;
  const ph = s / planks;
  const tones = ['#7A4F31', '#6E452A', '#734A2D', '#663F26', '#7B5335', '#6B4228'];

  for (let p = 0; p < planks; p++) {
    const y0 = Math.round(p * ph);
    const y1 = Math.round((p + 1) * ph);
    const h = y1 - y0;
    const jointX = Math.floor(((p * 173 + 96) % (s - 120)) + 60);

    // Base plank fill with subtle warm-top bevel gradient
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, tones[p % tones.length]);
    g.addColorStop(0.5, tones[(p + 1) % tones.length]);
    g.addColorStop(1, '#58351F');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, s, h - 3);

    // Horizontal grain bevels & subtle vertical variation
    for (let y = y0; y < y1; y++) {
      const ly = y - y0;
      const edgeBevel = ly < 4 ? ly / 4 : ly > h - 8 ? (h - 4 - ly) / 4 : 1;
      const groove = ly >= h - 4 ? 0.14 : 0.45 + 0.18 * clamp01(edgeBevel);
      for (let x = 0; x < s; x++) {
        const idx = y * s + x;
        const jDist = Math.abs(x - jointX);
        const jFactor = jDist < 2 ? 0.14 : jDist < 6 ? 0.78 + (jDist / 6) * 0.22 : 1.0;
        const fiber =
          Math.sin(y * 0.42 + Math.sin(x * 0.022 + p * 1.7) * 3.1) * 0.038 +
          Math.sin(y * 1.35 + x * 0.01 + p) * 0.018;
        hField[idx] = clamp01(groove * jFactor + fiber);
        const isSeam = ly >= h - 4 || jDist < 2;
        rField[idx] = clamp01(isSeam ? 0.92 : 0.62 - fiber * 1.8 + (rand() - 0.5) * 0.04);
      }
    }

    // Highlight lip and shadow seam
    ctx.fillStyle = 'rgba(220,168,118,0.16)';
    ctx.fillRect(0, y0, s, 2);
    ctx.fillStyle = '#331D10';
    ctx.fillRect(0, y1 - 3, s, 3);
    ctx.fillStyle = '#2B180D';
    ctx.fillRect(jointX - 1, y0, 3, h);
    ctx.fillStyle = 'rgba(220,168,118,0.12)';
    ctx.fillRect(jointX + 2, y0, 2, h - 3);

    // Rich wood grain bezier fibers
    for (let gIdx = 0; gIdx < 28; gIdx++) {
      const gy = y0 + 5 + (gIdx / 28) * (h - 12);
      ctx.strokeStyle = gIdx % 3 === 0 ? 'rgba(38,20,10,0.32)' : 'rgba(176,120,72,0.18)';
      ctx.lineWidth = gIdx % 5 === 0 ? 2.1 : 1.1;
      ctx.beginPath();
      const wobble = 3.5 + (gIdx % 4);
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        s * 0.3, gy + Math.sin(gIdx * 0.7 + p) * wobble,
        s * 0.68, gy - Math.cos(gIdx * 0.55 + p * 2) * wobble,
        s, gy
      );
      ctx.stroke();
    }

    // Wood knot whorl
    const kx = ((jointX + 210 + p * 79) % (s - 100)) + 50;
    const ky = y0 + h * (0.35 + (p % 2) * 0.3);
    for (let r = 18; r >= 3; r -= 4) {
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(1.9, 0.7);
      drawCircle(ctx, 0, 0, r, r <= 5 ? 'rgba(42,22,12,0.45)' : null, 'rgba(48,26,14,0.28)', 1.5);
      ctx.restore();
    }
    stampDiscField(hField, s, kx, ky, 14, -0.14, 1.4);

    // Nails around plank joints — EVERY arc wrapped cleanly in its own beginPath!
    const nails = [
      [jointX - 13, y0 + 16],
      [jointX - 13, y1 - 18],
      [jointX + 14, y0 + 16],
      [jointX + 14, y1 - 18],
    ];
    for (const [nx, ny] of nails) {
      drawCircle(ctx, nx + 1, ny + 1, 4.5, 'rgba(20,10,5,0.55)');
      drawCircle(ctx, nx, ny, 4.0, '#2F2520', '#18110D', 0.8);
      drawCircle(ctx, nx - 1.1, ny - 1.1, 1.4, '#8A7968');
      stampDiscField(hField, s, nx, ny, 5.5, 0.24, 1.4);
      stampDiscField(rField, s, nx, ny, 5.0, -0.35, 1.2);
    }
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.8), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
  };
}

function buildBrassSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(202);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, '#BC8532');
  grad.addColorStop(0.32, '#EAC168');
  grad.addColorStop(0.62, '#CE9840');
  grad.addColorStop(1, '#986921');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Brushed anisotropic sheen & base fields
  for (let y = 0; y < s; y++) {
    const brushWave = Math.sin(y * 0.9) * 0.015;
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const dx = Math.min(x, s - 1 - x);
      const dy = Math.min(y, s - 1 - y);
      const border = Math.min(dx, dy);
      const seam = border < 18 ? 0.3 : border < 28 ? 0.45 + ((border - 18) / 10) * 0.18 : 0.62;
      const grain = Math.sin(x * 0.03 + y * 1.9) * 0.012 + (rand() - 0.5) * 0.016 + brushWave;
      hField[idx] = clamp01(seam + grain);
      const patina = border < 28 ? 0.24 : 0.0;
      rField[idx] = clamp01(0.26 + patina + Math.abs(grain) * 2.2);
    }
  }

  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * s;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,202,0.11)' : 'rgba(84,50,12,0.12)';
    ctx.lineWidth = i % 6 === 0 ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y + Math.sin(i * 0.37) * 2.2);
    ctx.stroke();
  }

  // Subtle patina border & double bevel frame
  ctx.fillStyle = 'rgba(58,40,14,0.22)';
  ctx.fillRect(0, 0, s, 18);
  ctx.fillRect(0, s - 18, s, 18);
  ctx.fillRect(0, 0, 18, s);
  ctx.fillRect(s - 18, 0, 18, s);

  ctx.strokeStyle = 'rgba(66,40,10,0.52)';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, s - 44, s - 44);
  ctx.strokeStyle = 'rgba(255,232,166,0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(29, 29, s - 58, s - 58);

  // Subtle center clockwork filigree medallion
  drawCircle(ctx, s / 2, s / 2, 138, null, 'rgba(92,58,14,0.26)', 3);
  drawCircle(ctx, s / 2, s / 2, 126, null, 'rgba(255,228,150,0.2)', 1.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = s / 2 + Math.cos(a) * 114;
    const y1 = s / 2 + Math.sin(a) * 114;
    const x2 = s / 2 + Math.cos(a) * 138;
    const y2 = s / 2 + Math.sin(a) * 138;
    ctx.strokeStyle = 'rgba(72,44,12,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dist = Math.hypot(x - s / 2, y - s / 2);
      if (Math.abs(dist - 138) < 2.2) {
        hField[y * s + x] = clamp01(hField[y * s + x] - 0.14);
        rField[y * s + x] = clamp01(rField[y * s + x] + 0.18);
      }
    }
  }

  // Chamfered rivets around perimeter
  const rivetPositions = [];
  for (let i = 48; i <= s - 48; i += 104) {
    rivetPositions.push([i, 48], [i, s - 48]);
  }
  for (let i = 152; i <= s - 152; i += 104) {
    rivetPositions.push([48, i], [s - 48, i]);
  }
  for (const [rx, ry] of rivetPositions) {
    drawCircle(ctx, rx + 2, ry + 2.5, 9.5, 'rgba(46,26,6,0.42)');
    drawCircle(ctx, rx, ry, 8.8, '#8E621E', '#58380E', 1.2);
    drawCircle(ctx, rx - 2.2, ry - 2.2, 3.6, '#FFE39C');
    stampDiscField(hField, s, rx, ry, 10.5, 0.36, 1.35);
    stampDiscField(rField, s, rx, ry, 9.5, -0.18, 1.2);
  }

  return {
    map: finalizeTexture(c, 1, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.2), 1, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 1, 1, false),
  };
}

function buildFeltSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(303);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  // Neutral white-ish base tinted warm terracotta so customColor multiplies cleanly when needed
  ctx.fillStyle = '#D98157';
  ctx.fillRect(0, 0, s, s);

  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const cellX = x % 8;
      const cellY = y % 8;
      const checker = ((x >> 3) + (y >> 3)) & 1;
      const weave = checker
        ? Math.sin((cellX / 8) * Math.PI) * 0.24
        : Math.sin((cellY / 8) * Math.PI) * 0.24;
      const fuzz = (rand() - 0.5) * 0.11;
      const h = clamp01(0.45 + weave + fuzz);
      hField[idx] = h;
      rField[idx] = clamp01(0.88 + fuzz * 0.45 - weave * 0.1);

      const shade = 0.86 + h * 0.26;
      const p = idx * 4;
      d[p] = Math.min(255, Math.round(205 * shade));
      d[p + 1] = Math.min(255, Math.round(116 * shade));
      d[p + 2] = Math.min(255, Math.round(74 * shade));
      d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle quilt patches & stitched seams
  ctx.strokeStyle = 'rgba(82,32,14,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, s - 8, s - 8);
  ctx.beginPath();
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s, s / 2);
  ctx.stroke();

  // Golden cream craft thread cross-stitching
  ctx.strokeStyle = '#F7DFB0';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(12, s / 2 - 12);
  ctx.lineTo(s - 12, s / 2 - 12);
  ctx.moveTo(12, s / 2 + 12);
  ctx.lineTo(s - 12, s / 2 + 12);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let x = 22; x < s - 16; x += 32) {
    ctx.strokeStyle = '#FFE7BD';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, 22 - 6);
    ctx.lineTo(x + 6, 22 + 6);
    ctx.moveTo(x + 6, 22 - 6);
    ctx.lineTo(x - 6, 22 + 6);
    ctx.stroke();
    stampDiscField(hField, s, x, 22, 6, 0.25, 1.3);
  }

  return {
    map: finalizeTexture(c, 1, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.0), 1, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 1, 1, false),
  };
}

function buildCeramicSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(404);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#E8EFF6');
  g.addColorStop(0.5, '#D5E0EC');
  g.addColorStop(1, '#CBD8E6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const gx = Math.min(x % 256, 255 - (x % 256));
      const gy = Math.min(y % 256, 255 - (y % 256));
      const seam = Math.min(gx, gy);
      const isGroove = seam < 4;
      const bevel = seam < 12 ? 0.35 + (seam / 12) * 0.3 : 0.65;
      const micro = (rand() - 0.5) * 0.012;
      hField[idx] = clamp01((isGroove ? 0.16 : bevel) + micro);
      rField[idx] = clamp01(isGroove ? 0.68 : 0.18 + Math.abs(micro) * 2);
    }
  }

  // Tile grooves
  ctx.strokeStyle = '#92A8BE';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, s - 6, s - 6);
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(s, 256);
  ctx.moveTo(256, 0);
  ctx.lineTo(256, s);
  ctx.stroke();

  // Crisp bevel highlights
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.strokeRect(265, 9, 238, 238);
  ctx.strokeRect(9, 265, 238, 238);
  ctx.strokeRect(265, 265, 238, 238);

  // Recessed micro-ventilation louvers
  const vents = [
    [28, 26], [392, 26], [28, 468], [392, 468],
  ];
  for (const [vx, vy] of vents) {
    ctx.fillStyle = '#24384E';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(vx, vy + i * 7, 88, 4);
      for (let py = vy + i * 7; py < vy + i * 7 + 4; py++) {
        for (let px = vx; px < vx + 88; px++) {
          hField[py * s + px] = 0.08;
          rField[py * s + px] = 0.78;
        }
      }
    }
  }

  // Luminous cyan recessed circuit seam
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, 253, s, 6);
  emCtx.fillStyle = '#0EA5E9';
  emCtx.fillRect(0, 254, s, 4);

  // Corner ceramic hex bolts
  for (const [bx, by] of [[24, 240], [232, 24], [280, 240], [488, 24], [24, 488], [232, 280], [280, 488], [488, 280]]) {
    drawCircle(ctx, bx, by, 5, '#6C849E', '#3A4E64', 1);
    drawCircle(ctx, bx - 1, by - 1, 1.8, '#DCE8F5');
    stampDiscField(hField, s, bx, by, 6, 0.16, 1.3);
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.2), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
    emissiveMap: finalizeTexture(emC, 2, 2, true),
  };
}

function buildFoundrySet() {
  const s = TEX_SIZE;
  const rand = mulberry32(505);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#24303F';
  ctx.fillRect(0, 0, s, s);

  // Recessed outer steel gutter + inner plate
  ctx.fillStyle = '#303F52';
  ctx.fillRect(14, 14, s - 28, s - 28);
  ctx.fillStyle = '#283647';
  ctx.fillRect(36, 36, s - 72, s - 72);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const border = Math.min(x, y, s - 1 - x, s - 1 - y);
      const tread = ((x + y) % 32 < 6 || (x - y + s) % 32 < 6) && border > 44 && border < 200;
      const seam = border < 10 ? 0.14 : border < 16 ? 0.56 : 0.48;
      const grit = (rand() - 0.5) * 0.03;
      hField[idx] = clamp01(seam + (tread ? 0.18 : 0) + grit);
      rField[idx] = clamp01(border < 12 ? 0.85 : tread ? 0.34 : 0.52 + grit);
    }
  }

  // Subtle industrial diamond tread pattern
  ctx.fillStyle = 'rgba(130,164,198,0.14)';
  for (let y = 56; y < s - 56; y += 32) {
    for (let x = 56; x < s - 56; x += 32) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 32) % 2 === 0 ? 0.785 : -0.785);
      ctx.fillRect(-10, -2.5, 20, 5);
      ctx.restore();
    }
  }

  // Center cooling grate slats
  ctx.fillStyle = '#18212C';
  ctx.fillRect(88, 224, s - 176, 64);
  for (let x = 98; x < s - 98; x += 28) {
    ctx.fillStyle = '#3E5168';
    ctx.fillRect(x, 228, 18, 56);
    for (let py = 228; py < 284; py++) {
      for (let px = x; px < x + 18; px++) {
        hField[py * s + px] = 0.68;
        rField[py * s + px] = 0.35;
      }
    }
  }

  // Glowing cyan conduit trim
  ctx.strokeStyle = 'rgba(56,189,248,0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, s - 60, s - 60);
  emCtx.strokeStyle = '#0EA5E9';
  emCtx.lineWidth = 3;
  emCtx.strokeRect(30, 30, s - 60, s - 60);

  // Corner steel bolts
  for (const [bx, by] of [[20, 20], [s - 20, 20], [20, s - 20], [s - 20, s - 20], [s / 2, 20], [s / 2, s - 20]]) {
    drawCircle(ctx, bx, by, 7, '#4B5E75', '#151D26', 1.4);
    drawCircle(ctx, bx - 1.5, by - 1.5, 2.2, '#9CB2C9');
    stampDiscField(hField, s, bx, by, 8, 0.28, 1.3);
    stampDiscField(rField, s, bx, by, 7, -0.2, 1.2);
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.8), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
    emissiveMap: finalizeTexture(emC, 2, 2, true),
  };
}

function buildHazardSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(606);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  ctx.fillStyle = '#1D242E';
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#E6A83A';
  for (let i = -s; i < s * 2; i += 96) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 48, 0);
    ctx.lineTo(i + 48 - s, s);
    ctx.lineTo(i - s, s);
    ctx.closePath();
    ctx.fill();
  }

  // Edge scuffing & bolted top/bottom steel rails
  ctx.fillStyle = 'rgba(20,24,30,0.45)';
  ctx.fillRect(0, 0, s, 28);
  ctx.fillRect(0, s - 28, s, 28);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,190,0.08)' : 'rgba(15,18,24,0.16)';
    ctx.fillRect(rand() * s, rand() * s, 6 + rand() * 18, 2 + rand() * 4);
  }

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const stripe = ((x + y) % 96) < 48;
      const rail = y < 28 || y > s - 28;
      const noise = (rand() - 0.5) * 0.04;
      hField[idx] = clamp01((rail ? 0.64 : stripe ? 0.58 : 0.36) + noise);
      rField[idx] = clamp01((rail ? 0.42 : stripe ? 0.38 : 0.68) + noise);
    }
  }

  for (let x = 32; x < s; x += 96) {
    drawCircle(ctx, x, 14, 5, '#4A5868', '#11161C', 1);
    drawCircle(ctx, x, s - 14, 5, '#4A5868', '#11161C', 1);
    stampDiscField(hField, s, x, 14, 6, 0.2, 1.3);
    stampDiscField(hField, s, x, s - 14, 6, 0.2, 1.3);
  }

  return {
    map: finalizeTexture(c, 2, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.4), 2, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 1, false),
  };
}

function buildCoreSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(707);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  // Left half: warm brass clockwork. Right half: cobalt ceramic foundry.
  ctx.fillStyle = '#362A20';
  ctx.fillRect(0, 0, s / 2, s);
  ctx.fillStyle = '#1E2D3E';
  ctx.fillRect(s / 2, 0, s / 2, s);

  // Left ornamental brass inlay
  ctx.strokeStyle = 'rgba(224,159,62,0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, s / 2 - 44, s - 40);
  drawCircle(ctx, s * 0.25, s * 0.5, 68, null, 'rgba(224,159,62,0.45)', 5);
  drawCircle(ctx, s * 0.25, s * 0.5, 42, null, 'rgba(245,196,105,0.35)', 2);

  // Right circuit ceramic inlay
  ctx.strokeStyle = 'rgba(103,211,255,0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(s / 2 + 24, 20, s / 2 - 44, s - 40);
  ctx.strokeStyle = 'rgba(14,165,233,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s / 2 + 24, 160);
  ctx.lineTo(s / 2 + 120, 160);
  ctx.lineTo(s / 2 + 160, 210);
  ctx.lineTo(s - 20, 210);
  ctx.moveTo(s / 2 + 24, 360);
  ctx.lineTo(s / 2 + 120, 360);
  ctx.lineTo(s / 2 + 160, 310);
  ctx.lineTo(s - 20, 310);
  ctx.stroke();

  // Center rift seam flanked by glowing amber & cyan energy conduits
  ctx.fillStyle = '#0E1218';
  ctx.fillRect(s / 2 - 14, 0, 28, s);
  ctx.fillStyle = '#F5C469';
  ctx.fillRect(s / 2 - 10, 0, 6, s);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(s / 2 + 4, 0, 6, s);

  emCtx.fillStyle = '#E09F3E';
  emCtx.fillRect(s / 2 - 10, 0, 6, s);
  emCtx.fillStyle = '#0EA5E9';
  emCtx.fillRect(s / 2 + 4, 0, 6, s);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const distCenter = Math.abs(x - s / 2);
      const border = Math.min(y, s - 1 - y);
      const n = (rand() - 0.5) * 0.03;
      const groove = distCenter < 14 || border < 10;
      hField[idx] = clamp01((groove ? 0.16 : x < s / 2 ? 0.58 : 0.54) + n);
      rField[idx] = clamp01((groove ? 0.7 : x < s / 2 ? 0.36 : 0.28) + n);
    }
  }

  return {
    map: finalizeTexture(c, 3, 3, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.5), 3, 3, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 3, 3, false),
    emissiveMap: finalizeTexture(emC, 3, 3, true),
  };
}

function buildMossSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(808);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.42);
  rField.fill(0.84);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#24463C';
  ctx.fillRect(0, 0, s, s);

  // Overlapping organic moss cushions & stone specks
  const palette = ['#265745', '#2F6C54', '#388567', '#48A07B', '#1E4337', '#58B68B'];
  for (let i = 0; i < 220; i++) {
    const cx = rand() * s;
    const cy = rand() * s;
    const r = 14 + rand() * 38;
    const col = palette[Math.floor(rand() * palette.length)];
    for (const ox of [-s, 0, s]) {
      for (const oy of [-s, 0, s]) {
        if (cx + ox + r < 0 || cx + ox - r > s || cy + oy + r < 0 || cy + oy - r > s) continue;
        drawCircle(ctx, cx + ox, cy + oy, r, col);
      }
    }
    stampDiscField(hField, s, cx, cy, r * 0.9, 0.08 + rand() * 0.06, 1.5);
  }

  // Flagstone peeks & glowing bioluminescent dew spores
  for (let i = 0; i < 28; i++) {
    const sx = rand() * s;
    const sy = rand() * s;
    const sr = 6 + rand() * 14;
    drawCircle(ctx, sx, sy, sr, '#435252', '#263434', 1.5);
    stampDiscField(hField, s, sx, sy, sr, -0.1, 1.2);
    stampDiscField(rField, s, sx, sy, sr, -0.25, 1.2);
  }
  for (let i = 0; i < 42; i++) {
    const fx = rand() * s;
    const fy = rand() * s;
    drawCircle(ctx, fx, fy, 3.2, '#7FF5C9');
    drawCircle(emCtx, fx, fy, 3.5, '#34D399');
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.5), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
    emissiveMap: finalizeTexture(emC, 2, 2, true),
  };
}

function buildPhantomSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(909);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.42);
  rField.fill(0.24);

  emCtx.fillStyle = '#07221D';
  emCtx.fillRect(0, 0, s, s);

  const g = ctx.createRadialGradient(s / 2, s / 2, 30, s / 2, s / 2, s * 0.72);
  g.addColorStop(0, '#5BF2C2');
  g.addColorStop(0.55, '#29B28B');
  g.addColorStop(1, '#125445');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Ethereal filigree vine lattice
  for (let i = 0; i < 10; i++) {
    const yBase = (i / 10) * s + 24;
    ctx.strokeStyle = 'rgba(210,255,240,0.68)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    ctx.bezierCurveTo(s * 0.3, yBase + Math.sin(i * 1.4) * 32, s * 0.7, yBase - Math.cos(i) * 32, s, yBase);
    ctx.stroke();

    emCtx.strokeStyle = '#6CFAD0';
    emCtx.lineWidth = 3.5;
    emCtx.beginPath();
    emCtx.moveTo(0, yBase);
    emCtx.bezierCurveTo(s * 0.3, yBase + Math.sin(i * 1.4) * 32, s * 0.7, yBase - Math.cos(i) * 32, s, yBase);
    emCtx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    const px = rand() * s;
    const py = rand() * s;
    drawCircle(ctx, px, py, 5 + rand() * 8, 'rgba(220,255,244,0.62)');
    drawCircle(emCtx, px, py, 4 + rand() * 6, '#90FFE0');
    stampDiscField(hField, s, px, py, 10, 0.25, 1.4);
  }

  ctx.strokeStyle = 'rgba(215,255,244,0.85)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, s - 20, s - 20);
  emCtx.strokeStyle = '#A0FFE6';
  emCtx.lineWidth = 6;
  emCtx.strokeRect(10, 10, s - 20, s - 20);

  return {
    map: finalizeTexture(c, 1, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.0), 1, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 1, 1, false),
    emissiveMap: finalizeTexture(emC, 1, 1, true),
  };
}

function buildAstralSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(1010);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.56);
  rField.fill(0.2);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#1B2844');
  g.addColorStop(0.5, '#223659');
  g.addColorStop(1, '#162038');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Swirling cosmic gold & starlight marble veins
  for (let v = 0; v < 14; v++) {
    const isGold = v % 3 === 0;
    ctx.strokeStyle = isGold ? 'rgba(232,198,109,0.34)' : 'rgba(124,198,255,0.28)';
    ctx.lineWidth = isGold ? 2.5 : 4.2;
    const sy = rand() * s;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.bezierCurveTo(s * 0.28, sy + (rand() - 0.5) * 180, s * 0.72, sy + (rand() - 0.5) * 180, s, sy);
    ctx.stroke();
  }

  // Geometric inlaid astrolabe rings
  drawCircle(ctx, s / 2, s / 2, 180, null, 'rgba(124,198,255,0.45)', 3);
  drawCircle(ctx, s / 2, s / 2, 130, null, 'rgba(232,198,109,0.42)', 2.5);
  drawCircle(emCtx, s / 2, s / 2, 180, null, '#4CA8FF', 2.2);
  drawCircle(emCtx, s / 2, s / 2, 130, null, '#E8C66D', 1.8);

  // Crisp micro star flecks
  for (let i = 0; i < 85; i++) {
    const sx = rand() * s;
    const sy = rand() * s;
    const sr = rand() < 0.15 ? 2.8 : 1.3;
    const col = rand() < 0.35 ? '#FFE5A0' : '#A9DCFF';
    drawCircle(ctx, sx, sy, sr, col);
    drawCircle(emCtx, sx, sy, sr * 0.9, col);
  }

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const border = Math.min(x, y, s - 1 - x, s - 1 - y);
      const dist = Math.hypot(x - s / 2, y - s / 2);
      const groove = border < 8 || Math.abs(dist - 180) < 2.2 || Math.abs(dist - 130) < 2;
      hField[idx] = clamp01((groove ? 0.28 : 0.6) + (rand() - 0.5) * 0.015);
      rField[idx] = clamp01(groove ? 0.42 : 0.14 + Math.sin(x * 0.03 + y * 0.025) * 0.04);
    }
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.0), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
    emissiveMap: finalizeTexture(emC, 2, 2, true),
  };
}

function buildGlassSet() {
  const s = TEX_SIZE;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.55);
  rField.fill(0.08);

  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#9CE4FC');
  g.addColorStop(0.5, '#64C2EB');
  g.addColorStop(1, '#84D9F8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, s - 8, s - 8);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.lineTo(s * 0.35, 0);
  ctx.moveTo(s * 0.2, s);
  ctx.lineTo(s, s * 0.2);
  ctx.stroke();

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const border = Math.min(x, y, s - 1 - x, s - 1 - y);
      if (border < 10) {
        hField[y * s + x] = 0.72;
        rField[y * s + x] = 0.26;
      }
    }
  }

  return {
    map: finalizeTexture(c, 1, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 1.5), 1, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 1, 1, false),
  };
}

function buildBreakableSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(1212);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const emC = makeCanvas(s, s);
  const emCtx = emC.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);
  hField.fill(0.62);
  rField.fill(0.56);

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#9D6229';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#BA7A36';
  ctx.fillRect(18, 18, s - 36, s - 36);

  // Diagonal X brace
  ctx.strokeStyle = '#6B3E16';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(s - 20, s - 20);
  ctx.moveTo(s - 20, 20);
  ctx.lineTo(20, s - 20);
  ctx.stroke();

  // Glowing golden-orange stress fracture cracks
  const cracks = [
    [[256, 256], [190, 180], [140, 110], [82, 42]],
    [[256, 256], [330, 198], [412, 150], [478, 92]],
    [[256, 256], [240, 344], [210, 420], [176, 488]],
    [[256, 256], [344, 320], [420, 386], [468, 468]],
    [[190, 180], [108, 224], [32, 240]],
    [[330, 198], [392, 256], [472, 268]],
  ];
  for (const pts of cracks) {
    ctx.strokeStyle = '#FFCF70';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    emCtx.strokeStyle = '#FF9C3B';
    emCtx.lineWidth = 8;
    emCtx.lineJoin = 'round';
    emCtx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? emCtx.moveTo(x, y) : emCtx.lineTo(x, y)));
    emCtx.stroke();

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      for (let t = 0; t <= 1; t += 0.04) {
        stampDiscField(hField, s, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 9, -0.45, 1.1);
      }
    }
  }

  for (let i = 0; i < 600; i++) {
    const idx = Math.floor(rand() * s * s);
    hField[idx] = clamp01(hField[idx] + (rand() - 0.5) * 0.08);
  }

  return {
    map: finalizeTexture(c, 1, 1, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.8), 1, 1, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 1, 1, false),
    emissiveMap: finalizeTexture(emC, 1, 1, true),
  };
}

function buildLaserSet() {
  const s = TEX_SIZE;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#FF8066');
  g.addColorStop(0.5, '#FF3B24');
  g.addColorStop(1, '#FF8066');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(255,240,220,0.42)' : 'rgba(180,20,10,0.28)';
    ctx.fillRect(0, y, s, 6);
  }
  return {
    map: finalizeTexture(c, 1, 2, true),
  };
}

function buildHoloSet() {
  const s = TEX_SIZE;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(18,52,82,0.72)';
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(103,211,255,0.68)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= s; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  for (let y = 0; y < s; y += 8) {
    ctx.fillStyle = 'rgba(160,235,255,0.14)';
    ctx.fillRect(0, y, s, 2);
  }
  ctx.strokeStyle = '#E8C66D';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, s - 20, s - 20);
  return {
    map: finalizeTexture(c, 1, 1, true),
  };
}

function buildDefaultSet() {
  const s = TEX_SIZE;
  const rand = mulberry32(1515);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hField = new Float32Array(s * s);
  const rField = new Float32Array(s * s);

  ctx.fillStyle = '#566678';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#3A4756';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, s - 8, s - 8);
  ctx.strokeStyle = 'rgba(195,212,230,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, s - 28, s - 28);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = y * s + x;
      const border = Math.min(x, y, s - 1 - x, s - 1 - y);
      const grit = (rand() - 0.5) * 0.04;
      hField[idx] = clamp01((border < 10 ? 0.25 : 0.54) + grit);
      rField[idx] = clamp01(0.62 + grit);
    }
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: finalizeTexture(buildNormalCanvasFromHeight(hField, s, 2.0), 2, 2, false),
    roughnessMap: finalizeTexture(buildGrayCanvas(rField, s), 2, 2, false),
  };
}

const ALIASES = {
  foundryFloor: 'foundry',
  coreArena: 'core',
};

const BUILDERS = {
  oak: buildOakSet,
  brass: buildBrassSet,
  felt: buildFeltSet,
  ceramic: buildCeramicSet,
  foundry: buildFoundrySet,
  hazard: buildHazardSet,
  core: buildCoreSet,
  moss: buildMossSet,
  phantom: buildPhantomSet,
  astral: buildAstralSet,
  glass: buildGlassSet,
  laser: buildLaserSet,
  breakable: buildBreakableSet,
  holo: buildHoloSet,
  default: buildDefaultSet,
};

export function createTextureLibrary() {
  const pbrCache = new Map();

  const getPBRSet = (key) => {
    const canonical = ALIASES[key] || key;
    if (!pbrCache.has(canonical)) {
      const fn = BUILDERS[canonical] || BUILDERS.default;
      pbrCache.set(canonical, fn());
    }
    return pbrCache.get(canonical);
  };

  return {
    get(key) {
      return getPBRSet(key).map;
    },
    getPBRSet(key) {
      return getPBRSet(key);
    },
    createMaterial(type, customColor = null) {
      switch (type) {
        case 'oak': {
          const t = getPBRSet('oak');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.85, 0.85),
            roughnessMap: t.roughnessMap,
            roughness: 0.9,
            metalness: 0.08,
            color: customColor || '#ffffff',
          });
        }
        case 'brass': {
          const t = getPBRSet('brass');
          return new THREE.MeshPhysicalMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: t.roughnessMap,
            roughness: 0.36,
            metalness: 0.84,
            clearcoat: 0.82,
            clearcoatRoughness: 0.16,
            color: customColor || '#ffffff',
          });
        }
        case 'felt': {
          const t = getPBRSet('felt');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.9, 0.9),
            roughnessMap: t.roughnessMap,
            roughness: 0.95,
            metalness: 0.02,
            color: customColor || '#ffffff',
          });
        }
        case 'ceramic': {
          const t = getPBRSet('ceramic');
          return new THREE.MeshPhysicalMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.7, 0.7),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#0EA5E9'),
            emissiveIntensity: 0.65,
            roughness: 0.32,
            metalness: 0.24,
            clearcoat: 0.82,
            clearcoatRoughness: 0.16,
            color: customColor || '#ffffff',
          });
        }
        case 'foundry':
        case 'foundryFloor': {
          const t = getPBRSet('foundry');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.9, 0.9),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#0EA5E9'),
            emissiveIntensity: 0.7,
            roughness: 0.75,
            metalness: 0.56,
            color: customColor || '#ffffff',
          });
        }
        case 'hazard': {
          const t = getPBRSet('hazard');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.85, 0.85),
            roughnessMap: t.roughnessMap,
            roughness: 0.82,
            metalness: 0.38,
            color: customColor || '#ffffff',
          });
        }
        case 'core':
        case 'coreArena': {
          const t = getPBRSet('core');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.8, 0.8),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#FFFFFF'),
            emissiveIntensity: 0.92,
            roughness: 0.68,
            metalness: 0.48,
            color: customColor || '#ffffff',
          });
        }
        case 'moss': {
          const t = getPBRSet('moss');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#34B48C'),
            emissiveIntensity: 0.55,
            roughness: 0.94,
            metalness: 0.04,
            color: customColor || '#ffffff',
          });
        }
        case 'phantom': {
          const t = getPBRSet('phantom');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.65, 0.65),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#4CE0B3'),
            emissiveIntensity: 1.38,
            transparent: true,
            opacity: 0.78,
            roughness: 0.25,
            metalness: 0.15,
            color: customColor || '#ffffff',
          });
        }
        case 'astral': {
          const t = getPBRSet('astral');
          return new THREE.MeshPhysicalMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#7CC6FF'),
            emissiveIntensity: 0.72,
            roughness: 0.34,
            metalness: 0.42,
            clearcoat: 0.82,
            clearcoatRoughness: 0.16,
            color: customColor || '#ffffff',
          });
        }
        case 'glass': {
          const t = getPBRSet('glass');
          return new THREE.MeshPhysicalMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.45, 0.45),
            roughnessMap: t.roughnessMap,
            color: customColor || '#7BD8F8',
            transparent: true,
            opacity: 0.44,
            roughness: 0.12,
            metalness: 0.18,
            clearcoat: 0.82,
            clearcoatRoughness: 0.16,
            reflectivity: 0.9,
          });
        }
        case 'laser': {
          const t = getPBRSet('laser');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            color: customColor || '#FF6652',
            emissive: new THREE.Color(customColor || '#FF3B24'),
            emissiveIntensity: 1.85,
            transparent: true,
            opacity: 0.78,
            roughness: 0.18,
            metalness: 0.0,
            side: THREE.DoubleSide,
          });
        }
        case 'breakable': {
          const t = getPBRSet('breakable');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughnessMap: t.roughnessMap,
            emissiveMap: t.emissiveMap,
            emissive: new THREE.Color('#FF9F3E'),
            emissiveIntensity: 0.92,
            roughness: 0.65,
            metalness: 0.22,
            color: customColor || '#ffffff',
          });
        }
        case 'holo': {
          const t = getPBRSet('holo');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            color: customColor || '#67D3FF',
            emissive: new THREE.Color(customColor || '#38BDF8'),
            emissiveIntensity: 1.55,
            transparent: true,
            opacity: 0.66,
            roughness: 0.2,
            metalness: 0.1,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
        }
        default: {
          const t = getPBRSet('default');
          return new THREE.MeshStandardMaterial({
            map: t.map,
            normalMap: t.normalMap,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: t.roughnessMap,
            color: customColor || '#6D8096',
            roughness: 0.78,
            metalness: 0.2,
          });
        }
      }
    },
    dispose() {
      for (const set of pbrCache.values()) {
        if (set.map) set.map.dispose();
        if (set.normalMap) set.normalMap.dispose();
        if (set.roughnessMap) set.roughnessMap.dispose();
        if (set.emissiveMap) set.emissiveMap.dispose();
      }
      pbrCache.clear();
    },
  };
}

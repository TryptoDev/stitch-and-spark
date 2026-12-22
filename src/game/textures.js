import * as THREE from 'three';

function makeCanvas(w = 256, h = 256) {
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
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureLibrary() {
  const cache = new Map();

  const oak = () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6B442A';
    ctx.fillRect(0, 0, 256, 256);
    // Planks
    for (let p = 0; p < 4; p++) {
      const y = p * 64;
      ctx.fillStyle = p % 2 === 0 ? '#744B2F' : '#653F26';
      ctx.fillRect(0, y, 256, 62);
      ctx.fillStyle = '#3B2214';
      ctx.fillRect(0, y + 62, 256, 2);
      // Wood grain streaks
      for (let g = 0; g < 18; g++) {
        ctx.strokeStyle = g % 3 === 0 ? 'rgba(42,24,12,0.28)' : 'rgba(155,108,68,0.18)';
        ctx.lineWidth = 1 + (g % 2);
        ctx.beginPath();
        const gy = y + 4 + g * 3.2;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(85, gy + Math.sin(g + p) * 3, 170, gy - Math.cos(g) * 3, 256, gy);
        ctx.stroke();
      }
      // Subtle nail dots
      ctx.fillStyle = '#2B1B12';
      for (const [nx, ny] of [[14, y + 12], [14, y + 50], [242, y + 12], [242, y + 50]]) {
        ctx.beginPath();
        ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return finalizeTexture(c, 2, 2);
  };

  const brass = () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#C7933E');
    grad.addColorStop(0.5, '#E4BA66');
    grad.addColorStop(1, '#9E6E27');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,240,196,0.12)' : 'rgba(80,50,15,0.12)';
      ctx.beginPath();
      const y = (i / 240) * 256;
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + Math.sin(i * 0.4) * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(72,44,12,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 236);
    for (const [rx, ry] of [[24, 24], [232, 24], [24, 232], [232, 232]]) {
      ctx.fillStyle = '#6B4916';
      ctx.beginPath();
      ctx.arc(rx, ry, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5D68E';
      ctx.beginPath();
      ctx.arc(rx - 1.5, ry - 1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTexture(c, 1, 1);
  };

  const felt = () => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#C86D44';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? 'rgba(255,220,185,0.14)' : 'rgba(92,38,18,0.14)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
    // Cross-stitch line
    ctx.strokeStyle = '#F5D39E';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();
    return finalizeTexture(c, 1, 1);
  };

  const ceramic = () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#DCE5EE';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#9DB0C4';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.strokeRect(4, 128, 248, 124);
    ctx.strokeRect(128, 4, 124, 248);
    // Subtle corner vents
    ctx.fillStyle = '#25394F';
    ctx.fillRect(16, 16, 24, 8);
    ctx.fillRect(216, 232, 24, 8);
    // Cyan seam strip
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(0, 126, 256, 4);
    return finalizeTexture(c, 2, 2);
  };

  const foundryFloor = () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#253140';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#2D3C4E';
    ctx.fillRect(8, 8, 240, 240);
    ctx.strokeStyle = '#18212C';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.strokeStyle = 'rgba(14,165,233,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 216, 216);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#3B4D63';
      ctx.fillRect(36 + i * 50, 124, 28, 8);
    }
    return finalizeTexture(c, 2, 2);
  };

  const hazard = () => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1E242D';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#E09F3E';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - 112, 128);
      ctx.lineTo(i - 128, 128);
      ctx.closePath();
      ctx.fill();
    }
    return finalizeTexture(c, 2, 1);
  };

  const coreArena = () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#222A35';
    ctx.fillRect(0, 0, 256, 256);
    // Split warm brass + cool ceramic motif
    ctx.fillStyle = '#342A23';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#213040';
    ctx.fillRect(128, 0, 128, 256);
    ctx.fillStyle = '#E09F3E';
    ctx.fillRect(124, 0, 3, 256);
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(129, 0, 3, 256);
    ctx.strokeStyle = 'rgba(240,232,216,0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 232, 232);
    return finalizeTexture(c, 3, 3);
  };

  const builders = { oak, brass, felt, ceramic, foundryFloor, hazard, coreArena };

  return {
    get(key) {
      if (!cache.has(key)) {
        const fn = builders[key] || foundryFloor;
        cache.set(key, fn());
      }
      return cache.get(key);
    },
    createMaterial(type, customColor = null) {
      switch (type) {
        case 'oak':
          return new THREE.MeshStandardMaterial({ map: this.get('oak'), roughness: 0.78, metalness: 0.08 });
        case 'brass':
          return new THREE.MeshStandardMaterial({ map: this.get('brass'), roughness: 0.34, metalness: 0.72 });
        case 'felt':
          return new THREE.MeshStandardMaterial({ map: this.get('felt'), roughness: 0.92, metalness: 0.02 });
        case 'ceramic':
          return new THREE.MeshStandardMaterial({ map: this.get('ceramic'), roughness: 0.28, metalness: 0.25 });
        case 'foundry':
          return new THREE.MeshStandardMaterial({ map: this.get('foundryFloor'), roughness: 0.45, metalness: 0.5 });
        case 'hazard':
          return new THREE.MeshStandardMaterial({ map: this.get('hazard'), roughness: 0.52, metalness: 0.35 });
        case 'core':
          return new THREE.MeshStandardMaterial({ map: this.get('coreArena'), roughness: 0.46, metalness: 0.45 });
        case 'glass':
          return new THREE.MeshStandardMaterial({
            color: customColor || '#7BD8F8',
            transparent: true,
            opacity: 0.42,
            roughness: 0.12,
            metalness: 0.3,
          });
        case 'breakable':
          return new THREE.MeshStandardMaterial({
            color: customColor || '#E09F3E',
            emissive: '#59330E',
            emissiveIntensity: 0.45,
            roughness: 0.45,
            metalness: 0.25,
          });
        case 'laser':
          return new THREE.MeshStandardMaterial({
            color: '#FF5E47',
            emissive: '#FF3B24',
            emissiveIntensity: 1.5,
            transparent: true,
            opacity: 0.72,
          });
        default:
          return new THREE.MeshStandardMaterial({
            color: customColor || '#5B6C80',
            roughness: 0.65,
            metalness: 0.18,
          });
      }
    },
    dispose() {
      for (const tex of cache.values()) tex.dispose();
      cache.clear();
    },
  };
}

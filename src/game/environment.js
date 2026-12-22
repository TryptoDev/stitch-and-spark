import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';

export function setupIBL(renderer, scene) {
  let envRT = null;
  try {
    if (!renderer || !scene) return { dispose() {} };
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = 0.85;
    }
    roomEnv.dispose?.();
    pmrem.dispose();
  } catch (err) {
    console.warn('[environment] IBL fallback (RoomEnvironment unavailable):', err?.message || err);
  }
  return {
    dispose() {
      if (envRT) {
        if (scene && scene.environment === envRT.texture) scene.environment = null;
        envRT.dispose();
        envRT = null;
      }
    },
  };
}

class DualViewportRenderPass extends Pass {
  constructor(scene) {
    super();
    this.scene = scene;
    this.camLeft = null;
    this.camRight = null;
    this.splitScreen = true;
    this.needsSwap = true;
    this.clear = true;
    this._savedViewport = new THREE.Vector4();
    this._savedScissor = new THREE.Vector4();
  }

  render(renderer, writeBuffer /*, readBuffer, deltaTime, maskActive */) {
    if (!this.camLeft) return;

    const oldAutoClear = renderer.autoClear;
    const oldScissorTest = renderer.getScissorTest();
    const oldTarget = renderer.getRenderTarget();
    renderer.autoClear = false;

    const target = this.renderToScreen ? null : writeBuffer;

    if (target) {
      const tw = Math.max(1, target.width);
      const th = Math.max(1, target.height);
      this._savedViewport.copy(target.viewport);
      this._savedScissor.copy(target.scissor);

      if (this.splitScreen && this.camRight) {
        const half = Math.max(1, Math.floor(tw / 2));
        target.scissorTest = true;

        // Left half
        target.viewport.set(0, 0, half, th);
        target.scissor.set(0, 0, half, th);
        renderer.setRenderTarget(target);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camLeft);

        // Right half
        target.viewport.set(half, 0, tw - half, th);
        target.scissor.set(half, 0, tw - half, th);
        renderer.setRenderTarget(target);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camRight);
      } else {
        target.scissorTest = false;
        target.viewport.set(0, 0, tw, th);
        target.scissor.set(0, 0, tw, th);
        renderer.setRenderTarget(target);
        renderer.setScissorTest(false);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camLeft);
      }

      // Restore full-frame viewport & scissor off so Bloom/Grade/OutputPass cover entire frame
      target.viewport.set(0, 0, tw, th);
      target.scissor.set(0, 0, tw, th);
      target.scissorTest = false;
      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
    } else {
      const size = renderer.getSize(new THREE.Vector2());
      const w = Math.max(1, size.x);
      const h = Math.max(1, size.y);
      renderer.setRenderTarget(null);
      if (this.splitScreen && this.camRight) {
        const half = Math.floor(w / 2);
        renderer.setScissorTest(true);
        renderer.setViewport(0, 0, half, h);
        renderer.setScissor(0, 0, half, h);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camLeft);

        renderer.setViewport(half, 0, w - half, h);
        renderer.setScissor(half, 0, w - half, h);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camRight);
        renderer.setScissorTest(false);
      } else {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, w, h);
        renderer.clear(true, true, true);
        renderer.render(this.scene, this.camLeft);
      }
    }

    renderer.setScissorTest(oldScissorTest);
    renderer.autoClear = oldAutoClear;
    if (this.renderToScreen) renderer.setRenderTarget(oldTarget);
  }
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.045 },
    uSaturation: { value: 1.07 },
    uWarmth: { value: new THREE.Vector3(1.015, 1.005, 0.992) },
    uVignette: { value: 0.16 },
    uSplitSeam: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uWarmth;
    uniform float uVignette;
    uniform float uSplitSeam;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Subtle warmth balance without harsh purple tint
      col *= uWarmth;

      // Gentle filmic contrast around mid-grey pivot in linear space
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

      // Slight vibrancy boost
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(vec3(0.0), mix(vec3(luma), col, uSaturation));

      // Subtle vignette across frame edges
      vec2 vc = vUv - 0.5;
      float vig = smoothstep(0.42, 0.96, length(vc * vec2(1.05, 1.12)));
      col *= mix(1.0, 1.0 - uVignette, vig);

      // Faint hairline seam attenuation when split screen is active (non-intrusive)
      if (uSplitSeam > 0.5) {
        float seam = smoothstep(0.0012, 0.0028, abs(vUv.x - 0.5));
        col *= mix(0.62, 1.0, seam);
      }

      gl_FragColor = vec4(col, texel.a);
    }
  `,
};

export class SplitScreenPostProcessor {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.quality = 'high';
    this._w = 0;
    this._h = 0;

    const size = renderer.getSize(new THREE.Vector2());
    const w = Math.max(1, Math.floor(size.x || window.innerWidth || 1280));
    const h = Math.max(1, Math.floor(size.y || window.innerHeight || 720));

    this.composer = new EffectComposer(renderer);
    this.renderPass = new DualViewportRenderPass(scene);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.42, 0.92);
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.outputPass);

    this.resize(w, h);
    this.setQuality('high');
  }

  setQuality(mode = 'high') {
    this.quality = mode === 'ultra' || mode === 'performance' ? mode : 'high';
    const dpr = window.devicePixelRatio || 1;
    if (this.quality === 'ultra') {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.bloomPass.enabled = true;
      this.bloomPass.threshold = 0.88;
      this.bloomPass.strength = 0.28;
      this.bloomPass.radius = 0.44;
      this.gradePass.enabled = true;
    } else if (this.quality === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.bloomPass.enabled = true;
      this.bloomPass.threshold = 0.92;
      this.bloomPass.strength = 0.24;
      this.bloomPass.radius = 0.42;
      this.gradePass.enabled = true;
    } else {
      this.renderer.setPixelRatio(1);
      this.bloomPass.enabled = false;
      this.gradePass.enabled = false;
    }
    if (this._w > 0 && this._h > 0) {
      this.resize(this._w, this._h);
    }
  }

  resize(w, h) {
    const rw = Math.max(1, Math.floor(w));
    const rh = Math.max(1, Math.floor(h));
    this._w = rw;
    this._h = rh;
    this.renderer.setSize(rw, rh, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(rw, rh);
  }

  render({ camLeft, camRight = null, splitScreen = true, width = 0, height = 0 }) {
    const w = Math.max(1, Math.floor(width || this._w || window.innerWidth || 1280));
    const h = Math.max(1, Math.floor(height || this._h || window.innerHeight || 720));
    if (w !== this._w || h !== this._h) {
      this.resize(w, h);
    }

    const useSplit = Boolean(splitScreen && camRight);

    if (this.quality === 'performance') {
      const oldAutoClear = this.renderer.autoClear;
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = false;
      if (useSplit) {
        const half = Math.floor(w / 2);
        this.renderer.setScissorTest(true);
        this.renderer.setViewport(0, 0, half, h);
        this.renderer.setScissor(0, 0, half, h);
        this.renderer.clear(true, true, true);
        this.renderer.render(this.scene, camLeft);

        this.renderer.setViewport(half, 0, w - half, h);
        this.renderer.setScissor(half, 0, w - half, h);
        this.renderer.clear(true, true, true);
        this.renderer.render(this.scene, camRight);
        this.renderer.setScissorTest(false);
      } else {
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
        this.renderer.clear(true, true, true);
        this.renderer.render(this.scene, camLeft);
      }
      this.renderer.autoClear = oldAutoClear;
      return;
    }

    this.renderPass.camLeft = camLeft;
    this.renderPass.camRight = camRight;
    this.renderPass.splitScreen = useSplit;
    this.gradePass.uniforms.uSplitSeam.value = useSplit ? 1.0 : 0.0;
    this.composer.render();
    this.renderer.setScissorTest(false);
  }

  dispose() {
    this.composer.renderTarget1?.dispose();
    this.composer.renderTarget2?.dispose();
    this.bloomPass?.dispose?.();
    this.gradePass?.material?.dispose?.();
    this.outputPass?.dispose?.();
  }
}

function makeSoftParticleTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeToothedGearMesh(outerR, innerR, thickness, teeth, mat) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const toothTip = outerR * 1.12;
  const toothRoot = outerR;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.58;
    const a4 = a0 + step * 0.7;
    if (i === 0) shape.moveTo(Math.cos(a0) * toothRoot, Math.sin(a0) * toothRoot);
    else shape.lineTo(Math.cos(a0) * toothRoot, Math.sin(a0) * toothRoot);
    shape.lineTo(Math.cos(a1) * toothRoot, Math.sin(a1) * toothRoot);
    shape.lineTo(Math.cos(a2) * toothTip, Math.sin(a2) * toothTip);
    shape.lineTo(Math.cos(a3) * toothTip, Math.sin(a3) * toothTip);
    shape.lineTo(Math.cos(a4) * toothRoot, Math.sin(a4) * toothRoot);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.18, thickness * 0.16),
    bevelSize: Math.min(0.14, outerR * 0.025),
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  const group = new THREE.Group();
  const ring = new THREE.Mesh(geo, mat);
  group.add(ring);

  // Add inner structural spokes
  const spokeCount = teeth >= 16 ? 6 : 4;
  for (let s = 0; s < spokeCount; s++) {
    const a = (s / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(innerR * 2.02, Math.max(0.45, outerR * 0.09), thickness * 0.78),
      mat
    );
    spoke.rotation.z = a;
    group.add(spoke);
  }
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR * 0.34, innerR * 0.34, thickness * 1.15, 16),
    mat
  );
  hub.rotation.x = Math.PI / 2;
  group.add(hub);
  return group;
}

const BIOME_CONFIGS = {
  clockwork: {
    bg: '#1A130D',
    fogColor: '#24180F',
    fogDensity: 0.0085,
    topColor: '#1E1512',
    midColor: '#5B3920',
    horizonColor: '#E3A456',
    groundColor: '#1C120B',
    sunColor: '#FFE0A3',
    accentColor: '#F5B959',
    sunDir: new THREE.Vector3(-0.35, 0.42, -0.84),
    dualMode: 0.0,
    starAlpha: 0.18,
    hemiSky: '#FFD9A8',
    hemiGround: '#3E2616',
    hemiIntensity: 1.05,
    keyColor: '#FFDFAA',
    keyIntensity: 2.05,
    keyPos: new THREE.Vector3(-24, 34, 22),
    rimColor: '#98BCE8',
    rimIntensity: 0.65,
    moteColorA: '#F5C469',
    moteColorB: '#FFE8B8',
    moteSize: 0.42,
    moteDriftY: 0.38,
    beaconColor: '#F5C469',
  },
  foundry: {
    bg: '#0E1926',
    fogColor: '#142638',
    fogDensity: 0.008,
    topColor: '#0A1728',
    midColor: '#1A3A5A',
    horizonColor: '#5AC4F0',
    groundColor: '#0B1622',
    sunColor: '#BFEAFF',
    accentColor: '#0EA5E9',
    sunDir: new THREE.Vector3(0.45, 0.36, -0.82),
    dualMode: 0.0,
    starAlpha: 0.35,
    hemiSky: '#90D8FF',
    hemiGround: '#1B2D40',
    hemiIntensity: 1.1,
    keyColor: '#E2F5FF',
    keyIntensity: 1.95,
    keyPos: new THREE.Vector3(26, 36, 18),
    rimColor: '#38BDF8',
    rimIntensity: 0.9,
    moteColorA: '#67D3FF',
    moteColorB: '#FFB36B',
    moteSize: 0.38,
    moteDriftY: 0.55,
    beaconColor: '#38BDF8',
  },
  verdant: {
    bg: '#0D211E',
    fogColor: '#15342E',
    fogDensity: 0.0085,
    topColor: '#0B2424',
    midColor: '#1F5C4E',
    horizonColor: '#8AE3B8',
    groundColor: '#0B1D19',
    sunColor: '#E2FFDE',
    accentColor: '#4CE0B3',
    sunDir: new THREE.Vector3(-0.22, 0.52, -0.82),
    dualMode: 0.0,
    starAlpha: 0.14,
    hemiSky: '#9EF5D4',
    hemiGround: '#19382F',
    hemiIntensity: 1.18,
    keyColor: '#F3FFE8',
    keyIntensity: 1.9,
    keyPos: new THREE.Vector3(-18, 38, 16),
    rimColor: '#4CE0B3',
    rimIntensity: 0.72,
    moteColorA: '#6CFAD0',
    moteColorB: '#FFE48C',
    moteSize: 0.44,
    moteDriftY: 0.28,
    beaconColor: '#4CE0B3',
  },
  astral: {
    bg: '#0D1326',
    fogColor: '#141D36',
    fogDensity: 0.0072,
    topColor: '#090F24',
    midColor: '#1D2C56',
    horizonColor: '#7CC6FF',
    groundColor: '#0B1020',
    sunColor: '#DCEEFF',
    accentColor: '#E8C66D',
    sunDir: new THREE.Vector3(0.2, 0.48, -0.85),
    dualMode: 0.0,
    starAlpha: 0.92,
    hemiSky: '#A8D2FF',
    hemiGround: '#1C223B',
    hemiIntensity: 1.0,
    keyColor: '#E6F0FF',
    keyIntensity: 1.8,
    keyPos: new THREE.Vector3(18, 34, 24),
    rimColor: '#F0C878',
    rimIntensity: 0.78,
    moteColorA: '#9AD8FF',
    moteColorB: '#F5D68E',
    moteSize: 0.4,
    moteDriftY: 0.22,
    beaconColor: '#7CC6FF',
  },
  core: {
    bg: '#11161F',
    fogColor: '#181E2B',
    fogDensity: 0.0075,
    topColor: '#0F1522',
    midColor: '#2B2F3E',
    horizonColor: '#C5B095',
    groundColor: '#0E121A',
    sunColor: '#FFF0D6',
    accentColor: '#67D3FF',
    sunDir: new THREE.Vector3(0.0, 0.28, -0.96),
    dualMode: 1.0,
    starAlpha: 0.65,
    hemiSky: '#F0E2CB',
    hemiGround: '#203248',
    hemiIntensity: 1.12,
    keyColor: '#FFE5B4',
    keyIntensity: 1.9,
    keyPos: new THREE.Vector3(-24, 30, 18),
    rimColor: '#5CC9FF',
    rimIntensity: 1.15,
    moteColorA: '#F5C469',
    moteColorB: '#67D3FF',
    moteSize: 0.44,
    moteDriftY: 0.48,
    beaconColor: '#E8C66D',
  },
};

function createSkyDome(cfg) {
  const geo = new THREE.SphereGeometry(185, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(cfg.topColor) },
      uMidColor: { value: new THREE.Color(cfg.midColor) },
      uHorizonColor: { value: new THREE.Color(cfg.horizonColor) },
      uGroundColor: { value: new THREE.Color(cfg.groundColor) },
      uSunDir: { value: cfg.sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uAccentColor: { value: new THREE.Color(cfg.accentColor) },
      uDualMode: { value: cfg.dualMode },
      uStarAlpha: { value: cfg.starAlpha },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAccentColor;
      uniform float uDualMode;
      uniform float uStarAlpha;
      varying vec3 vWorldDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;

        // Atmospheric gradient from ground -> horizon -> mid -> zenith
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, max(0.0, y)));
        col = mix(col, uTopColor, smoothstep(0.28, 0.88, max(0.0, y)));
        col = mix(uGroundColor, col, smoothstep(-0.28, 0.04, y));

        // Dual-reality split atmosphere for Core biome (amber left, cyan right)
        if (uDualMode > 0.5) {
          float side = smoothstep(-0.45, 0.45, dir.x);
          vec3 warm = vec3(0.86, 0.52, 0.20);
          vec3 cool = vec3(0.10, 0.56, 0.88);
          float hBand = exp(-abs(y - 0.06) * 4.2);
          col = mix(col, mix(warm, cool, side), hBand * 0.62);
          // Swirling seam glow ahead (-Z)
          float seam = exp(-abs(dir.x) * 9.0) * smoothstep(0.0, -0.5, dir.z);
          float swirl = 0.5 + 0.5 * sin(dir.y * 18.0 - uTime * 1.4 + noise(dir * 6.0 + uTime * 0.2) * 4.0);
          col += mix(vec3(0.95, 0.68, 0.28), vec3(0.25, 0.78, 1.0), swirl) * seam * 0.55;
        }

        // Subtle volumetric cloud / rift wisps
        vec3 p = dir * vec3(2.8, 5.2, 2.8) + vec3(uTime * 0.015, 0.0, uTime * 0.01);
        float c1 = noise(p);
        float c2 = noise(p * 2.1 - vec3(uTime * 0.025, 0.0, 0.0));
        float cloud = smoothstep(0.46, 0.82, c1 * 0.65 + c2 * 0.35) * smoothstep(-0.08, 0.22, y) * smoothstep(0.96, 0.32, y);
        col += mix(uHorizonColor, uAccentColor, 0.35) * cloud * 0.26;

        // Solar / Nebula glow
        float sunAmt = max(0.0, dot(dir, uSunDir));
        col += uSunColor * pow(sunAmt, 12.0) * 0.32;
        col += uSunColor * pow(sunAmt, 160.0) * 1.15;

        // Upper dome starfield
        if (uStarAlpha > 0.01 && y > 0.05) {
          vec3 sp = floor(dir * 190.0);
          float st = hash3(sp);
          if (st > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + st * 900.0);
            col += vec3(0.9, 0.95, 1.0) * twinkle * uStarAlpha * smoothstep(0.05, 0.35, y) * 1.15;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, mat };
}

function createVortexDiscShader() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x);
        float spiral1 = sin(a * 5.0 - r * 12.0 + uTime * 2.2) * 0.5 + 0.5;
        float spiral2 = sin(a * 3.0 + r * 9.0 - uTime * 1.6) * 0.5 + 0.5;
        vec3 amber = vec3(0.98, 0.68, 0.24);
        vec3 cyan = vec3(0.20, 0.78, 1.0);
        vec3 col = mix(amber, cyan, smoothstep(0.2, 0.8, spiral1 * 0.65 + (1.0 - spiral2) * 0.35));
        float edge = smoothstep(1.0, 0.12, r);
        float core = exp(-r * 3.8);
        float alpha = edge * (0.28 + 0.5 * spiral2) + core * 0.55;
        gl_FragColor = vec4(col * (0.9 + core * 1.1), clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

function createMoteField(cfg, count = 450) {
  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  const colA = new THREE.Color(cfg.moteColorA);
  const colB = new THREE.Color(cfg.moteColorB);
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const px = (Math.random() - 0.5) * 95;
    const py = -8 + Math.random() * 44;
    const pz = -85 + Math.random() * 115;
    positions[i * 3] = basePositions[i * 3] = px;
    positions[i * 3 + 1] = basePositions[i * 3 + 1] = py;
    positions[i * 3 + 2] = basePositions[i * 3 + 2] = pz;
    phases[i] = Math.random() * Math.PI * 2;
    tmp.copy(colA).lerp(colB, Math.random());
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const sprite = makeSoftParticleTexture();
  const mat = new THREE.PointsMaterial({
    size: cfg.moteSize,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    update(time) {
      const posAttr = geo.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < count; i++) {
        const ph = phases[i];
        const i3 = i * 3;
        arr[i3] = basePositions[i3] + Math.sin(time * 0.42 + ph) * 1.45;
        const yOff = (time * cfg.moteDriftY + ph * 2.5) % 44;
        arr[i3 + 1] = -8 + ((basePositions[i3 + 1] + 8 + yOff) % 44);
        arr[i3 + 2] = basePositions[i3 + 2] + Math.cos(time * 0.36 + ph * 1.3) * 1.35;
      }
      posAttr.needsUpdate = true;
    },
  };
}

export function buildBiomeEnvironment(worldGroup, biome = 'clockwork', textures) {
  const cfg = BIOME_CONFIGS[biome] || BIOME_CONFIGS.clockwork;
  const scene = worldGroup.parent?.isScene ? worldGroup.parent : null;
  if (scene) {
    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
  }

  // Sky dome inside worldGroup so worldGroup.clear() resets cleanly
  const sky = createSkyDome(cfg);
  worldGroup.add(sky.mesh);

  // Lighting rig
  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
  worldGroup.add(hemi);

  const keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity);
  keyLight.position.copy(cfg.keyPos);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.05;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 140;
  keyLight.shadow.camera.left = -42;
  keyLight.shadow.camera.right = 42;
  keyLight.shadow.camera.top = 42;
  keyLight.shadow.camera.bottom = -42;
  worldGroup.add(keyLight);

  const rimLight = new THREE.DirectionalLight(cfg.rimColor, cfg.rimIntensity);
  rimLight.position.set(-cfg.keyPos.x * 0.85, 22, -26);
  worldGroup.add(rimLight);

  // Subtle ambient accent PointLights
  if (biome === 'clockwork') {
    const p1 = new THREE.PointLight('#FFBF69', 1.6, 52);
    p1.position.set(-16, 12, -20);
    const p2 = new THREE.PointLight('#F59E3D', 1.3, 46);
    p2.position.set(16, 10, -42);
    worldGroup.add(p1, p2);
  } else if (biome === 'foundry') {
    const p1 = new THREE.PointLight('#38BDF8', 2.0, 56);
    p1.position.set(0, 14, -22);
    const p2 = new THREE.PointLight('#0EA5E9', 1.6, 48);
    p2.position.set(-22, 10, -40);
    worldGroup.add(p1, p2);
  } else if (biome === 'verdant') {
    const p1 = new THREE.PointLight('#5CEEB8', 1.8, 54);
    p1.position.set(0, 14, -24);
    const p2 = new THREE.PointLight('#FFE296', 1.2, 42);
    p2.position.set(14, 18, -10);
    worldGroup.add(p1, p2);
  } else if (biome === 'astral') {
    const p1 = new THREE.PointLight('#7CC6FF', 1.8, 60);
    p1.position.set(-14, 16, -24);
    const p2 = new THREE.PointLight('#E8C66D', 1.5, 52);
    p2.position.set(16, 14, -36);
    worldGroup.add(p1, p2);
  } else {
    const p1 = new THREE.PointLight('#F5B856', 2.2, 58);
    p1.position.set(-20, 12, -24);
    const p2 = new THREE.PointLight('#45C4FF', 2.2, 58);
    p2.position.set(20, 12, -24);
    worldGroup.add(p1, p2);
  }

  // Animated handles
  const animated = [];
  const motes = createMoteField(cfg, 450);
  worldGroup.add(motes.points);

  const vistaGroup = new THREE.Group();
  worldGroup.add(vistaGroup);

  const brassMat = textures.createMaterial('brass');
  const darkBrassMat = new THREE.MeshStandardMaterial({ color: '#4B3318', roughness: 0.55, metalness: 0.72 });
  const silhouetteMetal = new THREE.MeshStandardMaterial({ color: '#1F2935', roughness: 0.6, metalness: 0.65 });
  const cyanGlowMat = new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.55, roughness: 0.25 });
  const amberGlowMat = new THREE.MeshStandardMaterial({ color: '#F5C469', emissive: '#E09F3E', emissiveIntensity: 1.45, roughness: 0.25 });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({ color: '#6CFAD0', emissive: '#34B48C', emissiveIntensity: 1.4, roughness: 0.3 });

  if (biome === 'clockwork') {
    // Giant cathedral clock-face vista straight ahead
    const clockGroup = new THREE.Group();
    clockGroup.position.set(0, 16, -78);
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(26, 1.8, 12, 48), brassMat);
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(25.2, 48),
      new THREE.MeshBasicMaterial({ color: '#FFCF82', transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    clockGroup.add(clockRim, clockFace);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(1.1, i % 3 === 0 ? 4.4 : 2.5, 0.8), darkBrassMat);
      tick.position.set(Math.sin(a) * 21.5, Math.cos(a) * 21.5, 0.4);
      tick.rotation.z = -a;
      clockGroup.add(tick);
    }
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 13, 0.9), darkBrassMat);
    hourHand.geometry.translate(0, 5.5, 0);
    hourHand.position.z = 1.0;
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 19, 0.9), brassMat);
    minHand.geometry.translate(0, 8.2, 0);
    minHand.position.z = 1.4;
    clockGroup.add(hourHand, minHand);
    vistaGroup.add(clockGroup);
    animated.push((t) => {
      hourHand.rotation.z = -t * 0.04;
      minHand.rotation.z = -t * 0.22;
    });

    // Interlocking massive toothed silhouette gears
    const gearSpecs = [
      { x: -42, y: 10, z: -52, r: 16, teeth: 18, spd: 0.12, ry: 0.22 },
      { x: -50, y: -10, z: -32, r: 12, teeth: 14, spd: -0.18, ry: 0.5 },
      { x: 42, y: 14, z: -56, r: 18, teeth: 20, spd: -0.1, ry: -0.25 },
      { x: 48, y: -6, z: -30, r: 11, teeth: 12, spd: 0.2, ry: -0.45 },
      { x: -24, y: -16, z: -72, r: 14, teeth: 16, spd: 0.15, ry: 0.08 },
      { x: 26, y: -15, z: -70, r: 13, teeth: 15, spd: -0.16, ry: -0.1 },
    ];
    for (const gs of gearSpecs) {
      const g = makeToothedGearMesh(gs.r, gs.r * 0.72, 2.2, gs.teeth, gs.r > 15 ? darkBrassMat : brassMat);
      g.position.set(gs.x, gs.y, gs.z);
      g.rotation.y = gs.ry;
      vistaGroup.add(g);
      animated.push((t) => {
        g.rotation.z = t * gs.spd;
      });
    }

    // Warm diagonal volumetric light shafts
    const shaftMat = new THREE.MeshBasicMaterial({
      color: '#FFCE7A',
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i++) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 11.5, 58, 18, 1, true), shaftMat);
      shaft.position.set(-28 + i * 19, 18, -32 - (i % 2) * 20);
      shaft.rotation.z = -0.34;
      shaft.rotation.x = 0.18;
      vistaGroup.add(shaft);
    }
  } else if (biome === 'foundry') {
    const ceramicMat = textures.createMaterial('ceramic');
    // Massive floating orbital rings
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(46, 1.35, 12, 72), silhouetteMetal);
    ringA.position.set(0, 14, -52);
    ringA.rotation.set(1.22, 0.25, 0);
    const ringAGlow = new THREE.Mesh(new THREE.TorusGeometry(44.2, 0.34, 8, 72), cyanGlowMat);
    ringA.add(ringAGlow);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(62, 1.6, 12, 72), ceramicMat);
    ringB.position.set(0, 6, -42);
    ringB.rotation.set(1.38, -0.18, 0.12);
    vistaGroup.add(ringA, ringB);

    animated.push((t) => {
      ringA.rotation.z = t * 0.06;
      ringB.rotation.z = -t * 0.04;
    });

    // Distant towering cooling spires with cyan beacon tips
    const spirePositions = [
      [-52, -26, -48, 56],
      [-38, -28, -78, 66],
      [42, -26, -74, 62],
      [56, -28, -42, 52],
      [0, -32, -96, 72],
    ];
    const beacons = [];
    for (const [sx, sy, sz, h] of spirePositions) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 5.2, h, 8), silhouetteMetal);
      tower.position.set(sx, sy + h * 0.5, sz);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.45, 8, 18), cyanGlowMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(sx, sy + h * 0.72, sz);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), cyanGlowMat.clone());
      beacon.position.set(sx, sy + h + 0.8, sz);
      vistaGroup.add(tower, collar, beacon);
      beacons.push(beacon);
    }

    // Animated sky-rail light shuttles zipping around orbital paths
    const shuttles = [];
    for (let i = 0; i < 8; i++) {
      const sh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 4.4), i % 2 === 0 ? cyanGlowMat : amberGlowMat);
      sh.add(body);
      vistaGroup.add(sh);
      shuttles.push({ mesh: sh, rx: 40 + (i % 3) * 14, rz: 36 + (i % 2) * 18, y: 4 + (i % 4) * 7, spd: 0.22 + (i % 3) * 0.08, off: i * 0.85 });
    }
    animated.push((t) => {
      beacons.forEach((b, idx) => {
        b.material.emissiveIntensity = 1.0 + Math.sin(t * 3.2 + idx) * 0.8;
      });
      for (const s of shuttles) {
        const a = t * s.spd + s.off;
        const x = Math.cos(a) * s.rx;
        const z = -42 + Math.sin(a) * s.rz;
        const nx = Math.cos(a + 0.05) * s.rx;
        const nz = -42 + Math.sin(a + 0.05) * s.rz;
        s.mesh.position.set(x, s.y + Math.sin(t + s.off) * 1.2, z);
        s.mesh.lookAt(nx, s.mesh.position.y, nz);
      }
    });
  } else if (biome === 'verdant') {
    const barkMat = new THREE.MeshStandardMaterial({ color: '#1F3A32', roughness: 0.9, metalness: 0.05 });
    const frondMat = new THREE.MeshStandardMaterial({ color: '#276E57', roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
    const glassArchMat = new THREE.MeshPhysicalMaterial({
      color: '#7FE8C6',
      transparent: true,
      opacity: 0.16,
      roughness: 0.14,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });

    // Monumental geodesic conservatory arch ribs
    for (let i = 0; i < 6; i++) {
      const az = -86 + i * 24;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(48, 0.95, 10, 48, Math.PI), silhouetteMetal);
      arch.position.set(0, -10, az);
      vistaGroup.add(arch);
      if (i < 5) {
        const canopyGlass = new THREE.Mesh(
          new THREE.CylinderGeometry(47.2, 47.2, 24, 24, 1, true, 0, Math.PI),
          glassArchMat
        );
        canopyGlass.rotation.z = Math.PI / 2;
        canopyGlass.rotation.y = Math.PI / 2;
        canopyGlass.position.set(0, -10, az + 12);
        vistaGroup.add(canopyGlass);
      }
    }

    // Colossal bioluminescent giant trunks & canopy fronds
    const treePos = [
      [-36, -16, -26, 42],
      [38, -16, -34, 46],
      [-42, -18, -68, 52],
      [34, -18, -76, 48],
    ];
    for (const [tx, ty, tz, th] of treePos) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 4.6, th, 10), barkMat);
      trunk.position.set(tx, ty + th * 0.5, tz);
      vistaGroup.add(trunk);

      const glowVein = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.26, 8, 20), emeraldGlowMat);
      glowVein.rotation.x = Math.PI / 2;
      glowVein.position.set(tx, ty + th * 0.45, tz);
      vistaGroup.add(glowVein);

      for (let f = 0; f < 5; f++) {
        const fa = (f / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(8.5, 22, 5), frondMat);
        frond.position.set(tx + Math.cos(fa) * 6, ty + th - 2, tz + Math.sin(fa) * 6);
        frond.rotation.z = Math.cos(fa) * 0.65;
        frond.rotation.x = Math.sin(fa) * 0.65;
        vistaGroup.add(frond);
      }
    }

    // Sunlit green-gold shafts
    const shaftMat = new THREE.MeshBasicMaterial({
      color: '#B8FFD8',
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 10, 62, 16, 1, true), shaftMat);
      sh.position.set(-20 + i * 20, 18, -34 - (i % 2) * 18);
      sh.rotation.z = -0.22;
      vistaGroup.add(sh);
    }
  } else if (biome === 'astral') {
    const oakMat = textures.createMaterial('oak');
    const pageMat = new THREE.MeshStandardMaterial({ color: '#EAE2CF', roughness: 0.8 });
    const obeliskMat = textures.createMaterial('astral');

    // Orbiting astrolabe rings
    const astroOuter = new THREE.Mesh(new THREE.TorusGeometry(44, 0.8, 10, 64), brassMat);
    astroOuter.position.set(0, 12, -52);
    const astroInner = new THREE.Mesh(new THREE.TorusGeometry(32, 0.55, 10, 64), cyanGlowMat);
    astroInner.position.set(0, 12, -52);
    vistaGroup.add(astroOuter, astroInner);

    // Floating fractured studio books & drafting desk planks
    const floaters = [];
    for (let i = 0; i < 7; i++) {
      const book = new THREE.Group();
      const coverL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 7.2), i % 2 === 0 ? darkBrassMat : obeliskMat);
      coverL.position.x = -2.8;
      coverL.rotation.z = 0.25;
      const coverR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 7.2), i % 2 === 0 ? darkBrassMat : obeliskMat);
      coverR.position.x = 2.8;
      coverR.rotation.z = -0.25;
      const pagesL = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.7, 6.6), pageMat);
      pagesL.position.set(-2.6, 0.45, 0);
      pagesL.rotation.z = 0.25;
      const pagesR = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.7, 6.6), pageMat);
      pagesR.position.set(2.6, 0.45, 0);
      pagesR.rotation.z = -0.25;
      book.add(coverL, coverR, pagesL, pagesR);

      const angle = (i / 7) * Math.PI * 1.4 - Math.PI * 0.2;
      const rad = 36 + (i % 3) * 14;
      const by = 4 + (i % 4) * 7.5;
      book.position.set(Math.cos(angle) * rad, by, -42 - Math.sin(angle) * 28);
      book.rotation.set(0.2 * (i % 2 ? 1 : -1), angle * 0.4, 0.15 * Math.sin(i));
      vistaGroup.add(book);
      floaters.push({ mesh: book, baseY: by, off: i * 1.1 });
    }

    // Floating tilted studio drafting planks
    for (let i = 0; i < 4; i++) {
      const plank = new THREE.Mesh(new RoundedBoxGeometry(16, 1.1, 4.2, 2, 0.2), oakMat);
      plank.position.set(-34 + i * 23, -10 + (i % 2) * 24, -64 + (i % 3) * 14);
      plank.rotation.set(0.18 * (i - 1.5), 0.3 * i, -0.24 + i * 0.12);
      vistaGroup.add(plank);
      floaters.push({ mesh: plank, baseY: plank.position.y, off: 2.0 + i });
    }

    // Starlight crystalline obelisks
    const obelisks = [
      [-48, 2, -46],
      [48, 6, -48],
      [-26, 20, -78],
      [28, 18, -76],
    ];
    for (const [ox, oy, oz] of obelisks) {
      const ob = new THREE.Mesh(new THREE.OctahedronGeometry(4.4, 0), obeliskMat);
      ob.scale.set(0.65, 3.2, 0.65);
      ob.position.set(ox, oy, oz);
      vistaGroup.add(ob);
      floaters.push({ mesh: ob, baseY: oy, off: ox * 0.1, spin: true });
    }

    animated.push((t) => {
      astroOuter.rotation.set(t * 0.08, t * 0.05, 0);
      astroInner.rotation.set(-t * 0.11, t * 0.09, t * 0.04);
      for (const f of floaters) {
        f.mesh.position.y = f.baseY + Math.sin(t * 0.7 + f.off) * 1.4;
        if (f.spin) f.mesh.rotation.y = t * 0.28 + f.off;
      }
    });
  } else {
    // 'core' — Opposing brass clockwork vs ceramic foundry walls torn by dual-color vortex
    const ceramicMat = textures.createMaterial('ceramic');
    const wallLeft = new THREE.Mesh(new RoundedBoxGeometry(10, 62, 86, 2, 0.6), darkBrassMat);
    wallLeft.position.set(-54, 14, -44);
    const gearLeft = makeToothedGearMesh(18, 13, 2.2, 18, brassMat);
    gearLeft.position.set(-46, 16, -44);
    gearLeft.rotation.y = Math.PI / 2;

    const wallRight = new THREE.Mesh(new RoundedBoxGeometry(10, 62, 86, 2, 0.6), ceramicMat);
    wallRight.position.set(54, 14, -44);
    const pylonR1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 52, 2.4), cyanGlowMat);
    pylonR1.position.set(47, 14, -26);
    const pylonR2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 52, 2.4), cyanGlowMat);
    pylonR2.position.set(47, 14, -56);

    vistaGroup.add(wallLeft, gearLeft, wallRight, pylonR1, pylonR2);

    // Dual-color dimensional vortex ahead
    const vortexMat = createVortexDiscShader();
    const vortexDisc = new THREE.Mesh(new THREE.CircleGeometry(30, 48), vortexMat);
    vortexDisc.position.set(0, 14, -76);
    const vRingA = new THREE.Mesh(new THREE.TorusGeometry(28, 1.0, 12, 64), amberGlowMat);
    vRingA.position.set(0, 14, -74);
    const vRingB = new THREE.Mesh(new THREE.TorusGeometry(22, 0.78, 12, 64), cyanGlowMat);
    vRingB.position.set(0, 14, -72);
    vistaGroup.add(vortexDisc, vRingA, vRingB);

    animated.push((t) => {
      gearLeft.rotation.z = t * 0.14;
      vortexMat.uniforms.uTime.value = t;
      vRingA.rotation.set(Math.sin(t * 0.35) * 0.3, Math.cos(t * 0.25) * 0.3, t * 0.3);
      vRingB.rotation.set(-Math.cos(t * 0.4) * 0.35, Math.sin(t * 0.3) * 0.35, -t * 0.45);
    });
  }

  return {
    update(dt, time) {
      const t = time ?? 0;
      sky.mat.uniforms.uTime.value = t;
      motes.update(t);
      for (const fn of animated) fn(t, dt);
    },
  };
}

function getTrimMaterialForCollider(col, textures) {
  switch (col.material) {
    case 'oak':
    case 'hazard':
    case 'breakable':
      return textures.createMaterial('brass');
    case 'ceramic':
    case 'astral':
      return textures.createMaterial('foundry');
    case 'moss':
      return new THREE.MeshStandardMaterial({ color: '#29483D', roughness: 0.72, metalness: 0.25 });
    case 'foundry':
    case 'core':
      return new THREE.MeshStandardMaterial({ color: '#394D63', roughness: 0.42, metalness: 0.65 });
    default:
      return new THREE.MeshStandardMaterial({ color: '#3A4656', roughness: 0.5, metalness: 0.48 });
  }
}

function getBeaconColorForMaterial(material) {
  switch (material) {
    case 'oak':
    case 'brass':
    case 'hazard':
    case 'breakable':
      return '#F5C469';
    case 'moss':
    case 'phantom':
      return '#4CE0B3';
    case 'core':
      return '#E8C66D';
    default:
      return '#67D3FF';
  }
}

export function createArchitecturalColliderMesh(col, textures) {
  const group = new THREE.Group();
  group.position.set(col.x ?? 0, col.y ?? 0, col.z ?? 0);
  group.rotation.y = col.rotY || 0;
  group.visible = col.active !== false;
  group.userData = {
    colId: col.id,
    visibleFor: col.visibleFor || null,
  };

  const w = Math.max(0.05, col.w ?? 2);
  const h = Math.max(0.05, col.h ?? 1);
  const d = Math.max(0.05, col.d ?? 2);
  const style = col.archStyle || 'deck';
  const tags = col.tags || [];
  const isProxy = tags.includes('prop_proxy');
  const isLaser = col.material === 'laser';
  const isPhantom = col.material === 'phantom';
  const isTransparent = isLaser || isPhantom || col.material === 'glass' || col.material === 'holo';
  const canCast = !isTransparent && h > 0.5 && w < 14 && d < 14;

  const mainMat = textures.createMaterial(col.material, col.color && col.material === 'default' ? col.color : null);

  // Sloped ramps — shear vertices to match PhysicsWorld.getSlopeTopY exactly
  if (col.slopeAxis && col.slopeRise) {
    const segX = col.slopeAxis === 'x' ? 4 : 1;
    const segZ = col.slopeAxis === 'z' ? 4 : 1;
    const geo = new THREE.BoxGeometry(w, h, d, segX, 1, segZ);
    const pos = geo.attributes.position;
    const rise = col.slopeRise;
    for (let i = 0; i < pos.count; i++) {
      if (col.slopeAxis === 'z') {
        const zNorm = pos.getZ(i) / d; // -0.5 to +0.5
        pos.setY(i, pos.getY(i) + zNorm * rise);
      } else if (col.slopeAxis === 'x') {
        const xNorm = pos.getX(i) / w; // -0.5 to +0.5
        pos.setY(i, pos.getY(i) + xNorm * rise);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const rampMesh = new THREE.Mesh(geo, mainMat);
    rampMesh.receiveShadow = true;
    rampMesh.castShadow = canCast;
    group.add(rampMesh);

    // Side beveled curb rails pitched to match the ramp surface
    if (w >= 1.8 && d >= 1.8 && !isProxy) {
      const trimMat = getTrimMaterialForCollider(col, textures);
      const span = col.slopeAxis === 'z' ? d : w;
      const slopeLen = Math.hypot(span, rise);
      const pitch = Math.atan2(rise, span);
      if (col.slopeAxis === 'z') {
        for (const sx of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, slopeLen), trimMat);
          rail.position.set(sx * (w * 0.5 - 0.08), h * 0.5 + 0.06, 0);
          rail.rotation.x = -pitch;
          rail.receiveShadow = true;
          group.add(rail);
        }
      } else {
        for (const sz of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, 0.22), trimMat);
          rail.position.set(0, h * 0.5 + 0.06, sz * (d * 0.5 - 0.08));
          rail.rotation.z = pitch;
          rail.receiveShadow = true;
          group.add(rail);
        }
      }
    }
    return group;
  }

  // Fast clean mesh for prop_proxy, lasers, plain, or very small boxes
  const isTiny = w < 1.2 || d < 1.2;
  if (isProxy || isLaser || style === 'plain' || (isTiny && style !== 'pillar')) {
    const geo = isLaser ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(0.08, w * 0.12, h * 0.12, d * 0.12));
    const mesh = new THREE.Mesh(geo, mainMat);
    mesh.receiveShadow = !isLaser;
    mesh.castShadow = canCast && !isProxy;
    group.add(mesh);
    return group;
  }

  const bevel = Math.min(0.14, h * 0.22, w * 0.1, d * 0.1);
  const coreGeo = new RoundedBoxGeometry(w, h, d, 2, bevel);
  const coreMesh = new THREE.Mesh(coreGeo, mainMat);
  coreMesh.receiveShadow = true;
  coreMesh.castShadow = canCast;
  group.add(coreMesh);

  // Architectural trim & dressing for decks, bridges, walls, pillars
  const trimMat = getTrimMaterialForCollider(col, textures);

  if (style === 'deck' || style === 'bridge') {
    if (w >= 2.2 && d >= 1.6) {
      const railH = Math.min(0.18, h * 0.32);
      const railT = 0.16;
      const railY = h * 0.5 - railH * 0.35;

      const railN = new THREE.Mesh(new THREE.BoxGeometry(w + railT * 0.4, railH, railT), trimMat);
      railN.position.set(0, railY, -d * 0.5);
      const railS = new THREE.Mesh(new THREE.BoxGeometry(w + railT * 0.4, railH, railT), trimMat);
      railS.position.set(0, railY, d * 0.5);
      const railW = new THREE.Mesh(new THREE.BoxGeometry(railT, railH, d), trimMat);
      railW.position.set(-w * 0.5, railY, 0);
      const railE = new THREE.Mesh(new THREE.BoxGeometry(railT, railH, d), trimMat);
      railE.position.set(w * 0.5, railY, 0);
      railN.receiveShadow = railS.receiveShadow = railW.receiveShadow = railE.receiveShadow = true;
      group.add(railN, railS, railW, railE);
    }

    // Underside support trusses / corbels
    if (h <= 2.4 && w >= 3.2 && d >= 2.2 && !isPhantom) {
      const trussH = Math.min(0.55, Math.max(0.28, Math.min(w, d) * 0.08));
      const trussW = Math.max(0.45, w - 0.65);
      const trussD = Math.max(0.45, d - 0.65);
      const underY = -h * 0.5 - trussH * 0.45;
      const spine = new THREE.Mesh(new THREE.BoxGeometry(trussW * 0.85, trussH, trussD * 0.16), trimMat);
      spine.position.set(0, underY, 0);
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(trussW * 0.14, trussH * 0.9, trussD * 0.85), trimMat);
      rib1.position.set(-trussW * 0.34, underY, 0);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(trussW * 0.14, trussH * 0.9, trussD * 0.85), trimMat);
      rib2.position.set(trussW * 0.34, underY, 0);
      group.add(spine, rib1, rib2);
    }

    // Tiny corner emissive beacon bollards
    if (Math.max(w, d) >= 4.0 && w >= 2.4 && d >= 2.0 && !isPhantom && !isTransparent) {
      const bColor = getBeaconColorForMaterial(col.material);
      const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.34, 8);
      const capGeo = new THREE.SphereGeometry(0.1, 8, 8);
      const capMat = new THREE.MeshStandardMaterial({
        color: bColor,
        emissive: bColor,
        emissiveIntensity: 1.55,
        roughness: 0.2,
      });
      const ox = w * 0.5 - 0.22;
      const oz = d * 0.5 - 0.22;
      const by = h * 0.5;
      for (const [cx, cz] of [[-ox, -oz], [ox, -oz], [-ox, oz], [ox, oz]]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(cx, by + 0.17, cz);
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(cx, by + 0.36, cz);
        group.add(post, cap);
      }
    }
  } else if ((style === 'wall' || style === 'pillar') && h >= 2.4 && !isTransparent) {
    // Architectural plinth & cornice cap
    const capH = 0.26;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, capH, d + 0.22), trimMat);
    cap.position.y = h * 0.5 - capH * 0.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, capH, d + 0.24), trimMat);
    base.position.y = -h * 0.5 + capH * 0.2;
    cap.receiveShadow = base.receiveShadow = true;
    group.add(cap, base);
  }

  return group;
}

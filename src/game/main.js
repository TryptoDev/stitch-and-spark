import * as THREE from 'three';
import { CHAPTERS, DIALOGUE_LINES, PHYSICS, SCALE_MODES, createEmptyInput } from './constants.js';
import { InputManager } from './input.js';
import { AudioManager } from './audio.js';
import { PhysicsWorld } from './physics.js';
import { NetworkManager } from './network.js';
import { createTextureLibrary } from './textures.js';
import {
  buildStitchRig,
  buildSparkRig,
  animateCharacterRig,
  buildPage7Guide,
  buildArchivistBoss,
  ParticleSystem,
} from './characters.js';
import { processAbilities } from './abilities.js';
import { loadChapter } from './levels/index.js';
import { UIController } from './ui.js';

class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setScissorTest(true);

    this.scene = new THREE.Scene();
    this.textures = createTextureLibrary();
    this.particles = new ParticleSystem(this.scene, 260);
    this.physics = new PhysicsWorld();
    this.audio = new AudioManager();

    this.camLeft = new THREE.PerspectiveCamera(60, 1, 0.2, 220);
    this.camRight = new THREE.PerspectiveCamera(60, 1, 0.2, 220);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.colliderMeshes = new Map();
    this.dynamicVisuals = {
      stasisRing: null,
      portal: null,
      grappleHooks: [],
      pads: [],
      wallGears: [],
      foundryRings: [],
      magRail: null,
      bossRig: null,
      shockwaveMeshes: [],
      orbMeshes: [],
      meteorMeshes: [],
      stitchBeam: null,
      sparkBeam: null,
      pingRing: null,
      pingTimer: 0,
    };

    // Characters & Guide
    this.stitchRig = buildStitchRig(this.textures);
    this.sparkRig = buildSparkRig(this.textures);
    this.guideRig = buildPage7Guide(this.textures);
    this.scene.add(this.stitchRig.root);
    this.scene.add(this.sparkRig.root);
    this.scene.add(this.guideRig.group);

    // Session state
    this.mode = 'solo-practice';
    this.localRole = 'stitch';
    this.selectedChapterId = 'ch1';
    this.activeChapter = null;
    this.activeChapterMeta = CHAPTERS[0];
    this.splitScreen = true;
    this.inGameplay = false;
    this.paused = false;
    this.settingsReturnScreen = 'title';
    this.totalRunTime = 0;
    this.totalRevives = 0;
    this.dialogueQueue = [];
    this.dialogueTimeouts = [];
    this.syncAccum = 0;
    this.simAccum = 0;
    this.lastFrameTime = performance.now();
    this.botPingTarget = null;
    this.botPingTimer = 0;

    // Input & Network & UI
    this.input = new InputManager(this.canvas, {
      sensitivity: this._loadFloat('ss_cam_sens', 1.0),
      invertY: localStorage.getItem('ss_invert_y') === '1',
      onUserGesture: () => this.audio.unlock(),
      onDeviceChange: (sum) => this.ui.updateControllerBadge(sum),
      onMenuAction: (action) => this.ui.handleMenuAction(action),
    });

    this.net = new NetworkManager({
      onStatus: (text) => {
        this.lobbyStatus = text;
        this._refreshLobbyUI();
      },
      onPartnerConnected: () => {
        this.ui.showToast('Co-op partner connected!');
        this.audio.play('checkpoint');
        this._refreshLobbyUI();
        this._broadcastLobby();
      },
      onPartnerDisconnected: () => {
        this.ui.showToast('Partner disconnected — AI holding position.');
        this._refreshLobbyUI();
      },
      onMessage: (msg) => this._handleNetMessage(msg),
    });

    this.lobbyStatus = 'Ready to host or join';

    this.ui = new UIController({
      onHostOnline: () => this.hostOnline(),
      onOpenJoin: () => {
        this.ui.setJoinError('');
        this.ui.setScreen('join');
      },
      onLocalCoop: () => this.openLocalCoopLobby(),
      onSoloPractice: () => this.openSoloLobby(),
      onOpenSettings: (ret) => {
        this.settingsReturnScreen = ret || 'title';
        this.ui.syncSettings({
          master: this.audio.masterVol,
          music: this.audio.musicVol,
          sfx: this.audio.sfxVol,
          sens: this.input.sensitivity,
          invertY: this.input.invertY,
        });
        this.ui.setScreen('settings');
      },
      onCloseSettings: () => {
        this.ui.setScreen(this.settingsReturnScreen === 'paused' ? 'paused' : 'title');
      },
      onQuit: () => window.electronAPI?.quitApp?.(),
      onCopyRoomCode: () => this._copyText(this.net.roomCode, 'Room Code copied!'),
      onCopyDirectIp: () => {
        const a = this.net.directHostInfo?.addresses?.[0]?.address;
        const p = this.net.directHostInfo?.port;
        if (a && p) this._copyText(`${a}:${p}`, 'Direct IP copied!');
      },
      onPickRole: (role) => this._selectLocalRole(role),
      onSelectChapter: (chId) => {
        if (this.mode === 'online-client') return;
        this.selectedChapterId = chId;
        this._refreshLobbyUI();
        this._broadcastLobby();
      },
      onLaunchGame: () => this.launchChapter(this.selectedChapterId, true),
      onLeaveLobby: async () => {
        await this.net.disconnect();
        this.mode = 'solo-practice';
        this.ui.setScreen('title');
      },
      onJoinSubmit: (target) => this.joinOnline(target),
      onToggleFullscreen: () => this._toggleFullscreen(),
      onResume: () => this.setPaused(false),
      onToggleSplitScreen: () => {
        this.splitScreen = !this.splitScreen;
        this.ui.showToast(this.splitScreen ? 'Split-Screen View ON' : 'Full-Screen View ON');
      },
      onNextChapter: () => {
        const idx = CHAPTERS.findIndex((c) => c.id === this.selectedChapterId);
        const next = CHAPTERS[(idx + 1) % CHAPTERS.length];
        this.launchChapter(next.id, true);
      },
      onRestartChapter: () => this.launchChapter(this.selectedChapterId, true),
      onReturnToMenu: async () => {
        this.inGameplay = false;
        this.paused = false;
        this.input.setGameplayActive(false);
        this.audio.stopMusic();
        await this.net.disconnect();
        this.mode = 'solo-practice';
        this.ui.setScreen('title');
      },
      onVolumeChange: (ch, val) => this.audio.setVolume(ch, val),
      onSensChange: (val) => {
        this.input.sensitivity = Math.max(0.3, Math.min(2.2, val));
        try { localStorage.setItem('ss_cam_sens', String(this.input.sensitivity)); } catch (_) {}
      },
      onInvertYChange: (val) => {
        this.input.invertY = val;
        try { localStorage.setItem('ss_invert_y', val ? '1' : '0'); } catch (_) {}
      },
      onUiSound: (s) => this.audio.play(s),
    });

    this.ui.updateControllerBadge(this.input.getDeviceSummary());
    this._setupResize();
    this._loadPreviewScene('ch1');
    this._startLoop();

    // Helpful debug handle for testing & verification
    window.__stitchSparkApp = this;
  }

  _loadFloat(k, fallback) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null && Number.isFinite(Number(v))) return Number(v);
    } catch (_) {}
    return fallback;
  }

  async _copyText(text, toast) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.ui.showToast(toast);
    } catch (_) {
      this.ui.showToast(`Code: ${text}`);
    }
  }

  _toggleFullscreen() {
    if (window.electronAPI?.isDesktop) {
      window.electronAPI.toggleFullscreen();
    } else if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  _setupResize() {
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', resize);
    resize();
  }

  async hostOnline() {
    this.audio.unlock();
    this.mode = 'online-host';
    this.localRole = 'stitch';
    this.ui.setScreen('lobby');
    await this.net.startHost();
    this._refreshLobbyUI();
  }

  async joinOnline(target) {
    this.audio.unlock();
    this.ui.setJoinError('');
    try {
      await this.net.joinGame(target);
      this.mode = 'online-client';
      this.localRole = 'spark';
      this.ui.setScreen('lobby');
      this.net.send({ type: 'hello', name: 'Friend', role: this.localRole });
      this._refreshLobbyUI();
    } catch (err) {
      this.ui.setJoinError(err.message || 'Connection failed');
    }
  }

  async openLocalCoopLobby() {
    this.audio.unlock();
    await this.net.startLocalOrSolo('local-coop');
    this.mode = 'local-coop';
    this.localRole = 'stitch';
    this.lobbyStatus = '2 Controllers (or WASD + Arrow Keys) ready on this PC!';
    this.ui.setScreen('lobby');
    this._refreshLobbyUI();
  }

  async openSoloLobby() {
    this.audio.unlock();
    await this.net.startLocalOrSolo('solo-practice');
    this.mode = 'solo-practice';
    this.localRole = 'stitch';
    this.lobbyStatus = 'Swap anytime with Tab / D-Pad Up. Ping commands your AI partner!';
    this.ui.setScreen('lobby');
    this._refreshLobbyUI();
  }

  _selectLocalRole(role) {
    this.localRole = role;
    this._refreshLobbyUI();
    this._broadcastLobby();
  }

  _refreshLobbyUI() {
    const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
    this.ui.updateLobby({
      mode: this.mode,
      roomCode: this.mode === 'online-host' ? this.net.roomCode : null,
      directHostInfo: this.net.directHostInfo,
      statusText: this.lobbyStatus,
      rttMs: this.net.rttMs,
      localRole: this.localRole,
      partnerRole,
      selectedChapter: this.selectedChapterId,
      partnerConnected: this.net.partnerConnected,
    });
  }

  _broadcastLobby() {
    if (this.mode === 'online-host' && this.net.partnerConnected) {
      this.net.send({
        type: 'lobby_update',
        chapterId: this.selectedChapterId,
        hostRole: this.localRole,
      });
    }
  }

  _handleNetMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'lobby_update' && this.mode === 'online-client') {
      this.selectedChapterId = msg.chapterId || this.selectedChapterId;
      this.localRole = msg.hostRole === 'stitch' ? 'spark' : 'stitch';
      this._refreshLobbyUI();
    } else if (msg.type === 'start_chapter' && this.mode === 'online-client') {
      this.selectedChapterId = msg.chapterId || 'ch1';
      this.launchChapter(this.selectedChapterId, false);
    } else if (msg.type === 'client_state' && this.mode === 'online-host') {
      const role = msg.role || (this.localRole === 'stitch' ? 'spark' : 'stitch');
      const b = this.physics.bodies[role];
      if (b && msg.body) {
        b.x = msg.body.x; b.y = msg.body.y; b.z = msg.body.z;
        b.vx = msg.body.vx; b.vy = msg.body.vy; b.vz = msg.body.vz;
        b.yaw = msg.body.yaw; b.camYaw = msg.body.camYaw; b.camPitch = msg.body.camPitch;
        b.scaleMode = msg.body.scaleMode || 'normal';
        b.animState = msg.body.animState || 'idle';
        b.grounded = Boolean(msg.body.grounded);
      }
      if (msg.actions && this.activeChapter) {
        processAbilities(
          this.activeChapter.state,
          this.physics,
          { [role]: msg.actions },
          (evt) => this._handleGameplayFx(evt)
        );
      }
    } else if (msg.type === 'world_state' && this.mode === 'online-client') {
      const hostRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
      const hb = this.physics.bodies[hostRole];
      if (hb && msg.hostBody) {
        hb.x += (msg.hostBody.x - hb.x) * 0.45;
        hb.y += (msg.hostBody.y - hb.y) * 0.45;
        hb.z += (msg.hostBody.z - hb.z) * 0.45;
        hb.yaw = msg.hostBody.yaw;
        hb.camYaw = msg.hostBody.camYaw;
        hb.camPitch = msg.hostBody.camPitch;
        hb.scaleMode = msg.hostBody.scaleMode || 'normal';
        hb.animState = msg.hostBody.animState || 'idle';
        hb.hp = msg.hostBody.hp;
        hb.downed = msg.hostBody.downed;
      }
      if (this.activeChapter && msg.level) {
        Object.assign(this.activeChapter.state, {
          objective: msg.level.objective,
          checkpointZone: msg.level.checkpointZone,
          completed: msg.level.completed,
        });
        if (msg.level.mechanics && this.activeChapter.state.mechanics) {
          Object.assign(this.activeChapter.state.mechanics, msg.level.mechanics);
        }
        if (msg.level.boss && this.activeChapter.state.boss) {
          Object.assign(this.activeChapter.state.boss, msg.level.boss);
        }
        if (msg.level.colliders) {
          for (const [id, cdata] of Object.entries(msg.level.colliders)) {
            const c = this.physics.colliders.get(id);
            if (c) {
              c.x = cdata.x; c.y = cdata.y; c.z = cdata.z; c.active = cdata.active;
            }
          }
        }
      }
      if (msg.level?.completed && this.selectedChapterId === 'ch3') {
        this._triggerVictory();
      }
    } else if (msg.type === 'fx_event') {
      this._handleGameplayFx(msg.evt, false);
    }
  }

  _loadPreviewScene(chapterId) {
    this.activeChapter = loadChapter(chapterId, this.physics);
    this.activeChapterMeta = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    this._rebuildWorldVisuals(this.activeChapter.state);
  }

  launchChapter(chapterId, notifyPartner = true) {
    this.selectedChapterId = chapterId;
    this.activeChapterMeta = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    this.activeChapter = loadChapter(chapterId, this.physics);
    this._rebuildWorldVisuals(this.activeChapter.state);

    this.dialogueTimeouts.forEach((id) => clearTimeout(id));
    this.dialogueTimeouts = [];
    this.ui.els.dialogueBox?.classList.add('hidden');

    this.inGameplay = true;
    this.paused = false;
    this.dialogueQueue = [...(this.activeChapter.state.dialogueQueue || [])];
    this.activeChapter.state.dialogueQueue = [];
    this.input.setGameplayActive(true);
    this.ui.setScreen('playing');
    this.ui.showCenterBanner(`${this.activeChapterMeta.shortTitle} · ${this.activeChapterMeta.title}`, 2.4);
    this.audio.startMusic(chapterId);

    if (notifyPartner && this.mode === 'online-host' && this.net.partnerConnected) {
      this.net.send({ type: 'start_chapter', chapterId });
    }
    this._popNextDialogue();
  }

  setPaused(paused) {
    this.paused = paused;
    this.input.setGameplayActive(!paused);
    this.ui.setScreen(paused ? 'paused' : 'playing');
  }

  _rebuildWorldVisuals(state) {
    // Clean old meshes
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.colliderMeshes.clear();
    this.dynamicVisuals.grappleHooks = [];
    this.dynamicVisuals.pads = [];
    this.dynamicVisuals.wallGears = [];
    this.dynamicVisuals.foundryRings = [];
    this.dynamicVisuals.shockwaveMeshes = [];
    this.dynamicVisuals.orbMeshes = [];
    this.dynamicVisuals.meteorMeshes = [];
    this.dynamicVisuals.bossRig = null;

    // Atmosphere & lighting per chapter
    if (state.chapterId === 'ch1') {
      this.scene.background = new THREE.Color('#231B16');
      this.scene.fog = new THREE.Fog('#231B16', 36, 115);
      const amb = new THREE.HemisphereLight('#FFD8A6', '#3B281B', 0.95);
      const key = new THREE.DirectionalLight('#FFE4B8', 1.55);
      key.position.set(18, 28, 18);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.0008;
      key.shadow.normalBias = 0.05;
      key.shadow.camera.left = -40; key.shadow.camera.right = 40;
      key.shadow.camera.top = 40; key.shadow.camera.bottom = -85;
      const rim = new THREE.PointLight('#E09F3E', 2.4, 55);
      rim.position.set(0, 12, -31);
      this.worldGroup.add(amb, key, rim);
    } else if (state.chapterId === 'ch2') {
      this.scene.background = new THREE.Color('#16263A');
      this.scene.fog = new THREE.Fog('#16263A', 38, 120);
      const amb = new THREE.HemisphereLight('#B8E5FF', '#1F3147', 1.05);
      const key = new THREE.DirectionalLight('#F0F8FF', 1.5);
      key.position.set(-20, 32, 16);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.0008;
      key.shadow.normalBias = 0.05;
      const rim = new THREE.PointLight('#0EA5E9', 2.6, 65);
      rim.position.set(0, 12, -34);
      this.worldGroup.add(amb, key, rim);
    } else {
      this.scene.background = new THREE.Color('#141A22');
      this.scene.fog = new THREE.Fog('#141A22', 36, 105);
      const amb = new THREE.HemisphereLight('#F2E3C9', '#243448', 1.15);
      const keyL = new THREE.DirectionalLight('#F0C070', 1.4);
      keyL.position.set(-22, 24, 14);
      const keyR = new THREE.DirectionalLight('#5CC9FF', 1.45);
      keyR.position.set(22, 24, 14);
      const bossFill = new THREE.PointLight('#E8F1FF', 1.8, 45);
      bossFill.position.set(0, 9, -2);
      this.worldGroup.add(amb, keyL, keyR, bossFill);
    }

    // Build collider geometry directly from physics world
    for (const c of this.physics.colliders.values()) {
      const mat = this.textures.createMaterial(c.material);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), mat);
      mesh.position.set(c.x, c.y, c.z);
      mesh.receiveShadow = true;
      mesh.castShadow = c.h > 0.6 && c.w < 10 && c.d < 10;
      mesh.visible = c.active;
      this.worldGroup.add(mesh);
      this.colliderMeshes.set(c.id, mesh);
    }

    // Visual pressure pads & checkpoints
    for (const t of this.physics.triggers.values()) {
      if (t.tags.includes('pad') || t.tags.includes('breaker') || t.tags.includes('giant')) {
        const color = t.tags.includes('spark') ? '#0EA5E9' : '#E09F3E';
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(t.w * 0.45, t.w * 0.5, 0.22, 20),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.35 })
        );
        disc.position.set(t.x, t.y - 0.1, t.z);
        this.worldGroup.add(disc);
        this.dynamicVisuals.pads.push({ id: t.id, mesh: disc, mat: disc.material, baseColor: color });
      }
    }

    // Portal gate
    if (state.portalPos) {
      const pGroup = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.24, 12, 32),
        new THREE.MeshStandardMaterial({ color: '#E8C66D', emissive: '#E09F3E', emissiveIntensity: 1.0 })
      );
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(2.15, 28),
        new THREE.MeshBasicMaterial({ color: '#67D3FF', transparent: true, opacity: 0.36, side: THREE.DoubleSide })
      );
      pGroup.add(ring, inner);
      pGroup.position.set(state.portalPos.x, state.portalPos.y, state.portalPos.z);
      this.worldGroup.add(pGroup);
      this.dynamicVisuals.portal = pGroup;
    }

    // Chapter environmental props
    (state.props || []).forEach((prop) => {
      if (prop.kind === 'wall_gear') {
        const g = new THREE.Mesh(
          new THREE.TorusGeometry(prop.r, 0.55, 8, 16),
          this.textures.createMaterial('brass')
        );
        g.position.set(prop.x, prop.y, prop.z);
        g.rotation.y = Math.PI / 2;
        this.worldGroup.add(g);
        this.dynamicVisuals.wallGears.push(g);
      } else if (prop.kind === 'spool_tower') {
        const s = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 1.4, 5.2, 16),
          this.textures.createMaterial('oak')
        );
        s.position.set(prop.x, prop.y, prop.z);
        this.worldGroup.add(s);
      } else if (prop.kind === 'foundry_ring') {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(prop.r, 0.35, 10, 32),
          new THREE.MeshStandardMaterial({ color: '#0EA5E9', emissive: '#0EA5E9', emissiveIntensity: 0.85 })
        );
        r.position.set(prop.x, prop.y, prop.z);
        this.worldGroup.add(r);
        this.dynamicVisuals.foundryRings.push(r);
      } else if (prop.kind === 'mag_rail') {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(prop.w, 0.25, 0.5),
          new THREE.MeshStandardMaterial({ color: '#0EA5E9', emissive: '#0EA5E9', emissiveIntensity: 0.9 })
        );
        rail.position.set(prop.x, prop.y, prop.z);
        this.worldGroup.add(rail);
      }
    });

    // Chapter 1 grapple hook anchors & golden stasis ring
    if (state.chapterId === 'ch1') {
      const hooks = state.mechanics.grappleHooks || [];
      hooks.forEach(() => {
        const hMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 1.8 })
        );
        this.worldGroup.add(hMesh);
        this.dynamicVisuals.grappleHooks.push(hMesh);
      });
    }

    // Stasis highlight ring
    this.dynamicVisuals.stasisRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#F5C469', transparent: true, opacity: 0.85 })
    );
    this.dynamicVisuals.stasisRing.visible = false;
    this.worldGroup.add(this.dynamicVisuals.stasisRing);

    // Ping marker ring
    this.dynamicVisuals.pingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.0, 24),
      new THREE.MeshBasicMaterial({ color: '#E8C66D', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.dynamicVisuals.pingRing.rotation.x = -Math.PI / 2;
    this.dynamicVisuals.pingRing.visible = false;
    this.worldGroup.add(this.dynamicVisuals.pingRing);

    // Chapter 3 Boss Arena visuals
    if (state.chapterId === 'ch3') {
      const bossRig = buildArchivistBoss(this.textures);
      bossRig.root.position.set(state.boss.x, state.boss.y, state.boss.z);
      this.worldGroup.add(bossRig.root);
      this.dynamicVisuals.bossRig = bossRig;

      this.dynamicVisuals.stitchBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1, 8),
        new THREE.MeshBasicMaterial({ color: '#F5C469', transparent: true, opacity: 0.85 })
      );
      this.dynamicVisuals.sparkBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1, 8),
        new THREE.MeshBasicMaterial({ color: '#67D3FF', transparent: true, opacity: 0.85 })
      );
      this.dynamicVisuals.stitchBeam.visible = false;
      this.dynamicVisuals.sparkBeam.visible = false;
      this.worldGroup.add(this.dynamicVisuals.stitchBeam, this.dynamicVisuals.sparkBeam);
    }
  }

  _handleGameplayFx(evt, broadcast = true) {
    if (!evt) return;
    if (broadcast && this.mode === 'online-host' && this.net.partnerConnected) {
      this.net.send({ type: 'fx_event', evt });
    }
    switch (evt.kind) {
      case 'stasis_lock':
        this.audio.play('stasisLock');
        this.input.rumble(0, 120, 0.2, 0.35);
        this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#F5C469', 16, 6, 0.65, -2);
        this.ui.showToast(`Stasis Locked: ${evt.label || 'Mechanism'}`);
        break;
      case 'stasis_release':
        this.audio.play('stasisRelease');
        break;
      case 'grapple':
        this.audio.play('grappleZip');
        this.input.rumble(this.mode === 'local-coop' ? 1 : 0, 130, 0.3, 0.4);
        this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#67D3FF', 12, 5, 0.45, -2);
        break;
      case 'hammer_slam':
        this.audio.play('hammerSlam');
        this.input.rumble(0, 220, 0.45, 0.85);
        this.particles.emit(evt.pos.x, evt.pos.y + 0.3, evt.pos.z, '#67D3FF', 18, 9, 0.55, -12);
        break;
      case 'smash':
        this.audio.play('bossHit');
        this.input.rumble(0, 240, 0.5, 0.9);
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, evt.color || '#E09F3E', 24, 10, 0.75, -14);
        break;
      case 'bridge_extend':
      case 'winch_raise':
        this.audio.play('checkpoint');
        this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#E8C66D', 18, 7, 0.7, -4);
        this.ui.showToast('Pathway Unlocked!');
        break;
      case 'size_giant':
        this.audio.play('sizeGiant');
        this.input.rumble(0, 180, 0.35, 0.65);
        this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#E09F3E', 14, 7, 0.55, -6);
        break;
      case 'size_tiny':
        this.audio.play('sizeTiny');
        this.particles.emit(evt.pos.x, evt.pos.y + 0.6, evt.pos.z, '#F5C469', 12, 5, 0.5, -2);
        break;
      case 'magnet_pull':
      case 'magnet_push':
        this.audio.play('magnetPulse');
        this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#0EA5E9', 14, 6, 0.55, -1);
        break;
      case 'slingshot':
        this.audio.play('slingshot');
        this.input.rumble(0, 200, 0.4, 0.8);
        this.particles.emit(evt.to.x, evt.to.y + 1, evt.to.z, '#67D3FF', 20, 11, 0.6, -5);
        this.ui.showToast('MAGNETIC SLINGSHOT!');
        break;
      case 'ping':
        this.audio.play('pingChime');
        this.dynamicVisuals.pingRing.position.set(evt.pos.x, evt.pos.y - 1.1, evt.pos.z);
        this.dynamicVisuals.pingRing.visible = true;
        this.dynamicVisuals.pingTimer = 2.6;
        this.botPingTarget = { x: evt.pos.x, z: evt.pos.z };
        this.botPingTimer = 4.0;
        break;
      case 'checkpoint':
        this.audio.play('checkpoint');
        if (evt.text) this.ui.showCenterBanner(evt.text, 2.0);
        break;
      case 'revive':
        this.audio.play('reviveSuccess');
        this.totalRevives++;
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, '#34B48C', 22, 8, 0.8, -4);
        this.ui.showToast('Co-op Revive!');
        break;
      case 'boss_laser':
        this.audio.play('bossLaser');
        break;
      case 'boss_hit':
      case 'orb_reflect':
      case 'breaker_bolt':
        this.audio.play('bossHit');
        this.input.rumble(0, 180, 0.4, 0.75);
        this.particles.emit(evt.to ? evt.to.x : evt.pos.x, evt.to ? evt.to.y : evt.pos.y, evt.to ? evt.to.z : evt.pos.z, '#67D3FF', 18, 9, 0.6, -6);
        break;
      case 'boss_exposed':
        this.audio.play('phaseShift');
        this.ui.showCenterBanner(evt.text || 'CORE EXPOSED!', 2.0);
        break;
      case 'player_hit':
        this.audio.play('heartDown');
        this.input.rumble(0, 220, 0.6, 0.9);
        break;
      case 'victory':
        this.audio.play('victory');
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, '#F5C469', 48, 14, 1.8, -8, 1.6);
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, '#67D3FF', 48, 14, 1.8, -8, 1.6);
        this._triggerVictory();
        break;
      default:
        break;
    }
  }

  _triggerVictory() {
    this.inGameplay = false;
    this.input.setGameplayActive(false);
    this.ui.showVictory({
      elapsedSec: this.totalRunTime,
      revives: this.totalRevives,
      mode: this.mode,
    });
  }

  _popNextDialogue() {
    if (!this.dialogueQueue.length) return;
    const key = this.dialogueQueue.shift();
    const lines = DIALOGUE_LINES[key];
    if (!lines) return;
    lines.forEach((line, idx) => {
      const tid = setTimeout(() => {
        if (this.inGameplay && !this.paused) {
          this.ui.showDialogue(line.speaker, line.role, line.text, 4.2);
        }
      }, idx * 4500);
      this.dialogueTimeouts.push(tid);
    });
  }

  _buildBotInput(botRole, dt) {
    const out = createEmptyInput();
    const bot = this.physics.bodies[botRole];
    const leadRole = botRole === 'stitch' ? 'spark' : 'stitch';
    const lead = this.physics.bodies[leadRole];

    if (bot.downed) {
      out.jumpJustPressed = Math.random() < dt * 4.5;
      return out;
    }

    let targetX = lead.x + (botRole === 'stitch' ? -2.8 : 2.8);
    let targetZ = lead.z + 1.2;
    let action = null;

    if (this.botPingTimer > 0 && this.botPingTarget) {
      this.botPingTimer -= dt;
      targetX = this.botPingTarget.x;
      targetZ = this.botPingTarget.z;
    } else if (this.activeChapter?.getBotHint) {
      const hint = this.activeChapter.getBotHint(botRole);
      if (hint) {
        const distLead = Math.hypot(lead.x - bot.x, lead.z - bot.z);
        if (distLead < 26 || this.activeChapter.state.chapterId === 'ch3') {
          targetX = hint.x;
          targetZ = hint.z;
          action = hint.action;
        }
      }
    }

    const dx = targetX - bot.x;
    const dz = targetZ - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.2) {
      out.moveX = dx / dist;
      out.moveZ = dz / dist;
    }
    if (lead.downed && Math.hypot(lead.x - bot.x, lead.z - bot.z) < 3.4) {
      out.interactHeld = true;
    }
    if (action === 'primary' && Math.random() < dt * 1.4) out.primaryJustPressed = true;
    if (action === 'secondary' && Math.random() < dt * 1.4) out.secondaryJustPressed = true;
    if (action === 'secondary_hold') out.secondaryHeld = true;
    if (bot.camYaw !== 0) bot.camYaw *= 0.9;
    return out;
  }

  _stepSimulation(dt) {
    if (!this.inGameplay || this.paused) {
      this.input.pollMenuNavigation(dt);
      return;
    }

    this.totalRunTime += dt;
    this.physics.beginStep();

    const p0 = this.input.sampleSlot(0, true, this.mode === 'local-coop');
    const p1 = this.mode === 'local-coop'
      ? this.input.sampleSlot(1, false, true)
      : null;

    if (p0.pauseJustPressed) {
      this.setPaused(true);
      this.input.endFrame();
      return;
    }
    if (p0.viewJustPressed) {
      this.splitScreen = !this.splitScreen;
      this.ui.showToast(this.splitScreen ? 'Split-Screen View ON' : 'Full-Screen View ON');
    }
    if (p0.swapJustPressed && this.mode === 'solo-practice') {
      this.localRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
      this.ui.showToast(`Now controlling ${this.localRole.toUpperCase()}`);
    }

    const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
    const inputsByRole = { stitch: createEmptyInput(), spark: createEmptyInput() };

    inputsByRole[this.localRole] = p0;
    if (this.mode === 'local-coop') {
      inputsByRole[partnerRole] = p1;
    } else if (this.mode === 'solo-practice' || (this.mode === 'online-host' && !this.net.partnerConnected)) {
      inputsByRole[partnerRole] = this._buildBotInput(partnerRole, dt);
    }

    // Update level world mechanics first (so moving platform delta carry works seamlessly)
    if (this.mode !== 'online-client') {
      this.activeChapter.update(dt, (evt) => this._handleGameplayFx(evt));
      processAbilities(this.activeChapter.state, this.physics, inputsByRole, (evt) => this._handleGameplayFx(evt));
    }

    // Step physics for local character (and partner in host/local/solo)
    this.physics.stepBody(this.localRole, inputsByRole[this.localRole], dt);
    if (this.mode !== 'online-client') {
      this.physics.stepBody(partnerRole, inputsByRole[partnerRole], dt);
    }

    // Footstep/jump/dash audio for local player
    const lb = this.physics.bodies[this.localRole];
    for (const ev of lb.events) {
      if (ev === 'jump') this.audio.play('jump');
      else if (ev === 'double_jump') this.audio.play('doubleJump');
      else if (ev === 'dash') this.audio.play('dash');
      else if (ev === 'land') this.audio.play('land');
      else if (ev === 'downed') {
        this.audio.play('heartDown');
        this.dialogueQueue.push('partner_down');
      }
    }

    // Flush queued chapter banter
    if (this.activeChapter.state.dialogueQueue?.length) {
      this.dialogueQueue.push(...this.activeChapter.state.dialogueQueue);
      this.activeChapter.state.dialogueQueue = [];
      this._popNextDialogue();
    }

    // Chapter completion progression
    if (this.activeChapter.state.completed && this.mode !== 'online-client') {
      this.activeChapter.state.completed = false;
      if (this.selectedChapterId === 'ch1') {
        this.audio.play('victory');
        this.launchChapter('ch2', true);
      } else if (this.selectedChapterId === 'ch2') {
        this.audio.play('victory');
        this.launchChapter('ch3', true);
      } else {
        this._triggerVictory();
      }
    }

    // Network sync at 30 Hz
    this.syncAccum += dt;
    if (this.syncAccum >= 1 / 30 && this.net.partnerConnected) {
      this.syncAccum = 0;
      if (this.mode === 'online-host') {
        const colState = {};
        for (const [id, c] of this.physics.colliders.entries()) {
          colState[id] = { x: c.x, y: c.y, z: c.z, active: c.active };
        }
        this.net.send({
          type: 'world_state',
          hostBody: {
            x: lb.x, y: lb.y, z: lb.z, yaw: lb.yaw, camYaw: lb.camYaw, camPitch: lb.camPitch,
            scaleMode: lb.scaleMode, animState: lb.animState, hp: lb.hp, downed: lb.downed,
          },
          level: {
            objective: this.activeChapter.state.objective,
            checkpointZone: this.activeChapter.state.checkpointZone,
            completed: this.activeChapter.state.completed,
            mechanics: this.activeChapter.state.mechanics || null,
            boss: this.activeChapter.state.boss ? {
              hp: this.activeChapter.state.boss.hp,
              phase: this.activeChapter.state.boss.phase,
              shieldAngle: this.activeChapter.state.boss.shieldAngle,
              shieldLocked: this.activeChapter.state.boss.shieldLocked,
              coreExposed: this.activeChapter.state.boss.coreExposed,
              defeated: this.activeChapter.state.boss.defeated,
              finalOverloadProgress: this.activeChapter.state.boss.finalOverloadProgress,
              shockwaves: this.activeChapter.state.boss.shockwaves,
              orbs: this.activeChapter.state.boss.orbs,
              meteors: this.activeChapter.state.boss.meteors,
            } : null,
            colliders: colState,
          },
        });
      } else if (this.mode === 'online-client') {
        this.net.send({
          type: 'client_state',
          role: this.localRole,
          body: {
            x: lb.x, y: lb.y, z: lb.z, vx: lb.vx, vy: lb.vy, vz: lb.vz,
            yaw: lb.yaw, camYaw: lb.camYaw, camPitch: lb.camPitch,
            scaleMode: lb.scaleMode, animState: lb.animState, grounded: lb.grounded,
          },
          actions: p0.primaryJustPressed || p0.secondaryJustPressed || p0.secondaryHeld || p0.interactHeld || p0.pingJustPressed ? {
            primaryJustPressed: p0.primaryJustPressed,
            secondaryJustPressed: p0.secondaryJustPressed,
            secondaryHeld: p0.secondaryHeld,
            interactHeld: p0.interactHeld,
            pingJustPressed: p0.pingJustPressed,
          } : null,
        });
      }
    }

    this.input.endFrame();
  }

  _updateCameraForBody(camera, body, aspect) {
    camera.aspect = Math.max(0.4, aspect);
    camera.updateProjectionMatrix();

    const dist = body.scaleMode === 'giant' ? 13.5 : body.scaleMode === 'tiny' ? 7.0 : 10.2;
    const pivotY = body.y + (body.scaleMode === 'giant' ? 3.2 : body.scaleMode === 'tiny' ? 1.1 : 2.1);
    const ox = Math.sin(body.camYaw) * Math.cos(body.camPitch) * dist;
    const oy = Math.sin(body.camPitch) * dist;
    const oz = Math.cos(body.camYaw) * Math.cos(body.camPitch) * dist;

    // Spring-arm raycast keeps camera in front of walls
    const dirLen = Math.hypot(ox, oy, oz) || 1;
    const hit = this.physics.raycast(
      { x: body.x, y: pivotY, z: body.z },
      { x: ox / dirLen, y: oy / dirLen, z: oz / dirLen },
      dist
    );
    const safeDist = hit ? Math.max(2.6, hit.dist - 0.5) : dist;
    camera.position.set(
      body.x + (ox / dirLen) * safeDist,
      Math.max(1.2, pivotY + (oy / dirLen) * safeDist),
      body.z + (oz / dirLen) * safeDist
    );
    camera.lookAt(body.x, pivotY - 0.3, body.z);
  }

  _syncVisuals(dt) {
    const state = this.activeChapter.state;

    // Sync colliders
    for (const [id, c] of this.physics.colliders.entries()) {
      const mesh = this.colliderMeshes.get(id);
      if (!mesh) continue;
      mesh.visible = c.active;
      mesh.position.set(c.x, c.y, c.z);
    }

    // Characters & Page-7
    const sScale = SCALE_MODES[this.physics.bodies.stitch.scaleMode]?.scale || 1;
    const kScale = SCALE_MODES[this.physics.bodies.spark.scaleMode]?.scale || 1;
    animateCharacterRig(this.stitchRig, this.physics.bodies.stitch, dt, sScale);
    animateCharacterRig(this.sparkRig, this.physics.bodies.spark, dt, kScale);

    if (state.guidePos) {
      this.guideRig.group.position.set(state.guidePos.x, state.guidePos.y, state.guidePos.z);
      this.guideRig.group.lookAt(this.physics.bodies[this.localRole].x, state.guidePos.y, this.physics.bodies[this.localRole].z);
      this.guideRig.wingL.rotation.y = 0.35 + Math.sin(state.time * 6.5) * 0.28;
      this.guideRig.wingR.rotation.y = -0.35 - Math.sin(state.time * 6.5) * 0.28;
    }

    // Portal spin
    if (this.dynamicVisuals.portal) {
      this.dynamicVisuals.portal.children[0].rotation.z += dt * 1.2;
    }

    // Wall gears & foundry rings
    this.dynamicVisuals.wallGears.forEach((g, idx) => { g.rotation.z += dt * (idx % 2 === 0 ? 0.35 : -0.3); });
    this.dynamicVisuals.foundryRings.forEach((r, idx) => { r.rotation.z += dt * (idx % 2 === 0 ? 0.5 : -0.4); });

    // Chapter 1 grapple hooks + stasis ring
    if (state.chapterId === 'ch1') {
      (state.mechanics.grappleHooks || []).forEach((h, idx) => {
        const mesh = this.dynamicVisuals.grappleHooks[idx];
        if (mesh) {
          mesh.position.set(h.x, h.y, h.z);
          mesh.rotation.y += dt * 2.2;
        }
      });
      const stId = state.mechanics.stasisId;
      this.dynamicVisuals.stasisRing.visible = Boolean(stId);
      if (stId) {
        const targetPos = stId === 'steamGate' ? { x: 0, y: state.mechanics.gateY, z: -14 }
          : stId === 'gearWheel' ? { x: 0, y: 4.5, z: -31 }
          : stId === 'drawbridge' ? { x: 0, y: 1.5, z: -51.5 }
          : { x: state.mechanics.pendulumX, y: 2.0, z: -61 };
        this.dynamicVisuals.stasisRing.position.set(targetPos.x, targetPos.y, targetPos.z);
        this.dynamicVisuals.stasisRing.rotation.z += dt * 2.4;
      }
    } else {
      this.dynamicVisuals.stasisRing.visible = false;
    }

    // Ping ring decay
    if (this.dynamicVisuals.pingTimer > 0) {
      this.dynamicVisuals.pingTimer -= dt;
      const pulse = 1 + Math.sin(this.dynamicVisuals.pingTimer * 8) * 0.25;
      this.dynamicVisuals.pingRing.scale.setScalar(pulse);
      if (this.dynamicVisuals.pingTimer <= 0) this.dynamicVisuals.pingRing.visible = false;
    }

    // Boss arena visuals
    if (state.chapterId === 'ch3' && this.dynamicVisuals.bossRig && state.boss) {
      const b = state.boss;
      const rig = this.dynamicVisuals.bossRig;
      rig.root.visible = !b.defeated;
      rig.root.position.set(b.x, b.y + Math.sin(state.time * 2.2) * 0.35, b.z);
      rig.shieldGroup.rotation.y = b.shieldAngle;
      rig.crown.rotation.z += dt * 0.6;
      rig.innerRing.rotation.x += dt * 0.8;
      rig.coreMat.emissiveIntensity = b.damageFlash > 0 ? 4.0 : b.coreExposed ? 2.8 : 1.1;
      rig.coreMat.color.set(b.coreExposed ? '#67D3FF' : '#FF9A5C');

      // Dual beam overload in Phase 3
      const updateBeam = (mesh, fromBody, active) => {
        mesh.visible = active;
        if (!active) return;
        const a = new THREE.Vector3(fromBody.x, fromBody.y + 1.2, fromBody.z);
        const c = new THREE.Vector3(b.x, b.y, b.z);
        const mid = a.clone().add(c).multiplyScalar(0.5);
        mesh.position.copy(mid);
        mesh.scale.set(1, a.distanceTo(c), 1);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
      };
      updateBeam(this.dynamicVisuals.stitchBeam, this.physics.bodies.stitch, b.stitchChanneling);
      updateBeam(this.dynamicVisuals.sparkBeam, this.physics.bodies.spark, b.sparkChanneling);

      // Shockwaves
      while (this.dynamicVisuals.shockwaveMeshes.length < b.shockwaves.length) {
        const swMesh = new THREE.Mesh(
          new THREE.TorusGeometry(1, 0.14, 8, 40),
          new THREE.MeshBasicMaterial({ color: '#FF6B52', transparent: true, opacity: 0.88 })
        );
        swMesh.rotation.x = Math.PI / 2;
        this.worldGroup.add(swMesh);
        this.dynamicVisuals.shockwaveMeshes.push(swMesh);
      }
      this.dynamicVisuals.shockwaveMeshes.forEach((m, idx) => {
        const sw = b.shockwaves[idx];
        m.visible = Boolean(sw);
        if (sw) {
          m.position.set(b.x, 1.0, b.z);
          m.scale.set(sw.r, sw.r, 1);
        }
      });

      // Volatility orbs
      while (this.dynamicVisuals.orbMeshes.length < b.orbs.length) {
        const oMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.68, 12, 10),
          new THREE.MeshStandardMaterial({ color: '#FF7D45', emissive: '#FF5E47', emissiveIntensity: 1.5 })
        );
        this.worldGroup.add(oMesh);
        this.dynamicVisuals.orbMeshes.push(oMesh);
      }
      this.dynamicVisuals.orbMeshes.forEach((m, idx) => {
        const o = b.orbs[idx];
        m.visible = Boolean(o);
        if (o) {
          m.position.set(o.x, o.y, o.z);
          m.material.color.set(o.frozen ? '#F5C469' : o.reflected ? '#67D3FF' : '#FF7D45');
          m.material.emissive.set(o.frozen ? '#E09F3E' : o.reflected ? '#0EA5E9' : '#FF5E47');
        }
      });

      // Meteor telegraph circles
      while (this.dynamicVisuals.meteorMeshes.length < b.meteors.length) {
        const mt = new THREE.Mesh(
          new THREE.RingGeometry(0.4, 2.3, 24),
          new THREE.MeshBasicMaterial({ color: '#E05A47', side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
        );
        mt.rotation.x = -Math.PI / 2;
        this.worldGroup.add(mt);
        this.dynamicVisuals.meteorMeshes.push(mt);
      }
      this.dynamicVisuals.meteorMeshes.forEach((m, idx) => {
        const mt = b.meteors[idx];
        m.visible = Boolean(mt);
        if (mt) {
          m.position.set(mt.x, 0.9, mt.z);
          const s = 0.5 + (mt.timer / mt.maxTimer) * 0.5;
          m.scale.set(s, s, 1);
        }
      });
    }

    // Pad glow
    for (const p of this.dynamicVisuals.pads) {
      let lit = false;
      if (p.id === 'ch1_pad_stitch') lit = state.mechanics?.stitchOnPad;
      else if (p.id === 'ch1_pad_spark') lit = state.mechanics?.sparkOnPad;
      else if (p.id === 'ch3_pad_left') lit = state.boss?.leftPadLit;
      else if (p.id === 'ch3_pad_right') lit = state.boss?.rightPadLit;
      p.mat.emissiveIntensity = lit ? 2.2 : 0.45;
    }

    this.particles.update(dt);
  }

  _renderFrame() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const leftBody = this.physics.bodies[this.localRole];
    const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
    const rightBody = this.physics.bodies[partnerRole];

    if (!this.inGameplay) {
      // Gentle scenic showcase camera behind title/lobby screens
      const t = performance.now() * 0.00025;
      this.camLeft.aspect = w / Math.max(1, h);
      this.camLeft.updateProjectionMatrix();
      this.camLeft.position.set(Math.sin(t) * 16, 11, 14 + Math.cos(t) * 4);
      this.camLeft.lookAt(0, 3, -18);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setScissor(0, 0, w, h);
      this.renderer.render(this.scene, this.camLeft);
      this.ui.updatePartnerMarker(false);
      return;
    }

    if (this.splitScreen) {
      const half = Math.floor(w / 2);
      // Left Viewport: Local player
      this._updateCameraForBody(this.camLeft, leftBody, half / Math.max(1, h));
      this.renderer.setViewport(0, 0, half, h);
      this.renderer.setScissor(0, 0, half, h);
      this.renderer.render(this.scene, this.camLeft);

      // Right Viewport: Partner live third-person camera!
      this._updateCameraForBody(this.camRight, rightBody, (w - half) / Math.max(1, h));
      this.renderer.setViewport(half, 0, w - half, h);
      this.renderer.setScissor(half, 0, w - half, h);
      this.renderer.render(this.scene, this.camRight);
      this.ui.updatePartnerMarker(false);
    } else {
      // Full-screen mode with projected partner waypoint badge
      this._updateCameraForBody(this.camLeft, leftBody, w / Math.max(1, h));
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setScissor(0, 0, w, h);
      this.renderer.render(this.scene, this.camLeft);

      const pos = new THREE.Vector3(rightBody.x, rightBody.y + 2.1, rightBody.z);
      pos.project(this.camLeft);
      const dist = Math.round(Math.hypot(rightBody.x - leftBody.x, rightBody.z - leftBody.z));
      const sx = Math.max(48, Math.min(w - 48, (pos.x * 0.5 + 0.5) * w));
      const sy = Math.max(64, Math.min(h - 64, (-pos.y * 0.5 + 0.5) * h));
      this.ui.updatePartnerMarker(true, sx, sy, `${partnerRole.toUpperCase()} · ${dist}m`);
    }
  }

  _startLoop() {
    const tick = (now) => {
      const frameDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this.simAccum += frameDt;
      while (this.simAccum >= PHYSICS.fixedDt) {
        this._stepSimulation(PHYSICS.fixedDt);
        this.simAccum -= PHYSICS.fixedDt;
      }

      this._syncVisuals(frameDt);
      this.ui.tickTimers(frameDt);

      if (this.inGameplay && !this.paused) {
        const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
        this.ui.updateHUD({
          chapter: this.activeChapterMeta,
          state: this.activeChapter.state,
          leftBody: this.physics.bodies[this.localRole],
          rightBody: this.physics.bodies[partnerRole],
          leftGlyphs: this.input.getGlyphs(0),
          rightGlyphs: this.mode === 'local-coop' ? this.input.getGlyphs(1) : this.input.getGlyphs(0),
          splitScreen: this.splitScreen,
          rttMs: this.net.rttMs,
          isOnline: this.mode === 'online-host' || this.mode === 'online-client',
          mode: this.mode,
        });
      }

      this._renderFrame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});

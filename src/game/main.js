import * as THREE from 'three';
import { CHAPTERS, SIDE_RIFTS, MINIGAMES, PHYSICS, SCALE_MODES, getChapterMeta, createEmptyInput } from './constants.js';
import { InputManager } from './input.js';
import { AudioManager } from './audio.js';
import { PhysicsWorld } from './physics.js';
import { NetworkManager } from './network.js';
import { SaveManager } from './save.js';
import { createTextureLibrary } from './textures.js';
import { setupIBL, SplitScreenPostProcessor, buildBiomeEnvironment, createArchitecturalColliderMesh } from './environment.js';
import {
  buildStitchRig, buildSparkRig, animateCharacterRig,
  buildPage7Guide, buildBossRig, buildEchoCloneMesh, buildLanternProp,
  ParticleSystem, TetherBeamRenderer,
} from './characters.js';
import { CutsceneDirector } from './cutscenes/director.js';
import { MEMORY_ECHOES } from './cutscenes/story_scripts.js';
import { processAbilities } from './abilities.js';
import { loadContent } from './levels/index.js';
import { UIController } from './ui.js';

class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;

    this.scene = new THREE.Scene();
    this.iblHandle = setupIBL(this.renderer, this.scene);
    this.postFx = new SplitScreenPostProcessor(this.renderer, this.scene);
    this.textures = createTextureLibrary();
    this.particles = new ParticleSystem(this.scene, 320);
    this.tethers = new TetherBeamRenderer(this.scene);
    this.physics = new PhysicsWorld();
    this.audio = new AudioManager();
    this.saves = new SaveManager();

    this.camLeft = new THREE.PerspectiveCamera(60, 1, 0.2, 260);
    this.camRight = new THREE.PerspectiveCamera(60, 1, 0.2, 260);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.biomeEnv = null;

    this.colliderMeshes = new Map();
    this.propMeshes = new Map();
    this.dyn = {
      stasisRing: null,
      portal: null,
      grappleHooks: [],
      pads: [],
      shrines: [],
      sidePortals: [],
      gravityMeshes: [],
      sporeMeshes: [],
      wallGears: [],
      foundryRings: [],
      bossRig: null,
      shockwaveMeshes: [],
      orbMeshes: [],
      meteorMeshes: [],
      pingRing: null,
      pingTimer: 0,
    };

    // Characters & Companions
    this.stitchRig = buildStitchRig(this.textures, 'default');
    this.sparkRig = buildSparkRig(this.textures, 'default');
    this.guideRig = buildPage7Guide(this.textures);
    this.echoMesh = buildEchoCloneMesh(this.textures);
    this.lanternMesh = buildLanternProp(this.textures);
    this.echoMesh.visible = false;
    this.lanternMesh.visible = false;
    this.scene.add(this.stitchRig.root, this.sparkRig.root, this.guideRig.group, this.echoMesh, this.lanternMesh);

    // State
    this.mode = 'solo-practice';
    this.localRole = 'stitch';
    this.hubSelection = { kind: 'chapter', id: 'ch1', tier: 1, seed: 'LOOM-1' };
    this.currentContent = { kind: 'chapter', id: 'ch1', tier: 1, seed: 'LOOM-1' };
    this.activeLabel = 'Ch. 1 · Attic';
    this.activeLevel = null;
    this.returnAfterSide = null;
    this.pendingAfterCutscene = null;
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
    this.saveAccum = 0;
    this.lastFrameTime = performance.now();
    this.botPingTarget = null;
    this.botPingTimer = 0;
    this.lobbyStatus = 'Ready to play solo, local co-op, or online with a friend';

    this.cutscene = new CutsceneDirector({
      onShotStart: (shot) => {
        if (shot.sfx) this.audio.play(shot.sfx);
      },
      onVoiceBlip: (role) => {
        this.audio.playVoiceBlip(role);
      },
      onComplete: (csId, skipped) => this._onCutsceneComplete(csId, skipped),
    });

    this.input = new InputManager(this.canvas, {
      sensitivity: this._loadFloat('ss_cam_sens', 1.0),
      invertY: localStorage.getItem('ss_invert_y') === '1',
      onUserGesture: () => this.audio.unlock(),
      onDeviceChange: (sum) => this.ui.updateControllerBadge(sum),
      onMenuAction: (action) => this.ui.handleMenuAction(action),
    });

    this.net = new NetworkManager({
      onStatus: (text) => { this.lobbyStatus = text; this._refreshLobbyUI(); },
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

    this.ui = new UIController({
      onSelectSlot: (idx) => {
        this.saves.selectSlot(idx);
        this._applySkinAndQuality();
        this._refreshTitleSave();
        this._refreshLobbyUI();
      },
      onHostOnline: () => this.hostOnline(),
      onOpenJoin: () => { this.ui.setJoinError(''); this.ui.setScreen('join'); },
      onLocalCoop: () => this.openLocalCoopLobby(),
      onSoloPractice: () => this.openSoloLobby(),
      onOpenSettings: (ret) => {
        this.settingsReturnScreen = ret || 'title';
        this.ui.syncSettings({
          quality: this.saves.getGraphicsQuality(),
          master: this.audio.masterVol,
          music: this.audio.musicVol,
          sfx: this.audio.sfxVol,
          sens: this.input.sensitivity,
          invertY: this.input.invertY,
          voiceEnabled: this.saves.data.voiceEnabled,
        });
        this.ui.setScreen('settings');
      },
      onCloseSettings: () => this.ui.setScreen(this.settingsReturnScreen === 'paused' ? 'paused' : 'title'),
      onQuit: () => window.electronAPI?.quitApp?.(),
      onCopyRoomCode: () => this._copyText(this.net.roomCode, 'Room Code copied!'),
      onCopyDirectIp: () => {
        const a = this.net.directHostInfo?.addresses?.[0]?.address;
        const p = this.net.directHostInfo?.port;
        if (a && p) this._copyText(`${a}:${p}`, 'Direct IP copied!');
      },
      onPickRole: (role) => { this.localRole = role; this._refreshLobbyUI(); this._broadcastLobby(); },
      onTabChange: (tab) => {
        if (tab === 'expeditions') this.hubSelection = { ...this.hubSelection, kind: 'expedition' };
        else if (tab === 'story' && this.hubSelection.kind !== 'chapter') this.hubSelection = { ...this.hubSelection, kind: 'chapter', id: this.saves.getActive().currentChapterId || 'ch1' };
        else if (tab === 'rifts' && this.hubSelection.kind !== 'rift') this.hubSelection = { ...this.hubSelection, kind: 'rift', id: 'rift1' };
        else if (tab === 'minigames' && this.hubSelection.kind !== 'minigame') this.hubSelection = { ...this.hubSelection, kind: 'minigame', id: 'mg1' };
        this._refreshLobbyUI();
      },
      onSelectContent: (sel) => {
        if (this.mode === 'online-client') return;
        this.hubSelection = { ...this.hubSelection, ...sel };
        this._refreshLobbyUI();
        this._broadcastLobby();
      },
      onExpeditionConfigChange: (tier, seed) => {
        this.hubSelection = { ...this.hubSelection, kind: 'expedition', tier, seed };
      },
      onRelicClick: (rel) => {
        const slot = this.saves.getActive();
        if (slot.unlockedRelics.includes(rel.id)) {
          this.saves.toggleEquipRelic(rel.id);
          this.ui.showToast(`${rel.name} toggled`);
        } else {
          const res = this.saves.buyRelic(rel.id, rel.cost);
          this.ui.showToast(res.ok ? `Unlocked ${rel.name}!` : res.reason);
        }
        this._applyRelicModifiers();
        this._refreshLobbyUI();
      },
      onSkinClick: (sk) => {
        const slot = this.saves.getActive();
        if (slot.unlockedSkins.includes(sk.id)) {
          this.saves.setSkin('stitch', sk.id);
          this.saves.setSkin('spark', sk.id);
          this._applySkinAndQuality();
          this.ui.showToast(`Equipped ${sk.name}`);
        } else {
          const res = this.saves.unlockSkin(sk.id, sk.cost);
          if (res.ok) {
            this.saves.setSkin('stitch', sk.id);
            this.saves.setSkin('spark', sk.id);
            this._applySkinAndQuality();
            this.ui.showToast(`Unlocked ${sk.name}!`);
          } else this.ui.showToast(res.reason);
        }
        this._refreshLobbyUI();
      },
      onWatchCutscene: (csId) => {
        this._playCutscene(csId, () => {
          this.ui.setScreen('lobby');
          this._refreshLobbyUI();
        }, true);
      },
      onLaunchSelected: () => this._launchFromHub(),
      onLeaveLobby: async () => {
        await this.net.disconnect();
        this.mode = 'solo-practice';
        this._refreshTitleSave();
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
        const curIdx = CHAPTERS.findIndex((c) => c.id === this.currentContent.id);
        const next = CHAPTERS[(Math.max(0, curIdx) + 1) % CHAPTERS.length];
        this.launchContent({ kind: 'chapter', id: next.id }, true, false);
      },
      onOpenHub: () => {
        this.inGameplay = false;
        this.paused = false;
        this.input.setGameplayActive(false);
        this.tethers.hideAll();
        this._refreshLobbyUI();
        this.ui.setScreen('lobby');
      },
      onRestartLevel: () => this.launchContent(this.currentContent, true, false),
      onVictoryContinue: () => {
        if (this.returnAfterSide) {
          const ret = this.returnAfterSide;
          this.returnAfterSide = null;
          this.launchContent(ret, true, false);
        } else if (this.currentContent.kind === 'chapter') {
          const meta = getChapterMeta(this.currentContent.id);
          if (meta.nextChapterId) this.launchContent({ kind: 'chapter', id: meta.nextChapterId }, true, true);
          else { this._refreshLobbyUI(); this.ui.setScreen('lobby'); }
        } else {
          this._refreshLobbyUI();
          this.ui.setScreen('lobby');
        }
      },
      onReturnToMenu: async () => {
        this.inGameplay = false;
        this.paused = false;
        this.cutscene.stop(true);
        this.input.setGameplayActive(false);
        this.audio.stopMusic();
        this.tethers.hideAll();
        await this.net.disconnect();
        this.mode = 'solo-practice';
        this._refreshTitleSave();
        this.ui.setScreen('title');
      },
      onQualityChange: (q) => {
        this.saves.setGraphicsQuality(q);
        this._applySkinAndQuality();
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
      onVoiceChange: (val) => this.saves.setVoiceEnabled(val),
      onUiSound: (s) => this.audio.play(s),
    });

    this.ui.updateControllerBadge(this.input.getDeviceSummary());
    this._setupResize();
    this._bootstrap();
    this._startLoop();
    window.__stitchSparkApp = this;
  }

  async _bootstrap() {
    await this.saves.init();
    this._applySkinAndQuality();
    this._applyRelicModifiers();
    this._refreshTitleSave();
    this._loadPreviewScene('ch1');
  }

  _applySkinAndQuality() {
    const q = this.saves.getGraphicsQuality();
    this.postFx.setQuality(q);
    this.renderer.setPixelRatio(q === 'ultra' ? Math.min(window.devicePixelRatio || 1, 2) : q === 'high' ? 1.25 : 1.0);
    this.postFx.resize(window.innerWidth, window.innerHeight);

    const slot = this.saves.getActive();
    const sSkin = slot.selectedSkin?.stitch || 'default';
    const kSkin = slot.selectedSkin?.spark || 'default';
    this.scene.remove(this.stitchRig.root, this.sparkRig.root);
    this.stitchRig = buildStitchRig(this.textures, sSkin);
    this.sparkRig = buildSparkRig(this.textures, kSkin);
    this.scene.add(this.stitchRig.root, this.sparkRig.root);
  }

  _applyRelicModifiers() {
    const eq = this.saves.getActive().equippedRelics || [];
    const mods = {
      gravityMult: eq.includes('grav_stabilizer') ? 0.88 : 1.0,
      dashCooldownMult: eq.includes('dash_dynamo') ? 0.65 : 1.0,
      extraAirJumps: eq.includes('feather_boots') ? 1 : 0,
      bonusMaxHp: eq.includes('vital_weave') ? 2 : 0,
      reviveSpeedMult: eq.includes('quick_stitch') ? 2.0 : 1.0,
      speedMult: 1.0,
      rangeMult: eq.includes('turbo_grapple') ? 1.3 : 1.0,
      slingshotMult: eq.includes('magnet_amp') ? 1.25 : 1.0,
      lanternRadiusBonus: eq.includes('lantern_prism') ? 4.0 : 0,
      stasisBonusSec: eq.includes('chrono_capacitor') ? 4.0 : 0,
      bossDamageMult: eq.includes('overdrive_lens') ? 1.25 : 1.0,
      threadMult: eq.includes('thread_harvester') ? 1.35 : 1.0,
    };
    this.physics.applyModifiers(mods);
  }

  _refreshTitleSave() {
    this.ui.renderSaveStrip(this.saves.data, this.saves.data.activeSlot);
  }

  _loadFloat(k, fallback) {
    try { const v = localStorage.getItem(k); if (v !== null && Number.isFinite(Number(v))) return Number(v); } catch (_) {}
    return fallback;
  }

  async _copyText(text, toast) {
    if (!text) return;
    try { await navigator.clipboard.writeText(text); this.ui.showToast(toast); } catch (_) { this.ui.showToast(text); }
  }

  _toggleFullscreen() {
    if (window.electronAPI?.isDesktop) window.electronAPI.toggleFullscreen();
    else if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  _setupResize() {
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.postFx.resize(w, h);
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
    this.lobbyStatus = '2 Controllers (or WASD + Arrows) ready on this PC!';
    this.ui.setScreen('lobby');
    this._refreshLobbyUI();
  }

  async openSoloLobby() {
    this.audio.unlock();
    await this.net.startLocalOrSolo('solo-practice');
    this.mode = 'solo-practice';
    this.localRole = 'stitch';
    this.lobbyStatus = 'Swap anytime with Tab / D-Pad Up. Play Story, Side Rifts, Minigames & Expeditions!';
    this.ui.setScreen('lobby');
    this._refreshLobbyUI();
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
      selection: this.hubSelection,
      saveSlot: this.saves.getActive(),
      partnerConnected: this.net.partnerConnected,
    });
  }

  _broadcastLobby() {
    if (this.mode === 'online-host' && this.net.partnerConnected) {
      this.net.send({ type: 'lobby_update', selection: this.hubSelection, hostRole: this.localRole });
    }
  }

  _launchFromHub() {
    if (this.ui.activeTab === 'expeditions') {
      const tier = Math.max(1, Math.min(50, Number(this.ui.els.expTierInput?.value) || 1));
      const seed = (this.ui.els.expSeedInput?.value || 'LOOM-1').trim().toUpperCase();
      this.launchContent({ kind: 'expedition', tier, seed }, true, true);
    } else {
      this.launchContent(this.hubSelection, true, true);
    }
  }

  _playCutscene(cutsceneId, onDone, forceTheater = false) {
    this.inGameplay = false;
    this.paused = false;
    this.input.setGameplayActive(false);
    this.tethers.hideAll();
    this.saves.unlockCutscene(cutsceneId);
    this.pendingAfterCutscene = onDone || null;
    const cs = this.cutscene.start(cutsceneId, { voiceEnabled: this.saves.data.voiceEnabled });
    if (cs) {
      this._rebuildAtmosphereOnly(cs.biome);
      this.audio.startMusic(cs.biome || 'clockwork');
      this.ui.setScreen('cutscene');
    } else {
      this.pendingAfterCutscene?.();
      this.pendingAfterCutscene = null;
    }
  }

  _onCutsceneComplete() {
    const fn = this.pendingAfterCutscene;
    this.pendingAfterCutscene = null;
    if (fn) fn();
  }

  _loadPreviewScene(chId) {
    this._applyRelicModifiers();
    this.activeLevel = loadContent({ kind: 'chapter', id: chId }, this.physics);
    this._rebuildWorldVisuals(this.activeLevel.state);
  }

  launchContent(req, notifyPartner = true, playOpeningCutscene = true) {
    this.currentContent = { ...req };
    this._applyRelicModifiers();

    const startPlayNow = () => {
      this.activeLevel = loadContent(req, this.physics);
      this._rebuildWorldVisuals(this.activeLevel.state);
      this.activeLabel = req.kind === 'expedition' ? `Loom T${req.tier} · ${req.seed}`
        : req.kind === 'rift' ? (SIDE_RIFTS.find((r) => r.id === req.id)?.title || 'Side Rift')
        : req.kind === 'minigame' ? (MINIGAMES.find((m) => m.id === req.id)?.title || 'Minigame')
        : getChapterMeta(req.id).shortTitle;

      this.dialogueTimeouts.forEach((id) => clearTimeout(id));
      this.dialogueTimeouts = [];
      this.ui.els.dialogueBox?.classList.add('hidden');
      this.dialogueQueue = [...(this.activeLevel.state.dialogueQueue || [])];
      this.activeLevel.state.dialogueQueue = [];

      this.inGameplay = true;
      this.paused = false;
      this.input.setGameplayActive(true);
      this.ui.setScreen('playing');
      this.ui.showCenterBanner(this.activeLabel, 2.2);
      this.audio.startMusic(req.kind === 'minigame' ? 'minigame' : (this.activeLevel.state.biome || 'clockwork'));
      this._popNextDialogue();
    };

    if (notifyPartner && this.mode === 'online-host' && this.net.partnerConnected) {
      this.net.send({ type: 'start_content', req, playOpeningCutscene });
    }

    if (playOpeningCutscene && req.kind === 'chapter') {
      const meta = getChapterMeta(req.id);
      if (meta.openingCutscene) {
        this._playCutscene(meta.openingCutscene, startPlayNow);
        return;
      }
    } else if (playOpeningCutscene && req.kind === 'rift') {
      this._playCutscene('cs_side_rift_intro', startPlayNow);
      return;
    } else if (playOpeningCutscene && req.kind === 'expedition') {
      this._playCutscene('cs_expedition_intro', startPlayNow);
      return;
    }
    startPlayNow();
  }

  setPaused(paused) {
    this.paused = paused;
    this.input.setGameplayActive(!paused);
    this.ui.setScreen(paused ? 'paused' : 'playing');
  }

  _rebuildAtmosphereOnly(biome) {
    while (this.worldGroup.children.length > 0) this.worldGroup.remove(this.worldGroup.children[0]);
    this.colliderMeshes.clear();
    this.propMeshes.clear();
    this.biomeEnv = buildBiomeEnvironment(this.worldGroup, biome || 'clockwork', this.textures);
    // Simple scenic ground disc for theater cutscenes
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 19, 1.4, 32),
      this.textures.createMaterial(biome === 'foundry' ? 'foundry' : biome === 'verdant' ? 'moss' : biome === 'astral' ? 'astral' : biome === 'core' ? 'core' : 'oak')
    );
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);
  }

  _rebuildWorldVisuals(state) {
    while (this.worldGroup.children.length > 0) this.worldGroup.remove(this.worldGroup.children[0]);
    this.colliderMeshes.clear();
    this.propMeshes.clear();
    this.tethers.hideAll();
    this.dyn = {
      stasisRing: null, portal: null, grappleHooks: [], pads: [], shrines: [], sidePortals: [],
      gravityMeshes: [], sporeMeshes: [], bossRig: null, shockwaveMeshes: [], orbMeshes: [],
      meteorMeshes: [], pingRing: null, pingTimer: 0,
    };

    // Full PBR GLSL Sky-Dome + Megastructure Vistas + 450 Atmospheric Motes + Lights!
    this.biomeEnv = buildBiomeEnvironment(this.worldGroup, state.biome || 'clockwork', this.textures);

    // Compound beveled architectural collider meshes
    for (const c of this.physics.colliders.values()) {
      if (c.tags.includes('prop_proxy')) continue;
      const grp = createArchitecturalColliderMesh(c, this.textures);
      grp.visible = c.active;
      this.worldGroup.add(grp);
      this.colliderMeshes.set(c.id, grp);
    }

    // Dynamic Rigid-Body Prop meshes
    for (const p of this.physics.props.values()) {
      const geo = p.kind === 'orb' ? new THREE.SphereGeometry(p.size * 0.5, 18, 16) : new THREE.BoxGeometry(p.size, p.size, p.size);
      const mat = this.textures.createMaterial(p.material || 'brass');
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
      this.propMeshes.set(p.id, { mesh, mat, baseColor: mat.color ? mat.color.clone() : null });
    }

    // Pressure Pads & Triggers
    for (const t of this.physics.triggers.values()) {
      if (t.tags.includes('pad') || t.tags.includes('breaker')) {
        const col = t.tags.includes('spark') ? '#0EA5E9' : '#E09F3E';
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(t.w * 0.44, t.w * 0.5, 0.24, 22),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.5 })
        );
        disc.position.set(t.x, t.y - 0.55, t.z);
        this.worldGroup.add(disc);
        this.dyn.pads.push({ id: t.id, mesh: disc, mat: disc.material });
      }
    }

    const pz = state.puzzle;
    if (pz) {
      // Grapple Hooks
      pz.grappleHooks.forEach(() => {
        const hm = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.62, 0),
          new THREE.MeshStandardMaterial({ color: '#67D3FF', emissive: '#0EA5E9', emissiveIntensity: 2.0 })
        );
        this.worldGroup.add(hm);
        this.dyn.grappleHooks.push(hm);
      });

      // Memory Shrines
      pz.shrines.forEach((sh) => {
        const prism = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.7, 0),
          new THREE.MeshStandardMaterial({ color: '#FFE39E', emissive: '#E09F3E', emissiveIntensity: 2.0 })
        );
        prism.position.set(sh.x, sh.y, sh.z);
        this.worldGroup.add(prism);
        this.dyn.shrines.push({ id: sh.id, mesh: prism, ref: sh });
      });

      // Side Rift & Minigame Portals
      pz.sidePortals.forEach((sp) => {
        const pCol = sp.kind === 'rift' ? '#4CE0B3' : '#67D3FF';
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.75, 0.18, 12, 28),
          new THREE.MeshStandardMaterial({ color: pCol, emissive: pCol, emissiveIntensity: 1.9 })
        );
        ring.position.set(sp.x, sp.y, sp.z);
        this.worldGroup.add(ring);
        this.dyn.sidePortals.push({ mesh: ring, ref: sp });
      });

      // Spore Sockets
      pz.sporeSockets.forEach((ss) => {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(1.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: '#4CE0B3', emissive: '#22B888', emissiveIntensity: 0.9, roughness: 0.4 })
        );
        cap.position.set(ss.x, ss.y + 0.3, ss.z);
        this.worldGroup.add(cap);
        this.dyn.sporeMeshes.push({ mesh: cap, ref: ss });
      });

      // Gravity Wells
      pz.gravityWells.forEach((gz) => {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(gz.radius * 0.9, gz.radius * 0.9, gz.height, 24, 1, true),
          new THREE.MeshBasicMaterial({ color: '#67D3FF', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
        );
        cyl.position.set(gz.x, gz.y + gz.height * 0.5, gz.z);
        this.worldGroup.add(cyl);
        this.dyn.gravityMeshes.push({ mesh: cyl, ref: gz });
      });
    }

    // Exit Portal
    if (state.portalPos) {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.28, 14, 36),
        new THREE.MeshStandardMaterial({ color: '#F5C469', emissive: '#E09F3E', emissiveIntensity: 1.6 })
      );
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(2.35, 32),
        new THREE.MeshBasicMaterial({ color: '#67D3FF', transparent: true, opacity: 0.42, side: THREE.DoubleSide })
      );
      grp.add(ring, inner);
      grp.position.set(state.portalPos.x, state.portalPos.y, state.portalPos.z);
      this.worldGroup.add(grp);
      this.dyn.portal = grp;
    }

    // Boss Rig (all 5 unique bosses!)
    if (state.boss) {
      const rig = buildBossRig(state.boss.kind || 'archivist_prime', this.textures);
      rig.root.position.set(state.boss.x, state.boss.y, state.boss.z);
      this.worldGroup.add(rig.root);
      this.dyn.bossRig = rig;
    }

    // Stasis Highlight & Ping Ring
    this.dyn.stasisRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.5, 0.16, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#F5C469', transparent: true, opacity: 0.9 })
    );
    this.dyn.stasisRing.visible = false;
    this.worldGroup.add(this.dyn.stasisRing);

    this.dyn.pingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: '#E8C66D', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.dyn.pingRing.rotation.x = -Math.PI / 2;
    this.dyn.pingRing.visible = false;
    this.worldGroup.add(this.dyn.pingRing);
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
        this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#F5C469', 18, 6, 0.65, -2);
        this.ui.showToast(`Stasis: ${evt.label || 'Locked'}`);
        break;
      case 'stasis_release': this.audio.play('stasisRelease'); break;
      case 'grapple':
        this.audio.play('grappleZip');
        this.input.rumble(this.mode === 'local-coop' ? 1 : 0, 130, 0.3, 0.4);
        this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#67D3FF', 12, 5, 0.45, -2);
        break;
      case 'hammer_slam':
        this.audio.play('hammerSlam');
        this.input.rumble(0, 220, 0.45, 0.85);
        this.physics.bodies.stitch.cameraShake = 0.35;
        this.physics.bodies.spark.cameraShake = 0.45;
        this.particles.emit(evt.pos.x, evt.pos.y + 0.3, evt.pos.z, '#67D3FF', 20, 9, 0.55, -12);
        break;
      case 'smash':
        this.audio.play('bossHit');
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, evt.color || '#E09F3E', 24, 10, 0.75, -14);
        break;
      case 'winch_raise':
      case 'bridge_extend':
        this.audio.play('checkpoint');
        this.ui.showToast('Pathway Unlocked!');
        break;
      case 'size_giant': this.audio.play('sizeGiant'); this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#E09F3E', 14, 7, 0.55, -6); break;
      case 'size_tiny': this.audio.play('sizeTiny'); this.particles.emit(evt.pos.x, evt.pos.y + 0.6, evt.pos.z, '#F5C469', 12, 5, 0.5, -2); break;
      case 'magnet_pull':
      case 'magnet_push': this.audio.play('magnetPulse'); this.particles.emit(evt.to.x, evt.to.y, evt.to.z, '#0EA5E9', 14, 6, 0.55, -1); break;
      case 'slingshot': this.audio.play('slingshot'); this.particles.emit(evt.to.x, evt.to.y + 1, evt.to.z, '#67D3FF', 22, 11, 0.6, -5); this.ui.showToast('MAGNETIC SLINGSHOT!'); break;
      case 'lantern_toggle':
      case 'lantern_deploy': this.audio.play('lantern'); this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, '#FFE39E', 16, 5, 0.7, -1); break;
      case 'blink': this.audio.play('blink'); this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#4CE0B3', 16, 6, 0.4, -1); break;
      case 'spore_sprout': this.audio.play('spore'); this.particles.emit(evt.to.x, evt.to.y + 0.6, evt.to.z, '#4CE0B3', 18, 7, 0.65, -3); this.ui.showToast('Spore Trampoline Ready!'); break;
      case 'echo_spawn':
      case 'echo_swap': this.audio.play('echo'); this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#F5C469', 16, 5, 0.55, -2); break;
      case 'grav_pulse': this.audio.play('gravPulse'); this.particles.emit(evt.pos.x, evt.pos.y + 1, evt.pos.z, '#7CC6FF', 14, 6, 0.55, -1); break;
      case 'memory_collected': {
        this.audio.play('memory');
        this.saves.collectMemory(evt.memoryId);
        const mem = MEMORY_ECHOES.find((m) => m.id === evt.memoryId);
        this.ui.showCenterBanner(`Memory Echo Found: ${mem?.title || evt.memoryId} (+35 Threads)`, 3.2);
        this.particles.emit(evt.pos.x, evt.pos.y, evt.pos.z, '#FFE39E', 28, 9, 1.0, -3);
        break;
      }
      case 'side_portal': {
        this.returnAfterSide = { ...this.currentContent };
        this.ui.showCenterBanner(`Entering ${evt.portal.label}...`, 1.8);
        setTimeout(() => {
          this.launchContent({ kind: evt.portal.kind, id: evt.portal.targetId }, true, true);
        }, 700);
        break;
      }
      case 'ping':
        this.audio.play('pingChime');
        this.dyn.pingRing.position.set(evt.pos.x, Math.max(0.2, evt.pos.y - 1.1), evt.pos.z);
        this.dyn.pingRing.visible = true;
        this.dyn.pingTimer = 2.6;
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
      case 'boss_laser': this.audio.play('bossLaser'); break;
      case 'boss_hit':
      case 'orb_reflect':
      case 'breaker_bolt':
        this.audio.play('bossHit');
        this.physics.bodies.stitch.cameraShake = 0.28;
        this.physics.bodies.spark.cameraShake = 0.36;
        this.particles.emit(evt.to ? evt.to.x : evt.pos.x, evt.to ? evt.to.y : evt.pos.y, evt.to ? evt.to.z : evt.pos.z, '#67D3FF', 20, 9, 0.6, -6);
        break;
      case 'player_hit': this.audio.play('heartDown'); this.input.rumble(0, 220, 0.6, 0.9); break;
      case 'victory': this.audio.play('victory'); break;
      default: break;
    }
  }

  _handleLevelCompletion() {
    const req = this.currentContent;
    const state = this.activeLevel.state;
    const threadMult = this.physics.modifiers?.threadMult || 1;
    this.inGameplay = false;
    this.input.setGameplayActive(false);
    this.tethers.hideAll();

    if (req.kind === 'chapter') {
      const meta = getChapterMeta(req.id);
      const earned = Math.round(70 * threadMult);
      this.saves.completeChapter(req.id, meta.nextChapterId, earned);
      const showSummary = () => {
        this.ui.showVictory({
          eyebrow: `${meta.shortTitle} Complete`,
          title: meta.title,
          subtitle: meta.nextChapterId ? 'Next chapter unlocked and saved!' : 'Story Campaign complete — Infinite Loom awaits!',
          stats: [
            { val: `+${earned}`, lbl: 'Loom Threads' },
            { val: `${this.saves.getActive().completedChapters.length}/10`, lbl: 'Chapters Cleared' },
            { val: `${this.saves.getActive().memoriesFound.length}/20`, lbl: 'Memories Found' },
            { val: `${this.totalRevives}`, lbl: 'Co-op Revives' },
          ],
        });
      };
      if (meta.closingCutscene) this._playCutscene(meta.closingCutscene, showSummary);
      else showSummary();
    } else if (req.kind === 'rift') {
      const r = SIDE_RIFTS.find((x) => x.id === req.id);
      const earned = Math.round((r?.rewardThreads || 80) * threadMult);
      this.saves.completeSideRift(req.id, earned);
      this.ui.showVictory({
        eyebrow: 'Side Rift Cleared',
        title: r?.title || 'Side Rift',
        subtitle: this.returnAfterSide ? 'Ready to resume your Story Chapter!' : 'Bonus Loom Threads banked!',
        stats: [
          { val: `+${earned}`, lbl: 'Loom Threads' },
          { val: `${this.saves.getActive().completedSideRifts.length}/4`, lbl: 'Rifts Cleared' },
        ],
      });
    } else if (req.kind === 'minigame') {
      const win = state.minigame?.winnerRole || 'draw';
      this.saves.recordMinigameWin(win, 40);
      const score = this.saves.getActive().rivalryScore;
      this.ui.showVictory({
        eyebrow: 'Minigame Showdown',
        title: win === 'draw' ? 'Tie Match!' : `${win.toUpperCase()} Wins!`,
        subtitle: `Rivalry Standings — Stitch ${score.stitch} : ${score.spark} Spark`,
        stats: [
          { val: `${state.minigame?.scores.stitch ?? 0}`, lbl: 'Stitch Score' },
          { val: `${state.minigame?.scores.spark ?? 0}`, lbl: 'Spark Score' },
        ],
      });
    } else if (req.kind === 'expedition') {
      const earned = Math.round((state.expedition?.rewardThreads || 90) * threadMult);
      const res = this.saves.completeExpedition(req.tier, earned);
      this.ui.showVictory({
        eyebrow: `Infinite Loom Tier ${req.tier} Cleared`,
        title: state.expedition?.rankName || 'Expedition Complete',
        subtitle: `Unlocked Tier ${res.nextTier}! Spend Loom Threads in the Relic Workshop.`,
        stats: [
          { val: `+${earned}`, lbl: 'Loom Threads' },
          { val: `T${res.highestCleared}/50`, lbl: 'Best Tier' },
        ],
      });
    }
  }

  _handleNetMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'lobby_update' && this.mode === 'online-client') {
      this.hubSelection = msg.selection || this.hubSelection;
      this.localRole = msg.hostRole === 'stitch' ? 'spark' : 'stitch';
      this._refreshLobbyUI();
    } else if (msg.type === 'start_content' && this.mode === 'online-client') {
      this.launchContent(msg.req, false, msg.playOpeningCutscene);
    } else if (msg.type === 'client_state' && this.mode === 'online-host') {
      const role = msg.role || (this.localRole === 'stitch' ? 'spark' : 'stitch');
      const b = this.physics.bodies[role];
      if (b && msg.body) Object.assign(b, msg.body);
      if (msg.actions && this.activeLevel) {
        processAbilities(this.activeLevel.state, this.physics, { [role]: msg.actions }, (evt) => this._handleGameplayFx(evt));
      }
    } else if (msg.type === 'world_state' && this.mode === 'online-client') {
      const hostRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
      const hb = this.physics.bodies[hostRole];
      if (hb && msg.hostBody) {
        hb.x += (msg.hostBody.x - hb.x) * 0.45;
        hb.y += (msg.hostBody.y - hb.y) * 0.45;
        hb.z += (msg.hostBody.z - hb.z) * 0.45;
        Object.assign(hb, { yaw: msg.hostBody.yaw, camYaw: msg.hostBody.camYaw, camPitch: msg.hostBody.camPitch, scaleMode: msg.hostBody.scaleMode, animState: msg.hostBody.animState, hp: msg.hostBody.hp, downed: msg.hostBody.downed });
      }
      if (this.activeLevel && msg.level) {
        Object.assign(this.activeLevel.state, { objective: msg.level.objective, checkpointZone: msg.level.checkpointZone });
        if (msg.level.boss && this.activeLevel.state.boss) Object.assign(this.activeLevel.state.boss, msg.level.boss);
        if (msg.level.colliders) {
          for (const [id, cd] of Object.entries(msg.level.colliders)) {
            const c = this.physics.colliders.get(id);
            if (c) { c.x = cd.x; c.y = cd.y; c.z = cd.z; c.active = cd.active; }
          }
        }
        if (msg.level.props) {
          for (const [id, pd] of Object.entries(msg.level.props)) {
            const p = this.physics.props.get(id);
            if (p) { p.x = pd.x; p.y = pd.y; p.z = pd.z; p.frozenTimer = pd.frozenTimer; }
          }
        }
      }
    } else if (msg.type === 'fx_event') {
      this._handleGameplayFx(msg.evt, false);
    }
  }

  _popNextDialogue() {
    if (!this.dialogueQueue.length) return;
    const item = this.dialogueQueue.shift();
    if (typeof item === 'object' && item.text) {
      this.ui.showDialogue(item.speaker || 'Page-7', item.role || 'guide', item.text, 4.4);
      const tid = setTimeout(() => { if (this.inGameplay && !this.paused) this._popNextDialogue(); }, 4600);
      this.dialogueTimeouts.push(tid);
    }
  }

  _buildBotInput(botRole, dt) {
    const out = createEmptyInput();
    const bot = this.physics.bodies[botRole];
    const lead = this.physics.bodies[botRole === 'stitch' ? 'spark' : 'stitch'];
    if (bot.downed) { out.jumpJustPressed = Math.random() < dt * 4.5; return out; }

    let tx = lead.x + (botRole === 'stitch' ? -2.8 : 2.8);
    let tz = lead.z + 1.2;
    let action = null;
    if (this.botPingTimer > 0 && this.botPingTarget) {
      this.botPingTimer -= dt; tx = this.botPingTarget.x; tz = this.botPingTarget.z;
    } else if (this.activeLevel?.getBotHint) {
      const h = this.activeLevel.getBotHint(botRole);
      if (h && (Math.hypot(lead.x - bot.x, lead.z - bot.z) < 28 || this.activeLevel.state.boss)) {
        tx = h.x; tz = h.z; action = h.action;
      }
    }
    const dx = tx - bot.x;
    const dz = tz - bot.z;
    const d = Math.hypot(dx, dz);
    if (d > 1.2) { out.moveX = dx / d; out.moveZ = dz / d; }
    if (lead.downed && Math.hypot(lead.x - bot.x, lead.z - bot.z) < 3.6) out.interactHeld = true;
    if (action === 'primary' && Math.random() < dt * 1.4) out.primaryJustPressed = true;
    if (action === 'secondary' && Math.random() < dt * 1.4) out.secondaryJustPressed = true;
    if (action === 'secondary_hold') out.secondaryHeld = true;
    if (bot.camYaw !== 0) bot.camYaw *= 0.9;
    return out;
  }

  _stepSimulation(dt) {
    // Cutscene Playback Mode
    if (this.cutscene.isActive()) {
      const inp = this.input.sampleSlot(0, true, false);
      const skipHeld = inp.jumpHeld || this.input.keys.has('Space');
      this.cutscene.update(dt, skipHeld);
      const frame = this.cutscene.getFrameState();
      this.ui.updateCutsceneOverlay(frame);
      this.input.endFrame();
      return;
    }

    if (!this.inGameplay || this.paused) {
      this.input.pollMenuNavigation(dt);
      return;
    }

    this.totalRunTime += dt;
    this.saveAccum += dt;
    this.saves.recordPlayTime(dt);
    if (this.saveAccum > 15) { this.saveAccum = 0; this.saves.persist(); }

    this.physics.beginStep();
    const p0 = this.input.sampleSlot(0, true, this.mode === 'local-coop');
    const p1 = this.mode === 'local-coop' ? this.input.sampleSlot(1, false, true) : null;

    if (p0.pauseJustPressed) { this.setPaused(true); this.input.endFrame(); return; }
    if (p0.viewJustPressed) { this.splitScreen = !this.splitScreen; this.ui.showToast(this.splitScreen ? 'Split-Screen ON' : 'Full-Screen ON'); }
    if (p0.swapJustPressed && this.mode === 'solo-practice') {
      this.localRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
      this.ui.showToast(`Now controlling ${this.localRole.toUpperCase()}`);
    }

    const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
    const inputsByRole = { stitch: createEmptyInput(), spark: createEmptyInput() };
    inputsByRole[this.localRole] = p0;
    if (this.mode === 'local-coop') inputsByRole[partnerRole] = p1;
    else if (this.mode === 'solo-practice' || (this.mode === 'online-host' && !this.net.partnerConnected)) {
      inputsByRole[partnerRole] = this._buildBotInput(partnerRole, dt);
    }

    if (this.mode !== 'online-client') {
      this.activeLevel.update(dt, (evt) => this._handleGameplayFx(evt));
      processAbilities(this.activeLevel.state, this.physics, inputsByRole, (evt) => this._handleGameplayFx(evt));
    }

    this.physics.stepBody(this.localRole, inputsByRole[this.localRole], dt);
    if (this.mode !== 'online-client') this.physics.stepBody(partnerRole, inputsByRole[partnerRole], dt);

    const lb = this.physics.bodies[this.localRole];
    for (const ev of lb.events) {
      if (ev === 'jump') this.audio.play('jump');
      else if (ev === 'double_jump') this.audio.play('doubleJump');
      else if (ev === 'wall_jump') { this.audio.play('wall_jump'); this.particles.emit(lb.x, lb.y + 0.8, lb.z, '#F5C469', 6, 4, 0.35, -6); }
      else if (ev === 'mantle') this.audio.play('mantle');
      else if (ev === 'bounce') this.audio.play('bounce');
      else if (ev === 'dash') this.audio.play('dash');
      else if (ev === 'land') { this.audio.play('land'); this.particles.emit(lb.x, lb.y + 0.1, lb.z, '#D7E0EA', 5, 3, 0.3, -4); }
      else if (ev === 'downed') this.audio.play('heartDown');
    }

    if (this.activeLevel.state.dialogueQueue?.length) {
      this.dialogueQueue.push(...this.activeLevel.state.dialogueQueue);
      this.activeLevel.state.dialogueQueue = [];
      this._popNextDialogue();
    }

    if (this.activeLevel.state.completed && this.mode !== 'online-client') {
      this.activeLevel.state.completed = false;
      this._handleLevelCompletion();
    }

    // 30Hz Multiplayer Sync
    this.syncAccum += dt;
    if (this.syncAccum >= 1 / 30 && this.net.partnerConnected) {
      this.syncAccum = 0;
      if (this.mode === 'online-host') {
        const colliders = {};
        for (const [id, c] of this.physics.colliders.entries()) {
          if (!c.tags.includes('prop_proxy')) colliders[id] = { x: c.x, y: c.y, z: c.z, active: c.active };
        }
        const props = {};
        for (const [id, p] of this.physics.props.entries()) props[id] = { x: p.x, y: p.y, z: p.z, frozenTimer: p.frozenTimer };
        this.net.send({
          type: 'world_state',
          hostBody: { x: lb.x, y: lb.y, z: lb.z, yaw: lb.yaw, camYaw: lb.camYaw, camPitch: lb.camPitch, scaleMode: lb.scaleMode, animState: lb.animState, hp: lb.hp, downed: lb.downed },
          level: {
            objective: this.activeLevel.state.objective,
            checkpointZone: this.activeLevel.state.checkpointZone,
            boss: this.activeLevel.state.boss ? { hp: this.activeLevel.state.boss.hp, phase: this.activeLevel.state.boss.phase, shieldAngle: this.activeLevel.state.boss.shieldAngle, coreExposed: this.activeLevel.state.boss.coreExposed, defeated: this.activeLevel.state.boss.defeated } : null,
            colliders,
            props,
          },
        });
      } else if (this.mode === 'online-client') {
        this.net.send({
          type: 'client_state',
          role: this.localRole,
          body: { x: lb.x, y: lb.y, z: lb.z, vx: lb.vx, vy: lb.vy, vz: lb.vz, yaw: lb.yaw, camYaw: lb.camYaw, camPitch: lb.camPitch, scaleMode: lb.scaleMode, animState: lb.animState, grounded: lb.grounded },
          actions: p0.primaryJustPressed || p0.secondaryJustPressed || p0.secondaryHeld || p0.interactHeld || p0.pingJustPressed
            ? { primaryJustPressed: p0.primaryJustPressed, secondaryJustPressed: p0.secondaryJustPressed, secondaryHeld: p0.secondaryHeld, interactHeld: p0.interactHeld, pingJustPressed: p0.pingJustPressed } : null,
        });
      }
    }

    this.input.endFrame();
  }

  _updateCameraForBody(camera, body, aspect) {
    const speed = Math.hypot(body.vx, body.vz);
    const targetFov = 60 + Math.min(11, Math.max(0, (speed - 8) * 0.9));
    camera.fov += (targetFov - camera.fov) * 0.12;
    camera.aspect = Math.max(0.4, aspect);
    camera.updateProjectionMatrix();

    const dist = body.scaleMode === 'giant' ? 14.0 : body.scaleMode === 'tiny' ? 7.2 : 10.6;
    const pivotY = body.y + (body.scaleMode === 'giant' ? 3.4 : body.scaleMode === 'tiny' ? 1.1 : 2.15);
    const ox = Math.sin(body.camYaw) * Math.cos(body.camPitch) * dist;
    const oy = Math.sin(body.camPitch) * dist;
    const oz = Math.cos(body.camYaw) * Math.cos(body.camPitch) * dist;
    const len = Math.hypot(ox, oy, oz) || 1;
    const hit = this.physics.raycast({ x: body.x, y: pivotY, z: body.z }, { x: ox / len, y: oy / len, z: oz / len }, dist);
    const safeDist = hit ? Math.max(2.6, hit.dist - 0.5) : dist;
    const shake = body.cameraShake > 0.01 ? (Math.random() - 0.5) * body.cameraShake * 0.45 : 0;
    camera.position.set(body.x + (ox / len) * safeDist + shake, Math.max(1.2, pivotY + (oy / len) * safeDist + shake), body.z + (oz / len) * safeDist);
    camera.lookAt(body.x, pivotY - 0.3, body.z);
  }

  _syncVisuals(dt) {
    const time = performance.now() * 0.001;
    this.biomeEnv?.update?.(dt, time);

    // Cutscene character choreography override
    if (this.cutscene.isActive()) {
      const f = this.cutscene.getFrameState();
      if (f) {
        if (f.stitchState?.pos) {
          this.stitchRig.root.visible = true;
          const sMock = { x: f.stitchState.pos[0], y: f.stitchState.pos[1], z: f.stitchState.pos[2], yaw: f.stitchState.facingYaw, vx: 0, vz: 0, animState: 'idle', animTime: time, downed: false, invulnTimer: 0, landSquash: 0, turnRate: 0 };
          animateCharacterRig(this.stitchRig, sMock, dt, 1.0, f.stitchState.pose);
        } else {
          this.stitchRig.root.visible = false;
        }
        if (f.sparkState?.pos) {
          this.sparkRig.root.visible = true;
          const kMock = { x: f.sparkState.pos[0], y: f.sparkState.pos[1], z: f.sparkState.pos[2], yaw: f.sparkState.facingYaw, vx: 0, vz: 0, animState: 'idle', animTime: time, downed: false, invulnTimer: 0, landSquash: 0, turnRate: 0 };
          animateCharacterRig(this.sparkRig, kMock, dt, 1.0, f.sparkState.pose);
        } else {
          this.sparkRig.root.visible = false;
        }
        if (f.guideState?.pos) {
          this.guideRig.group.visible = true;
          this.guideRig.group.position.set(f.guideState.pos[0], f.guideState.pos[1], f.guideState.pos[2]);
          this.guideRig.update?.(dt, time);
        } else {
          this.guideRig.group.visible = false;
        }
      }
      this.particles.update(dt);
      return;
    }

    this.stitchRig.root.visible = true;
    this.sparkRig.root.visible = true;
    this.guideRig.group.visible = true;

    if (!this.activeLevel) return;
    const state = this.activeLevel.state;

    for (const [id, c] of this.physics.colliders.entries()) {
      const m = this.colliderMeshes.get(id);
      if (!m) continue;
      m.visible = c.active;
      m.position.set(c.x, c.y, c.z);
    }
    for (const [id, p] of this.physics.props.entries()) {
      const entry = this.propMeshes.get(id);
      if (!entry) continue;
      entry.mesh.position.set(p.x, p.y, p.z);
      if (entry.mat.emissive) {
        entry.mat.emissive.set(p.frozenTimer > 0 ? '#E09F3E' : '#000000');
        entry.mat.emissiveIntensity = p.frozenTimer > 0 ? 1.1 : 0;
      }
    }

    animateCharacterRig(this.stitchRig, this.physics.bodies.stitch, dt, SCALE_MODES[this.physics.bodies.stitch.scaleMode]?.scale || 1);
    animateCharacterRig(this.sparkRig, this.physics.bodies.spark, dt, SCALE_MODES[this.physics.bodies.spark.scaleMode]?.scale || 1);

    if (state.guidePos) {
      this.guideRig.group.position.set(state.guidePos.x, state.guidePos.y, state.guidePos.z);
      this.guideRig.group.lookAt(this.physics.bodies[this.localRole].x, state.guidePos.y, this.physics.bodies[this.localRole].z);
      this.guideRig.update?.(dt, time);
    }

    // Echo clone & Deployed Sun-Lantern
    const ec = state.mechanics?.echoClone;
    this.echoMesh.visible = Boolean(ec);
    if (ec) this.echoMesh.position.set(ec.x, ec.y, ec.z);
    const lp = state.mechanics?.deployedLanternPos;
    this.lanternMesh.visible = Boolean(lp);
    if (lp) this.lanternMesh.position.set(lp.x, lp.y + Math.sin(time * 3) * 0.15, lp.z);

    // Tether cables & beams!
    const sp = this.physics.bodies.spark;
    const st = this.physics.bodies.stitch;
    this.tethers.updateBeam('rope', { x: sp.x, y: sp.y + 1.2, z: sp.z }, sp.ropeAnchor, '#67D3FF', Boolean(sp.ropeAnchor), 0.08);
    if (state.boss && !state.boss.defeated) {
      this.tethers.updateBeam('boss_s', { x: st.x, y: st.y + 1.2, z: st.z }, state.boss, '#F5C469', Boolean(state.boss.stitchChanneling), 0.18);
      this.tethers.updateBeam('boss_k', { x: sp.x, y: sp.y + 1.2, z: sp.z }, state.boss, '#67D3FF', Boolean(state.boss.sparkChanneling), 0.18);
    } else {
      this.tethers.updateBeam('boss_s', null, null, null, false);
      this.tethers.updateBeam('boss_k', null, null, null, false);
    }

    // Hooks, Shrines, Side Portals, Spore Caps, Gravity Wells, Exit Portal
    this.dyn.grappleHooks.forEach((m, idx) => {
      const h = state.puzzle?.grappleHooks[idx];
      if (h) { m.position.set(h.x, h.y, h.z); m.rotation.y += dt * 2.2; }
    });
    this.dyn.shrines.forEach((s) => { s.mesh.visible = !s.ref.collected; s.mesh.rotation.y += dt * 1.8; });
    this.dyn.sidePortals.forEach((spv) => { spv.mesh.rotation.z += dt * 1.6; });
    this.dyn.sporeMeshes.forEach((sv) => { sv.mesh.scale.setScalar(sv.ref.sprouted ? 1.4 : 0.72); });
    this.dyn.gravityMeshes.forEach((gv) => { gv.mesh.visible = Boolean(gv.ref.active); gv.mesh.rotation.y += dt * 1.2; });
    if (this.dyn.portal) this.dyn.portal.children[0].rotation.z += dt * 1.2;

    if (this.dyn.pingTimer > 0) {
      this.dyn.pingTimer -= dt;
      this.dyn.pingRing.scale.setScalar(1 + Math.sin(this.dyn.pingTimer * 8) * 0.25);
      if (this.dyn.pingTimer <= 0) this.dyn.pingRing.visible = false;
    }

    if (this.dyn.bossRig && state.boss) {
      this.dyn.bossRig.root.visible = !state.boss.defeated;
      this.dyn.bossRig.updateVisual?.(state.boss, dt, time);

      // Boss shockwaves / orbs / meteors
      while (this.dyn.shockwaveMeshes.length < (state.boss.shockwaves?.length || 0)) {
        const sw = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 8, 40), new THREE.MeshBasicMaterial({ color: '#FF6B52', transparent: true, opacity: 0.9 }));
        sw.rotation.x = Math.PI / 2;
        this.worldGroup.add(sw);
        this.dyn.shockwaveMeshes.push(sw);
      }
      this.dyn.shockwaveMeshes.forEach((m, idx) => {
        const sw = state.boss.shockwaves?.[idx];
        m.visible = Boolean(sw);
        if (sw) { m.position.set(state.boss.x, sw.y || 1.0, state.boss.z); m.scale.set(sw.r, sw.r, 1); }
      });

      while (this.dyn.orbMeshes.length < (state.boss.orbs?.length || 0)) {
        const om = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), new THREE.MeshStandardMaterial({ color: '#FF7D45', emissive: '#FF5E47', emissiveIntensity: 1.8 }));
        this.worldGroup.add(om);
        this.dyn.orbMeshes.push(om);
      }
      this.dyn.orbMeshes.forEach((m, idx) => {
        const o = state.boss.orbs?.[idx];
        m.visible = Boolean(o);
        if (o) {
          m.position.set(o.x, o.y, o.z);
          m.material.color.set(o.frozen ? '#F5C469' : o.reflected ? '#67D3FF' : '#FF7D45');
          m.material.emissive.set(o.frozen ? '#E09F3E' : o.reflected ? '#0EA5E9' : '#FF5E47');
        }
      });

      while (this.dyn.meteorMeshes.length < (state.boss.meteors?.length || 0)) {
        const mt = new THREE.Mesh(new THREE.RingGeometry(0.4, 2.3, 24), new THREE.MeshBasicMaterial({ color: '#E05A47', side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
        mt.rotation.x = -Math.PI / 2;
        this.worldGroup.add(mt);
        this.dyn.meteorMeshes.push(mt);
      }
      this.dyn.meteorMeshes.forEach((m, idx) => {
        const mt = state.boss.meteors?.[idx];
        m.visible = Boolean(mt);
        if (mt) { m.position.set(mt.x, 0.9, mt.z); const s = 0.5 + (mt.timer / mt.maxTimer) * 0.5; m.scale.set(s, s, 1); }
      });
    }

    this.particles.update(dt);
  }

  _renderFrame() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    if (this.cutscene.isActive()) {
      const f = this.cutscene.getFrameState();
      if (f) {
        this.camLeft.fov = 52;
        this.camLeft.aspect = w / Math.max(1, h);
        this.camLeft.updateProjectionMatrix();
        this.camLeft.position.set(f.camPos[0], f.camPos[1], f.camPos[2]);
        this.camLeft.lookAt(f.lookAt[0], f.lookAt[1], f.lookAt[2]);
      }
      this.postFx.render({ camLeft: this.camLeft, camRight: this.camLeft, splitScreen: false, width: w, height: h });
      this.ui.updatePartnerMarker(false);
      return;
    }

    if (!this.inGameplay) {
      const t = performance.now() * 0.00022;
      this.camLeft.fov = 58;
      this.camLeft.aspect = w / Math.max(1, h);
      this.camLeft.updateProjectionMatrix();
      this.camLeft.position.set(Math.sin(t) * 18, 12, 16 + Math.cos(t) * 5);
      this.camLeft.lookAt(0, 3, -18);
      this.postFx.render({ camLeft: this.camLeft, camRight: this.camLeft, splitScreen: false, width: w, height: h });
      this.ui.updatePartnerMarker(false);
      return;
    }

    const leftBody = this.physics.bodies[this.localRole];
    const partnerRole = this.localRole === 'stitch' ? 'spark' : 'stitch';
    const rightBody = this.physics.bodies[partnerRole];

    if (this.splitScreen) {
      const half = Math.floor(w / 2);
      this._updateCameraForBody(this.camLeft, leftBody, half / Math.max(1, h));
      this._updateCameraForBody(this.camRight, rightBody, (w - half) / Math.max(1, h));
      this.postFx.render({ camLeft: this.camLeft, camRight: this.camRight, splitScreen: true, width: w, height: h });
      this.ui.updatePartnerMarker(false);
    } else {
      this._updateCameraForBody(this.camLeft, leftBody, w / Math.max(1, h));
      this.postFx.render({ camLeft: this.camLeft, camRight: this.camLeft, splitScreen: false, width: w, height: h });
      const pos = new THREE.Vector3(rightBody.x, rightBody.y + 2.2, rightBody.z).project(this.camLeft);
      const dist = Math.round(Math.hypot(rightBody.x - leftBody.x, rightBody.z - leftBody.z));
      this.ui.updatePartnerMarker(true, Math.max(48, Math.min(w - 48, (pos.x * 0.5 + 0.5) * w)), Math.max(64, Math.min(h - 64, (-pos.y * 0.5 + 0.5) * h)), `${partnerRole.toUpperCase()} · ${dist}m`);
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
          label: this.activeLabel,
          state: this.activeLevel.state,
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

window.addEventListener('DOMContentLoaded', () => { new GameApp(); });

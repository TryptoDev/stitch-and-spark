import { ACTS, CHAPTERS, SIDE_RIFTS, MINIGAMES, RELICS, SKINS, getKitForLevel } from './constants.js';
import { CUTSCENES, MEMORY_ECHOES } from './cutscenes/story_scripts.js';
import { getExpeditionPreview } from './levels/index.js';

export class UIController {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.screen = 'title';
    this.activeTab = 'story';
    this.focusIndex = 0;
    this.dialogueTimer = 0;
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this._cacheElements();
    this._bindEvents();
    this.setScreen('title');
  }

  _cacheElements() {
    this.els = {
      screens: {
        title: document.getElementById('screen-title'),
        lobby: document.getElementById('screen-lobby'),
        join: document.getElementById('screen-join'),
        memory: document.getElementById('screen-memory'),
        settings: document.getElementById('screen-settings'),
        paused: document.getElementById('screen-paused'),
        victory: document.getElementById('screen-victory'),
      },
      hud: document.getElementById('hud-overlay'),
      cutscene: document.getElementById('cutscene-overlay'),
      csTitle: document.getElementById('cs-title-label'),
      csSpeaker: document.getElementById('cs-speaker-label'),
      csLine: document.getElementById('cs-line-text'),
      csShotCount: document.getElementById('cs-shot-counter'),
      csSkipFill: document.getElementById('cs-skip-fill'),
      splitDivider: document.getElementById('split-divider'),
      partnerMarker: document.getElementById('partner-marker'),
      controllerBadge: document.getElementById('controller-status-text'),
      controllerDot: document.getElementById('controller-status-dot'),
      saveSlotsRow: document.getElementById('save-slots-row'),
      saveSummaryStats: document.getElementById('save-summary-stats'),
      // Lobby Hub
      lobbyTitle: document.getElementById('lobby-mode-title'),
      lobbyStatus: document.getElementById('lobby-status-text'),
      lobbyPing: document.getElementById('lobby-ping-badge'),
      hubThreads: document.getElementById('hub-threads-badge'),
      roomCodeWrap: document.getElementById('lobby-code-wrap'),
      roomCodeValue: document.getElementById('lobby-room-code'),
      directIpWrap: document.getElementById('lobby-ip-wrap'),
      directIpValue: document.getElementById('lobby-direct-ip'),
      pickStitch: document.getElementById('btn-pick-stitch'),
      pickSpark: document.getElementById('btn-pick-spark'),
      stitchOwner: document.getElementById('stitch-owner-tag'),
      sparkOwner: document.getElementById('spark-owner-tag'),
      actsList: document.getElementById('acts-chapter-list'),
      riftsGrid: document.getElementById('rifts-grid'),
      minigamesGrid: document.getElementById('minigames-grid'),
      rivalryStitch: document.getElementById('rivalry-stitch-score'),
      rivalrySpark: document.getElementById('rivalry-spark-score'),
      expTierInput: document.getElementById('input-exp-tier'),
      expSeedInput: document.getElementById('input-exp-seed'),
      expPreviewBox: document.getElementById('expedition-preview-box'),
      relicsGrid: document.getElementById('relics-grid'),
      skinsGrid: document.getElementById('skins-grid'),
      cutscenesGrid: document.getElementById('cutscenes-grid'),
      memoriesGrid: document.getElementById('memories-grid'),
      memoriesCountLbl: document.getElementById('memories-count-lbl'),
      btnLaunch: document.getElementById('btn-lobby-launch'),
      // Join
      joinInput: document.getElementById('input-join-target'),
      joinError: document.getElementById('join-error-text'),
      // Memory reader
      memDate: document.getElementById('mem-date-label'),
      memTitle: document.getElementById('mem-title-label'),
      memSummary: document.getElementById('mem-summary-text'),
      memTranscript: document.getElementById('mem-transcript-box'),
      // HUD
      hudChapter: document.getElementById('hud-chapter-label'),
      hudObjective: document.getElementById('hud-objective-text'),
      hudPing: document.getElementById('hud-ping-text'),
      hudViewLabel: document.getElementById('hud-view-label'),
      bossBarWrap: document.getElementById('boss-bar-wrap'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossPhaseText: document.getElementById('boss-phase-text'),
      mgBarWrap: document.getElementById('mg-bar-wrap'),
      mgScoreStitch: document.getElementById('mg-score-stitch'),
      mgScoreSpark: document.getElementById('mg-score-spark'),
      mgTimerText: document.getElementById('mg-timer-text'),
      leftName: document.getElementById('hud-left-name'),
      leftHp: document.getElementById('hud-left-hp'),
      leftAbility: document.getElementById('hud-left-ability'),
      leftPrompts: document.getElementById('hud-left-prompts'),
      rightName: document.getElementById('hud-right-name'),
      rightHp: document.getElementById('hud-right-hp'),
      rightAbility: document.getElementById('hud-right-ability'),
      rightPrompts: document.getElementById('hud-right-prompts'),
      dialogueBox: document.getElementById('dialogue-box'),
      dialogueSpeaker: document.getElementById('dialogue-speaker'),
      dialogueText: document.getElementById('dialogue-text'),
      toast: document.getElementById('hud-toast'),
      centerBanner: document.getElementById('center-banner'),
      // Settings
      gfxQuality: document.getElementById('setting-gfx-quality'),
      volMaster: document.getElementById('setting-vol-master'),
      volMusic: document.getElementById('setting-vol-music'),
      volSfx: document.getElementById('setting-vol-sfx'),
      camSens: document.getElementById('setting-cam-sens'),
      invertY: document.getElementById('setting-invert-y'),
      voiceTts: document.getElementById('setting-voice-tts'),
      // Victory
      victoryEyebrow: document.getElementById('victory-eyebrow'),
      victoryTitle: document.getElementById('victory-title'),
      victorySub: document.getElementById('victory-sub'),
      victoryStats: document.getElementById('victory-stats-grid'),
      btnQuit: document.getElementById('btn-quit'),
    };
  }

  _bindEvents() {
    const on = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);

    on('btn-host-online', () => this.cb.onHostOnline?.());
    on('btn-open-join', () => this.cb.onOpenJoin?.());
    on('btn-local-coop', () => this.cb.onLocalCoop?.());
    on('btn-solo-practice', () => this.cb.onSoloPractice?.());
    on('btn-open-settings', () => this.cb.onOpenSettings?.('title'));
    on('btn-quit', () => this.cb.onQuit?.());

    on('btn-copy-code', () => this.cb.onCopyRoomCode?.());
    on('btn-copy-ip', () => this.cb.onCopyDirectIp?.());
    on('btn-pick-stitch', () => this.cb.onPickRole?.('stitch'));
    on('btn-pick-spark', () => this.cb.onPickRole?.('spark'));
    on('btn-lobby-launch', () => this.cb.onLaunchSelected?.());
    on('btn-lobby-back', () => this.cb.onLeaveLobby?.());

    on('btn-join-submit', () => this.cb.onJoinSubmit?.(this.els.joinInput.value));
    on('btn-join-paste', async () => {
      try { this.els.joinInput.value = (await navigator.clipboard.readText()).trim(); } catch (_) {}
    });
    on('btn-join-back', () => this.setScreen('title'));
    this.els.joinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.cb.onJoinSubmit?.(this.els.joinInput.value);
    });

    on('btn-memory-close', () => this.setScreen('lobby'));
    on('btn-settings-back', () => this.cb.onCloseSettings?.());
    on('btn-toggle-fullscreen', () => this.cb.onToggleFullscreen?.());

    on('btn-pause-resume', () => this.cb.onResume?.());
    on('btn-pause-view', () => this.cb.onToggleSplitScreen?.());
    on('btn-pause-settings', () => this.cb.onOpenSettings?.('paused'));
    on('btn-pause-next', () => this.cb.onNextChapter?.());
    on('btn-pause-hub', () => this.cb.onOpenHub?.());
    on('btn-pause-restart', () => this.cb.onRestartLevel?.());
    on('btn-pause-menu', () => this.cb.onReturnToMenu?.());

    on('btn-victory-hub', () => this.cb.onOpenHub?.());
    on('btn-victory-menu', () => this.cb.onVictoryContinue?.());

    // Tabs
    document.querySelectorAll('.hub-tab').forEach((tab) => {
      tab.addEventListener('click', () => this.setTab(tab.dataset.tab));
    });

    // Expedition controls
    const updateExp = () => {
      const tier = Math.max(1, Math.min(50, Number(this.els.expTierInput?.value) || 1));
      const seed = (this.els.expSeedInput?.value || 'LOOM-1').trim().toUpperCase();
      this.cb.onExpeditionConfigChange?.(tier, seed);
      this.renderExpeditionPreview(tier, seed);
    };
    this.els.expTierInput?.addEventListener('input', updateExp);
    this.els.expSeedInput?.addEventListener('input', updateExp);
    on('btn-exp-rand-seed', () => {
      const r = `LOOM-${Math.floor(100 + Math.random() * 899)}`;
      if (this.els.expSeedInput) this.els.expSeedInput.value = r;
      updateExp();
    });

    // Settings inputs
    this.els.gfxQuality?.addEventListener('change', (e) => this.cb.onQualityChange?.(e.target.value));
    this.els.volMaster?.addEventListener('input', (e) => this.cb.onVolumeChange?.('master', Number(e.target.value) / 100));
    this.els.volMusic?.addEventListener('input', (e) => this.cb.onVolumeChange?.('music', Number(e.target.value) / 100));
    this.els.volSfx?.addEventListener('input', (e) => this.cb.onVolumeChange?.('sfx', Number(e.target.value) / 100));
    this.els.camSens?.addEventListener('input', (e) => this.cb.onSensChange?.(Number(e.target.value) / 100));
    this.els.invertY?.addEventListener('change', (e) => this.cb.onInvertYChange?.(e.target.checked));
    this.els.voiceTts?.addEventListener('change', (e) => this.cb.onVoiceChange?.(e.target.checked));

    if (this.els.btnQuit && !window.electronAPI?.isDesktop) this.els.btnQuit.style.display = 'none';
  }

  setScreen(name) {
    this.screen = name;
    Object.entries(this.els.screens).forEach(([k, el]) => {
      el?.classList.toggle('hidden', k !== name);
    });
    this.els.hud?.classList.toggle('hidden', name !== 'playing');
    this.els.cutscene?.classList.toggle('hidden', name !== 'cutscene');
    if (name === 'cutscene') this.els.splitDivider?.classList.add('hidden');
    this.focusIndex = 0;
    this._applyGamepadFocus(false);
  }

  setTab(tabId) {
    this.activeTab = tabId;
    document.querySelectorAll('.hub-tab').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabId));
    ['story', 'rifts', 'minigames', 'expeditions', 'theater'].forEach((id) => {
      document.getElementById(`tab-${id}`)?.classList.toggle('hidden', id !== tabId);
    });
    this.cb.onTabChange?.(tabId);
  }

  renderSaveStrip(saveData, activeSlot) {
    if (this.els.saveSlotsRow) {
      this.els.saveSlotsRow.innerHTML = '';
      saveData.slots.forEach((slot, idx) => {
        const b = document.createElement('button');
        b.className = `slot-btn ${idx === activeSlot ? 'active' : ''}`;
        b.dataset.nav = '1';
        const hrs = (slot.playTimeSec / 3600).toFixed(1);
        b.textContent = `Slot ${idx + 1} · ${slot.completedChapters.length}/10 Ch (${hrs}h)`;
        b.addEventListener('click', () => this.cb.onSelectSlot?.(idx));
        this.els.saveSlotsRow.appendChild(b);
      });
    }
    if (this.els.saveSummaryStats) {
      const s = saveData.slots[activeSlot];
      this.els.saveSummaryStats.innerHTML = `
        <span>Chapters <b>${s.completedChapters.length}/10</b></span>
        <span>Rifts <b>${s.completedSideRifts.length}/4</b></span>
        <span>Memories <b>${s.memoriesFound.length}/20</b></span>
        <span>Loom Tier <b>T${s.expeditionTier}</b></span>
        <span>Threads <b>${s.loomThreads}</b></span>
        <span>Rivalry <b>${s.rivalryScore.stitch}–${s.rivalryScore.spark}</b></span>
      `;
    }
  }

  renderExpeditionPreview(tier, seed) {
    if (!this.els.expPreviewBox) return;
    const p = getExpeditionPreview(tier, seed);
    this.els.expPreviewBox.innerHTML = `
      <div>
        <h4>Tier ${p.tier} · ${p.rankName} (${p.biome.toUpperCase()})</h4>
        <p>${p.roomCount} Chained Co-op Rooms · Boss: <b>${p.bossName}</b> · Modifiers: ${p.modifiers.map((m) => m.label).join(', ')}</p>
      </div>
      <span class="threads-badge">+${p.rewardThreads} Threads</span>
    `;
  }

  updateLobby({ mode, roomCode, directHostInfo, statusText, rttMs, localRole, partnerRole, selection, saveSlot, partnerConnected }) {
    const isOnline = mode === 'online-host' || mode === 'online-client';
    if (this.els.lobbyTitle) {
      this.els.lobbyTitle.textContent =
        mode === 'online-host' ? 'Online Co-op Campaign Hub (Host)'
        : mode === 'online-client' ? 'Online Co-op Campaign Hub (Joined)'
        : mode === 'local-coop' ? 'Local Split-Screen Hub'
        : 'Campaign Hub · Solo & Bot Mode';
    }
    if (this.els.hubThreads) this.els.hubThreads.textContent = `${saveSlot.loomThreads} Loom Threads`;
    this.els.roomCodeWrap?.classList.toggle('hidden', !roomCode);
    if (this.els.roomCodeValue && roomCode) this.els.roomCodeValue.textContent = roomCode;

    const addrs = directHostInfo?.addresses || [];
    const showIp = Boolean(directHostInfo?.running && addrs.length > 0 && mode === 'online-host');
    this.els.directIpWrap?.classList.toggle('hidden', !showIp);
    if (showIp && this.els.directIpValue) this.els.directIpValue.textContent = `${addrs[0].address}:${directHostInfo.port}`;
    if (this.els.lobbyStatus && statusText) this.els.lobbyStatus.textContent = statusText;
    if (this.els.lobbyPing) {
      this.els.lobbyPing.textContent = isOnline && partnerConnected
        ? (rttMs > 0 ? `${rttMs} ms` : 'Connected')
        : mode === 'local-coop' ? '2 Local Players' : 'AI Partner';
    }

    const ownerTag = (role) => role === localRole ? (mode === 'local-coop' ? 'P1' : 'You')
      : role === partnerRole ? (mode === 'solo-practice' ? 'AI Bot' : mode === 'local-coop' ? 'P2' : partnerConnected ? 'Friend' : 'Open')
      : 'Open';
    if (this.els.stitchOwner) this.els.stitchOwner.textContent = ownerTag('stitch');
    if (this.els.sparkOwner) this.els.sparkOwner.textContent = ownerTag('spark');
    this.els.pickStitch?.classList.toggle('selected', localRole === 'stitch');
    this.els.pickSpark?.classList.toggle('selected', localRole === 'spark');

    // TAB 1: Story Acts I-V
    if (this.els.actsList) {
      this.els.actsList.innerHTML = '';
      ACTS.forEach((act) => {
        const row = document.createElement('div');
        row.className = 'act-row';
        const kit = getKitForLevel(act.kit);
        row.innerHTML = `<div class="act-header"><h4>${act.roman}: ${act.title}</h4><span>${kit.name}</span></div><div class="act-chapters"></div>`;
        const box = row.querySelector('.act-chapters');
        act.chapters.forEach((chId) => {
          const ch = CHAPTERS.find((c) => c.id === chId);
          if (!ch) return;
          const cleared = saveSlot.completedChapters.includes(ch.id);
          const selected = selection.kind === 'chapter' && selection.id === ch.id;
          const btn = document.createElement('button');
          btn.className = `item-card ${selected ? 'selected' : ''} ${cleared ? 'cleared' : ''}`;
          btn.dataset.nav = '1';
          btn.innerHTML = `
            <div class="item-card-top"><span class="item-title">${ch.shortTitle} · ${ch.title}</span><span class="item-tag">${cleared ? 'Cleared' : `~${ch.estimatedMins}m`}</span></div>
            <span class="item-desc">${ch.description}</span>
          `;
          btn.addEventListener('click', () => this.cb.onSelectContent?.({ kind: 'chapter', id: ch.id }));
          box.appendChild(btn);
        });
        this.els.actsList.appendChild(row);
      });
    }

    // TAB 2: Side Rifts
    if (this.els.riftsGrid) {
      this.els.riftsGrid.innerHTML = '';
      SIDE_RIFTS.forEach((r) => {
        const cleared = saveSlot.completedSideRifts.includes(r.id);
        const selected = selection.kind === 'rift' && selection.id === r.id;
        const btn = document.createElement('button');
        btn.className = `item-card ${selected ? 'selected' : ''} ${cleared ? 'cleared' : ''}`;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${r.title}</span><span class="item-tag">${cleared ? 'Cleared' : `+${r.rewardThreads} Threads`}</span></div>
          <span class="item-desc">${r.desc}</span>
          <span class="item-meta">${r.subtitle} · ${r.biome.toUpperCase()}</span>
        `;
        btn.addEventListener('click', () => this.cb.onSelectContent?.({ kind: 'rift', id: r.id }));
        this.els.riftsGrid.appendChild(btn);
      });
    }

    // TAB 3: Minigames
    if (this.els.rivalryStitch) this.els.rivalryStitch.textContent = String(saveSlot.rivalryScore.stitch);
    if (this.els.rivalrySpark) this.els.rivalrySpark.textContent = String(saveSlot.rivalryScore.spark);
    if (this.els.minigamesGrid) {
      this.els.minigamesGrid.innerHTML = '';
      MINIGAMES.forEach((mg) => {
        const selected = selection.kind === 'minigame' && selection.id === mg.id;
        const btn = document.createElement('button');
        btn.className = `item-card ${selected ? 'selected' : ''}`;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${mg.title}</span><span class="item-tag">${mg.biome}</span></div>
          <span class="item-desc">${mg.desc}</span>
        `;
        btn.addEventListener('click', () => this.cb.onSelectContent?.({ kind: 'minigame', id: mg.id }));
        this.els.minigamesGrid.appendChild(btn);
      });
    }

    // TAB 4: Infinite Loom Expeditions + Relics + Skins
    this.renderExpeditionPreview(Number(this.els.expTierInput?.value) || saveSlot.expeditionTier || 1, this.els.expSeedInput?.value || 'LOOM-1');
    if (this.els.relicsGrid) {
      this.els.relicsGrid.innerHTML = '';
      RELICS.forEach((rel) => {
        const owned = saveSlot.unlockedRelics.includes(rel.id);
        const equipped = saveSlot.equippedRelics.includes(rel.id);
        const btn = document.createElement('button');
        btn.className = `item-card ${equipped ? 'equipped' : owned ? 'cleared' : ''}`;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${rel.name}</span><span class="item-tag">${equipped ? 'EQUIPPED' : owned ? 'OWNED' : `${rel.cost} T`}</span></div>
          <span class="item-desc">${rel.desc}</span>
        `;
        btn.addEventListener('click', () => this.cb.onRelicClick?.(rel));
        this.els.relicsGrid.appendChild(btn);
      });
    }
    if (this.els.skinsGrid) {
      this.els.skinsGrid.innerHTML = '';
      SKINS.forEach((sk) => {
        const owned = saveSlot.unlockedSkins.includes(sk.id);
        const activeBoth = saveSlot.selectedSkin.stitch === sk.id && saveSlot.selectedSkin.spark === sk.id;
        const btn = document.createElement('button');
        btn.className = `item-card ${activeBoth ? 'equipped' : owned ? 'cleared' : ''}`;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${sk.name}</span><span class="item-tag">${owned ? (activeBoth ? 'ACTIVE' : 'EQUIP') : `${sk.cost} T`}</span></div>
        `;
        btn.addEventListener('click', () => this.cb.onSkinClick?.(sk));
        this.els.skinsGrid.appendChild(btn);
      });
    }

    // TAB 5: Cutscene Theater & Memory Journal
    if (this.els.cutscenesGrid) {
      this.els.cutscenesGrid.innerHTML = '';
      Object.values(CUTSCENES).forEach((cs) => {
        const btn = document.createElement('button');
        btn.className = 'item-card';
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${cs.title}</span><span class="item-tag">${cs.act || cs.biome}</span></div>
          <span class="item-desc">${cs.shots.length} cinematic shots · Replay in 3D</span>
        `;
        btn.addEventListener('click', () => this.cb.onWatchCutscene?.(cs.id));
        this.els.cutscenesGrid.appendChild(btn);
      });
    }
    if (this.els.memoriesCountLbl) this.els.memoriesCountLbl.textContent = String(saveSlot.memoriesFound.length);
    if (this.els.memoriesGrid) {
      this.els.memoriesGrid.innerHTML = '';
      MEMORY_ECHOES.forEach((mem) => {
        const found = saveSlot.memoriesFound.includes(mem.id);
        const btn = document.createElement('button');
        btn.className = `item-card ${found ? 'cleared' : 'locked'}`;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <div class="item-card-top"><span class="item-title">${found ? mem.title : 'Locked Echo'}</span><span class="item-tag">${mem.chapterId.toUpperCase()}</span></div>
          <span class="item-desc">${found ? mem.dateStamp : 'Discover inside chapter'}</span>
        `;
        btn.addEventListener('click', () => this.showMemoryModal(mem));
        this.els.memoriesGrid.appendChild(btn);
      });
    }

    // Launch CTA text
    if (this.els.btnLaunch) {
      if (mode === 'online-client') {
        this.els.btnLaunch.textContent = 'Waiting for Host...';
        this.els.btnLaunch.disabled = true;
      } else {
        this.els.btnLaunch.disabled = false;
        const lbl = this.activeTab === 'expeditions' ? `Launch Tier ${this.els.expTierInput?.value || 1} Expedition`
          : selection.kind === 'rift' ? 'Launch Side Rift'
          : selection.kind === 'minigame' ? 'Start Minigame'
          : `Launch ${CHAPTERS.find((c) => c.id === selection.id)?.shortTitle || 'Chapter'}`;
        this.els.btnLaunch.textContent = lbl;
      }
    }
  }

  showMemoryModal(mem) {
    if (this.els.memDate) this.els.memDate.textContent = `${mem.dateStamp} · ${mem.chapterId.toUpperCase()}`;
    if (this.els.memTitle) this.els.memTitle.textContent = mem.title;
    if (this.els.memSummary) this.els.memSummary.textContent = mem.summary;
    if (this.els.memTranscript) {
      this.els.memTranscript.innerHTML = mem.transcript.map((t) => `
        <div class="mem-line"><strong class="role-${t.role}">${t.speaker}</strong>${t.text}</div>
      `).join('');
    }
    this.setScreen('memory');
  }

  updateCutsceneOverlay(frame) {
    if (!frame || !frame.active) return;
    if (this.els.csTitle) this.els.csTitle.textContent = `${frame.act || ''} · ${frame.title}`;
    if (this.els.csSpeaker) {
      this.els.csSpeaker.textContent = frame.subtitle.speaker;
      this.els.csSpeaker.className = `dialogue-speaker role-${frame.subtitle.role}`;
    }
    if (this.els.csLine) this.els.csLine.textContent = frame.subtitle.visibleLine || frame.subtitle.line;
    if (this.els.csShotCount) this.els.csShotCount.textContent = `${frame.shotIndex + 1} / ${frame.totalShots}`;
    if (this.els.csSkipFill) this.els.csSkipFill.style.width = `${Math.round(frame.skipProgress * 100)}%`;
  }

  _getNavItems() {
    const active = this.els.screens[this.screen];
    if (!active) return [];
    return Array.from(active.querySelectorAll('[data-nav]:not([disabled])')).filter((el) => el.offsetParent !== null);
  }

  _applyGamepadFocus(showRing = true) {
    document.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
    if (!showRing) return;
    const items = this._getNavItems();
    if (!items.length) return;
    this.focusIndex = ((this.focusIndex % items.length) + items.length) % items.length;
    const t = items[this.focusIndex];
    t.classList.add('gp-focus');
    t.scrollIntoView?.({ block: 'nearest' });
    t.focus?.();
  }

  handleMenuAction(action) {
    if (this.screen === 'playing' || this.screen === 'cutscene') return;
    const items = this._getNavItems();
    if (action === 'down' || action === 'right') {
      this.focusIndex = (this.focusIndex + 1) % Math.max(1, items.length);
      this._applyGamepadFocus(true);
      this.cb.onUiSound?.('uiMove');
    } else if (action === 'up' || action === 'left') {
      this.focusIndex = (this.focusIndex - 1 + Math.max(1, items.length)) % Math.max(1, items.length);
      this._applyGamepadFocus(true);
      this.cb.onUiSound?.('uiMove');
    } else if (action === 'confirm' && items[this.focusIndex]) {
      this.cb.onUiSound?.('uiConfirm');
      items[this.focusIndex].click();
    } else if (action === 'back') {
      if (this.screen === 'join') this.setScreen('title');
      else if (this.screen === 'memory') this.setScreen('lobby');
      else if (this.screen === 'lobby') this.cb.onLeaveLobby?.();
      else if (this.screen === 'settings') this.cb.onCloseSettings?.();
      else if (this.screen === 'paused') this.cb.onResume?.();
    } else if (action === 'start' && this.screen === 'paused') {
      this.cb.onResume?.();
    }
  }

  updateControllerBadge(summary) {
    if (this.els.controllerBadge) this.els.controllerBadge.textContent = summary.label;
    this.els.controllerDot?.classList.toggle('connected', summary.connected > 0);
  }

  setJoinError(msg) { if (this.els.joinError) this.els.joinError.textContent = msg || ''; }

  showDialogue(speaker, role, text, duration = 4.6) {
    if (!this.els.dialogueBox) return;
    this.els.dialogueSpeaker.textContent = speaker;
    this.els.dialogueSpeaker.className = `dialogue-speaker role-${role}`;
    this.els.dialogueText.textContent = text;
    this.els.dialogueBox.classList.remove('hidden');
    this.dialogueTimer = duration;
  }

  showToast(text, duration = 2.6) {
    if (!this.els.toast) return;
    this.els.toast.textContent = text;
    this.els.toast.classList.remove('hidden');
    this.toastTimer = duration;
  }

  showCenterBanner(text, duration = 2.2) {
    if (!this.els.centerBanner) return;
    this.els.centerBanner.textContent = text;
    this.els.centerBanner.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  tickTimers(dt) {
    if (this.dialogueTimer > 0 && (this.dialogueTimer -= dt) <= 0) this.els.dialogueBox?.classList.add('hidden');
    if (this.toastTimer > 0 && (this.toastTimer -= dt) <= 0) this.els.toast?.classList.add('hidden');
    if (this.bannerTimer > 0 && (this.bannerTimer -= dt) <= 0) this.els.centerBanner?.classList.add('hidden');
  }

  _renderHpPips(container, body) {
    if (!container) return;
    if (body.downed) {
      container.innerHTML = `<span class="downed-tag">REVIVE ${Math.round(body.reviveProgress * 100)}% (${Math.ceil(body.reviveTimer)}s)</span>`;
      return;
    }
    let html = '';
    for (let i = 0; i < body.maxHp; i++) html += `<span class="hp-pip ${i < body.hp ? 'filled' : ''}"></span>`;
    container.innerHTML = html;
  }

  updateHUD({ label, state, leftBody, rightBody, leftGlyphs, rightGlyphs, splitScreen, rttMs, isOnline, mode }) {
    this.els.splitDivider?.classList.toggle('hidden', !splitScreen);
    const kit = getKitForLevel(state.kit);
    if (this.els.hudChapter) this.els.hudChapter.textContent = label;
    if (this.els.hudObjective) this.els.hudObjective.textContent = state.objective || '';
    if (this.els.hudViewLabel) this.els.hudViewLabel.textContent = `${leftGlyphs.view}: ${splitScreen ? 'Split' : 'Full'}`;
    if (this.els.hudPing) this.els.hudPing.textContent = isOnline ? `${rttMs || '--'} ms` : mode === 'local-coop' ? 'LOCAL' : 'BOT';

    const bindSide = (role, nameEl, hpEl, abEl, promptEl, body, glyphs) => {
      const isStitch = role === 'stitch';
      const ab = isStitch ? kit.stitch : kit.spark;
      if (nameEl) { nameEl.textContent = isStitch ? 'STITCH' : 'SPARK'; nameEl.className = `hud-char-name ${isStitch ? 'amber' : 'cyan'}`; }
      this._renderHpPips(hpEl, body);
      if (abEl) {
        const extra = body.scaleMode !== 'normal' ? ` · ${body.scaleMode.toUpperCase()}` : body.wallSliding ? ' · WALL' : '';
        abEl.textContent = `${ab.name}${extra}`;
      }
      if (promptEl) {
        promptEl.innerHTML = `
          <span class="key-chip"><b>${glyphs.jump}</b> Jump</span>
          <span class="key-chip"><b>${glyphs.primary}</b> ${ab.primaryLabel}</span>
          <span class="key-chip"><b>${glyphs.secondary}</b> ${ab.secondaryLabel}</span>
          <span class="key-chip"><b>${glyphs.ping}</b> Ping</span>
        `;
      }
    };
    bindSide(leftBody.role, this.els.leftName, this.els.leftHp, this.els.leftAbility, this.els.leftPrompts, leftBody, leftGlyphs);
    bindSide(rightBody.role, this.els.rightName, this.els.rightHp, this.els.rightAbility, this.els.rightPrompts, rightBody, rightGlyphs);

    if (state.boss && !state.boss.defeated) {
      this.els.bossBarWrap?.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100));
      if (this.els.bossHpFill) this.els.bossHpFill.style.width = `${pct}%`;
      if (this.els.bossPhaseText) {
        const maxPh = state.boss.kind === 'archivist_prime' ? 4 : 3;
        this.els.bossPhaseText.textContent = `${(state.boss.name || 'BOSS').toUpperCase()} · PHASE ${state.boss.phase}/${maxPh}`;
      }
    } else this.els.bossBarWrap?.classList.add('hidden');

    if (state.minigame) {
      this.els.mgBarWrap?.classList.remove('hidden');
      if (this.els.mgScoreStitch) this.els.mgScoreStitch.textContent = String(state.minigame.scores.stitch);
      if (this.els.mgScoreSpark) this.els.mgScoreSpark.textContent = String(state.minigame.scores.spark);
      if (this.els.mgTimerText) this.els.mgTimerText.textContent = `${Math.max(0, Math.ceil(state.minigame.timer))}s`;
    } else this.els.mgBarWrap?.classList.add('hidden');
  }

  updatePartnerMarker(visible, screenX = 0, screenY = 0, label = '') {
    const el = this.els.partnerMarker;
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    if (visible) { el.style.left = `${screenX}px`; el.style.top = `${screenY}px`; el.textContent = label; }
  }

  showVictory({ eyebrow = 'Cleared', title = 'Complete!', subtitle = '', stats = [] }) {
    if (this.els.victoryEyebrow) this.els.victoryEyebrow.textContent = eyebrow;
    if (this.els.victoryTitle) this.els.victoryTitle.textContent = title;
    if (this.els.victorySub) this.els.victorySub.textContent = subtitle;
    if (this.els.victoryStats) {
      this.els.victoryStats.innerHTML = stats.map((s) => `<div class="stat-tile"><span class="stat-val">${s.val}</span><span class="stat-lbl">${s.lbl}</span></div>`).join('');
    }
    this.setScreen('victory');
  }

  syncSettings({ quality, master, music, sfx, sens, invertY, voiceEnabled }) {
    if (this.els.gfxQuality) this.els.gfxQuality.value = quality || 'high';
    if (this.els.volMaster) this.els.volMaster.value = Math.round(master * 100);
    if (this.els.volMusic) this.els.volMusic.value = Math.round(music * 100);
    if (this.els.volSfx) this.els.volSfx.value = Math.round(sfx * 100);
    if (this.els.camSens) this.els.camSens.value = Math.round(sens * 100);
    if (this.els.invertY) this.els.invertY.checked = Boolean(invertY);
    if (this.els.voiceTts) this.els.voiceTts.checked = voiceEnabled !== false;
  }
}

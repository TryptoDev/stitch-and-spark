import { CHAPTERS } from './constants.js';

export class UIController {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.screen = 'title'; // 'title' | 'lobby' | 'join' | 'settings' | 'playing' | 'paused' | 'victory'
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
        settings: document.getElementById('screen-settings'),
        paused: document.getElementById('screen-paused'),
        victory: document.getElementById('screen-victory'),
      },
      hud: document.getElementById('hud-overlay'),
      splitDivider: document.getElementById('split-divider'),
      partnerMarker: document.getElementById('partner-marker'),
      controllerBadge: document.getElementById('controller-status-text'),
      controllerDot: document.getElementById('controller-status-dot'),
      // Lobby
      lobbyTitle: document.getElementById('lobby-mode-title'),
      roomCodeValue: document.getElementById('lobby-room-code'),
      roomCodeWrap: document.getElementById('lobby-code-wrap'),
      directIpWrap: document.getElementById('lobby-ip-wrap'),
      directIpValue: document.getElementById('lobby-direct-ip'),
      lobbyStatus: document.getElementById('lobby-status-text'),
      lobbyPing: document.getElementById('lobby-ping-badge'),
      pickStitch: document.getElementById('btn-pick-stitch'),
      pickSpark: document.getElementById('btn-pick-spark'),
      stitchOwner: document.getElementById('stitch-owner-tag'),
      sparkOwner: document.getElementById('spark-owner-tag'),
      chapterSelectList: document.getElementById('chapter-select-list'),
      btnLaunch: document.getElementById('btn-lobby-launch'),
      // Join
      joinInput: document.getElementById('input-join-target'),
      joinError: document.getElementById('join-error-text'),
      // HUD
      hudChapter: document.getElementById('hud-chapter-label'),
      hudObjective: document.getElementById('hud-objective-text'),
      hudPing: document.getElementById('hud-ping-text'),
      hudViewLabel: document.getElementById('hud-view-label'),
      bossBarWrap: document.getElementById('boss-bar-wrap'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossPhaseText: document.getElementById('boss-phase-text'),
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
      volMaster: document.getElementById('setting-vol-master'),
      volMusic: document.getElementById('setting-vol-music'),
      volSfx: document.getElementById('setting-vol-sfx'),
      camSens: document.getElementById('setting-cam-sens'),
      invertY: document.getElementById('setting-invert-y'),
      // Victory
      victoryStats: document.getElementById('victory-stats-grid'),
      // Desktop quit button
      btnQuit: document.getElementById('btn-quit'),
    };
  }

  _bindEvents() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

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
    on('btn-lobby-launch', () => this.cb.onLaunchGame?.());
    on('btn-lobby-back', () => this.cb.onLeaveLobby?.());

    on('btn-join-submit', () => this.cb.onJoinSubmit?.(this.els.joinInput.value));
    on('btn-join-paste', async () => {
      try {
        const text = await navigator.clipboard.readText();
        this.els.joinInput.value = text.trim();
      } catch (_) {}
    });
    on('btn-join-back', () => this.setScreen('title'));

    this.els.joinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.cb.onJoinSubmit?.(this.els.joinInput.value);
    });

    on('btn-settings-back', () => this.cb.onCloseSettings?.());
    on('btn-toggle-fullscreen', () => this.cb.onToggleFullscreen?.());

    on('btn-pause-resume', () => this.cb.onResume?.());
    on('btn-pause-view', () => this.cb.onToggleSplitScreen?.());
    on('btn-pause-settings', () => this.cb.onOpenSettings?.('paused'));
    on('btn-pause-next', () => this.cb.onNextChapter?.());
    on('btn-pause-restart', () => this.cb.onRestartChapter?.());
    on('btn-pause-menu', () => this.cb.onReturnToMenu?.());

    on('btn-victory-replay', () => this.cb.onRestartChapter?.());
    on('btn-victory-menu', () => this.cb.onReturnToMenu?.());

    this.els.volMaster?.addEventListener('input', (e) => this.cb.onVolumeChange?.('master', Number(e.target.value) / 100));
    this.els.volMusic?.addEventListener('input', (e) => this.cb.onVolumeChange?.('music', Number(e.target.value) / 100));
    this.els.volSfx?.addEventListener('input', (e) => this.cb.onVolumeChange?.('sfx', Number(e.target.value) / 100));
    this.els.camSens?.addEventListener('input', (e) => this.cb.onSensChange?.(Number(e.target.value) / 100));
    this.els.invertY?.addEventListener('change', (e) => this.cb.onInvertYChange?.(e.target.checked));

    // Populate chapter selector buttons
    if (this.els.chapterSelectList) {
      this.els.chapterSelectList.innerHTML = '';
      CHAPTERS.forEach((ch) => {
        const btn = document.createElement('button');
        btn.className = 'chapter-card';
        btn.dataset.chapterId = ch.id;
        btn.dataset.nav = '1';
        btn.innerHTML = `
          <span class="chapter-card-title">${ch.shortTitle}</span>
          <span class="chapter-card-sub">${ch.title}</span>
        `;
        btn.addEventListener('click', () => this.cb.onSelectChapter?.(ch.id));
        this.els.chapterSelectList.appendChild(btn);
      });
    }

    if (this.els.btnQuit && !window.electronAPI?.isDesktop) {
      this.els.btnQuit.style.display = 'none';
    }
  }

  setScreen(name) {
    this.screen = name;
    Object.entries(this.els.screens).forEach(([k, el]) => {
      if (!el) return;
      el.classList.toggle('hidden', k !== name);
    });
    if (this.els.hud) {
      this.els.hud.classList.toggle('hidden', name !== 'playing');
    }
    this.focusIndex = 0;
    this._applyGamepadFocus(false);
  }

  _getNavItems() {
    const active = this.els.screens[this.screen];
    if (!active) return [];
    return Array.from(active.querySelectorAll('[data-nav]:not([disabled])')).filter(
      (el) => el.offsetParent !== null
    );
  }

  _applyGamepadFocus(showRing = true) {
    document.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
    if (!showRing) return;
    const items = this._getNavItems();
    if (!items.length) return;
    this.focusIndex = ((this.focusIndex % items.length) + items.length) % items.length;
    const target = items[this.focusIndex];
    target.classList.add('gp-focus');
    target.focus?.();
  }

  handleMenuAction(action) {
    if (this.screen === 'playing') return;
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
      else if (this.screen === 'lobby') this.cb.onLeaveLobby?.();
      else if (this.screen === 'settings') this.cb.onCloseSettings?.();
      else if (this.screen === 'paused') this.cb.onResume?.();
    } else if (action === 'start' && this.screen === 'paused') {
      this.cb.onResume?.();
    }
  }

  updateControllerBadge(summary) {
    if (this.els.controllerBadge) {
      this.els.controllerBadge.textContent = summary.label;
    }
    if (this.els.controllerDot) {
      this.els.controllerDot.classList.toggle('connected', summary.connected > 0);
    }
  }

  updateLobby({ mode, roomCode, directHostInfo, statusText, rttMs, localRole, partnerRole, selectedChapter, partnerConnected }) {
    const isOnline = mode === 'online-host' || mode === 'online-client';
    if (this.els.lobbyTitle) {
      this.els.lobbyTitle.textContent =
        mode === 'online-host' ? 'Host Online Co-op Lobby'
        : mode === 'online-client' ? 'Joined Online Co-op Lobby'
        : mode === 'local-coop' ? 'Local Split-Screen Co-op'
        : 'Solo Practice & Bot Mode';
    }
    if (this.els.roomCodeWrap) this.els.roomCodeWrap.classList.toggle('hidden', !roomCode);
    if (this.els.roomCodeValue && roomCode) this.els.roomCodeValue.textContent = roomCode;

    if (this.els.directIpWrap) {
      const addrs = directHostInfo?.addresses || [];
      const showIp = Boolean(directHostInfo?.running && addrs.length > 0 && mode === 'online-host');
      this.els.directIpWrap.classList.toggle('hidden', !showIp);
      if (showIp && this.els.directIpValue) {
        this.els.directIpValue.textContent = `${addrs[0].address}:${directHostInfo.port}`;
      }
    }

    if (this.els.lobbyStatus && statusText) {
      this.els.lobbyStatus.textContent = statusText;
    }
    if (this.els.lobbyPing) {
      this.els.lobbyPing.textContent = isOnline && partnerConnected
        ? `${rttMs > 0 ? `${rttMs} ms` : 'Connected'}`
        : mode === 'local-coop' ? '2 Local Players' : 'AI Partner Ready';
    }

    const ownerTag = (role) => {
      if (role === localRole) return mode === 'local-coop' ? 'Player 1' : 'You';
      if (role === partnerRole) return mode === 'solo-practice' ? 'AI Bot' : mode === 'local-coop' ? 'Player 2' : partnerConnected ? 'Friend' : 'Open Slot';
      return 'Open Slot';
    };
    if (this.els.stitchOwner) this.els.stitchOwner.textContent = ownerTag('stitch');
    if (this.els.sparkOwner) this.els.sparkOwner.textContent = ownerTag('spark');
    this.els.pickStitch?.classList.toggle('selected', localRole === 'stitch');
    this.els.pickSpark?.classList.toggle('selected', localRole === 'spark');

    this.els.chapterSelectList?.querySelectorAll('.chapter-card').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.chapterId === selectedChapter);
    });

    if (this.els.btnLaunch) {
      if (mode === 'online-client') {
        this.els.btnLaunch.textContent = 'Waiting for Host to Launch...';
        this.els.btnLaunch.disabled = true;
      } else {
        this.els.btnLaunch.disabled = false;
        this.els.btnLaunch.textContent = mode === 'online-host' && !partnerConnected
          ? 'Launch Now (Bot Fills In Until Friend Joins)'
          : 'Launch Adventure';
      }
    }
  }

  setJoinError(msg) {
    if (this.els.joinError) this.els.joinError.textContent = msg || '';
  }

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
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.els.dialogueBox?.classList.add('hidden');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.els.toast?.classList.add('hidden');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.els.centerBanner?.classList.add('hidden');
    }
  }

  _renderHpPips(container, body) {
    if (!container) return;
    if (body.downed) {
      container.innerHTML = `<span class="downed-tag">REVIVE ${Math.round(body.reviveProgress * 100)}% (${Math.ceil(body.reviveTimer)}s)</span>`;
      return;
    }
    let html = '';
    for (let i = 0; i < body.maxHp; i++) {
      html += `<span class="hp-pip ${i < body.hp ? 'filled' : ''}"></span>`;
    }
    container.innerHTML = html;
  }

  updateHUD({ chapter, state, leftBody, rightBody, leftGlyphs, rightGlyphs, splitScreen, rttMs, isOnline, mode }) {
    this.els.splitDivider?.classList.toggle('hidden', !splitScreen);
    if (this.els.hudChapter) this.els.hudChapter.textContent = chapter.shortTitle;
    if (this.els.hudObjective) this.els.hudObjective.textContent = state.objective || '';
    if (this.els.hudViewLabel) {
      this.els.hudViewLabel.textContent = `${leftGlyphs.view}: ${splitScreen ? 'Split' : 'Full'}`;
    }
    if (this.els.hudPing) {
      this.els.hudPing.textContent = isOnline ? `${rttMs || '--'} ms` : mode === 'local-coop' ? 'LOCAL' : 'BOT';
    }

    const bindSide = (role, nameEl, hpEl, abilityEl, promptEl, body, glyphs) => {
      const isStitch = role === 'stitch';
      const ab = isStitch ? chapter.stitchAbility : chapter.sparkAbility;
      if (nameEl) {
        nameEl.textContent = isStitch ? 'STITCH' : 'SPARK';
        nameEl.className = `hud-char-name ${isStitch ? 'amber' : 'cyan'}`;
      }
      this._renderHpPips(hpEl, body);
      if (abilityEl) {
        const extra = body.scaleMode !== 'normal' ? ` · ${body.scaleMode.toUpperCase()}` : '';
        abilityEl.textContent = `${ab.name}${extra}`;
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

    // Boss HP bar
    if (state.boss) {
      this.els.bossBarWrap?.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100));
      if (this.els.bossHpFill) this.els.bossHpFill.style.width = `${pct}%`;
      if (this.els.bossPhaseText) {
        this.els.bossPhaseText.textContent = `ARCHIVIST PRIME · PHASE ${state.boss.phase}/3`;
      }
    } else {
      this.els.bossBarWrap?.classList.add('hidden');
    }
  }

  updatePartnerMarker(visible, screenX = 0, screenY = 0, label = '') {
    const el = this.els.partnerMarker;
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    if (visible) {
      el.style.left = `${screenX}px`;
      el.style.top = `${screenY}px`;
      el.textContent = label;
    }
  }

  showVictory({ elapsedSec, revives, mode }) {
    const mins = Math.floor(elapsedSec / 60);
    const secs = Math.floor(elapsedSec % 60).toString().padStart(2, '0');
    if (this.els.victoryStats) {
      this.els.victoryStats.innerHTML = `
        <div class="stat-tile"><span class="stat-val">${mins}:${secs}</span><span class="stat-lbl">Run Time</span></div>
        <div class="stat-tile"><span class="stat-val">${revives}</span><span class="stat-lbl">Co-op Revives</span></div>
        <div class="stat-tile"><span class="stat-val">${mode === 'online-host' || mode === 'online-client' ? 'Online Co-op' : mode === 'local-coop' ? 'Local Co-op' : 'Solo Practice'}</span><span class="stat-lbl">Session Mode</span></div>
        <div class="stat-tile"><span class="stat-val">3 / 3</span><span class="stat-lbl">Chapters Cleared</span></div>
      `;
    }
    this.setScreen('victory');
  }

  syncSettings({ master, music, sfx, sens, invertY }) {
    if (this.els.volMaster) this.els.volMaster.value = Math.round(master * 100);
    if (this.els.volMusic) this.els.volMusic.value = Math.round(music * 100);
    if (this.els.volSfx) this.els.volSfx.value = Math.round(sfx * 100);
    if (this.els.camSens) this.els.camSens.value = Math.round(sens * 100);
    if (this.els.invertY) this.els.invertY.checked = Boolean(invertY);
  }
}

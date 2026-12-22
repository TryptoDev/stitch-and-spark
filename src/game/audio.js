export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;

    this.masterVol = this._loadNumber('ss_vol_master', 0.75);
    this.sfxVol = this._loadNumber('ss_vol_sfx', 0.85);
    this.musicVol = this._loadNumber('ss_vol_music', 0.30);
    this.musicTimer = null;
    this.currentTheme = null;
    this.musicStep = 0;
  }

  _loadNumber(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      if (v !== null) {
        const n = Number(v);
        if (Number.isFinite(n)) return Math.min(1, Math.max(0, n));
      }
    } catch (_) {}
    return fallback;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
      } catch (_) {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.24, now, 0.06);
  }

  setVolume(channel, value) {
    const v = Math.min(1, Math.max(0, Number(value)));
    if (channel === 'master') {
      this.masterVol = v;
      try { localStorage.setItem('ss_vol_master', String(v)); } catch (_) {}
    } else if (channel === 'sfx') {
      this.sfxVol = v;
      try { localStorage.setItem('ss_vol_sfx', String(v)); } catch (_) {}
    } else if (channel === 'music') {
      this.musicVol = v;
      try { localStorage.setItem('ss_vol_music', String(v)); } catch (_) {}
    }
    this.applyVolumes();
  }

  _tone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.22, dest = null) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(dest || this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noiseBurst(duration = 0.14, gainPeak = 0.16, filterFreq = 800) {
    if (!this.ctx || !this.sfxGain) return;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  playVoiceBlip(role = 'guide') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const pitchMap = { stitch: [310, 410], spark: [430, 560], guide: [590, 740], boss: [110, 155] };
    const [min, max] = pitchMap[role] || pitchMap.guide;
    const f = min + Math.random() * (max - min);
    this._tone(f, f * (role === 'boss' ? 0.85 : 1.06), 0.045, role === 'boss' ? 'sawtooth' : 'triangle', 0.06);
  }

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'jump': this._tone(235, 540, 0.13, 'triangle', 0.18); break;
      case 'doubleJump':
        this._tone(360, 760, 0.15, 'sine', 0.18);
        this._tone(540, 940, 0.12, 'triangle', 0.1);
        break;
      case 'wall_jump': this._tone(290, 680, 0.12, 'triangle', 0.19); break;
      case 'mantle': this._tone(180, 390, 0.11, 'sine', 0.16); break;
      case 'bounce': this._tone(160, 780, 0.24, 'triangle', 0.24); break;
      case 'dash':
        this._noiseBurst(0.14, 0.15, 1600);
        this._tone(440, 180, 0.15, 'sawtooth', 0.08);
        break;
      case 'land': this._tone(130, 58, 0.09, 'sine', 0.14); break;
      case 'stasisLock':
        this._tone(660, 440, 0.18, 'sine', 0.22);
        this._tone(990, 660, 0.22, 'triangle', 0.14);
        break;
      case 'stasisRelease': this._tone(440, 680, 0.12, 'sine', 0.14); break;
      case 'hammerSlam':
        this._noiseBurst(0.22, 0.28, 520);
        this._tone(150, 42, 0.26, 'triangle', 0.34);
        break;
      case 'grappleZip': this._tone(300, 980, 0.2, 'sawtooth', 0.12); break;
      case 'sizeGiant':
        this._tone(240, 82, 0.32, 'triangle', 0.26);
        this._tone(120, 64, 0.35, 'sawtooth', 0.1);
        break;
      case 'sizeTiny': this._tone(360, 1080, 0.24, 'sine', 0.2); break;
      case 'magnetPulse':
        this._tone(180, 640, 0.2, 'sawtooth', 0.13);
        this._tone(320, 820, 0.16, 'sine', 0.14);
        break;
      case 'slingshot':
        this._tone(200, 1180, 0.28, 'sawtooth', 0.18);
        this._noiseBurst(0.18, 0.16, 2200);
        break;
      case 'lantern':
        this._tone(520, 780, 0.22, 'sine', 0.16);
        this._tone(780, 1040, 0.28, 'triangle', 0.1);
        break;
      case 'blink':
        this._tone(880, 260, 0.14, 'sawtooth', 0.12);
        this._noiseBurst(0.1, 0.1, 2600);
        break;
      case 'spore':
        this._tone(280, 620, 0.2, 'sine', 0.19);
        break;
      case 'echo':
        this._tone(480, 720, 0.18, 'sine', 0.15);
        setTimeout(() => this._tone(640, 880, 0.18, 'sine', 0.11), 80);
        break;
      case 'gravPulse':
        this._tone(120, 480, 0.26, 'triangle', 0.18);
        break;
      case 'memory':
        [523, 659, 784, 987, 1046].forEach((f, i) => setTimeout(() => this._tone(f, f, 0.34, 'sine', 0.16), i * 80));
        break;
      case 'pingChime':
        this._tone(784, 784, 0.12, 'sine', 0.16);
        setTimeout(() => this._tone(1046, 1046, 0.18, 'sine', 0.15), 70);
        break;
      case 'checkpoint':
        this._tone(523, 523, 0.12, 'triangle', 0.18);
        setTimeout(() => this._tone(659, 659, 0.12, 'triangle', 0.18), 90);
        setTimeout(() => this._tone(784, 784, 0.24, 'sine', 0.2), 180);
        break;
      case 'heartDown': this._tone(340, 95, 0.36, 'sawtooth', 0.2); break;
      case 'reviveSuccess':
        this._tone(440, 880, 0.24, 'triangle', 0.22);
        setTimeout(() => this._tone(659, 1318, 0.28, 'sine', 0.18), 90);
        break;
      case 'bossLaser':
        this._tone(580, 130, 0.28, 'sawtooth', 0.15);
        this._noiseBurst(0.24, 0.14, 1400);
        break;
      case 'bossHit':
        this._noiseBurst(0.25, 0.3, 900);
        this._tone(210, 56, 0.28, 'square', 0.22);
        break;
      case 'phaseShift':
        this._tone(140, 620, 0.48, 'sawtooth', 0.2);
        setTimeout(() => this._tone(880, 440, 0.35, 'triangle', 0.18), 180);
        break;
      case 'victory':
        [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this._tone(f, f, 0.3, 'triangle', 0.22), i * 110));
        break;
      case 'uiMove': this._tone(420, 480, 0.05, 'sine', 0.09); break;
      case 'uiConfirm': this._tone(520, 740, 0.09, 'triangle', 0.14); break;
      default: break;
    }
  }

  startMusic(theme = 'clockwork') {
    if (this.currentTheme === theme && this.musicTimer) return;
    this.stopMusic();
    this.currentTheme = theme;
    this.musicStep = 0;

    const patterns = {
      clockwork: { bpm: 112, notes: [262, 330, 392, 440, 392, 330, 294, 392], type: 'triangle', bass: [131, 131, 165, 147] },
      foundry: { bpm: 124, notes: [294, 370, 440, 587, 440, 370, 330, 494], type: 'sine', bass: [147, 147, 110, 123] },
      verdant: { bpm: 102, notes: [330, 392, 494, 587, 494, 440, 392, 330], type: 'sine', bass: [165, 147, 131, 147] },
      astral: { bpm: 94, notes: [247, 294, 370, 440, 494, 370, 330, 294], type: 'triangle', bass: [123, 110, 98, 110] },
      core: { bpm: 138, notes: [220, 262, 330, 220, 294, 330, 440, 330], type: 'sawtooth', bass: [110, 110, 98, 82] },
      minigame: { bpm: 144, notes: [392, 494, 587, 494, 659, 587, 494, 440], type: 'triangle', bass: [196, 165, 147, 196] },
    };
    const cfg = patterns[theme] || patterns.clockwork;
    const stepMs = Math.round((60000 / cfg.bpm) / 2);

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      const n = cfg.notes[this.musicStep % cfg.notes.length];
      this._tone(n, n, 0.18, cfg.type, theme === 'core' ? 0.08 : 0.12, this.musicGain);
      if (this.musicStep % 2 === 0) {
        const b = cfg.bass[(this.musicStep >> 1) % cfg.bass.length];
        this._tone(b, b, 0.28, 'sine', 0.14, this.musicGain);
      }
      this.musicStep++;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
    this.currentTheme = null;
  }
}

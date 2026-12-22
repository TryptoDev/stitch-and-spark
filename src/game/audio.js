export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;

    this.masterVol = this._loadNumber('ss_vol_master', 0.75);
    this.sfxVol = this._loadNumber('ss_vol_sfx', 0.85);
    this.musicVol = this._loadNumber('ss_vol_music', 0.32);
    this.musicTimer = null;
    this.currentChapter = null;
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
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.25, now, 0.06);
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
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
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

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'jump':
        this._tone(230, 520, 0.13, 'triangle', 0.18);
        break;
      case 'doubleJump':
        this._tone(360, 740, 0.15, 'sine', 0.18);
        this._tone(540, 920, 0.12, 'triangle', 0.1);
        break;
      case 'dash':
        this._noiseBurst(0.14, 0.15, 1600);
        this._tone(440, 180, 0.15, 'sawtooth', 0.08);
        break;
      case 'land':
        this._tone(130, 58, 0.09, 'sine', 0.14);
        break;
      case 'stasisLock':
        this._tone(660, 440, 0.18, 'sine', 0.22);
        this._tone(990, 660, 0.22, 'triangle', 0.14);
        break;
      case 'stasisRelease':
        this._tone(440, 680, 0.12, 'sine', 0.14);
        break;
      case 'hammerSlam':
        this._noiseBurst(0.22, 0.28, 520);
        this._tone(150, 42, 0.26, 'triangle', 0.34);
        break;
      case 'grappleZip':
        this._tone(300, 980, 0.2, 'sawtooth', 0.12);
        break;
      case 'sizeGiant':
        this._tone(240, 82, 0.32, 'triangle', 0.26);
        this._tone(120, 64, 0.35, 'sawtooth', 0.1);
        break;
      case 'sizeTiny':
        this._tone(360, 1080, 0.24, 'sine', 0.2);
        break;
      case 'magnetPulse':
        this._tone(180, 640, 0.2, 'sawtooth', 0.13);
        this._tone(320, 820, 0.16, 'sine', 0.14);
        break;
      case 'slingshot':
        this._tone(200, 1180, 0.28, 'sawtooth', 0.18);
        this._noiseBurst(0.18, 0.16, 2200);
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
      case 'heartDown':
        this._tone(340, 95, 0.36, 'sawtooth', 0.2);
        break;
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
      case 'victory': {
        const notes = [523, 659, 784, 1046];
        notes.forEach((f, idx) => {
          setTimeout(() => this._tone(f, f, 0.28, 'triangle', 0.22), idx * 120);
        });
        break;
      }
      case 'uiMove':
        this._tone(420, 480, 0.05, 'sine', 0.09);
        break;
      case 'uiConfirm':
        this._tone(520, 740, 0.09, 'triangle', 0.14);
        break;
      default:
        break;
    }
  }

  startMusic(chapterId) {
    if (this.currentChapter === chapterId && this.musicTimer) return;
    this.stopMusic();
    this.currentChapter = chapterId;
    this.musicStep = 0;

    const patterns = {
      ch1: { bpm: 112, notes: [262, 330, 392, 440, 392, 330, 294, 392], type: 'triangle', bass: [131, 131, 165, 147] },
      ch2: { bpm: 124, notes: [294, 370, 440, 587, 440, 370, 330, 494], type: 'sine', bass: [147, 147, 110, 123] },
      ch3: { bpm: 138, notes: [220, 262, 330, 220, 294, 330, 440, 330], type: 'sawtooth', bass: [110, 110, 98, 82] },
    };
    const cfg = patterns[chapterId] || patterns.ch1;
    const stepMs = Math.round((60000 / cfg.bpm) / 2);

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      const n = cfg.notes[this.musicStep % cfg.notes.length];
      this._tone(n, n, 0.18, cfg.type, chapterId === 'ch3' ? 0.09 : 0.13, this.musicGain);
      if (this.musicStep % 2 === 0) {
        const b = cfg.bass[(this.musicStep >> 1) % cfg.bass.length];
        this._tone(b, b, 0.28, 'sine', 0.15, this.musicGain);
      }
      this.musicStep++;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentChapter = null;
  }
}

/**
 * Stitch & Spark: Rift for Two v2.0.0
 * Headless-safe 3D Cutscene Director
 *
 * Drives camera interpolation, smooth character blocking transitions, pose states,
 * progressive subtitle reveal, periodic voice blips, optional Web Speech API narration,
 * and hold-to-skip progress (1.1s).
 */

import { CUTSCENES } from './story_scripts.js';

const SKIP_HOLD_DURATION = 1.1;
const TRANSITION_DURATION = 0.45;
const VOICE_BLIP_INTERVAL = 0.085;

function clamp01(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cloneVec3(v) {
  return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
}

function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function computeYawToward(from, to) {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  if (Math.abs(dx) < 1e-4 && Math.abs(dz) < 1e-4) return 0;
  return Math.atan2(dx, dz);
}

function getSpeechSynthesisSafe() {
  if (typeof window === 'undefined') return null;
  try {
    return window.speechSynthesis || null;
  } catch (_) {
    return null;
  }
}

const ROLE_VOICE_PROFILE = {
  stitch: { pitch: 1.04, rate: 0.98 },
  spark: { pitch: 1.14, rate: 1.05 },
  guide: { pitch: 0.88, rate: 1.08 },
  boss: { pitch: 0.62, rate: 0.86 },
};

export class CutsceneDirector {
  /**
   * @param {object} [options]
   * @param {(shot: object, shotIndex: number, cutscene: object) => void} [options.onShotStart]
   * @param {(cutsceneId: string, skipped: boolean) => void} [options.onComplete]
   * @param {(role: string) => void} [options.onVoiceBlip]
   */
  constructor(options = {}) {
    this.onShotStart = typeof options.onShotStart === 'function' ? options.onShotStart : null;
    this.onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;
    this.onVoiceBlip = typeof options.onVoiceBlip === 'function' ? options.onVoiceBlip : null;

    this._active = false;
    this._cutscene = null;
    this._shotIndex = 0;
    this._shotElapsed = 0;
    this._totalElapsed = 0;
    this._voiceEnabled = true;

    this._skipHoldTime = 0;
    this._skipProgress = 0;
    this._blipTimer = 0;

    this._prevStitchPos = null;
    this._prevSparkPos = null;
    this._prevGuidePos = null;
    this._prevBossPos = null;

    this._frameState = null;
  }

  /**
   * Begin playing a cutscene by ID from CUTSCENES.
   * @param {string} cutsceneId
   * @param {{ voiceEnabled?: boolean }} [opts]
   * @returns {boolean} True if started successfully.
   */
  start(cutsceneId, { voiceEnabled = true } = {}) {
    const cutscene = CUTSCENES[cutsceneId];
    if (!cutscene || !Array.isArray(cutscene.shots) || cutscene.shots.length === 0) {
      return false;
    }

    this._cancelSpeech();

    this._active = true;
    this._cutscene = cutscene;
    this._shotIndex = 0;
    this._shotElapsed = 0;
    this._totalElapsed = 0;
    this._voiceEnabled = Boolean(voiceEnabled);
    this._skipHoldTime = 0;
    this._skipProgress = 0;
    this._blipTimer = 0;

    this._prevStitchPos = null;
    this._prevSparkPos = null;
    this._prevGuidePos = null;
    this._prevBossPos = null;

    this._enterShot(0);
    this._frameState = this._computeFrameState();
    return true;
  }

  /**
   * Stop the currently playing cutscene and invoke onComplete once.
   * @param {boolean} [skipped=false]
   */
  stop(skipped = false) {
    if (!this._active) return;

    const finishedId = this._cutscene ? this._cutscene.id : '';
    this._cancelSpeech();

    this._active = false;
    this._cutscene = null;
    this._shotIndex = 0;
    this._shotElapsed = 0;
    this._skipHoldTime = 0;
    this._skipProgress = 0;
    this._blipTimer = 0;
    this._prevStitchPos = null;
    this._prevSparkPos = null;
    this._prevGuidePos = null;
    this._prevBossPos = null;
    this._frameState = null;

    if (this.onComplete && finishedId) {
      this.onComplete(finishedId, Boolean(skipped));
    }
  }

  isActive() {
    return this._active;
  }

  getCurrentCutscene() {
    return this._cutscene;
  }

  getSkipProgress() {
    return this._skipProgress;
  }

  /**
   * Advance cutscene playback.
   * @param {number} dt Delta time in seconds.
   * @param {boolean} [skipHeld=false] Whether the user is holding the skip input.
   * @returns {object|null} Current frame state, or null if inactive/completed.
   */
  update(dt, skipHeld = false) {
    if (!this._active || !this._cutscene) return null;

    const delta = Math.max(0, Number(dt) || 0);

    // Handle hold-to-skip (1.1s completes skip).
    if (skipHeld) {
      this._skipHoldTime = Math.min(SKIP_HOLD_DURATION, this._skipHoldTime + delta);
      this._skipProgress = clamp01(this._skipHoldTime / SKIP_HOLD_DURATION);
      if (this._skipProgress >= 1) {
        this.stop(true);
        return null;
      }
    } else if (this._skipHoldTime > 0) {
      this._skipHoldTime = Math.max(0, this._skipHoldTime - delta * 2.2);
      this._skipProgress = clamp01(this._skipHoldTime / SKIP_HOLD_DURATION);
    }

    this._shotElapsed += delta;
    this._totalElapsed += delta;

    // Advance across one or more shot boundaries cleanly even with large dt spikes.
    let currentShot = this._cutscene.shots[this._shotIndex];
    while (currentShot && this._shotElapsed >= Math.max(0.05, currentShot.duration)) {
      const overflow = this._shotElapsed - Math.max(0.05, currentShot.duration);
      const nextIndex = this._shotIndex + 1;

      if (nextIndex >= this._cutscene.shots.length) {
        this.stop(false);
        return null;
      }

      // Preserve ending positions of previous shot so next shot eases smoothly.
      this._prevStitchPos = currentShot.stitchPos ? cloneVec3(currentShot.stitchPos) : null;
      this._prevSparkPos = currentShot.sparkPos ? cloneVec3(currentShot.sparkPos) : null;
      this._prevGuidePos = currentShot.guidePos ? cloneVec3(currentShot.guidePos) : null;
      this._prevBossPos = currentShot.bossPos ? cloneVec3(currentShot.bossPos) : null;

      this._shotIndex = nextIndex;
      this._shotElapsed = overflow;
      this._blipTimer = 0;

      this._enterShot(nextIndex);
      currentShot = this._cutscene.shots[this._shotIndex];
    }

    this._frameState = this._computeFrameState();

    // Emit periodic voice blips while subtitle text is actively revealing.
    if (this.onVoiceBlip && this._frameState.subtitle.revealProgress < 1 && delta > 0) {
      this._blipTimer += delta;
      if (this._blipTimer >= VOICE_BLIP_INTERVAL) {
        this._blipTimer %= VOICE_BLIP_INTERVAL;
        this.onVoiceBlip(currentShot.role || 'guide');
      }
    }

    return this._frameState;
  }

  /**
   * Return the latest interpolated camera & actor states for rendering.
   * @returns {object|null}
   */
  getFrameState() {
    return this._frameState;
  }

  _enterShot(shotIndex) {
    if (!this._cutscene) return;
    const shot = this._cutscene.shots[shotIndex];
    if (!shot) return;

    this._speakShotLine(shot);
    if (this.onShotStart) {
      this.onShotStart(shot, shotIndex, this._cutscene);
    }
  }

  _speakShotLine(shot) {
    if (!this._voiceEnabled || !shot || !shot.line) return;
    const synth = getSpeechSynthesisSafe();
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(shot.line);
      const profile = ROLE_VOICE_PROFILE[shot.role] || ROLE_VOICE_PROFILE.guide;
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = 0.85;
      synth.speak(utter);
    } catch (_) {
      // Gracefully ignore speech synthesis errors in sandboxed/headless environments.
    }
  }

  _cancelSpeech() {
    const synth = getSpeechSynthesisSafe();
    if (!synth) return;
    try {
      synth.cancel();
    } catch (_) {}
  }

  _interpolateActorPos(prevPos, targetPos, moveT) {
    if (!targetPos) return null;
    if (!prevPos) return cloneVec3(targetPos);
    return lerpVec3(prevPos, targetPos, moveT);
  }

  _computeFrameState() {
    const cutscene = this._cutscene;
    const shot = cutscene.shots[this._shotIndex];
    const duration = Math.max(0.05, shot.duration);
    const shotProgress = clamp01(this._shotElapsed / duration);
    const camT = easeInOutCubic(shotProgress);
    const moveT = this._shotIndex === 0 ? 1 : easeInOutCubic(clamp01(this._shotElapsed / TRANSITION_DURATION));

    const camPos = lerpVec3(shot.camFrom, shot.camTo, camT);
    const lookAt = shot.lookAtTo
      ? lerpVec3(shot.lookAt, shot.lookAtTo, camT)
      : cloneVec3(shot.lookAt);

    const line = String(shot.line || '');
    const revealDuration = Math.min(duration * 0.72, Math.max(0.85, line.length / 46));
    const revealProgress = line.length > 0 ? clamp01(this._shotElapsed / revealDuration) : 1;
    const revealedChars = Math.floor(line.length * revealProgress);
    const visibleLine = line.slice(0, revealedChars);
    const isTalking = revealProgress < 1 && line.length > 0;
    const talkPulse = isTalking ? 0.5 + 0.5 * Math.sin(this._shotElapsed * 18.0) : 0;

    const stitchPos = this._interpolateActorPos(this._prevStitchPos, shot.stitchPos, moveT);
    const sparkPos = this._interpolateActorPos(this._prevSparkPos, shot.sparkPos, moveT);
    const guidePos = this._interpolateActorPos(this._prevGuidePos, shot.guidePos, moveT);
    const bossPos = this._interpolateActorPos(this._prevBossPos, shot.bossPos, moveT);

    // Compute natural facing yaws so characters look toward each other or the active speaker/boss.
    const speakerPos =
      shot.role === 'stitch' ? stitchPos :
      shot.role === 'spark' ? sparkPos :
      shot.role === 'guide' ? guidePos :
      shot.role === 'boss' ? bossPos : null;

    const stitchTarget =
      shot.stitchPose === 'highfive' && sparkPos ? sparkPos :
      (speakerPos && shot.role !== 'stitch' ? speakerPos : sparkPos || camPos);
    const sparkTarget =
      shot.sparkPose === 'highfive' && stitchPos ? stitchPos :
      (speakerPos && shot.role !== 'spark' ? speakerPos : stitchPos || camPos);
    const guideTarget =
      shot.role === 'stitch' && stitchPos ? stitchPos :
      shot.role === 'spark' && sparkPos ? sparkPos : camPos;

    // Gentle fade-in at start of cutscene and fade-out at tail of final shot.
    const isFirstShot = this._shotIndex === 0;
    const isLastShot = this._shotIndex === cutscene.shots.length - 1;
    let fade = 1;
    if (isFirstShot && this._shotElapsed < 0.35) {
      fade = clamp01(this._shotElapsed / 0.35);
    } else if (isLastShot && duration - this._shotElapsed < 0.3) {
      fade = clamp01((duration - this._shotElapsed) / 0.3);
    }

    return {
      active: true,
      cutsceneId: cutscene.id,
      title: cutscene.title,
      act: cutscene.act,
      biome: cutscene.biome,
      shotIndex: this._shotIndex,
      totalShots: cutscene.shots.length,
      shotElapsed: this._shotElapsed,
      shotDuration: duration,
      shotProgress,
      totalElapsed: this._totalElapsed,
      skipProgress: this._skipProgress,
      fade,
      camPos,
      lookAt,
      sfx: shot.sfx || null,
      stitchState: stitchPos
        ? {
            pos: stitchPos,
            pose: shot.stitchPose || 'idle',
            speaking: shot.role === 'stitch',
            facingYaw: computeYawToward(stitchPos, stitchTarget),
            talkPulse: shot.role === 'stitch' ? talkPulse : 0,
          }
        : null,
      sparkState: sparkPos
        ? {
            pos: sparkPos,
            pose: shot.sparkPose || 'idle',
            speaking: shot.role === 'spark',
            facingYaw: computeYawToward(sparkPos, sparkTarget),
            talkPulse: shot.role === 'spark' ? talkPulse : 0,
          }
        : null,
      guideState: guidePos
        ? {
            pos: guidePos,
            pose: shot.role === 'guide' ? 'talk' : 'idle',
            speaking: shot.role === 'guide',
            facingYaw: computeYawToward(guidePos, guideTarget),
            bob: Math.sin(this._totalElapsed * 2.4) * 0.14,
            talkPulse: shot.role === 'guide' ? talkPulse : 0,
          }
        : null,
      bossState: bossPos
        ? {
            pos: bossPos,
            pose: shot.role === 'boss' ? 'talk' : 'idle',
            speaking: shot.role === 'boss',
            facingYaw: computeYawToward(bossPos, camPos),
            pulse: 0.5 + 0.5 * Math.sin(this._totalElapsed * 3.1),
          }
        : null,
      subtitle: {
        speaker: shot.speaker || '',
        role: shot.role || 'guide',
        line,
        visibleLine,
        revealProgress,
        title: cutscene.title,
        act: cutscene.act,
        biome: cutscene.biome,
        shotIndex: this._shotIndex,
        totalShots: cutscene.shots.length,
      },
    };
  }
}

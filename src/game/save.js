const STORAGE_KEY = 'stitch_spark_saves_v2';
const SLOT_COUNT = 3;

export function createDefaultSlot(slotId) {
  const now = new Date().toISOString();
  return {
    slotId,
    label: `Adventure Slot ${slotId + 1}`,
    createdAt: now,
    updatedAt: now,
    playTimeSec: 0,
    currentChapterId: 'ch1',
    unlockedChapters: ['ch1'],
    completedChapters: [],
    completedSideRifts: [],
    unlockedCutscenes: ['cs_prologue'],
    memoriesFound: [],
    rivalryScore: { stitch: 0, spark: 0 },
    expeditionTier: 1,
    highestExpeditionCleared: 0,
    loomThreads: 0,
    unlockedRelics: [],
    equippedRelics: [],
    unlockedSkins: ['default'],
    selectedSkin: { stitch: 'default', spark: 'default' },
  };
}

export function createDefaultSaveRoot() {
  return {
    version: 2,
    activeSlot: 0,
    graphicsQuality: 'high', // 'ultra' | 'high' | 'performance'
    voiceEnabled: true,
    slots: Array.from({ length: SLOT_COUNT }, (_, i) => createDefaultSlot(i)),
  };
}

export class SaveManager {
  constructor() {
    this.data = createDefaultSaveRoot();
    this.hasDesktopApi = typeof window !== 'undefined' && Boolean(window.electronAPI?.saveLoad);
  }

  _mergeSlot(raw, idx) {
    const def = createDefaultSlot(idx);
    if (!raw || typeof raw !== 'object') return def;
    return {
      ...def,
      ...raw,
      slotId: idx,
      unlockedChapters: Array.isArray(raw.unlockedChapters) && raw.unlockedChapters.length ? [...new Set(raw.unlockedChapters)] : ['ch1'],
      completedChapters: Array.isArray(raw.completedChapters) ? [...new Set(raw.completedChapters)] : [],
      completedSideRifts: Array.isArray(raw.completedSideRifts) ? [...new Set(raw.completedSideRifts)] : [],
      unlockedCutscenes: Array.isArray(raw.unlockedCutscenes) && raw.unlockedCutscenes.length ? [...new Set(raw.unlockedCutscenes)] : ['cs_prologue'],
      memoriesFound: Array.isArray(raw.memoriesFound) ? [...new Set(raw.memoriesFound)] : [],
      rivalryScore: {
        stitch: Number(raw.rivalryScore?.stitch) || 0,
        spark: Number(raw.rivalryScore?.spark) || 0,
      },
      unlockedRelics: Array.isArray(raw.unlockedRelics) ? [...new Set(raw.unlockedRelics)] : [],
      equippedRelics: Array.isArray(raw.equippedRelics) ? [...new Set(raw.equippedRelics)].slice(0, 3) : [],
      unlockedSkins: Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length ? [...new Set(raw.unlockedSkins)] : ['default'],
      selectedSkin: {
        stitch: raw.selectedSkin?.stitch || 'default',
        spark: raw.selectedSkin?.spark || 'default',
      },
    };
  }

  _hydrate(parsed) {
    if (!parsed || typeof parsed !== 'object') return createDefaultSaveRoot();
    const def = createDefaultSaveRoot();
    const slots = Array.from({ length: SLOT_COUNT }, (_, i) => this._mergeSlot(parsed.slots?.[i], i));
    return {
      version: 2,
      activeSlot: Math.max(0, Math.min(SLOT_COUNT - 1, Number(parsed.activeSlot) || 0)),
      graphicsQuality: ['ultra', 'high', 'performance'].includes(parsed.graphicsQuality) ? parsed.graphicsQuality : def.graphicsQuality,
      voiceEnabled: parsed.voiceEnabled !== false,
      slots,
    };
  }

  async init() {
    let loaded = null;
    if (this.hasDesktopApi) {
      try {
        loaded = await window.electronAPI.saveLoad();
      } catch (_) {}
    }
    if (!loaded && typeof localStorage !== 'undefined') {
      try {
        const str = localStorage.getItem(STORAGE_KEY);
        if (str) loaded = JSON.parse(str);
      } catch (_) {}
    }
    this.data = this._hydrate(loaded);
    return this.data;
  }

  async persist() {
    const active = this.getActive();
    active.updatedAt = new Date().toISOString();
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (_) {}
    }
    if (this.hasDesktopApi) {
      try {
        await window.electronAPI.saveWrite(this.data);
      } catch (_) {}
    }
  }

  selectSlot(idx) {
    this.data.activeSlot = Math.max(0, Math.min(SLOT_COUNT - 1, Number(idx) || 0));
    this.persist();
    return this.getActive();
  }

  resetSlot(idx) {
    const target = Math.max(0, Math.min(SLOT_COUNT - 1, Number(idx) || 0));
    this.data.slots[target] = createDefaultSlot(target);
    this.persist();
    return this.data.slots[target];
  }

  getActive() {
    return this.data.slots[this.data.activeSlot] || this.data.slots[0];
  }

  getGraphicsQuality() {
    return this.data.graphicsQuality || 'high';
  }

  setGraphicsQuality(q) {
    if (!['ultra', 'high', 'performance'].includes(q)) return;
    this.data.graphicsQuality = q;
    this.persist();
  }

  setVoiceEnabled(val) {
    this.data.voiceEnabled = Boolean(val);
    this.persist();
  }

  recordPlayTime(dt) {
    if (dt <= 0) return;
    this.getActive().playTimeSec += dt;
  }

  unlockCutscene(csId) {
    if (!csId) return false;
    const slot = this.getActive();
    if (slot.unlockedCutscenes.includes(csId)) return false;
    slot.unlockedCutscenes.push(csId);
    this.persist();
    return true;
  }

  completeChapter(chId, nextChId = null, threadsEarned = 60) {
    const slot = this.getActive();
    const firstTime = !slot.completedChapters.includes(chId);
    if (firstTime) {
      slot.completedChapters.push(chId);
      slot.loomThreads += threadsEarned;
    } else {
      slot.loomThreads += Math.round(threadsEarned * 0.35);
    }
    if (nextChId) {
      if (!slot.unlockedChapters.includes(nextChId)) {
        slot.unlockedChapters.push(nextChId);
      }
      slot.currentChapterId = nextChId;
    }
    this.persist();
    return { firstTime, loomThreads: slot.loomThreads };
  }

  completeSideRift(riftId, threadsEarned = 80) {
    const slot = this.getActive();
    const firstTime = !slot.completedSideRifts.includes(riftId);
    if (firstTime) {
      slot.completedSideRifts.push(riftId);
      slot.loomThreads += threadsEarned;
    } else {
      slot.loomThreads += Math.round(threadsEarned * 0.35);
    }
    this.persist();
    return { firstTime, loomThreads: slot.loomThreads };
  }

  collectMemory(memId) {
    const slot = this.getActive();
    if (slot.memoriesFound.includes(memId)) return false;
    slot.memoriesFound.push(memId);
    slot.loomThreads += 35;
    this.persist();
    return true;
  }

  recordMinigameWin(winnerRole, threadsEarned = 40) {
    const slot = this.getActive();
    if (winnerRole === 'stitch' || winnerRole === 'spark') {
      slot.rivalryScore[winnerRole] += 1;
    }
    slot.loomThreads += threadsEarned;
    this.persist();
    return { rivalryScore: { ...slot.rivalryScore }, loomThreads: slot.loomThreads };
  }

  completeExpedition(tier, threadsEarned = 90) {
    const slot = this.getActive();
    const cleanTier = Math.max(1, Math.min(50, Math.round(tier)));
    if (cleanTier > slot.highestExpeditionCleared) {
      slot.highestExpeditionCleared = cleanTier;
    }
    slot.expeditionTier = Math.min(50, Math.max(slot.expeditionTier, cleanTier + 1));
    slot.loomThreads += threadsEarned;
    this.persist();
    return { highestCleared: slot.highestExpeditionCleared, nextTier: slot.expeditionTier, loomThreads: slot.loomThreads };
  }

  buyRelic(relicId, cost) {
    const slot = this.getActive();
    if (slot.unlockedRelics.includes(relicId)) return { ok: true, alreadyOwned: true };
    if (slot.loomThreads < cost) return { ok: false, reason: 'Not enough Loom Threads' };
    slot.loomThreads -= cost;
    slot.unlockedRelics.push(relicId);
    if (slot.equippedRelics.length < 3) {
      slot.equippedRelics.push(relicId);
    }
    this.persist();
    return { ok: true, loomThreads: slot.loomThreads };
  }

  toggleEquipRelic(relicId) {
    const slot = this.getActive();
    if (!slot.unlockedRelics.includes(relicId)) return false;
    if (slot.equippedRelics.includes(relicId)) {
      slot.equippedRelics = slot.equippedRelics.filter((id) => id !== relicId);
    } else {
      if (slot.equippedRelics.length >= 3) {
        slot.equippedRelics.shift();
      }
      slot.equippedRelics.push(relicId);
    }
    this.persist();
    return true;
  }

  unlockSkin(skinId, cost) {
    const slot = this.getActive();
    if (slot.unlockedSkins.includes(skinId)) return { ok: true, alreadyOwned: true };
    if (slot.loomThreads < cost) return { ok: false, reason: 'Not enough Loom Threads' };
    slot.loomThreads -= cost;
    slot.unlockedSkins.push(skinId);
    this.persist();
    return { ok: true, loomThreads: slot.loomThreads };
  }

  setSkin(role, skinId) {
    const slot = this.getActive();
    if (!slot.unlockedSkins.includes(skinId)) return false;
    if (role !== 'stitch' && role !== 'spark') return false;
    slot.selectedSkin[role] = skinId;
    this.persist();
    return true;
  }

  exportSummary() {
    const s = this.getActive();
    return {
      slotId: s.slotId,
      label: s.label,
      playTimeSec: s.playTimeSec,
      chaptersCleared: s.completedChapters.length,
      riftsCleared: s.completedSideRifts.length,
      memoriesFound: s.memoriesFound.length,
      rivalryScore: { ...s.rivalryScore },
      highestExpeditionCleared: s.highestExpeditionCleared,
      expeditionTier: s.expeditionTier,
      loomThreads: s.loomThreads,
      equippedRelics: [...s.equippedRelics],
    };
  }
}

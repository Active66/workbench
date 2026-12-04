import { CatSaveData } from './types';

const STORAGE_KEY = 'react_rice_pet_v2';

export function createInitialSaveData(): CatSaveData {
  const now = Date.now();
  return {
    version: 2,
    adopted: false,
    name: 'mini米',
    coat: 'denim',
    level: 1,
    exp: 0,
    fishCoins: 25,
    stats: {
      hunger: 82,
      mood: 85,
      cleanliness: 90,
      energy: 95,
    },
    unlockedItems: [],
    equipped: {},
    sleepMode: false,
    needsLitterClean: false,
    adoptedAt: now,
    lastUpdatedAt: now,
  };
}

export interface LoadedSaveResult {
  data: CatSaveData;
  reunionHours: number;
}

export function loadCatSaveData(): LoadedSaveResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { data: createInitialSaveData(), reunionHours: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<CatSaveData>;
    const base = createInitialSaveData();
    const merged: CatSaveData = {
      ...base,
      ...parsed,
      stats: {
        ...base.stats,
        ...(parsed.stats || {}),
      },
      equipped: {
        ...(parsed.equipped || {}),
      },
      unlockedItems: Array.isArray(parsed.unlockedItems)
        ? parsed.unlockedItems
        : [],
    };

    if (!merged.adopted) {
      return { data: merged, reunionHours: 0 };
    }

    const now = Date.now();
    const elapsedMs = Math.max(0, now - (merged.lastUpdatedAt || now));
    const elapsedHours = elapsedMs / (1000 * 60 * 60);

    if (elapsedHours >= 0.05) {
      const nextHunger = Math.max(15, Math.round(merged.stats.hunger - elapsedHours * 6));
      const nextMood = Math.max(25, Math.round(merged.stats.mood - elapsedHours * 4));
      const nextClean = Math.max(30, Math.round(merged.stats.cleanliness - elapsedHours * 3));
      const nextEnergy = Math.min(100, Math.round(merged.stats.energy + elapsedHours * 20));

      merged.stats = {
        hunger: Math.max(merged.stats.hunger < 15 ? merged.stats.hunger : 15, nextHunger),
        mood: Math.max(merged.stats.mood < 25 ? merged.stats.mood : 25, nextMood),
        cleanliness: Math.max(merged.stats.cleanliness < 30 ? merged.stats.cleanliness : 30, nextClean),
        energy: nextEnergy,
      };
      if (merged.stats.cleanliness < 60 && elapsedHours > 1.5) {
        merged.needsLitterClean = true;
      }
      merged.lastUpdatedAt = now;
    }

    return {
      data: merged,
      reunionHours: elapsedHours,
    };
  } catch {
    return { data: createInitialSaveData(), reunionHours: 0 };
  }
}

export function saveCatData(data: CatSaveData): void {
  try {
    const payload: CatSaveData = {
      ...data,
      lastUpdatedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function clearCatSaveData(): CatSaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createInitialSaveData();
}

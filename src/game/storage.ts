import type { UpgradeId } from './types.js';

export interface SavedProgress {
  readonly version: 1;
  readonly day: number;
  readonly coins: number;
  readonly upgrades: Record<UpgradeId, boolean>;
  readonly bestNightCoins: number;
  readonly totalServed: number;
  readonly streakDays: number;
  readonly lastPlayedDate: string;
}

const SAVE_KEY = 'nmc_progress_save_v1';

export function computeUpdatedStreak(
  prevDate: string | null,
  prevStreak: number,
  todayUtc: string,
): number {
  if (!prevDate) return 1;
  if (prevDate === todayUtc) return Math.max(1, prevStreak);

  const prevMs = Date.parse(`${prevDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayUtc}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(todayMs)) return 1;

  const diffDays = Math.round((todayMs - prevMs) / 86_400_000);
  if (diffDays === 1) return Math.max(1, prevStreak) + 1;
  return 1;
}

export function loadSavedProgress(): SavedProgress | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    if (parsed.version !== 1 || typeof parsed.day !== 'number' || typeof parsed.coins !== 'number') {
      return null;
    }
    return {
      version: 1,
      day: Math.max(1, Math.min(99, Math.floor(parsed.day))),
      coins: Math.max(0, Math.floor(parsed.coins)),
      upgrades: {
        'fast-grill': Boolean(parsed.upgrades?.['fast-grill']),
        'steamer-bell': Boolean(parsed.upgrades?.['steamer-bell']),
        'lucky-cat': Boolean(parsed.upgrades?.['lucky-cat']),
        'golden-lanterns': Boolean(parsed.upgrades?.['golden-lanterns']),
        'spicy-broth': Boolean(parsed.upgrades?.['spicy-broth']),
      },
      bestNightCoins: Math.max(0, Math.floor(parsed.bestNightCoins ?? 0)),
      totalServed: Math.max(0, Math.floor(parsed.totalServed ?? 0)),
      streakDays: Math.max(1, Math.floor(parsed.streakDays ?? 1)),
      lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : '',
    };
  } catch {
    return null;
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedProgress(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

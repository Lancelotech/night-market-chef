import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  extractSavedProgress,
  getLiveStarProgress,
  getNightStarThresholds,
  getNightThemeName,
  hydrateSavedProgress,
} from '../src/game/engine.js';
import { computeUpdatedStreak } from '../src/game/storage.js';

describe('Retention Save, Daily Streak & Star Progression', () => {
  it('computes consecutive daily streaks accurately and resets after a gap', () => {
    expect(computeUpdatedStreak(null, 0, '2026-12-27')).toBe(1);
    expect(computeUpdatedStreak('2026-12-27', 3, '2026-12-27')).toBe(3);
    expect(computeUpdatedStreak('2026-12-26', 3, '2026-12-27')).toBe(4);
    expect(computeUpdatedStreak('2026-12-20', 5, '2026-12-27')).toBe(1);
  });

  it('scales star targets smoothly across nights 1-10 and tracks live progress', () => {
    const n1 = getNightStarThresholds(1);
    const n5 = getNightStarThresholds(5);
    expect(n5[3]).toBeGreaterThan(n1[3]);

    const state = createInitialGameState('2026-12-27');
    state.nightCoins = 0;
    expect(getLiveStarProgress(state).stars).toBe(1);
    state.nightCoins = n1[2] + 10;
    expect(getLiveStarProgress(state).stars).toBe(4);
    state.nightCoins = n1[3] + 50;
    expect(getLiveStarProgress(state).stars).toBe(5);
    expect(getLiveStarProgress(state).nextTarget).toBeNull();
    expect(getNightThemeName(5, 'he').length).toBeGreaterThan(2);
  });

  it('hydrates and extracts persistent progress cleanly across sessions', () => {
    const state = createInitialGameState('2026-12-27');
    state.day = 4;
    state.coins = 520;
    state.nightCoins = 410;
    state.upgrades['lucky-cat'] = true;
    const saved = extractSavedProgress(state, '2026-12-26');

    const fresh = createInitialGameState('2026-12-27');
    hydrateSavedProgress(fresh, saved, '2026-12-27');
    expect(fresh.day).toBe(4);
    expect(fresh.coins).toBe(520);
    expect(fresh.upgrades['lucky-cat']).toBe(true);
    expect(fresh.streakDays).toBe(2);
    expect(fresh.bestNightCoins).toBe(410);
  });
});

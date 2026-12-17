import { describe, expect, it } from 'vitest';
import {
  addSouvenirToCollection,
  createDefaultGameStats,
  createDefaultSouvenirCollection,
  GAME_STATS_STORAGE_KEY,
  loadGameStats,
  loadSouvenirs,
  outcomeToSouvenirType,
  recordGameOutcomeStats,
  resetSouvenirsAndStats,
  resolveSouvenirVariant,
  saveGameStats,
  saveSouvenirs,
  SOUVENIRS_STORAGE_KEY,
  type StorageLike,
} from './souvenirs';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('souvenirs persistence & rarity rules', () => {
  it('maps outcomes to standard and rare souvenir variants accurately', () => {
    expect(outcomeToSouvenirType('cat_win')).toBe('fish');
    expect(outcomeToSouvenirType('tie')).toBe('kitten');
    expect(outcomeToSouvenirType('dog_win')).toBe('bone');

    expect(
      resolveSouvenirVariant('cat_win', { winStreak: 1, difficulty: 'easy', tiesCount: 0 }),
    ).toEqual({ type: 'fish', rarity: 'standard', variant: 'fish' });

    expect(
      resolveSouvenirVariant('cat_win', { winStreak: 3, difficulty: 'easy', tiesCount: 0 }),
    ).toEqual({ type: 'fish', rarity: 'rare', variant: 'golden_koi' });

    expect(
      resolveSouvenirVariant('cat_win', { winStreak: 1, difficulty: 'hard', tiesCount: 0 }),
    ).toEqual({ type: 'fish', rarity: 'rare', variant: 'golden_koi' });

    expect(
      resolveSouvenirVariant('tie', { winStreak: 0, difficulty: 'medium', tiesCount: 3 }),
    ).toEqual({ type: 'kitten', rarity: 'rare', variant: 'calico_kitten' });

    expect(
      resolveSouvenirVariant('dog_win', {
        winStreak: 0,
        difficulty: 'medium',
        tiesCount: 0,
        rival: 'shark',
      }),
    ).toEqual({ type: 'bone', rarity: 'rare', variant: 'driftwood_bone' });
  });

  it('tracks win streaks, bestWinStreak, and souvenir totals cleanly', () => {
    let stats = createDefaultGameStats();
    stats = recordGameOutcomeStats(stats, 'cat_win');
    stats = recordGameOutcomeStats(stats, 'cat_win');
    stats = recordGameOutcomeStats(stats, 'tie');
    stats = recordGameOutcomeStats(stats, 'dog_win');

    expect(stats).toEqual({
      version: 1,
      catWins: 2,
      dogWins: 1,
      ties: 1,
      roundsPlayed: 4,
      winStreak: 0,
      bestWinStreak: 2,
    });

    let col = createDefaultSouvenirCollection();
    col = addSouvenirToCollection(col, 'fish', 'rare');
    col = addSouvenirToCollection(col, 'kitten', 'standard');
    col = addSouvenirToCollection(col, 'bone', 'rare');
    expect(col).toEqual({
      version: 1,
      fish: 1,
      kittens: 1,
      bones: 1,
      total: 3,
      rareFish: 1,
      rareKittens: 0,
      rareBones: 1,
    });
  });

  it('persists, recovers from corrupt JSON, and resets safely', () => {
    const store = createMemoryStorage();
    const col = addSouvenirToCollection(createDefaultSouvenirCollection(), 'fish', 'rare');
    const stats = recordGameOutcomeStats(createDefaultGameStats(), 'cat_win');

    saveSouvenirs(col, store);
    saveGameStats(stats, store);
    expect(loadSouvenirs(store)).toEqual(col);
    expect(loadGameStats(store)).toEqual(stats);

    // Corrupt payloads degrade cleanly to defaults
    store.setItem(SOUVENIRS_STORAGE_KEY, '{bad json');
    store.setItem(GAME_STATS_STORAGE_KEY, 'not-json');
    expect(loadSouvenirs(store)).toEqual(createDefaultSouvenirCollection());
    expect(loadGameStats(store)).toEqual(createDefaultGameStats());

    // Throwing storage never throws
    const brokenStore: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => saveSouvenirs(col, brokenStore)).not.toThrow();
    expect(() => saveGameStats(stats, brokenStore)).not.toThrow();
    expect(() => resetSouvenirsAndStats(brokenStore)).not.toThrow();
    expect(loadSouvenirs(brokenStore)).toEqual(createDefaultSouvenirCollection());
    expect(loadGameStats(brokenStore)).toEqual(createDefaultGameStats());

    resetSouvenirsAndStats(store);
    expect(store.getItem(SOUVENIRS_STORAGE_KEY)).toBeNull();
    expect(store.getItem(GAME_STATS_STORAGE_KEY)).toBeNull();
  });
});

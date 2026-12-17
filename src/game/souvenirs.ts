import type { Difficulty, RivalId } from './ticTacToe';

export const SOUVENIRS_STORAGE_KEY = 'beach_tictactoe_souvenirs_v1';
export const GAME_STATS_STORAGE_KEY = 'beach_tictactoe_game_stats_v1';

export type RoundOutcome = 'cat_win' | 'dog_win' | 'tie';
export type SouvenirType = 'fish' | 'kitten' | 'bone';
export type SouvenirRarity = 'standard' | 'rare';
export type SouvenirVariant =
  'fish' | 'golden_koi' | 'kitten' | 'calico_kitten' | 'bone' | 'driftwood_bone';

export interface GameStats {
  version: 1;
  catWins: number;
  dogWins: number;
  ties: number;
  roundsPlayed: number;
  winStreak: number;
  bestWinStreak: number;
}

export interface SouvenirCollection {
  version: 1;
  fish: number;
  kittens: number;
  bones: number;
  total: number;
  rareFish: number;
  rareKittens: number;
  rareBones: number;
}

export interface ResolvedSouvenir {
  type: SouvenirType;
  rarity: SouvenirRarity;
  variant: SouvenirVariant;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createDefaultGameStats(): GameStats {
  return {
    version: 1,
    catWins: 0,
    dogWins: 0,
    ties: 0,
    roundsPlayed: 0,
    winStreak: 0,
    bestWinStreak: 0,
  };
}

export function createDefaultSouvenirCollection(): SouvenirCollection {
  return {
    version: 1,
    fish: 0,
    kittens: 0,
    bones: 0,
    total: 0,
    rareFish: 0,
    rareKittens: 0,
    rareBones: 0,
  };
}

export function outcomeToSouvenirType(outcome: RoundOutcome): SouvenirType {
  if (outcome === 'cat_win') return 'fish';
  if (outcome === 'tie') return 'kitten';
  return 'bone';
}

export function resolveSouvenirVariant(
  outcome: RoundOutcome,
  context: {
    winStreak: number;
    difficulty: Difficulty;
    tiesCount: number;
    rival?: RivalId;
  },
): ResolvedSouvenir {
  if (outcome === 'cat_win') {
    const isRare = context.winStreak >= 3 || context.difficulty === 'hard';
    return {
      type: 'fish',
      rarity: isRare ? 'rare' : 'standard',
      variant: isRare ? 'golden_koi' : 'fish',
    };
  }

  if (outcome === 'tie') {
    const isRare = context.tiesCount > 0 && context.tiesCount % 3 === 0;
    return {
      type: 'kitten',
      rarity: isRare ? 'rare' : 'standard',
      variant: isRare ? 'calico_kitten' : 'kitten',
    };
  }

  const isRare =
    context.difficulty === 'hard' || (context.rival !== undefined && context.rival !== 'buster');
  return {
    type: 'bone',
    rarity: isRare ? 'rare' : 'standard',
    variant: isRare ? 'driftwood_bone' : 'bone',
  };
}

export function recordGameOutcomeStats(stats: GameStats, outcome: RoundOutcome): GameStats {
  const nextWinStreak = outcome === 'cat_win' ? stats.winStreak + 1 : 0;
  return {
    version: 1,
    catWins: stats.catWins + (outcome === 'cat_win' ? 1 : 0),
    dogWins: stats.dogWins + (outcome === 'dog_win' ? 1 : 0),
    ties: stats.ties + (outcome === 'tie' ? 1 : 0),
    roundsPlayed: stats.roundsPlayed + 1,
    winStreak: nextWinStreak,
    bestWinStreak: Math.max(stats.bestWinStreak, nextWinStreak),
  };
}

export function addSouvenirToCollection(
  collection: SouvenirCollection,
  type: SouvenirType,
  rarity: SouvenirRarity = 'standard',
): SouvenirCollection {
  const isRare = rarity === 'rare';
  const fish = collection.fish + (type === 'fish' ? 1 : 0);
  const kittens = collection.kittens + (type === 'kitten' ? 1 : 0);
  const bones = collection.bones + (type === 'bone' ? 1 : 0);

  return {
    version: 1,
    fish,
    kittens,
    bones,
    total: fish + kittens + bones,
    rareFish: collection.rareFish + (type === 'fish' && isRare ? 1 : 0),
    rareKittens: collection.rareKittens + (type === 'kitten' && isRare ? 1 : 0),
    rareBones: collection.rareBones + (type === 'bone' && isRare ? 1 : 0),
  };
}

function toNonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

export function loadSouvenirs(storage?: StorageLike): SouvenirCollection {
  const store = resolveStorage(storage);
  if (!store) return createDefaultSouvenirCollection();

  try {
    const raw = store.getItem(SOUVENIRS_STORAGE_KEY);
    if (!raw) return createDefaultSouvenirCollection();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultSouvenirCollection();
    }

    const fish = toNonNegInt(parsed.fish);
    const kittens = toNonNegInt(parsed.kittens);
    const bones = toNonNegInt(parsed.bones);
    return {
      version: 1,
      fish,
      kittens,
      bones,
      total: fish + kittens + bones,
      rareFish: Math.min(fish, toNonNegInt(parsed.rareFish)),
      rareKittens: Math.min(kittens, toNonNegInt(parsed.rareKittens)),
      rareBones: Math.min(bones, toNonNegInt(parsed.rareBones)),
    };
  } catch {
    return createDefaultSouvenirCollection();
  }
}

export function saveSouvenirs(collection: SouvenirCollection, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SOUVENIRS_STORAGE_KEY, JSON.stringify(collection));
  } catch {
    // Ignore storage quota / private-browsing errors cleanly
  }
}

export function loadGameStats(storage?: StorageLike): GameStats {
  const store = resolveStorage(storage);
  if (!store) return createDefaultGameStats();

  try {
    const raw = store.getItem(GAME_STATS_STORAGE_KEY);
    if (!raw) return createDefaultGameStats();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultGameStats();
    }

    const catWins = toNonNegInt(parsed.catWins);
    const dogWins = toNonNegInt(parsed.dogWins);
    const ties = toNonNegInt(parsed.ties);
    const winStreak = toNonNegInt(parsed.winStreak);
    const bestWinStreak = Math.max(winStreak, toNonNegInt(parsed.bestWinStreak));
    const roundsPlayed = Math.max(catWins + dogWins + ties, toNonNegInt(parsed.roundsPlayed));

    return {
      version: 1,
      catWins,
      dogWins,
      ties,
      roundsPlayed,
      winStreak,
      bestWinStreak,
    };
  } catch {
    return createDefaultGameStats();
  }
}

export function saveGameStats(stats: GameStats, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(GAME_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / private-browsing errors cleanly
  }
}

export function resetSouvenirsAndStats(storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(SOUVENIRS_STORAGE_KEY);
    store.removeItem(GAME_STATS_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

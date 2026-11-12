export type SouvenirType = 'fish' | 'kitten' | 'bone';

export interface SouvenirStats {
  fish: number;
  kittens: number;
  bones: number;
  total: number;
}

const STORAGE_KEY = 'beach_tictactoe_souvenirs_v1';
const STATS_KEY = 'beach_tictactoe_game_stats_v1';

export interface GameScoreStats {
  catWins: number;
  dogWins: number;
  ties: number;
  roundsPlayed: number;
}

export function loadSouvenirs(): SouvenirStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        fish: parsed.fish || 0,
        kittens: parsed.kittens || 0,
        bones: parsed.bones || 0,
        total: (parsed.fish || 0) + (parsed.kittens || 0) + (parsed.bones || 0),
      };
    }
  } catch {
    // Fallback on storage errors
  }
  return { fish: 0, kittens: 0, bones: 0, total: 0 };
}

export function saveSouvenirs(stats: SouvenirStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota
  }
}

export function loadScoreStats(): GameScoreStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore
  }
  return { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0 };
}

export function saveScoreStats(stats: GameScoreStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
}

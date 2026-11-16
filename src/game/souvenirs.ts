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
  winStreak: number;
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
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          catWins: Number(parsed.catWins) || 0,
          dogWins: Number(parsed.dogWins) || 0,
          ties: Number(parsed.ties) || 0,
          roundsPlayed: Number(parsed.roundsPlayed) || 0,
          winStreak: Number(parsed.winStreak) || 0,
        };
      }
    }
  } catch {
    // Ignore
  }
  return { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 };
}

export function saveScoreStats(stats: GameScoreStats): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
  } catch {
    // Ignore
  }
}

export function resetScoreStats(): GameScoreStats {
  const fresh: GameScoreStats = { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 };
  saveScoreStats(fresh);
  return fresh;
}

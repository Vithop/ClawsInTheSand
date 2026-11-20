import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  checkGameResult,
  createEmptyBoard,
  getAvailableMoves,
  getBestMoveForPlayer,
  getBoardThreatState,
  getDogMove,
  type BoardState,
  type Difficulty,
  type Player,
} from '../src/game/ticTacToe';

export type CatProfile = 'random' | 'beginner' | 'tactical' | 'optimal';

export interface PairingStats {
  difficulty: Difficulty;
  profile: CatProfile;
  games: number;
  catWins: number;
  dogWins: number;
  ties: number;
  catWinRate: number;
  dogWinRate: number;
  tieRate: number;
  avgPlies: number;
  threatTensionRate: number;
}

export interface AiBalanceReport {
  timestamp: string;
  gamesPerPairing: number;
  totalGames: number;
  pairings: PairingStats[];
  summary: {
    monotonicDifficultyCurve: boolean;
    hardVsOptimalCatWins: number;
    easyVsBeginnerCatWinRate: number;
    mediumVsTacticalCatWinRate: number;
    hardVsBeginnerDogWinRate: number;
    avgPlies: number;
    threatTensionRate: number;
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function findImmediateWin(board: BoardState, player: Player): number {
  for (const idx of getAvailableMoves(board)) {
    const copy = [...board];
    copy[idx] = player;
    if (checkGameResult(copy).winner === player) return idx;
  }
  return -1;
}

const optimalCache = new Map<string, number>();
const hardDogCache = new Map<string, number>();

function boardKey(board: BoardState, tag: string): string {
  return `${tag}:${board.map((c) => (c === 'cat' ? 'C' : c === 'dog' ? 'D' : '_')).join('')}`;
}

function chooseCatMove(board: BoardState, profile: CatProfile, rng: () => number): number {
  const available = getAvailableMoves(board);
  if (available.length === 0) return -1;

  if (profile === 'random') {
    return available[Math.floor(rng() * available.length)];
  }

  if (profile === 'beginner') {
    if (rng() < 0.4) {
      const win = findImmediateWin(board, 'cat');
      if (win >= 0) return win;
      const block = findImmediateWin(board, 'dog');
      if (block >= 0) return block;
    }
    return available[Math.floor(rng() * available.length)];
  }

  if (profile === 'tactical') {
    const win = findImmediateWin(board, 'cat');
    if (win >= 0) return win;
    const block = findImmediateWin(board, 'dog');
    if (block >= 0) return block;
    if (board[4] === null && rng() < 0.65) return 4;
    const corners = [0, 2, 6, 8].filter((c) => board[c] === null);
    if (corners.length > 0 && rng() < 0.7) {
      return corners[Math.floor(rng() * corners.length)];
    }
    return available[Math.floor(rng() * available.length)];
  }

  const key = boardKey(board, 'opt-cat');
  const cached = optimalCache.get(key);
  if (cached !== undefined) return cached;
  const move = getBestMoveForPlayer(board, 'cat');
  optimalCache.set(key, move);
  return move;
}

function chooseDogMoveCached(board: BoardState, difficulty: Difficulty): number {
  if (difficulty !== 'hard') {
    return getDogMove(board, difficulty);
  }
  const key = boardKey(board, 'hard-dog');
  const cached = hardDogCache.get(key);
  if (cached !== undefined) return cached;
  const move = getDogMove(board, 'hard');
  hardDogCache.set(key, move);
  return move;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function simulatePairing(
  difficulty: Difficulty,
  profile: CatProfile,
  games: number,
  rng: () => number
): PairingStats {
  let catWins = 0;
  let dogWins = 0;
  let ties = 0;
  let totalPlies = 0;
  let tenseMatches = 0;

  for (let i = 0; i < games; i++) {
    const board = createEmptyBoard();
    let turn: Player = i % 2 === 0 ? 'cat' : 'dog';
    let plies = 0;
    let sawThreat = false;

    while (true) {
      const res = checkGameResult(board);
      if (res.winner === 'cat') {
        catWins += 1;
        break;
      }
      if (res.winner === 'dog') {
        dogWins += 1;
        break;
      }
      if (res.isTie) {
        ties += 1;
        break;
      }

      if (!sawThreat && getBoardThreatState(board).hasThreat) {
        sawThreat = true;
      }

      const move =
        turn === 'cat'
          ? chooseCatMove(board, profile, rng)
          : chooseDogMoveCached(board, difficulty);
      board[move] = turn;
      plies += 1;
      turn = turn === 'cat' ? 'dog' : 'cat';
    }

    totalPlies += plies;
    if (sawThreat) tenseMatches += 1;
  }

  return {
    difficulty,
    profile,
    games,
    catWins,
    dogWins,
    ties,
    catWinRate: round4(catWins / games),
    dogWinRate: round4(dogWins / games),
    tieRate: round4(ties / games),
    avgPlies: round4(totalPlies / games),
    threatTensionRate: round4(tenseMatches / games),
  };
}

export function evaluateAiBalance(gamesPerPairing = 300): AiBalanceReport {
  const rng = mulberry32(20261120);
  const originalRandom = Math.random;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const profiles: CatProfile[] = ['random', 'beginner', 'tactical', 'optimal'];
  const pairings: PairingStats[] = [];

  try {
    Math.random = rng;
    for (const profile of profiles) {
      for (const difficulty of difficulties) {
        pairings.push(simulatePairing(difficulty, profile, gamesPerPairing, rng));
      }
    }
  } finally {
    Math.random = originalRandom;
  }

  const find = (diff: Difficulty, prof: CatProfile): PairingStats =>
    pairings.find((p) => p.difficulty === diff && p.profile === prof)!;

  const monotonicProfiles: CatProfile[] = ['random', 'beginner', 'tactical'];
  const monotonicDifficultyCurve = monotonicProfiles.every((prof) => {
    const e = find('easy', prof).catWinRate;
    const m = find('medium', prof).catWinRate;
    const h = find('hard', prof).catWinRate;
    return e > m && m >= h;
  });

  const totalGames = pairings.reduce((s, p) => s + p.games, 0);
  const avgPlies = round4(pairings.reduce((s, p) => s + p.avgPlies * p.games, 0) / totalGames);
  const threatTensionRate = round4(
    pairings.reduce((s, p) => s + p.threatTensionRate * p.games, 0) / totalGames
  );

  return {
    timestamp: new Date().toISOString(),
    gamesPerPairing,
    totalGames,
    pairings,
    summary: {
      monotonicDifficultyCurve,
      hardVsOptimalCatWins: find('hard', 'optimal').catWins,
      easyVsBeginnerCatWinRate: find('easy', 'beginner').catWinRate,
      mediumVsTacticalCatWinRate: find('medium', 'tactical').catWinRate,
      hardVsBeginnerDogWinRate: find('hard', 'beginner').dogWinRate,
      avgPlies,
      threatTensionRate,
    },
  };
}

if (process.argv[1]?.includes('ai_balance_eval')) {
  const report = evaluateAiBalance(300);
  const outDir = path.resolve(process.cwd(), 'metrics');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, '.tmp-balance.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(
    `AI Balance Eval (${report.totalGames} games): monotonic=${report.summary.monotonicDifficultyCurve}, hardVsOptimalCatWins=${report.summary.hardVsOptimalCatWins}, easyVsBeginnerCatWin=${(report.summary.easyVsBeginnerCatWinRate * 100).toFixed(1)}%`
  );
  if (!report.summary.monotonicDifficultyCurve || report.summary.hardVsOptimalCatWins !== 0) {
    process.exitCode = 1;
  }
}

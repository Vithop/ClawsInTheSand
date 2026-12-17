export type Player = 'cat' | 'dog';
export type CellValue = Player | null;
export type BoardState = CellValue[];
export type Difficulty = 'easy' | 'medium' | 'hard';
export type RivalId = 'buster' | 'pinchy' | 'octo' | 'shark';

export type GameStatus = 'playing' | 'cat_win' | 'dog_win' | 'tie';

export interface GameResult {
  status: GameStatus;
  winner: Player | null;
  winningLine: readonly [number, number, number] | null;
}

export interface BoardThreatState {
  hasThreat: boolean;
  catThreatCells: number[];
  dogThreatCells: number[];
}

export interface MoveQueue {
  cat: number[];
  dog: number[];
}

export interface TideMoveResult {
  board: BoardState;
  moveQueue: MoveQueue;
  evictedCell: number | null;
}

export interface MoveSearchOptions {
  rng?: () => number;
  tideRulesEnabled?: boolean;
  moveQueue?: MoveQueue;
  blockedCell?: number | null;
}

export const WINNING_COMBOS: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): BoardState {
  return Array<CellValue>(9).fill(null);
}

export function createEmptyMoveQueue(): MoveQueue {
  return { cat: [], dog: [] };
}

export function getOpponent(player: Player): Player {
  return player === 'cat' ? 'dog' : 'cat';
}

export function isValidCellMove(
  board: readonly CellValue[],
  index: number,
  blockedCell: number | null = null,
): boolean {
  if (board.length !== 9) {
    return false;
  }
  if (!Number.isInteger(index) || index < 0 || index >= 9) {
    return false;
  }
  if (blockedCell !== null && index === blockedCell) {
    return false;
  }
  return board[index] === null;
}

export function getAvailableMoves(
  board: readonly CellValue[],
  blockedCell: number | null = null,
): number[] {
  const moves: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (isValidCellMove(board, i, blockedCell)) {
      moves.push(i);
    }
  }
  return moves;
}

export function checkGameResult(board: readonly CellValue[]): GameResult {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo;
    const cell = board[a];
    if (cell !== null && cell === board[b] && cell === board[c]) {
      return {
        status: cell === 'cat' ? 'cat_win' : 'dog_win',
        winner: cell,
        winningLine: combo,
      };
    }
  }

  const isFull = board.length === 9 && board.every((cell) => cell !== null);
  if (isFull) {
    return { status: 'tie', winner: null, winningLine: null };
  }

  return { status: 'playing', winner: null, winningLine: null };
}

export function getBoardThreatState(board: readonly CellValue[]): BoardThreatState {
  const catSet = new Set<number>();
  const dogSet = new Set<number>();

  for (const [a, b, c] of WINNING_COMBOS) {
    const cells = [board[a], board[b], board[c]];
    const indices = [a, b, c];
    let catCount = 0;
    let dogCount = 0;
    let emptyIndex = -1;

    for (let i = 0; i < 3; i++) {
      if (cells[i] === 'cat') catCount++;
      else if (cells[i] === 'dog') dogCount++;
      else emptyIndex = indices[i];
    }

    if (emptyIndex !== -1) {
      if (catCount === 2 && dogCount === 0) {
        catSet.add(emptyIndex);
      } else if (dogCount === 2 && catCount === 0) {
        dogSet.add(emptyIndex);
      }
    }
  }

  const catThreatCells = Array.from(catSet).sort((x, y) => x - y);
  const dogThreatCells = Array.from(dogSet).sort((x, y) => x - y);

  return {
    hasThreat: catThreatCells.length > 0 || dogThreatCells.length > 0,
    catThreatCells,
    dogThreatCells,
  };
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx];
}

function findImmediateClassicWin(
  board: readonly CellValue[],
  player: Player,
  blockedCell: number | null = null,
): number {
  const moves = getAvailableMoves(board, blockedCell);
  for (const idx of moves) {
    const next = [...board];
    next[idx] = player;
    if (checkGameResult(next).winner === player) {
      return idx;
    }
  }
  return -1;
}

function minimaxClassic(board: BoardState, depth: number, isMaximizingDog: boolean): number {
  const result = checkGameResult(board);
  if (result.status === 'dog_win') return 10 - depth;
  if (result.status === 'cat_win') return depth - 10;
  if (result.status === 'tie') return 0;

  if (isMaximizingDog) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'dog';
        const score = minimaxClassic(board, depth + 1, false);
        board[i] = null;
        if (score > best) best = score;
      }
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      board[i] = 'cat';
      const score = minimaxClassic(board, depth + 1, true);
      board[i] = null;
      if (score < best) best = score;
    }
  }
  return best;
}

import { getBestTideRulesMove } from './ticTacToeVariants';

/**
 * Computes the optimal move for either 'cat' (minimizer) or 'dog' (maximizer).
 * Supports both classic 3x3 Minimax and 3-Mark Sliding Variant alpha-beta (depth 6 + cycle guard).
 */
export function getBestMoveForPlayer(
  board: readonly CellValue[],
  player: Player,
  options: Omit<MoveSearchOptions, 'rng'> = {},
): number {
  const blockedCell = options.blockedCell ?? null;
  const moves = getAvailableMoves(board, blockedCell);
  if (moves.length === 0) {
    return -1;
  }

  if (options.tideRulesEnabled) {
    return getBestTideRulesMove(
      board,
      player,
      options.moveQueue ?? createEmptyMoveQueue(),
      blockedCell,
    );
  }

  // On an empty board, center (4) is provably optimal and avoids redundant full-tree search.
  if (moves.length === 9 && blockedCell === null) {
    return 4;
  }

  const working = [...board];
  const isDog = player === 'dog';
  const preferredOrder = [4, 0, 2, 6, 8, 1, 3, 5, 7];
  const orderedMoves = preferredOrder.filter((idx) => isValidCellMove(board, idx, blockedCell));
  let bestMove = orderedMoves[0];
  let bestScore = isDog ? -Infinity : Infinity;

  for (const idx of orderedMoves) {
    working[idx] = player;
    const score = minimaxClassic(working, 0, !isDog);
    working[idx] = null;
    if ((isDog && score > bestScore) || (!isDog && score < bestScore)) {
      bestScore = score;
      bestMove = idx;
    }
  }

  return bestMove;
}

/**
 * Core Buster AI across Easy, Medium, and Hard difficulties.
 */
export function getDogMove(
  board: readonly CellValue[],
  difficulty: Difficulty,
  rng: () => number = Math.random,
  blockedCell: number | null = null,
): number {
  const available = getAvailableMoves(board, blockedCell);
  if (available.length === 0) {
    return -1;
  }

  if (difficulty === 'easy') {
    if (isValidCellMove(board, 4, blockedCell) && rng() < 0.3) {
      return 4;
    }
    return pickRandom(available, rng);
  }

  if (difficulty === 'medium') {
    const winMove = findImmediateClassicWin(board, 'dog', blockedCell);
    if (winMove !== -1) return winMove;

    const blockMove = findImmediateClassicWin(board, 'cat', blockedCell);
    if (blockMove !== -1) return blockMove;

    if (isValidCellMove(board, 4, blockedCell)) return 4;
    return pickRandom(available, rng);
  }

  return getBestMoveForPlayer(board, 'dog', { blockedCell });
}

export function getAiThinkingDelay(difficulty: Difficulty, turboMode: boolean): number {
  if (turboMode) {
    return 50;
  }
  return difficulty === 'hard' ? 280 : 450;
}

export { applyTideRulesMove, getRivalMove, rollCrabHazardCell } from './ticTacToeVariants';

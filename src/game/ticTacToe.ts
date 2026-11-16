export type Player = 'cat' | 'dog';
export type CellValue = Player | null;
export type BoardState = CellValue[];

export type WinningLine = [number, number, number];

export interface GameResult {
  winner: Player | null;
  isTie: boolean;
  winningLine: WinningLine | null;
}

export interface BoardThreatState {
  hasThreat: boolean;
  catThreatCells: number[];
  dogThreatCells: number[];
}

export const WINNING_COMBOS: WinningLine[] = [
  [0, 1, 2], // Row 0
  [3, 4, 5], // Row 1
  [6, 7, 8], // Row 2
  [0, 3, 6], // Col 0
  [1, 4, 7], // Col 1
  [2, 5, 8], // Col 2
  [0, 4, 8], // Diagonal \
  [2, 4, 6], // Diagonal /
];

export function createEmptyBoard(): BoardState {
  return Array(9).fill(null);
}

/**
 * Validates that a cell index is a safe integer within 0..8 bounds
 * and that the cell is currently unoccupied on the given board.
 */
export function isValidCellMove(board: BoardState, index: unknown): index is number {
  if (typeof index !== 'number' || !Number.isInteger(index)) return false;
  if (index < 0 || index >= 9) return false;
  if (!Array.isArray(board) || board.length !== 9) return false;
  return board[index] === null;
}

export function checkGameResult(board: BoardState): GameResult {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return {
        winner: board[a] as Player,
        isTie: false,
        winningLine: combo,
      };
    }
  }

  const isFull = board.every((cell) => cell !== null);
  return {
    winner: null,
    isTie: isFull,
    winningLine: null,
  };
}

export function getAvailableMoves(board: BoardState): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

/**
 * Detects whether either player currently threatens a 3-in-a-row win on the next move.
 */
export function getBoardThreatState(board: BoardState): BoardThreatState {
  const catThreatCells = new Set<number>();
  const dogThreatCells = new Set<number>();

  if (checkGameResult(board).winner) {
    return { hasThreat: false, catThreatCells: [], dogThreatCells: [] };
  }

  for (const [a, b, c] of WINNING_COMBOS) {
    const cells = [
      { idx: a, val: board[a] },
      { idx: b, val: board[b] },
      { idx: c, val: board[c] },
    ];
    const empty = cells.filter((cell) => cell.val === null);
    if (empty.length !== 1) continue;

    const cats = cells.filter((cell) => cell.val === 'cat').length;
    const dogs = cells.filter((cell) => cell.val === 'dog').length;

    if (cats === 2) catThreatCells.add(empty[0].idx);
    if (dogs === 2) dogThreatCells.add(empty[0].idx);
  }

  return {
    hasThreat: catThreatCells.size > 0 || dogThreatCells.size > 0,
    catThreatCells: Array.from(catThreatCells),
    dogThreatCells: Array.from(dogThreatCells),
  };
}

export type Difficulty = 'easy' | 'medium' | 'hard';

/**
 * Minimax evaluation for unbeatable hard difficulty
 */
function minimax(
  board: BoardState,
  depth: number,
  isMaximizing: boolean
): { score: number; bestMove?: number } {
  const result = checkGameResult(board);
  if (result.winner === 'dog') {
    return { score: 10 - depth };
  }
  if (result.winner === 'cat') {
    return { score: depth - 10 };
  }
  if (result.isTie) {
    return { score: 0 };
  }

  const available = getAvailableMoves(board);

  if (isMaximizing) {
    let maxScore = -Infinity;
    let bestMove = available[0];
    for (const move of available) {
      board[move] = 'dog';
      const evalResult = minimax(board, depth + 1, false);
      board[move] = null;
      if (evalResult.score > maxScore) {
        maxScore = evalResult.score;
        bestMove = move;
      }
    }
    return { score: maxScore, bestMove };
  } else {
    let minScore = Infinity;
    let bestMove = available[0];
    for (const move of available) {
      board[move] = 'cat';
      const evalResult = minimax(board, depth + 1, true);
      board[move] = null;
      if (evalResult.score < minScore) {
        minScore = evalResult.score;
        bestMove = move;
      }
    }
    return { score: minScore, bestMove };
  }
}

/**
 * Computes the Dog's move based on chosen difficulty.
 */
export function getDogMove(board: BoardState, difficulty: Difficulty = 'medium'): number {
  const workingBoard = [...board];
  const available = getAvailableMoves(workingBoard);
  if (available.length === 0) return -1;

  // 1. Easy: Mostly random, slight preference for center or corners
  if (difficulty === 'easy') {
    // 30% chance to pick center if open, otherwise random
    if (workingBoard[4] === null && Math.random() < 0.3) {
      return 4;
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // 2. Medium: Checks for instant win, checks for instant block, otherwise center / random
  if (difficulty === 'medium') {
    // Check if Dog can win in 1 move
    for (const move of available) {
      workingBoard[move] = 'dog';
      const res = checkGameResult(workingBoard);
      workingBoard[move] = null;
      if (res.winner === 'dog') return move;
    }

    // Check if Cat can win in 1 move, block it
    for (const move of available) {
      workingBoard[move] = 'cat';
      const res = checkGameResult(workingBoard);
      workingBoard[move] = null;
      if (res.winner === 'cat') return move;
    }

    // Center preference
    if (workingBoard[4] === null) return 4;

    // Pick random available
    return available[Math.floor(Math.random() * available.length)];
  }

  // 3. Hard: Pure minimax
  const res = minimax(workingBoard, 0, true);
  return res.bestMove !== undefined ? res.bestMove : available[0];
}

/**
 * Computes the optimal move for the given player ('cat' or 'dog') using minimax.
 * Used for the Hint feature and testing.
 */
export function getBestMoveForPlayer(board: BoardState, player: Player): number {
  const workingBoard = [...board];
  const available = getAvailableMoves(workingBoard);
  if (available.length === 0) return -1;
  const isMaximizing = player === 'dog';
  const res = minimax(workingBoard, 0, isMaximizing);
  return res.bestMove !== undefined ? res.bestMove : available[0];
}

/**
 * Resolves a buffered player move against the given board.
 * Returns the cell index if it remains empty and legal; otherwise null.
 */
export function resolveBufferedMove(
  bufferedCell: number | null,
  board: BoardState
): number | null {
  if (bufferedCell === null) return null;
  return isValidCellMove(board, bufferedCell) ? bufferedCell : null;
}

/**
 * Computes AI thinking latency in milliseconds.
 * Hard mode uses a snappy 280ms delay for fluid speedrunner matches,
 * while medium/easy provides a relaxed 450ms tempo.
 */
export function getAiThinkingDelay(difficulty: Difficulty): number {
  return difficulty === 'hard' ? 280 : 450;
}


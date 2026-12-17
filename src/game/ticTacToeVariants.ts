import {
  checkGameResult,
  createEmptyMoveQueue,
  getAvailableMoves,
  getBoardThreatState,
  getDogMove,
  isValidCellMove,
  type BoardState,
  type CellValue,
  type Difficulty,
  type MoveQueue,
  type MoveSearchOptions,
  type Player,
  type RivalId,
  type TideMoveResult,
} from './ticTacToe';

const CORNERS = [0, 2, 6, 8] as const;
const EDGES = [1, 3, 5, 7] as const;
const PREFERRED_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7] as const;
const TIDE_MAX_DEPTH = 6;

function getOrderedAvailableMoves(
  board: readonly CellValue[],
  blockedCell: number | null = null,
): number[] {
  const ordered: number[] = [];
  for (const idx of PREFERRED_ORDER) {
    if (isValidCellMove(board, idx, blockedCell)) {
      ordered.push(idx);
    }
  }
  return ordered;
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx];
}

/**
 * Applies a move under the 3-Mark Sliding Variant (High-Tide Sudden Death).
 * If the active player already holds 3 marks, their oldest mark is washed away
 * before placing the new mark.
 */
export function applyTideRulesMove(
  board: readonly CellValue[],
  moveQueue: MoveQueue,
  index: number,
  player: Player,
): TideMoveResult {
  const nextBoard = [...board];
  const nextQueue: MoveQueue = {
    cat: [...moveQueue.cat],
    dog: [...moveQueue.dog],
  };

  let evictedCell: number | null = null;
  if (nextQueue[player].length >= 3) {
    const oldest = nextQueue[player].shift();
    if (oldest !== undefined) {
      evictedCell = oldest;
      nextBoard[oldest] = null;
    }
  }

  nextBoard[index] = player;
  nextQueue[player].push(index);

  return {
    board: nextBoard,
    moveQueue: nextQueue,
    evictedCell,
  };
}

function encodeTideStateKey(board: readonly CellValue[], queue: MoveQueue, turn: Player): string {
  const b = board.map((c) => (c === 'cat' ? 'C' : c === 'dog' ? 'D' : '.')).join('');
  return `${b}|${queue.cat.join(',')}|${queue.dog.join(',')}|${turn}`;
}

function minimaxTideAlphaBeta(
  board: readonly CellValue[],
  queue: MoveQueue,
  depth: number,
  maxDepth: number,
  alpha: number,
  beta: number,
  isMaximizingDog: boolean,
  visited: Set<string>,
): number {
  const result = checkGameResult(board);
  if (result.status === 'dog_win') return 20 - depth;
  if (result.status === 'cat_win') return depth - 20;
  if (depth >= maxDepth) {
    const threats = getBoardThreatState(board);
    return threats.dogThreatCells.length * 2 - threats.catThreatCells.length * 2;
  }

  const turn: Player = isMaximizingDog ? 'dog' : 'cat';
  const key = encodeTideStateKey(board, queue, turn);
  if (visited.has(key)) {
    return 0;
  }

  visited.add(key);
  const moves = getOrderedAvailableMoves(board);
  let best = isMaximizingDog ? -Infinity : Infinity;
  let localAlpha = alpha;
  let localBeta = beta;

  for (const idx of moves) {
    const applied = applyTideRulesMove(board, queue, idx, turn);
    const score = minimaxTideAlphaBeta(
      applied.board,
      applied.moveQueue,
      depth + 1,
      maxDepth,
      localAlpha,
      localBeta,
      !isMaximizingDog,
      visited,
    );

    if (isMaximizingDog) {
      if (score > best) best = score;
      if (best > localAlpha) localAlpha = best;
    } else {
      if (score < best) best = score;
      if (best < localBeta) localBeta = best;
    }

    if (localBeta <= localAlpha) {
      break;
    }
  }

  visited.delete(key);
  return Number.isFinite(best) ? best : 0;
}

export function getBestTideRulesMove(
  board: readonly CellValue[],
  player: Player,
  moveQueue: MoveQueue,
  blockedCell: number | null = null,
): number {
  const moves = getOrderedAvailableMoves(board, blockedCell);
  if (moves.length === 0) return -1;
  if (moves.length >= 8 && isValidCellMove(board, 4, blockedCell)) {
    return 4;
  }

  const isDog = player === 'dog';
  const effectiveDepth = moves.length >= 7 ? 4 : TIDE_MAX_DEPTH;
  let bestMove = moves[0];
  let bestScore = isDog ? -Infinity : Infinity;
  let alpha = -Infinity;
  let beta = Infinity;
  const visited = new Set<string>([encodeTideStateKey(board, moveQueue, player)]);

  for (const idx of moves) {
    const applied = applyTideRulesMove(board, moveQueue, idx, player);
    const score = minimaxTideAlphaBeta(
      applied.board,
      applied.moveQueue,
      1,
      effectiveDepth,
      alpha,
      beta,
      !isDog,
      visited,
    );
    if (isDog) {
      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
      if (bestScore > alpha) alpha = bestScore;
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMove = idx;
      }
      if (bestScore < beta) beta = bestScore;
    }
  }
  return bestMove;
}

function findImmediateMove(
  board: readonly CellValue[],
  player: Player,
  blockedCell: number | null,
  tideRulesEnabled: boolean,
  moveQueue: MoveQueue,
): number {
  const moves = getAvailableMoves(board, blockedCell);
  for (const idx of moves) {
    let nextBoard: BoardState;
    if (tideRulesEnabled) {
      nextBoard = applyTideRulesMove(board, moveQueue, idx, player).board;
    } else {
      nextBoard = [...board];
      nextBoard[idx] = player;
    }
    if (checkGameResult(nextBoard).winner === player) {
      return idx;
    }
  }
  return -1;
}

function findForkMove(
  board: readonly CellValue[],
  player: Player,
  blockedCell: number | null,
): number {
  const moves = getAvailableMoves(board, blockedCell);
  for (const idx of moves) {
    const next = [...board];
    next[idx] = player;
    const threats = getBoardThreatState(next);
    const count = player === 'cat' ? threats.catThreatCells.length : threats.dogThreatCells.length;
    if (count >= 2) {
      return idx;
    }
  }
  return -1;
}

/**
 * Opt-in Cove Rival AI personalities (#71) with optional Tide Rules and Crab Hazard support.
 */
export function getRivalMove(
  board: readonly CellValue[],
  rival: RivalId,
  difficulty: Difficulty,
  options: MoveSearchOptions = {},
): number {
  const rng = options.rng ?? Math.random;
  const blockedCell = options.blockedCell ?? null;
  const tideRulesEnabled = Boolean(options.tideRulesEnabled);
  const moveQueue = options.moveQueue ?? createEmptyMoveQueue();
  const available = getAvailableMoves(board, blockedCell);

  if (available.length === 0) {
    return -1;
  }

  if (rival === 'buster') {
    if (tideRulesEnabled && difficulty === 'hard') {
      return getBestTideRulesMove(board, 'dog', moveQueue, blockedCell);
    }
    return getDogMove(board, difficulty, rng, blockedCell);
  }

  const winMove = findImmediateMove(board, 'dog', blockedCell, tideRulesEnabled, moveQueue);
  const blockMove = findImmediateMove(board, 'cat', blockedCell, tideRulesEnabled, moveQueue);

  if (rival === 'pinchy') {
    if (winMove !== -1) return winMove;
    if (blockMove !== -1) return blockMove;
    const openCorners = CORNERS.filter((c) => isValidCellMove(board, c, blockedCell));
    if (openCorners.length > 0 && rng() < 0.75) {
      return pickRandom(openCorners, rng);
    }
    return pickRandom(available, rng);
  }

  if (rival === 'octo') {
    if (blockMove !== -1) return blockMove;
    if (winMove !== -1) return winMove;
    if (isValidCellMove(board, 4, blockedCell)) return 4;
    const openEdges = EDGES.filter((e) => isValidCellMove(board, e, blockedCell));
    if (openEdges.length > 0) return pickRandom(openEdges, rng);
    const openCorners = CORNERS.filter((c) => isValidCellMove(board, c, blockedCell));
    if (openCorners.length > 0) return pickRandom(openCorners, rng);
    return pickRandom(available, rng);
  }

  // Captain Shark: aggressive fork & trap setter
  if (winMove !== -1) return winMove;
  if (blockMove !== -1) return blockMove;
  const dogFork = findForkMove(board, 'dog', blockedCell);
  if (dogFork !== -1) return dogFork;
  const blockCatFork = findForkMove(board, 'cat', blockedCell);
  if (blockCatFork !== -1) return blockCatFork;
  if (isValidCellMove(board, 4, blockedCell)) return 4;
  const openCorners = CORNERS.filter((c) => isValidCellMove(board, c, blockedCell));
  if (openCorners.length > 0) return pickRandom(openCorners, rng);
  return pickRandom(available, rng);
}

/**
 * Rolling Crab Hazard (#74): On turn start with >= 4 empty cells, 30% chance Pinchy
 * blocks 1 random empty cell (never blocking a sole winning or blocking threat cell).
 */
export function rollCrabHazardCell(
  board: readonly CellValue[],
  rng: () => number = Math.random,
): number | null {
  const emptyCells = getAvailableMoves(board);
  if (emptyCells.length < 4 || rng() >= 0.3) {
    return null;
  }

  const threats = getBoardThreatState(board);
  const protectedCells = new Set<number>();
  if (threats.catThreatCells.length === 1) {
    protectedCells.add(threats.catThreatCells[0]);
  }
  if (threats.dogThreatCells.length === 1) {
    protectedCells.add(threats.dogThreatCells[0]);
  }

  const candidates = emptyCells.filter((cell) => !protectedCells.has(cell));
  if (candidates.length === 0) {
    return null;
  }

  return pickRandom(candidates, rng);
}

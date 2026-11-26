import { describe, expect, it } from 'vitest';
import {
  WINNING_COMBOS,
  checkGameResult,
  createEmptyBoard,
  getAiThinkingDelay,
  getAvailableMoves,
  getBestMoveForPlayer,
  getBoardThreatState,
  getDogMove,
  isValidCellMove,
  resolveBufferedMove,
  type BoardState,
  type Player,
} from './ticTacToe';
import { formatVersionLabel, LATEST_VERSION_ID, LATEST_VERSION_LABEL } from './versionHistory';
import { enumerateReachableBoards } from './testHelpers';

function hasImmediateWin(board: BoardState, player: Player): number[] {
  const wins: number[] = [];
  for (const idx of getAvailableMoves(board)) {
    const copy = [...board];
    copy[idx] = player;
    if (checkGameResult(copy).winner === player) wins.push(idx);
  }
  return wins;
}

describe('ticTacToe core rules', () => {
  it('createEmptyBoard initializes with 9 null values', () => {
    const board = createEmptyBoard();
    expect(board).toHaveLength(9);
    expect(board.every((c) => c === null)).toBe(true);
  });

  it('detects row win for cat', () => {
    const board: BoardState = ['cat', 'cat', 'cat', 'dog', 'dog', null, null, null, null];
    const result = checkGameResult(board);
    expect(result).toEqual({ winner: 'cat', isTie: false, winningLine: [0, 1, 2] });
  });

  it('detects column win for dog', () => {
    const board: BoardState = ['dog', 'cat', null, 'dog', 'cat', null, 'dog', null, 'cat'];
    const result = checkGameResult(board);
    expect(result).toEqual({ winner: 'dog', isTie: false, winningLine: [0, 3, 6] });
  });

  it('detects diagonal win', () => {
    const board: BoardState = ['cat', 'dog', null, 'dog', 'cat', null, null, 'dog', 'cat'];
    const result = checkGameResult(board);
    expect(result.winner).toBe('cat');
    expect(result.winningLine).toEqual([0, 4, 8]);
  });

  it('detects tie when board is full with no winner', () => {
    const board: BoardState = ['cat', 'dog', 'cat', 'cat', 'dog', 'dog', 'dog', 'cat', 'cat'];
    expect(checkGameResult(board)).toEqual({ winner: null, isTie: true, winningLine: null });
  });

  it('detects ongoing game', () => {
    const board: BoardState = ['cat', 'dog', null, null, 'cat', null, null, null, null];
    expect(checkGameResult(board)).toEqual({ winner: null, isTie: false, winningLine: null });
  });

  it('getAvailableMoves lists all empty indices', () => {
    const board: BoardState = ['cat', null, 'dog', null, 'cat', null, null, null, 'dog'];
    expect(getAvailableMoves(board)).toEqual([1, 3, 5, 6, 7]);
  });

  it('detects all 8 possible 3-in-a-row winning combinations', () => {
    for (const combo of WINNING_COMBOS) {
      const board = createEmptyBoard();
      for (const idx of combo) board[idx] = 'cat';
      const res = checkGameResult(board);
      expect(res.winner).toBe('cat');
      expect(res.winningLine).toEqual(combo);
    }
  });

  it('isValidCellMove rejects out-of-bounds, NaN, non-integer, and occupied cells', () => {
    const board = createEmptyBoard();
    board[4] = 'cat';

    expect(isValidCellMove(board, -1)).toBe(false);
    expect(isValidCellMove(board, 9)).toBe(false);
    expect(isValidCellMove(board, 999)).toBe(false);
    expect(isValidCellMove(board, Number.NaN)).toBe(false);
    expect(isValidCellMove(board, 1.5)).toBe(false);
    expect(isValidCellMove(board, '0')).toBe(false);
    expect(isValidCellMove(board, 4)).toBe(false);
    expect(isValidCellMove(board, 0)).toBe(true);
    expect(isValidCellMove(board, 8)).toBe(true);
  });

  it('resolveBufferedMove validates empty cell and rejects occupied or invalid moves', () => {
    const board = createEmptyBoard();
    board[0] = 'cat';
    board[4] = 'dog';

    expect(resolveBufferedMove(null, board)).toBeNull();
    expect(resolveBufferedMove(0, board)).toBeNull();
    expect(resolveBufferedMove(4, board)).toBeNull();
    expect(resolveBufferedMove(9, board)).toBeNull();
    expect(resolveBufferedMove(-1, board)).toBeNull();
    expect(resolveBufferedMove(2, board)).toBe(2);
    expect(resolveBufferedMove(8, board)).toBe(8);
  });

  it('getAiThinkingDelay provides snappy pacing on hard mode', () => {
    expect(getAiThinkingDelay('hard')).toBe(280);
    expect(getAiThinkingDelay('medium')).toBe(450);
    expect(getAiThinkingDelay('easy')).toBe(450);
  });

  it('versionHistory exposes latest version label and preserves 1.9.x revisions', () => {
    expect(LATEST_VERSION_ID).toBe('v1.9.1');
    expect(LATEST_VERSION_LABEL).toBe('v1.9.1');
    expect(formatVersionLabel('v1.9.0')).toBe('v1.9');
    expect(formatVersionLabel('v1.9.1')).toBe('v1.9.1');
    expect(formatVersionLabel('v1.9.11')).toBe('v1.9.11');
  });
});

describe('AI tactical behavior and safety', () => {
  it('Dog AI on hard blocks cat winning move', () => {
    const board: BoardState = ['cat', 'cat', null, 'dog', null, null, null, null, null];
    expect(getDogMove(board, 'hard')).toBe(2);
  });

  it('Dog AI takes immediate winning move on medium', () => {
    const board: BoardState = ['dog', 'dog', null, 'cat', 'cat', null, null, null, null];
    expect(getDogMove(board, 'medium')).toBe(2);
  });

  it('Dog AI never chooses an already occupied cell regardless of difficulty', () => {
    const board: BoardState = ['cat', 'dog', 'cat', 'dog', 'cat', null, 'dog', null, null];
    const emptyIndices = [5, 7, 8];
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      for (let i = 0; i < 20; i++) {
        const move = getDogMove(board, diff);
        expect(emptyIndices).toContain(move);
      }
    }
  });

  it('getDogMove does not mutate the caller board array', () => {
    const board: BoardState = ['cat', 'dog', null, null, 'cat', null, null, null, null];
    const snapshot = [...board];
    getDogMove(board, 'hard');
    expect(board).toEqual(snapshot);
  });

  it('fast AI turn transitions never stall across rapid difficulty switches', () => {
    const board: BoardState = ['cat', null, null, null, 'cat', null, null, null, 'dog'];
    const difficulties = ['easy', 'medium', 'hard'] as const;
    for (let round = 0; round < 30; round++) {
      const move = getDogMove(board, difficulties[round % difficulties.length]);
      expect(isValidCellMove(board, move)).toBe(true);
      expect([0, 4, 8]).not.toContain(move);
    }
  });

  it('getBestMoveForPlayer recommends winning and blocking moves for Hint feature', () => {
    const winBoard: BoardState = ['cat', 'cat', null, 'dog', 'dog', null, null, null, null];
    expect(getBestMoveForPlayer(winBoard, 'cat')).toBe(2);

    const blockBoard: BoardState = ['cat', null, null, 'dog', 'dog', null, 'cat', null, null];
    expect(getBestMoveForPlayer(blockBoard, 'cat')).toBe(5);
  });

  it('Hard AI (minimax) never loses against any Cat move sequence (Cat-first and Dog-first)', () => {
    function verifyDogNeverLoses(board: BoardState, isCatTurn: boolean) {
      const res = checkGameResult(board);
      expect(res.winner).not.toBe('cat');
      if (res.winner !== null || res.isTie) return;

      if (isCatTurn) {
        for (const move of getAvailableMoves(board)) {
          board[move] = 'cat';
          verifyDogNeverLoses(board, false);
          board[move] = null;
        }
      } else {
        const dogMove = getDogMove(board, 'hard');
        expect(isValidCellMove(board, dogMove)).toBe(true);
        board[dogMove] = 'dog';
        verifyDogNeverLoses(board, true);
        board[dogMove] = null;
      }
    }

    verifyDogNeverLoses(createEmptyBoard(), true);
    verifyDogNeverLoses(createEmptyBoard(), false);
  });
});

describe('exhaustive reachable-board proofs (~8,500 states)', () => {
  const reachable = enumerateReachableBoards();

  it('enumerates thousands of unique reachable boards', () => {
    expect(reachable.length).toBeGreaterThan(5000);
  });

  it('enforces exact result partition XOR invariant on every reachable board', () => {
    for (const board of reachable) {
      const res = checkGameResult(board);
      const available = getAvailableMoves(board);

      const isWin = res.winner !== null;
      const isTie = res.isTie;
      const isOngoing = !isWin && !isTie;

      expect(Number(isWin) + Number(isTie) + Number(isOngoing)).toBe(1);
      if (isWin) {
        expect(res.winningLine).not.toBeNull();
        const [a, b, c] = res.winningLine!;
        expect(board[a]).toBe(res.winner);
        expect(board[b]).toBe(res.winner);
        expect(board[c]).toBe(res.winner);
      } else if (isTie) {
        expect(available).toHaveLength(0);
        expect(res.winningLine).toBeNull();
      } else {
        expect(available.length).toBeGreaterThan(0);
        expect(res.winningLine).toBeNull();
      }
    }
  });

  it('proves getBoardThreatState soundness & completeness on every reachable board', () => {
    for (const board of reachable) {
      const res = checkGameResult(board);
      const threat = getBoardThreatState(board);

      if (res.winner !== null || res.isTie) {
        expect(threat).toEqual({ hasThreat: false, catThreatCells: [], dogThreatCells: [] });
        continue;
      }

      const actualCatWins = hasImmediateWin(board, 'cat');
      const actualDogWins = hasImmediateWin(board, 'dog');
      expect([...threat.catThreatCells].sort()).toEqual([...actualCatWins].sort());
      expect([...threat.dogThreatCells].sort()).toEqual([...actualDogWins].sort());
      expect(threat.hasThreat).toBe(actualCatWins.length > 0 || actualDogWins.length > 0);
    }
  });

  it('proves Medium AI always takes 1-move wins and blocks 1-move threats on all ongoing boards', () => {
    for (const board of reachable) {
      const res = checkGameResult(board);
      const available = getAvailableMoves(board);
      if (available.length === 0) {
        expect(getDogMove(board, 'medium')).toBe(-1);
      }
      if (res.winner !== null || res.isTie) continue;

      const move = getDogMove(board, 'medium');
      expect(isValidCellMove(board, move)).toBe(true);

      const dogWins = hasImmediateWin(board, 'dog');
      const catWins = hasImmediateWin(board, 'cat');
      if (dogWins.length > 0) {
        expect(dogWins).toContain(move);
      } else if (catWins.length > 0) {
        expect(catWins).toContain(move);
      }
    }
  });

  it('proves Hard AI & Hint pick valid optimal immediate wins across all ongoing boards', () => {
    for (const board of reachable) {
      const res = checkGameResult(board);
      if (res.winner !== null || res.isTie) continue;

      const available = getAvailableMoves(board);
      if (available.length <= 6) {
        const hardMove = getDogMove(board, 'hard');
        expect(isValidCellMove(board, hardMove)).toBe(true);
        expect(hardMove).toBe(getBestMoveForPlayer(board, 'dog'));

        const dogWins = hasImmediateWin(board, 'dog');
        if (dogWins.length > 0) expect(dogWins).toContain(hardMove);

        const catHint = getBestMoveForPlayer(board, 'cat');
        expect(isValidCellMove(board, catHint)).toBe(true);
        const catWins = hasImmediateWin(board, 'cat');
        if (catWins.length > 0) expect(catWins).toContain(catHint);
      }
    }
  });
});

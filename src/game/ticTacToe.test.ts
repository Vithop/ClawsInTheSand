import { describe, expect, it } from 'vitest';
import {
  applyTideRulesMove,
  checkGameResult,
  createEmptyBoard,
  createEmptyMoveQueue,
  getAiThinkingDelay,
  getBestMoveForPlayer,
  getBoardThreatState,
  getDogMove,
  getRivalMove,
  isValidCellMove,
  rollCrabHazardCell,
  WINNING_COMBOS,
  type BoardState,
} from './ticTacToe';

describe('ticTacToe core engine', () => {
  it('validates cell moves strictly against bad indices, occupied cells, and blocked hazards', () => {
    const board = createEmptyBoard();
    board[4] = 'cat';

    expect(isValidCellMove(board, 0)).toBe(true);
    expect(isValidCellMove(board, 4)).toBe(false);
    expect(isValidCellMove(board, -1)).toBe(false);
    expect(isValidCellMove(board, 9)).toBe(false);
    expect(isValidCellMove(board, 1.5)).toBe(false);
    expect(isValidCellMove(board, Number.NaN)).toBe(false);
    expect(isValidCellMove(board, 2, 2)).toBe(false);
    expect(isValidCellMove([null, null], 0)).toBe(false);
  });

  it('detects all 8 winning lines, ties, and playing states', () => {
    for (const combo of WINNING_COMBOS) {
      const board = createEmptyBoard();
      board[combo[0]] = 'cat';
      board[combo[1]] = 'cat';
      board[combo[2]] = 'cat';
      const result = checkGameResult(board);
      expect(result.status).toBe('cat_win');
      expect(result.winner).toBe('cat');
      expect(result.winningLine).toEqual(combo);
    }

    const tieBoard: BoardState = ['cat', 'dog', 'cat', 'cat', 'dog', 'dog', 'dog', 'cat', 'cat'];
    expect(checkGameResult(tieBoard)).toEqual({
      status: 'tie',
      winner: null,
      winningLine: null,
    });
    expect(checkGameResult(createEmptyBoard()).status).toBe('playing');
  });

  it('identifies cat and dog 2-in-a-row threat squares', () => {
    const board: BoardState = ['cat', 'cat', null, 'dog', 'dog', null, null, null, null];
    const threat = getBoardThreatState(board);
    expect(threat.hasThreat).toBe(true);
    expect(threat.catThreatCells).toEqual([2]);
    expect(threat.dogThreatCells).toEqual([5]);
  });

  it('executes Easy, Medium, and Hard Buster AI rules accurately', () => {
    const empty = createEmptyBoard();
    expect(getDogMove(empty, 'easy', () => 0.1)).toBe(4);
    expect(getDogMove(empty, 'easy', () => 0.9)).toBe(8);

    // Medium takes immediate win before blocking
    const winAndBlock: BoardState = ['dog', 'dog', null, 'cat', 'cat', null, null, null, null];
    expect(getDogMove(winAndBlock, 'medium', () => 0.5)).toBe(2);

    // Medium blocks cat threat when no win
    const mustBlock: BoardState = ['cat', 'cat', null, 'dog', null, null, null, null, null];
    expect(getDogMove(mustBlock, 'medium', () => 0.5)).toBe(2);
    expect(getDogMove(empty, 'medium', () => 0.5)).toBe(4);

    // Hard AI never allows cat to win from center/corner trap
    const forkTrap: BoardState = ['cat', null, null, null, 'dog', null, null, null, 'cat'];
    const hardReply = getDogMove(forkTrap, 'hard');
    expect([1, 3, 5, 7]).toContain(hardReply);

    // Full board returns -1
    const full: BoardState = ['cat', 'dog', 'cat', 'cat', 'dog', 'dog', 'dog', 'cat', 'cat'];
    expect(getDogMove(full, 'hard')).toBe(-1);
    expect(getBestMoveForPlayer(full, 'cat')).toBe(-1);
  });

  it('returns exact AI thinking delays for normal and turbo modes', () => {
    expect(getAiThinkingDelay('easy', false)).toBe(450);
    expect(getAiThinkingDelay('medium', false)).toBe(450);
    expect(getAiThinkingDelay('hard', false)).toBe(280);
    expect(getAiThinkingDelay('easy', true)).toBe(50);
    expect(getAiThinkingDelay('hard', true)).toBe(50);
  });
});

describe('ticTacToe RPG variants (Rivals, Tide Rules & Crab Hazard)', () => {
  it('supports Pinchy, Octo, and Captain Shark rival personalities', () => {
    const empty = createEmptyBoard();

    // Pinchy favors open corners (75% when rng < 0.75)
    expect([0, 2, 6, 8]).toContain(getRivalMove(empty, 'pinchy', 'medium', { rng: () => 0.2 }));

    // Octo prioritizes blocking even over winning, then center, then edges
    const dualThreat: BoardState = ['dog', 'dog', null, 'cat', 'cat', null, null, null, null];
    expect(getRivalMove(dualThreat, 'octo', 'medium')).toBe(5);
    expect(getRivalMove(empty, 'octo', 'medium')).toBe(4);
    const centerTaken = createEmptyBoard();
    centerTaken[4] = 'cat';
    expect([1, 3, 5, 7]).toContain(getRivalMove(centerTaken, 'octo', 'medium', { rng: () => 0.1 }));

    // Captain Shark creates forks when available
    const sharkForkBoard: BoardState = ['dog', null, null, null, 'cat', null, null, null, 'dog'];
    const sharkMove = getRivalMove(sharkForkBoard, 'shark', 'hard');
    expect([2, 6]).toContain(sharkMove);

    // Buster delegates to standard/tide AI
    expect(getRivalMove(empty, 'buster', 'medium')).toBe(4);
  });

  it('implements 3-Mark Sliding Variant with oldest-mark eviction and depth-6 alpha-beta', () => {
    let board = createEmptyBoard();
    let queue = createEmptyMoveQueue();

    for (const idx of [0, 1, 3]) {
      const res = applyTideRulesMove(board, queue, idx, 'cat');
      board = res.board;
      queue = res.moveQueue;
      expect(res.evictedCell).toBeNull();
    }

    // 4th cat move evicts cell 0 before placing at cell 6
    const fourth = applyTideRulesMove(board, queue, 6, 'cat');
    expect(fourth.evictedCell).toBe(0);
    expect(fourth.board[0]).toBeNull();
    expect(fourth.board[6]).toBe('cat');
    expect(fourth.moveQueue.cat).toEqual([1, 3, 6]);

    // Depth-6 alpha-beta returns a valid move quickly without infinite loops
    const tideBest = getBestMoveForPlayer(fourth.board, 'dog', {
      tideRulesEnabled: true,
      moveQueue: fourth.moveQueue,
    });
    expect(isValidCellMove(fourth.board, tideBest)).toBe(true);

    const busterTide = getRivalMove(fourth.board, 'buster', 'hard', {
      tideRulesEnabled: true,
      moveQueue: fourth.moveQueue,
    });
    expect(isValidCellMove(fourth.board, busterTide)).toBe(true);
  });

  it('rolls Rolling Crab Hazard without blocking sole winning/blocking threat cells', () => {
    const nearlyFull: BoardState = ['cat', 'dog', 'cat', 'dog', 'cat', 'dog', null, null, null];
    expect(rollCrabHazardCell(nearlyFull, () => 0.1)).toBeNull();

    const withSoleThreat: BoardState = ['cat', 'cat', null, null, null, null, null, null, null];
    // rng < 0.3 triggers hazard, second call picks index 0 of non-protected candidates
    let call = 0;
    const picked = rollCrabHazardCell(withSoleThreat, () => {
      call++;
      return call === 1 ? 0.1 : 0.0;
    });
    expect(picked).not.toBeNull();
    expect(picked).not.toBe(2);
    expect(rollCrabHazardCell(withSoleThreat, () => 0.8)).toBeNull();
  });
});

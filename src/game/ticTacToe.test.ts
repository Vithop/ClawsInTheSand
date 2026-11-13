import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyBoard,
  checkGameResult,
  getAvailableMoves,
  getBoardThreatState,
  getDogMove,
  isValidCellMove,
  type BoardState,
} from './ticTacToe';
import {
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
  shouldTriggerBuddyCombo,
} from './interactionGuards';
import { LATEST_VERSION_ID, LATEST_VERSION_LABEL } from './versionHistory';

test('createEmptyBoard initializes with 9 null values', () => {
  const board = createEmptyBoard();
  assert.equal(board.length, 9);
  assert.ok(board.every((c) => c === null));
});

test('detects row win for cat', () => {
  const board: BoardState = [
    'cat', 'cat', 'cat',
    'dog', 'dog', null,
    null, null, null,
  ];
  const result = checkGameResult(board);
  assert.equal(result.winner, 'cat');
  assert.equal(result.isTie, false);
  assert.deepEqual(result.winningLine, [0, 1, 2]);
});

test('detects column win for dog', () => {
  const board: BoardState = [
    'dog', 'cat', null,
    'dog', 'cat', null,
    'dog', null, 'cat',
  ];
  const result = checkGameResult(board);
  assert.equal(result.winner, 'dog');
  assert.equal(result.isTie, false);
  assert.deepEqual(result.winningLine, [0, 3, 6]);
});

test('detects diagonal win', () => {
  const board: BoardState = [
    'cat', 'dog', null,
    'dog', 'cat', null,
    null, 'dog', 'cat',
  ];
  const result = checkGameResult(board);
  assert.equal(result.winner, 'cat');
  assert.deepEqual(result.winningLine, [0, 4, 8]);
});

test('detects tie when board is full with no winner', () => {
  const board: BoardState = [
    'cat', 'dog', 'cat',
    'cat', 'dog', 'dog',
    'dog', 'cat', 'cat',
  ];
  const result = checkGameResult(board);
  assert.equal(result.winner, null);
  assert.equal(result.isTie, true);
  assert.equal(result.winningLine, null);
});

test('detects ongoing game', () => {
  const board: BoardState = [
    'cat', 'dog', null,
    null, 'cat', null,
    null, null, null,
  ];
  const result = checkGameResult(board);
  assert.equal(result.winner, null);
  assert.equal(result.isTie, false);
});

test('getAvailableMoves lists all empty indices', () => {
  const board: BoardState = [
    'cat', null, 'dog',
    null, 'cat', null,
    null, null, 'dog',
  ];
  assert.deepEqual(getAvailableMoves(board), [1, 3, 5, 6, 7]);
});

test('Dog AI on hard blocks cat winning move', () => {
  // Cat is about to win on index 2
  const board: BoardState = [
    'cat', 'cat', null,
    'dog', null, null,
    null, null, null,
  ];
  const move = getDogMove(board, 'hard');
  assert.equal(move, 2, 'Dog should block index 2');
});

test('Dog AI takes immediate winning move on medium', () => {
  // Dog can win on index 2
  const board: BoardState = [
    'dog', 'dog', null,
    'cat', 'cat', null,
    null, null, null,
  ];
  const move = getDogMove(board, 'medium');
  assert.equal(move, 2, 'Dog should win on index 2');
});

test('Dog AI never chooses an already occupied cell regardless of difficulty', () => {
  const partiallyFilled: BoardState = [
    'cat', 'dog', 'cat',
    'dog', 'cat', null,
    'dog', null, null,
  ];
  const emptyIndices = [5, 7, 8];

  for (const diff of ['easy', 'medium', 'hard'] as const) {
    for (let i = 0; i < 20; i++) {
      const move = getDogMove(partiallyFilled, diff);
      assert.ok(move !== null && emptyIndices.includes(move), `Move ${move} must be one of emptyIndices for ${diff}`);
    }
  }
});

test('detects all 8 possible 3-in-a-row winning combinations', () => {
  const winningCombos = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6],             // diags
  ];

  for (const combo of winningCombos) {
    const board = createEmptyBoard();
    combo.forEach(idx => { board[idx] = 'cat'; });
    const res = checkGameResult(board);
    assert.equal(res.winner, 'cat', `Should recognize win on combo ${combo}`);
    assert.deepEqual(res.winningLine, combo);
  }
});

test('isValidCellMove rejects out-of-bounds, NaN, non-integer, and occupied cells', () => {
  const board = createEmptyBoard();
  board[4] = 'cat';

  assert.equal(isValidCellMove(board, -1), false);
  assert.equal(isValidCellMove(board, 9), false);
  assert.equal(isValidCellMove(board, 999), false);
  assert.equal(isValidCellMove(board, Number.NaN), false);
  assert.equal(isValidCellMove(board, 1.5), false);
  assert.equal(isValidCellMove(board, '0'), false);
  assert.equal(isValidCellMove(board, 4), false);
  assert.equal(isValidCellMove(board, 0), true);
  assert.equal(isValidCellMove(board, 8), true);
});

test('getBoardThreatState detects cat and dog 2-in-a-row threats without false positives', () => {
  const calm: BoardState = ['cat', null, null, null, 'dog', null, null, null, null];
  assert.deepEqual(getBoardThreatState(calm), {
    hasThreat: false,
    catThreatCells: [],
    dogThreatCells: [],
  });

  const tense: BoardState = ['cat', 'cat', null, 'dog', 'dog', null, null, null, null];
  const threat = getBoardThreatState(tense);
  assert.equal(threat.hasThreat, true);
  assert.deepEqual(threat.catThreatCells, [2]);
  assert.deepEqual(threat.dogThreatCells, [5]);

  const finished: BoardState = ['cat', 'cat', 'cat', 'dog', 'dog', null, null, null, null];
  assert.equal(getBoardThreatState(finished).hasThreat, false);
});

test('getDogMove does not mutate the caller board array', () => {
  const board: BoardState = ['cat', 'dog', null, null, 'cat', null, null, null, null];
  const snapshot = [...board];
  getDogMove(board, 'hard');
  assert.deepEqual(board, snapshot);
});

test('interactionGuards clampDeltaTime, throttle petting, ease tide Z, and bounce souvenirs', () => {
  assert.equal(clampDeltaTime(-0.5), 0);
  assert.equal(clampDeltaTime(Number.NaN), 0);
  assert.equal(clampDeltaTime(0.016), 0.016);
  assert.equal(clampDeltaTime(3.0, 0.05), 0.05);

  assert.equal(canTriggerPetReaction(0, 100, 350), true);
  assert.equal(canTriggerPetReaction(1000, 1200, 350), false);
  assert.equal(canTriggerPetReaction(1000, 1360, 350), true);

  assert.equal(computeTideWaveZ('surging', 0), -6);
  assert.ok(Math.abs(computeTideWaveZ('surging', 1) - 1.8) < 1e-6);
  assert.ok(Math.abs(computeTideWaveZ('retreating', 1) - -6) < 1e-6);

  const initialBounce = computeSouvenirSpawnBounce(0);
  assert.ok(initialBounce.yOffset > 0 && initialBounce.scale < 1);
  const settledBounce = computeSouvenirSpawnBounce(0.8);
  assert.deepEqual(settledBounce, { yOffset: 0, scale: 1 });
});

test('shouldTriggerBuddyCombo detects alternating companion pets and every 3rd bond heart', () => {
  assert.equal(shouldTriggerBuddyCombo(null, 'cat', 0), false);
  assert.equal(shouldTriggerBuddyCombo(null, 'cat', 1), false);
  assert.equal(shouldTriggerBuddyCombo('cat', 'cat', 2), false);
  assert.equal(shouldTriggerBuddyCombo('cat', 'dog', 2), true);
  assert.equal(shouldTriggerBuddyCombo('dog', 'dog', 3), true);
  assert.equal(shouldTriggerBuddyCombo('dog', 'cat', 4), true);
});

test('versionHistory exposes v1.8.0 as latest version label', () => {
  assert.equal(LATEST_VERSION_ID, 'v1.8.0');
  assert.equal(LATEST_VERSION_LABEL, 'v1.8');
});

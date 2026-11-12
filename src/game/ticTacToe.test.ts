import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyBoard,
  checkGameResult,
  getAvailableMoves,
  getDogMove,
  isValidCellMove,
  type BoardState,
} from './ticTacToe';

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

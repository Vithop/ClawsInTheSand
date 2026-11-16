import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyBoard,
  checkGameResult,
  getAvailableMoves,
  getBoardThreatState,
  getDogMove,
  getBestMoveForPlayer,
  getAiThinkingDelay,
  isValidCellMove,
  resolveBufferedMove,
  type BoardState,
} from './ticTacToe';
import {
  loadScoreStats,
  saveScoreStats,
  resetScoreStats,
} from './souvenirs';
import {
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
  shouldTriggerBuddyCombo,
} from './interactionGuards';
import {
  formatVersionLabel,
  LATEST_VERSION_ID,
  LATEST_VERSION_LABEL,
} from './versionHistory';
import {
  loadBeachSettings,
  saveBeachSettings,
  DEFAULT_BEACH_SETTINGS,
  SETTINGS_STORAGE_KEY,
} from '../hooks/useBeachSettings';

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

test('versionHistory exposes v1.9.0 as latest version label and preserves 1.9.x revisions', () => {
  assert.equal(LATEST_VERSION_ID, 'v1.9.0');
  assert.equal(LATEST_VERSION_LABEL, 'v1.9');
  assert.equal(formatVersionLabel('v1.9.1'), 'v1.9.1');
  assert.equal(formatVersionLabel('v1.9.2'), 'v1.9.2');
  assert.equal(formatVersionLabel('v1.9.10'), 'v1.9.10');
  assert.equal(formatVersionLabel('v1.9.11'), 'v1.9.11');
});

test('resolveBufferedMove validates empty cell and rejects occupied or invalid moves', () => {
  const board = createEmptyBoard();
  board[0] = 'cat';
  board[4] = 'dog';

  assert.equal(resolveBufferedMove(null, board), null);
  assert.equal(resolveBufferedMove(0, board), null, 'Cell 0 already taken by cat');
  assert.equal(resolveBufferedMove(4, board), null, 'Cell 4 already taken by dog');
  assert.equal(resolveBufferedMove(9, board), null, 'Out of bounds index');
  assert.equal(resolveBufferedMove(-1, board), null, 'Negative index');
  assert.equal(resolveBufferedMove(2, board), 2, 'Cell 2 is unoccupied and valid');
  assert.equal(resolveBufferedMove(8, board), 8, 'Cell 8 is unoccupied and valid');
});

test('getAiThinkingDelay provides snappy speedrunner pacing on hard mode', () => {
  assert.equal(getAiThinkingDelay('hard'), 280, 'Hard AI should respond snappily in 280ms');
  assert.equal(getAiThinkingDelay('medium'), 450, 'Medium AI provides balanced 450ms pacing');
  assert.equal(getAiThinkingDelay('easy'), 450, 'Easy AI provides relaxed 450ms pacing');
});

test('settings persistence serialization restores defaults and handles localStorage safely', () => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => { store.set(key, String(val)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    length: 0,
  };

  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;

  try {
    // @ts-expect-error test mock
    globalThis.window = { localStorage: mockStorage };
    globalThis.localStorage = mockStorage;

    // 1. Initial boot with empty storage returns defaults with hints active
    mockStorage.clear();
    const initial = loadBeachSettings();
    assert.deepEqual(initial, DEFAULT_BEACH_SETTINGS);
    assert.equal(initial.showKeyHints, true, 'First match must default showKeyHints to true');

    // 2. Persist custom settings
    saveBeachSettings({
      difficulty: 'hard',
      timeOfDay: 'starlight',
      isMuted: true,
      showKeyHints: false,
    });

    const loaded = loadBeachSettings();
    assert.equal(loaded.difficulty, 'hard');
    assert.equal(loaded.timeOfDay, 'starlight');
    assert.equal(loaded.isMuted, true);
    assert.equal(loaded.showKeyHints, false);

    // 3. Corrupted JSON falls back safely without throwing
    mockStorage.setItem(SETTINGS_STORAGE_KEY, '{corrupted-json:');
    const fallback = loadBeachSettings();
    assert.deepEqual(fallback, DEFAULT_BEACH_SETTINGS);
  } finally {
    globalThis.window = originalWindow;
    globalThis.localStorage = originalLocalStorage;
  }
});

test('fast AI turn transitions never stall across rapid difficulty switches', () => {
  const board: BoardState = [
    'cat', null, null,
    null, 'cat', null,
    null, null, 'dog',
  ];

  const difficulties = ['easy', 'medium', 'hard'] as const;
  for (let round = 0; round < 30; round++) {
    const diff = difficulties[round % difficulties.length];
    const move = getDogMove(board, diff);
    assert.ok(isValidCellMove(board, move), `Move ${move} must be valid under difficulty ${diff}`);
    assert.ok(move !== 0 && move !== 4 && move !== 8, 'Move cannot take occupied cells');
  }
});

test('Hard AI (minimax) never loses against any Cat move sequence', () => {
  function verifyDogNeverLoses(board: BoardState, isCatTurn: boolean) {
    const res = checkGameResult(board);
    assert.notEqual(res.winner, 'cat', `Hard AI lost on board ${JSON.stringify(board)}`);
    if (res.winner !== null || res.isTie) return;

    if (isCatTurn) {
      for (const move of getAvailableMoves(board)) {
        board[move] = 'cat';
        verifyDogNeverLoses(board, false);
        board[move] = null;
      }
    } else {
      const dogMove = getDogMove(board, 'hard');
      assert.ok(isValidCellMove(board, dogMove), 'Hard AI must return a valid move');
      board[dogMove] = 'dog';
      verifyDogNeverLoses(board, true);
      board[dogMove] = null;
    }
  }

  // Test Cat moving first (all 9 opening moves)
  verifyDogNeverLoses(createEmptyBoard(), true);
  // Test Dog moving first
  verifyDogNeverLoses(createEmptyBoard(), false);
});

test('getBestMoveForPlayer recommends winning and blocking moves for Hint feature', () => {
  // Cat can win immediately at index 2
  const winBoard: BoardState = ['cat', 'cat', null, 'dog', 'dog', null, null, null, null];
  assert.equal(getBestMoveForPlayer(winBoard, 'cat'), 2);

  // Cat must block Dog at index 5
  const blockBoard: BoardState = ['cat', null, null, 'dog', 'dog', null, 'cat', null, null];
  assert.equal(getBestMoveForPlayer(blockBoard, 'cat'), 5);
});

test('scoreStats persistence saves, loads, and resets winStreak and counts', () => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => { store.set(key, String(val)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    length: 0,
  };

  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  try {
    // @ts-expect-error test mock
    globalThis.window = { localStorage: mockStorage };
    globalThis.localStorage = mockStorage;

    saveScoreStats({ catWins: 3, dogWins: 1, ties: 2, roundsPlayed: 6, winStreak: 2 });
    const loaded = loadScoreStats();
    assert.deepEqual(loaded, { catWins: 3, dogWins: 1, ties: 2, roundsPlayed: 6, winStreak: 2 });

    const reset = resetScoreStats();
    assert.deepEqual(reset, { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 });
    assert.deepEqual(loadScoreStats(), { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 });
  } finally {
    globalThis.window = originalWindow;
    globalThis.localStorage = originalLocalStorage;
  }
});


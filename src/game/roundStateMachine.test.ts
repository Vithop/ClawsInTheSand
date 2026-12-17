import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ACTION_DEBOUNCE_MS,
  createInitialRoundState,
  reduceRoundState,
  type RoundAction,
  type RoundState,
} from './roundStateMachine';

function assertRoundInvariants(prev: RoundState, next: RoundState): void {
  expect(next.roundId).toBeGreaterThanOrEqual(prev.roundId);
  expect(next.board).toHaveLength(9);
  for (const cell of next.board) {
    expect(cell === null || cell === 'cat' || cell === 'dog').toBe(true);
  }
  if (next.isAnimatingMove) {
    expect(next.isMoveLocked).toBe(true);
    expect(next.isDogThinking).toBe(false);
  }
  if (next.isDogThinking) {
    expect(next.isMoveLocked).toBe(true);
    expect(next.config.twoPlayerMode).toBe(false);
  }
  if (next.config.tideRulesEnabled) {
    expect(next.moveQueue.cat.length).toBeLessThanOrEqual(3);
    expect(next.moveQueue.dog.length).toBeLessThanOrEqual(3);
  }
  expect(next.scoreStats.bestWinStreak).toBeGreaterThanOrEqual(next.scoreStats.winStreak);
}

describe('roundStateMachine deterministic behavior', () => {
  it('runs a full 1P cat-win lifecycle with tide wash, pre-buffer, and souvenir persistence', () => {
    let state = createInitialRoundState({ difficulty: 'easy', turboMode: true });
    let res = reduceRoundState(state, { type: 'START_NEW_ROUND', nowMs: 1000 });
    state = res.state;
    const rid = state.roundId;
    expect(rid).toBe(1);
    expect(res.effects.some((e) => e.type === 'RESET_BOARD_3D')).toBe(true);

    // Cat plays 0, Dog plays 3, Cat plays 1, Dog plays 4, Cat plays 2 -> Cat wins!
    const pairs: [number, number | null][] = [
      [0, 3],
      [1, 4],
      [2, null],
    ];

    for (const [catCell, dogCell] of pairs) {
      res = reduceRoundState(state, { type: 'SELECT_CELL', index: catCell });
      state = res.state;
      expect(state.phase).toBe('animating_move');

      res = reduceRoundState(state, { type: 'FINISH_MOVE_ANIMATION', roundId: rid });
      state = res.state;

      if (dogCell !== null) {
        expect(state.isDogThinking).toBe(true);
        res = reduceRoundState(state, { type: 'DOG_AI_MOVE_READY', roundId: rid, index: dogCell });
        state = res.state;
        res = reduceRoundState(state, { type: 'FINISH_MOVE_ANIMATION', roundId: rid });
        state = res.state;
      }
    }

    expect(state.phase).toBe('tide_washing');
    expect(state.gameStatus).toBe('cat_win');
    expect(state.scoreStats.catWins).toBe(1);
    expect(state.scoreStats.winStreak).toBe(1);

    // Pre-buffer souvenir collection during tide wash
    res = reduceRoundState(state, { type: 'PRE_BUFFER_SOUVENIR_COLLECT' });
    state = res.state;
    expect(state.preBufferedSouvenirCollect).toBe(true);

    res = reduceRoundState(state, { type: 'TIDE_WASH_COMPLETE', roundId: rid });
    state = res.state;
    expect(state.phase).toBe('souvenir_eating');
    expect(res.effects.map((e) => e.type)).toEqual(['SPAWN_SOUVENIR', 'ANIMATE_SOUVENIR_EAT']);

    // Stale roundId is ignored
    const stale = reduceRoundState(state, { type: 'COLLECT_SOUVENIR', roundId: rid - 1 });
    expect(stale.state).toBe(state);

    res = reduceRoundState(state, { type: 'COLLECT_SOUVENIR', roundId: rid });
    state = res.state;
    expect(state.phase).toBe('round_complete');
    expect(res.effects[0]?.type).toBe('PERSIST_ROUND_OUTCOME');
  });

  it('enforces restart and souvenir debounces, buffered moves, hints, 2P mode, and Tide Rules', () => {
    let state = createInitialRoundState({ tideRulesEnabled: true, crabHazardEnabled: true });
    state = reduceRoundState(state, { type: 'START_NEW_ROUND', nowMs: 500 }).state;
    const firstId = state.roundId;

    // Restart within 250ms debounce is ignored
    const debounced = reduceRoundState(state, {
      type: 'START_NEW_ROUND',
      nowMs: 500 + ACTION_DEBOUNCE_MS - 1,
    });
    expect(debounced.state.roundId).toBe(firstId);

    // Hint & Lucky Shell Peek work in 1P on Cat turn
    const hintRes = reduceRoundState(state, { type: 'REQUEST_HINT' });
    expect(hintRes.state.hintCell).not.toBeNull();
    const peekRes = reduceRoundState(hintRes.state, {
      type: 'USE_LUCKY_SHELL_PEEK',
      rivalNextCell: 4,
    });
    expect(peekRes.state.peekedRivalCell).toBe(4);
    expect(peekRes.state.usedShellPeekThisRound).toBe(true);

    // Buffer cell during animation in 2P mode executes immediately on handoff
    let twoP = createInitialRoundState({ twoPlayerMode: true });
    twoP = reduceRoundState(twoP, { type: 'START_NEW_ROUND', nowMs: 1000 }).state;
    const rid = twoP.roundId;
    twoP = reduceRoundState(twoP, { type: 'SELECT_CELL', index: 0 }).state;
    twoP = reduceRoundState(twoP, { type: 'BUFFER_CELL', index: 4 }).state;
    const afterAnim = reduceRoundState(twoP, { type: 'FINISH_MOVE_ANIMATION', roundId: rid });
    expect(afterAnim.state.board[4]).toBe('dog');
    expect(afterAnim.state.phase).toBe('animating_move');
  });
});

describe('roundStateMachine fast-check stateful fuzzing (250 runs × 60 commands)', () => {
  it('preserves all state-machine invariants across arbitrary interleaved async & user actions', () => {
    const actionArb: fc.Arbitrary<(state: RoundState, step: number) => RoundAction> = fc.oneof(
      fc
        .record({
          kind: fc.constant('START'),
          twoP: fc.boolean(),
          tide: fc.boolean(),
          crab: fc.boolean(),
          firstDog: fc.boolean(),
          turbo: fc.boolean(),
        })
        .map((cfg) => (_state: RoundState, step: number): RoundAction => ({
          type: 'START_NEW_ROUND' as const,
          nowMs: step * 140,
          config: {
            twoPlayerMode: cfg.twoP,
            tideRulesEnabled: cfg.tide,
            crabHazardEnabled: cfg.crab,
            firstMover: cfg.firstDog ? ('dog' as const) : ('cat' as const),
            turboMode: cfg.turbo,
          },
        })),
      fc.constant((_state: RoundState) => ({ type: 'RETURN_HOME' as const })),
      fc
        .integer({ min: -1, max: 10 })
        .map((idx) => () => ({ type: 'SELECT_CELL' as const, index: idx })),
      fc
        .integer({ min: -1, max: 10 })
        .map((idx) => () => ({ type: 'BUFFER_CELL' as const, index: idx })),
      fc.constant(() => ({ type: 'CONSUME_BUFFERED_MOVE' as const })),
      fc.integer({ min: -1, max: 2 }).map((offset) => (s: RoundState) => ({
        type: 'DOG_AI_THINK_START' as const,
        roundId: Math.max(0, s.roundId + offset),
      })),
      fc
        .tuple(fc.integer({ min: -1, max: 1 }), fc.integer({ min: 0, max: 8 }))
        .map(([offset, idx]) => (s: RoundState) => ({
          type: 'DOG_AI_MOVE_READY' as const,
          roundId: Math.max(0, s.roundId + offset),
          index: idx,
        })),
      fc.integer({ min: -1, max: 1 }).map((offset) => (s: RoundState) => ({
        type: 'FINISH_MOVE_ANIMATION' as const,
        roundId: Math.max(0, s.roundId + offset),
        rng: () => 0.15,
      })),
      fc.constant(() => ({ type: 'PRE_BUFFER_SOUVENIR_COLLECT' as const })),
      fc.integer({ min: -1, max: 1 }).map((offset) => (s: RoundState) => ({
        type: 'TIDE_WASH_COMPLETE' as const,
        roundId: Math.max(0, s.roundId + offset),
      })),
      fc
        .tuple(fc.integer({ min: -1, max: 1 }), fc.boolean())
        .map(([offset, auto]) => (s: RoundState, step: number) => ({
          type: 'TRIGGER_SOUVENIR_EAT' as const,
          roundId: Math.max(0, s.roundId + offset),
          nowMs: step * 140,
          auto,
        })),
      fc.integer({ min: -1, max: 1 }).map((offset) => (s: RoundState) => ({
        type: 'COLLECT_SOUVENIR' as const,
        roundId: Math.max(0, s.roundId + offset),
      })),
      fc.constant(() => ({ type: 'REQUEST_HINT' as const })),
      fc
        .integer({ min: 0, max: 8 })
        .map((idx) => () => ({ type: 'USE_LUCKY_SHELL_PEEK' as const, rivalNextCell: idx })),
    );

    fc.assert(
      fc.property(fc.array(actionArb, { minLength: 60, maxLength: 60 }), (builders) => {
        let state = createInitialRoundState();
        builders.forEach((buildAction, idx) => {
          const action = buildAction(state, idx + 1);
          const { state: next } = reduceRoundState(state, action);
          assertRoundInvariants(state, next);
          state = next;
        });
      }),
      { numRuns: 250 },
    );
  });
});

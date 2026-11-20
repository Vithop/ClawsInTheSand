import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESTART_DEBOUNCE_MS,
  SOUVENIR_CLICK_DEBOUNCE_MS,
  createInitialRoundState,
  getSouvenirForOutcome,
  reduceRoundState,
  type RoundAction,
  type RoundState,
} from './roundStateMachine';
import { checkGameResult, getAvailableMoves, type Player } from './ticTacToe';

function makeInitial(overrides: Partial<Parameters<typeof createInitialRoundState>[0]> = {}) {
  return createInitialRoundState({
    firstMover: 'cat',
    twoPlayerMode: false,
    inTitleScreen: false,
    scoreStats: { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 },
    souvenirStats: { fish: 0, kittens: 0, bones: 0, total: 0 },
    ...overrides,
  });
}

function playMove(
  state: RoundState,
  cellIndex: number,
  twoPlayerMode = false
): ReturnType<typeof reduceRoundState> {
  const step1 = reduceRoundState(state, { type: 'SELECT_CELL', index: cellIndex, twoPlayerMode });
  const anim = step1.effects.find((e) => e.type === 'PLAY_MOVE_ANIMATION');
  if (!anim || anim.type !== 'PLAY_MOVE_ANIMATION') return step1;
  return reduceRoundState(step1.state, {
    type: 'FINISH_MOVE_ANIMATION',
    roundId: anim.roundId,
    mover: anim.mover,
    twoPlayerMode,
  });
}

describe('roundStateMachine deterministic transitions', () => {
  it('maps outcomes to souvenirs consistently', () => {
    expect(getSouvenirForOutcome('cat_win')).toBe('fish');
    expect(getSouvenirForOutcome('dog_win')).toBe('bone');
    expect(getSouvenirForOutcome('tie')).toBe('kitten');
  });

  it('rejects stale roundId callbacks after START_NEW_ROUND or RETURN_HOME', () => {
    let state = makeInitial();
    state = reduceRoundState(state, { type: 'SELECT_CELL', index: 0, twoPlayerMode: false }).state;
    const oldRoundId = state.roundId;

    // Restart mid-animation
    state = reduceRoundState(state, {
      type: 'START_NEW_ROUND',
      nowMs: 1000,
      firstMover: 'cat',
      twoPlayerMode: false,
      force: true,
    }).state;
    expect(state.roundId).toBe(oldRoundId + 1);
    expect(state.board.every((c) => c === null)).toBe(true);

    // Stale move finish, AI move, tide, eat, collect must all be pure no-ops
    const staleActions: RoundAction[] = [
      { type: 'FINISH_MOVE_ANIMATION', roundId: oldRoundId, mover: 'cat', twoPlayerMode: false },
      { type: 'DOG_AI_THINK_START', roundId: oldRoundId },
      { type: 'DOG_AI_MOVE_READY', roundId: oldRoundId, cellIndex: 4 },
      { type: 'TIDE_WASH_COMPLETE', roundId: oldRoundId },
      {
        type: 'TRIGGER_SOUVENIR_EAT',
        roundId: oldRoundId,
        nowMs: 5000,
        bypassDebounce: true,
      },
      { type: 'COLLECT_SOUVENIR', roundId: oldRoundId },
    ];
    for (const action of staleActions) {
      const res = reduceRoundState(state, action);
      expect(res.state).toBe(state);
      expect(res.effects).toEqual([]);
    }

    // RETURN_HOME increments roundId and clears pending locks
    const home = reduceRoundState(state, { type: 'RETURN_HOME' }).state;
    expect(home.roundId).toBe(state.roundId + 1);
    expect(home.isAnimatingMove).toBe(false);
    expect(home.isDogThinking).toBe(false);
  });

  it('enforces 250ms restart debounce unless force is true', () => {
    const s0 = makeInitial();
    const s1 = reduceRoundState(s0, {
      type: 'START_NEW_ROUND',
      nowMs: 1000,
      firstMover: 'cat',
      twoPlayerMode: false,
    }).state;
    expect(s1.roundId).toBe(1);

    const debounced = reduceRoundState(s1, {
      type: 'START_NEW_ROUND',
      nowMs: 1000 + RESTART_DEBOUNCE_MS - 1,
      firstMover: 'cat',
      twoPlayerMode: false,
    });
    expect(debounced.state).toBe(s1);
    expect(debounced.effects).toEqual([]);

    const forced = reduceRoundState(s1, {
      type: 'START_NEW_ROUND',
      nowMs: 1000 + 10,
      firstMover: 'cat',
      twoPlayerMode: false,
      force: true,
    });
    expect(forced.state.roundId).toBe(2);
  });

  it('prevents double souvenir collection and respects pre-buffered eat', () => {
    let state = makeInitial();
    // Play a quick cat win in 2P mode: Cat 0,1,2 vs Dog 3,4
    state = playMove(state, 0, true).state;
    state = playMove(state, 3, true).state;
    state = playMove(state, 1, true).state;
    state = playMove(state, 4, true).state;
    const winStep = playMove(state, 2, true);
    state = winStep.state;

    expect(state.gameOutcome).toBe('cat_win');
    expect(state.scoreStats).toEqual({
      catWins: 1,
      dogWins: 0,
      ties: 0,
      roundsPlayed: 1,
      winStreak: 1,
    });

    // Player presses Space during tide wash to pre-buffer souvenir eat
    state = reduceRoundState(state, { type: 'PRE_BUFFER_SOUVENIR_COLLECT' }).state;
    expect(state.pendingSouvenirCollect).toBe(true);

    const tideRes = reduceRoundState(state, { type: 'TIDE_WASH_COMPLETE', roundId: state.roundId });
    state = tideRes.state;
    expect(state.souvenir).toBe('fish');
    expect(state.pendingSouvenirCollect).toBe(false);
    expect(tideRes.effects).toEqual([
      { type: 'SOUVENIR_DROPPED', souvenir: 'fish', roundId: state.roundId },
      { type: 'TRIGGER_SOUVENIR_EAT', souvenir: 'fish', roundId: state.roundId },
    ]);

    // First collect increments stats; second collect is a no-op
    const collect1 = reduceRoundState(state, { type: 'COLLECT_SOUVENIR', roundId: state.roundId });
    state = collect1.state;
    expect(state.souvenirCollected).toBe(true);
    expect(state.souvenirStats).toEqual({ fish: 1, kittens: 0, bones: 0, total: 1 });

    const collect2 = reduceRoundState(state, { type: 'COLLECT_SOUVENIR', roundId: state.roundId });
    expect(collect2.state).toBe(state);
    expect(collect2.effects).toEqual([]);
  });

  it('enforces souvenir click debounce unless bypassDebounce is true', () => {
    let state = makeInitial();
    state = playMove(state, 0, true).state;
    state = playMove(state, 3, true).state;
    state = playMove(state, 1, true).state;
    state = playMove(state, 4, true).state;
    state = playMove(state, 2, true).state;
    state = reduceRoundState(state, { type: 'TIDE_WASH_COMPLETE', roundId: state.roundId }).state;

    const click1 = reduceRoundState(state, {
      type: 'TRIGGER_SOUVENIR_EAT',
      roundId: state.roundId,
      nowMs: 2000,
    });
    expect(click1.effects).toHaveLength(1);

    const click2 = reduceRoundState(click1.state, {
      type: 'TRIGGER_SOUVENIR_EAT',
      roundId: state.roundId,
      nowMs: 2000 + SOUVENIR_CLICK_DEBOUNCE_MS - 10,
    });
    expect(click2.effects).toEqual([]);
  });

  it('consumes legal buffered cell when Dog finishes turn and discards occupied buffer', () => {
    let state = makeInitial();
    state = playMove(state, 0, false).state; // Cat plays 0, now Dog's turn
    expect(state.currentTurn).toBe('dog');
    expect(state.isDogThinking).toBe(true);

    // Player buffers cell 8 while Dog thinks
    state = reduceRoundState(state, { type: 'BUFFER_CELL', index: 8 }).state;
    expect(state.inputBuffer).toBe(8);

    // Dog takes cell 4
    state = reduceRoundState(state, {
      type: 'DOG_AI_MOVE_READY',
      roundId: state.roundId,
      cellIndex: 4,
    }).state;
    const finishDog = reduceRoundState(state, {
      type: 'FINISH_MOVE_ANIMATION',
      roundId: state.roundId,
      mover: 'dog',
      twoPlayerMode: false,
    });
    expect(finishDog.state.inputBuffer).toBeNull();
    expect(finishDog.effects).toContainEqual({
      type: 'CONSUME_BUFFERED_MOVE',
      cellIndex: 8,
      roundId: state.roundId,
    });

    // Now test Dog stealing buffered cell
    let s2 = playMove(finishDog.state, 2, false).state;
    s2 = reduceRoundState(s2, { type: 'BUFFER_CELL', index: 1 }).state;
    s2 = reduceRoundState(s2, {
      type: 'DOG_AI_MOVE_READY',
      roundId: s2.roundId,
      cellIndex: 1,
    }).state;
    const finishSteal = reduceRoundState(s2, {
      type: 'FINISH_MOVE_ANIMATION',
      roundId: s2.roundId,
      mover: 'dog',
      twoPlayerMode: false,
    });
    expect(finishSteal.effects.some((e) => e.type === 'CONSUME_BUFFERED_MOVE')).toBe(false);
  });

  it('handles REQUEST_HINT, DOG_AI_THINK_START, RESET_SCORE, and tie/dog_win outcomes', () => {
    let state = makeInitial();
    // Hint allowed on cat turn
    state = reduceRoundState(state, {
      type: 'REQUEST_HINT',
      cellIndex: 4,
      twoPlayerMode: false,
    }).state;
    expect(state.hintCell).toBe(4);

    // Hint blocked in 2P mode
    const ignoredHint = reduceRoundState(state, {
      type: 'REQUEST_HINT',
      cellIndex: 2,
      twoPlayerMode: true,
    });
    expect(ignoredHint.state).toBe(state);

    // Play cat move -> DOG_AI_THINK_START on dog turn
    state = playMove(state, 0, false).state;
    expect(state.isDogThinking).toBe(true);
    expect(
      reduceRoundState(state, { type: 'DOG_AI_THINK_START', roundId: state.roundId }).state
    ).toBe(state);

    // Manually test DOG_AI_THINK_START when previously false
    const notThinking: RoundState = { ...state, isDogThinking: false };
    expect(
      reduceRoundState(notThinking, { type: 'DOG_AI_THINK_START', roundId: state.roundId }).state
        .isDogThinking
    ).toBe(true);

    // Play Dog win in 2P mode: Cat 0,1,6 vs Dog 3,4,5
    let dState = makeInitial();
    dState = playMove(dState, 0, true).state;
    dState = playMove(dState, 3, true).state;
    dState = playMove(dState, 1, true).state;
    dState = playMove(dState, 4, true).state;
    dState = playMove(dState, 6, true).state;
    dState = playMove(dState, 5, true).state;
    expect(dState.gameOutcome).toBe('dog_win');
    expect(dState.scoreStats.dogWins).toBe(1);
    expect(dState.scoreStats.winStreak).toBe(0);

    // Tie match: 0(C),1(D),2(C),4(D),3(C),6(D),5(C),8(D),7(C)
    let tState = makeInitial({
      scoreStats: dState.scoreStats,
      souvenirStats: dState.souvenirStats,
    });
    for (const m of [0, 1, 2, 4, 3, 6, 5, 8, 7]) {
      tState = playMove(tState, m, true).state;
    }
    expect(tState.gameOutcome).toBe('tie');
    expect(tState.scoreStats.ties).toBe(1);

    const reset = reduceRoundState(tState, { type: 'RESET_SCORE' });
    expect(reset.state.scoreStats).toEqual({
      catWins: 0,
      dogWins: 0,
      ties: 0,
      roundsPlayed: 0,
      winStreak: 0,
    });
  });
});

interface FuzzModel {
  roundId: number;
  twoPlayerMode: boolean;
  nowMs: number;
  collectedThisRound: boolean;
  totalRoundsPlayed: number;
  totalSouvenirs: number;
}

interface FuzzReal {
  state: RoundState;
}

function assertGlobalInvariants(state: RoundState, model: FuzzModel) {
  expect(state.board).toHaveLength(9);
  expect(state.roundId).toBe(model.roundId);
  expect(state.scoreStats.roundsPlayed).toBe(
    state.scoreStats.catWins + state.scoreStats.dogWins + state.scoreStats.ties
  );
  expect(state.scoreStats.roundsPlayed).toBe(model.totalRoundsPlayed);
  expect(state.souvenirStats.total).toBe(
    state.souvenirStats.fish + state.souvenirStats.kittens + state.souvenirStats.bones
  );
  expect(state.souvenirStats.total).toBe(model.totalSouvenirs);
  if (state.gameOutcome === 'playing') {
    expect(state.souvenir).toBeNull();
    expect(state.souvenirCollected).toBe(false);
  }
  if (state.souvenirCollected) {
    expect(state.souvenir).not.toBeNull();
    expect(model.collectedThisRound).toBe(true);
  }
  const boardCheck = checkGameResult(state.board);
  if (state.gameOutcome === 'cat_win') expect(boardCheck.winner).toBe('cat');
  if (state.gameOutcome === 'dog_win') expect(boardCheck.winner).toBe('dog');
  if (state.gameOutcome === 'tie') expect(boardCheck.isTie).toBe(true);
}

function makeCmd(
  name: string,
  runFn: (model: FuzzModel, real: FuzzReal) => void
): fc.Command<FuzzModel, FuzzReal> {
  return {
    check: () => true,
    run: (model, real) => {
      runFn(model, real);
      assertGlobalInvariants(real.state, model);
    },
    toString: () => name,
  };
}

describe('roundStateMachine fast-check stateful model fuzzing', () => {
  it('preserves all accounting, outcome, lock, and stale-round invariants across random traces', () => {
    const cmdArbs = [
      fc.integer({ min: -1, max: 9 }).map((idx) =>
        makeCmd(`SelectCell(${idx})`, (model, real) => {
          const prevBoard = [...real.state.board];
          const wasPlaying = real.state.gameOutcome === 'playing';
          real.state = reduceRoundState(real.state, {
            type: 'SELECT_CELL',
            index: idx,
            twoPlayerMode: model.twoPlayerMode,
          }).state;
          if (!wasPlaying) expect(real.state.board).toEqual(prevBoard);
        })
      ),
      fc.integer({ min: 0, max: 8 }).map((idx) =>
        makeCmd(`DogAiReady(${idx})`, (_model, real) => {
          real.state = reduceRoundState(real.state, {
            type: 'DOG_AI_MOVE_READY',
            roundId: real.state.roundId,
            cellIndex: idx,
          }).state;
        })
      ),
      fc.constantFrom<Player>('cat', 'dog').map((mover) =>
        makeCmd(`FinishAnim(${mover})`, (model, real) => {
          const wasPlaying = real.state.gameOutcome === 'playing';
          const res = reduceRoundState(real.state, {
            type: 'FINISH_MOVE_ANIMATION',
            roundId: real.state.roundId,
            mover,
            twoPlayerMode: model.twoPlayerMode,
          });
          real.state = res.state;
          if (wasPlaying && real.state.gameOutcome !== 'playing') {
            model.totalRoundsPlayed += 1;
          }
        })
      ),
      fc.constant(null).map(() =>
        makeCmd('TideComplete', (_model, real) => {
          real.state = reduceRoundState(real.state, {
            type: 'TIDE_WASH_COMPLETE',
            roundId: real.state.roundId,
          }).state;
        })
      ),
      fc.constant(null).map(() =>
        makeCmd('PreBufferCollect', (_model, real) => {
          real.state = reduceRoundState(real.state, {
            type: 'PRE_BUFFER_SOUVENIR_COLLECT',
          }).state;
        })
      ),
      fc.constant(null).map(() =>
        makeCmd('CollectSouvenir', (model, real) => {
          const prevTotal = real.state.souvenirStats.total;
          real.state = reduceRoundState(real.state, {
            type: 'COLLECT_SOUVENIR',
            roundId: real.state.roundId,
          }).state;
          if (real.state.souvenirStats.total > prevTotal) {
            expect(model.collectedThisRound).toBe(false);
            model.collectedThisRound = true;
            model.totalSouvenirs += 1;
          }
        })
      ),
      fc
        .tuple(fc.constantFrom<Player>('cat', 'dog'), fc.integer({ min: 10, max: 500 }))
        .map(([firstMover, dt]) =>
          makeCmd(`StartNewRound(${firstMover},+${dt})`, (model, real) => {
            model.nowMs += dt;
            const res = reduceRoundState(real.state, {
              type: 'START_NEW_ROUND',
              nowMs: model.nowMs,
              firstMover,
              twoPlayerMode: model.twoPlayerMode,
            });
            real.state = res.state;
            if (res.effects.some((e) => e.type === 'RESET_SCENE')) {
              model.roundId += 1;
              model.collectedThisRound = false;
            }
          })
        ),
      fc.constant(null).map(() =>
        makeCmd('ReturnHome', (model, real) => {
          real.state = reduceRoundState(real.state, { type: 'RETURN_HOME' }).state;
          model.roundId += 1;
        })
      ),
      fc.constant(null).map(() =>
        makeCmd('StaleRoundCallback', (_model, real) => {
          const staleId = Math.max(0, real.state.roundId - 1);
          if (staleId === real.state.roundId) return;
          const prev = real.state;
          const res = reduceRoundState(prev, {
            type: 'FINISH_MOVE_ANIMATION',
            roundId: staleId,
            mover: 'cat',
            twoPlayerMode: false,
          });
          expect(res.state).toBe(prev);
        })
      ),
      fc.boolean().map((nextTwoPlayer) =>
        makeCmd(`Toggle2P(${nextTwoPlayer})`, (model, real) => {
          model.twoPlayerMode = nextTwoPlayer;
          real.state = reduceRoundState(real.state, {
            type: 'SET_TWO_PLAYER_MODE',
            twoPlayerMode: nextTwoPlayer,
          }).state;
        })
      ),
      fc.constant(null).map(() =>
        makeCmd('SmartFinishFullTurn', (model, real) => {
          if (real.state.gameOutcome !== 'playing' || real.state.isAnimatingMove) return;
          const avail = getAvailableMoves(real.state.board);
          if (avail.length === 0) return;
          const move = avail[0];
          const mover = real.state.currentTurn;
          if (!model.twoPlayerMode && mover === 'dog') {
            real.state = reduceRoundState(real.state, {
              type: 'DOG_AI_MOVE_READY',
              roundId: real.state.roundId,
              cellIndex: move,
            }).state;
          } else {
            real.state = reduceRoundState(real.state, {
              type: 'SELECT_CELL',
              index: move,
              twoPlayerMode: model.twoPlayerMode,
            }).state;
          }
          if (real.state.isAnimatingMove) {
            real.state = reduceRoundState(real.state, {
              type: 'FINISH_MOVE_ANIMATION',
              roundId: real.state.roundId,
              mover,
              twoPlayerMode: model.twoPlayerMode,
            }).state;
            if (real.state.gameOutcome !== 'playing') model.totalRoundsPlayed += 1;
          }
        })
      ),
    ];

    fc.assert(
      fc.property(fc.commands(cmdArbs, { maxCommands: 60 }), (cmds) => {
        const model: FuzzModel = {
          roundId: 0,
          twoPlayerMode: false,
          nowMs: 1000,
          collectedThisRound: false,
          totalRoundsPlayed: 0,
          totalSouvenirs: 0,
        };
        const real: FuzzReal = { state: makeInitial() };
        fc.modelRun(() => ({ model, real }), cmds);
      }),
      { numRuns: 250 }
    );
  });
});

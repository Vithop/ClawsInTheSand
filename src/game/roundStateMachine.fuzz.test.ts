import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createInitialRoundState, reduceRoundState, type RoundState } from './roundStateMachine';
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
      { numRuns: 250, seed: 20261120 }
    );
  });
});

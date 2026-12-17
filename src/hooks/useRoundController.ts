import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialRoundState,
  reduceRoundState,
  type RoundAction,
  type RoundConfig,
  type RoundEffect,
  type RoundState,
} from '../game/roundStateMachine';
import type { BeachScene3D } from '../game/scene/beachScene3D';
import {
  addSouvenirToCollection,
  loadGameStats,
  loadSouvenirs,
  saveGameStats,
  saveSouvenirs,
  type RoundOutcome,
  type SouvenirCollection,
} from '../game/souvenirs';
import { getBoardThreatState, getRivalMove } from '../game/ticTacToe';

export function useRoundController(options: {
  sceneRef: React.RefObject<BeachScene3D | null>;
  config: RoundConfig;
  onRoundOutcome?: (outcome: RoundOutcome, isTwoPlayerMode: boolean) => void;
  onAnnouncement?: (msg: string) => void;
}) {
  const { sceneRef, config, onRoundOutcome, onAnnouncement } = options;

  const [roundState, setRoundState] = useState<RoundState>(() =>
    createInitialRoundState(config, loadGameStats()),
  );
  const [souvenirs, setSouvenirs] = useState<SouvenirCollection>(loadSouvenirs);

  const stateRef = useRef(roundState);
  const onRoundOutcomeRef = useRef(onRoundOutcome);
  const onAnnouncementRef = useRef(onAnnouncement);
  useEffect(() => {
    stateRef.current = roundState;
  }, [roundState]);
  useEffect(() => {
    onRoundOutcomeRef.current = onRoundOutcome;
    onAnnouncementRef.current = onAnnouncement;
  }, [onRoundOutcome, onAnnouncement]);

  const timersRef = useRef<Set<number>>(new Set());
  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current.clear();
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);

  const dispatchRef = useRef<(action: RoundAction) => void>(() => {});

  const runEffect = useCallback(
    (effect: RoundEffect, nextState: RoundState) => {
      const scene = sceneRef.current;

      switch (effect.type) {
        case 'RESET_BOARD_3D':
          clearAllTimers();
          scene?.resetBoardForNewRound();
          onAnnouncementRef.current?.('New round started.');
          break;

        case 'EVICT_TIDE_MARK':
          scene?.evictTideCell(effect.index);
          break;

        case 'ANIMATE_MOVE': {
          const finish = () => {
            dispatchRef.current({ type: 'FINISH_MOVE_ANIMATION', roundId: effect.roundId });
          };
          if (scene) {
            scene.animateMove(effect.player, effect.index, finish);
          } else {
            scheduleTimer(finish, 40);
          }
          break;
        }

        case 'SCHEDULE_DOG_AI': {
          scheduleTimer(() => {
            const cur = stateRef.current;
            if (cur.roundId !== effect.roundId || cur.phase !== 'playing') return;
            const aiMove = getRivalMove(cur.board, cur.config.rival, cur.config.difficulty, {
              tideRulesEnabled: cur.config.tideRulesEnabled,
              moveQueue: cur.moveQueue,
              blockedCell: cur.blockedCell,
            });
            if (aiMove !== -1) {
              dispatchRef.current({
                type: 'DOG_AI_MOVE_READY',
                roundId: effect.roundId,
                index: aiMove,
              });
            }
          }, effect.delayMs);
          break;
        }

        case 'CARVE_WIN_LINE_AND_TIDE_WASH': {
          const winner =
            effect.outcome === 'cat_win' ? 'cat' : effect.outcome === 'dog_win' ? 'dog' : null;
          onAnnouncementRef.current?.(
            effect.outcome === 'cat_win'
              ? 'Taboon wins the round!'
              : effect.outcome === 'dog_win'
                ? 'Buster wins the round!'
                : 'A friendly beach tie!',
          );
          const onTideDone = () => {
            dispatchRef.current({ type: 'TIDE_WASH_COMPLETE', roundId: effect.roundId });
          };
          if (scene) {
            scene.playWinLineAndTideWash(winner, effect.winningLine, effect.delayMs, onTideDone);
          } else {
            scheduleTimer(onTideDone, effect.delayMs);
          }
          break;
        }

        case 'SPAWN_SOUVENIR': {
          scene?.spawnSouvenir(effect.souvenir);
          if (nextState.phase === 'souvenir_waiting') {
            scheduleTimer(() => {
              dispatchRef.current({
                type: 'TRIGGER_SOUVENIR_EAT',
                roundId: effect.roundId,
                auto: true,
              });
            }, effect.autoEatDelayMs);
          }
          break;
        }

        case 'ANIMATE_SOUVENIR_EAT': {
          const onCollected = () => {
            dispatchRef.current({ type: 'COLLECT_SOUVENIR', roundId: effect.roundId });
          };
          if (scene) {
            scene.consumeSouvenir(onCollected);
          } else {
            scheduleTimer(onCollected, 60);
          }
          break;
        }

        case 'PERSIST_ROUND_OUTCOME': {
          saveGameStats(nextState.scoreStats);
          setSouvenirs((prev) => {
            const updated = addSouvenirToCollection(
              prev,
              effect.souvenir.type,
              effect.souvenir.rarity,
            );
            saveSouvenirs(updated);
            return updated;
          });
          onRoundOutcomeRef.current?.(effect.outcome, nextState.config.twoPlayerMode);
          break;
        }

        case 'SHOW_HINT':
          onAnnouncementRef.current?.(`Hint: try square ${effect.cell + 1}.`);
          break;

        case 'SHOW_SHELL_PEEK':
          onAnnouncementRef.current?.(`Lucky shell peeks square ${effect.cell + 1}.`);
          break;

        case 'UPDATE_CRAB_HAZARD':
          break;
      }
    },
    [sceneRef, clearAllTimers, scheduleTimer],
  );

  const dispatch = useCallback(
    (action: RoundAction) => {
      const transition = reduceRoundState(stateRef.current, action);
      stateRef.current = transition.state;
      setRoundState(transition.state);
      for (const eff of transition.effects) {
        runEffect(eff, transition.state);
      }
    },
    [runEffect],
  );

  useEffect(() => {
    dispatchRef.current = dispatch;
  }, [dispatch]);

  // Keep config synced into state machine cleanly
  useEffect(() => {
    dispatch({ type: 'SYNC_CONFIG', config });
  }, [config, dispatch]);

  // Keep 3D board visual indicators synchronized with roundState
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const threats = getBoardThreatState(roundState.board);
    const canPlayerClick =
      roundState.phase === 'playing' &&
      !roundState.isMoveLocked &&
      !roundState.isDogThinking &&
      !roundState.isAnimatingMove &&
      (roundState.config.twoPlayerMode || roundState.currentTurn === 'cat');

    scene.syncBoardMeta({
      board: roundState.board,
      canPlayerClick,
      hasThreat: threats.hasThreat,
      hintCell: roundState.hintCell,
      peekCell: roundState.peekedRivalCell,
      crabHazardCell: roundState.blockedCell,
      catWins: roundState.scoreStats.catWins,
      dogWins: roundState.scoreStats.dogWins,
      winStreak: roundState.scoreStats.winStreak,
    });
  }, [roundState, sceneRef]);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  const startNewRound = useCallback(
    (force = false) => {
      dispatch({ type: 'START_NEW_ROUND', nowMs: performance.now(), config, force });
    },
    [dispatch, config],
  );

  const returnHome = useCallback(() => {
    clearAllTimers();
    dispatch({ type: 'RETURN_HOME' });
  }, [clearAllTimers, dispatch]);

  const selectOrBufferCell = useCallback(
    (index: number) => {
      const s = stateRef.current;
      if (s.phase === 'playing' && !s.isMoveLocked && !s.isDogThinking && !s.isAnimatingMove) {
        dispatch({ type: 'SELECT_CELL', index, nowMs: performance.now() });
      } else if (s.phase === 'animating_move' || s.isDogThinking) {
        dispatch({ type: 'BUFFER_CELL', index });
      }
    },
    [dispatch],
  );

  const collectOrPreBufferSouvenir = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'tide_washing') {
      dispatch({ type: 'PRE_BUFFER_SOUVENIR_COLLECT' });
    } else if (s.phase === 'souvenir_waiting') {
      dispatch({
        type: 'TRIGGER_SOUVENIR_EAT',
        roundId: s.roundId,
        nowMs: performance.now(),
        auto: false,
      });
    }
  }, [dispatch]);

  const requestHint = useCallback(() => {
    dispatch({ type: 'REQUEST_HINT' });
  }, [dispatch]);

  return {
    roundState,
    souvenirs,
    startNewRound,
    returnHome,
    selectOrBufferCell,
    collectOrPreBufferSouvenir,
    requestHint,
  };
}

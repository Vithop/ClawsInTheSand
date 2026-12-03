import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  type BoardState,
  type Difficulty,
  type Player,
  getAiThinkingDelay,
  getBestMoveForPlayer,
  getDogMove,
} from '../game/ticTacToe';
import { loadScoreStats, loadSouvenirs, saveScoreStats, saveSouvenirs } from '../game/souvenirs';
import {
  createInitialRoundState,
  reduceRoundState,
  type RoundAction,
  type RoundEffect,
  type RoundState,
} from '../game/roundStateMachine';
import { SOUVENIR_COLLECT_NOTICES, SOUVENIR_DROP_NOTICES } from '../game/bannerCopy';
import { soundManager } from '../audio/soundEffects';
import { type BeachScene3D } from '../game/scene/beachScene3D';

interface UseRoundControllerOptions {
  inTitleScreen: boolean;
  difficulty: Difficulty;
  firstMover: Player;
  twoPlayerMode: boolean;
  reducedMotion: boolean;
  turboMode: boolean;
  sceneRef: MutableRefObject<BeachScene3D | null>;
  spawnEmotes: (symbols: string[], anchor: 'cat' | 'dog' | 'center') => void;
  setBannerNotice: (msg: string | null) => void;
}

/**
 * Composes the roundStateMachine reducer with Three.js animations, audio, timers, and storage persistence.
 */
export function useRoundController({
  inTitleScreen,
  difficulty,
  firstMover,
  twoPlayerMode,
  reducedMotion,
  turboMode,
  sceneRef,
  spawnEmotes,
  setBannerNotice,
}: UseRoundControllerOptions) {
  const [roundState, setRoundState] = useState<RoundState>(() =>
    createInitialRoundState({
      firstMover,
      twoPlayerMode,
      inTitleScreen,
      scoreStats: loadScoreStats(),
      souvenirStats: loadSouvenirs(),
    })
  );
  const roundStateRef = useRef<RoundState>(roundState);

  const difficultyRef = useRef(difficulty);
  const twoPlayerModeRef = useRef(twoPlayerMode);
  const reducedMotionRef = useRef(reducedMotion);
  const turboModeRef = useRef(turboMode);
  useEffect(() => {
    difficultyRef.current = difficulty;
    twoPlayerModeRef.current = twoPlayerMode;
    reducedMotionRef.current = reducedMotion;
    turboModeRef.current = turboMode;
  }, [difficulty, twoPlayerMode, reducedMotion, turboMode]);

  const tideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eatTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRoundActionRef = useRef<(action: RoundAction) => void>(() => {});

  const clearRoundTimers = useCallback(() => {
    if (tideTimeoutRef.current) {
      clearTimeout(tideTimeoutRef.current);
      tideTimeoutRef.current = null;
    }
    if (eatTimeoutRef.current) {
      clearTimeout(eatTimeoutRef.current);
      eatTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearRoundTimers, [clearRoundTimers]);

  const resetSceneVisuals = useCallback(
    (emptyBoard: BoardState) => {
      clearRoundTimers();
      if (sceneRef.current) {
        sceneRef.current.resetAnimations();
        sceneRef.current.setBoardState(emptyBoard);
        sceneRef.current.dog.setBoardThreat(false);
        sceneRef.current.boardTexture.clear();
        sceneRef.current.boardTexture.drawGrid(1.0);
        sceneRef.current.hideSouvenir();
      }
    },
    [clearRoundTimers, sceneRef]
  );

  const executeRoundEffect = useCallback(
    (effect: RoundEffect, siblingEffects: RoundEffect[]) => {
      switch (effect.type) {
        case 'RESET_SCENE':
          resetSceneVisuals(effect.board);
          break;
        case 'PLAY_MOVE_ANIMATION': {
          if (effect.source === 'player') {
            setBannerNotice(
              effect.mover === 'cat'
                ? 'Taboon is lifting paw to scratch...'
                : 'Buster is placing a paw print...'
            );
          }
          const finish = () =>
            runRoundActionRef.current({
              type: 'FINISH_MOVE_ANIMATION',
              roundId: effect.roundId,
              mover: effect.mover,
              twoPlayerMode: twoPlayerModeRef.current,
            });
          if (sceneRef.current) {
            if (effect.mover === 'cat')
              sceneRef.current.triggerCatClawMove(effect.cellIndex, finish);
            else sceneRef.current.triggerDogMove(effect.cellIndex, finish);
          } else {
            finish();
          }
          break;
        }
        case 'TURN_CHANGED':
          setBannerNotice(
            effect.twoPlayerMode
              ? effect.nextTurn === 'cat'
                ? "Cat's turn! Scratch your move in the sand!"
                : "Dog's turn! Scratch your move in the sand!"
              : effect.nextTurn === 'dog'
                ? 'Buster is thinking...'
                : 'Your turn! Click a spot or press [1-9] to scratch.'
          );
          break;
        case 'CONSUME_BUFFERED_MOVE':
          setTimeout(() => {
            runRoundActionRef.current({
              type: 'SELECT_CELL',
              index: effect.cellIndex,
              twoPlayerMode: twoPlayerModeRef.current,
            });
          }, 20);
          break;
        case 'PERSIST_SCORES':
          saveScoreStats(effect.scoreStats);
          break;
        case 'PERSIST_SOUVENIRS':
          saveSouvenirs(effect.souvenirStats);
          break;
        case 'MATCH_ENDED': {
          const rm = reducedMotionRef.current;
          const scheduleTideWash = (delayMs: number) => {
            if (tideTimeoutRef.current) clearTimeout(tideTimeoutRef.current);
            tideTimeoutRef.current = setTimeout(() => {
              if (roundStateRef.current.roundId !== effect.roundId || !sceneRef.current) return;
              sceneRef.current.triggerTideWash(() => {
                runRoundActionRef.current({ type: 'TIDE_WASH_COMPLETE', roundId: effect.roundId });
              });
            }, delayMs);
          };
          if (effect.outcome === 'cat_win') {
            soundManager.playCatMeow();
            if (!rm) spawnEmotes(['✨', '🐟', '🐾'], 'center');
            setBannerNotice('Victory! Golden sand glows as the tide washes in your snack...');
          } else if (effect.outcome === 'dog_win') {
            soundManager.playDogBark();
            if (!rm) spawnEmotes(['🦴', '✨', '🐶'], 'center');
            setBannerNotice('Buster won! The tide washes in a treat for the pup...');
          } else {
            if (!rm) spawnEmotes(['🐚', '🐱', '✨'], 'center');
            setBannerNotice('Tie match! The gentle tide brings a cute souvenir...');
          }
          if (effect.winningLine && sceneRef.current) {
            const winner = effect.outcome === 'dog_win' ? 'dog' : 'cat';
            const postDrawDelay = turboModeRef.current ? 150 : 650;
            sceneRef.current.triggerWinningCelebration(
              effect.winningLine,
              winner,
              () => scheduleTideWash(postDrawDelay),
              rm
            );
          } else {
            scheduleTideWash(turboModeRef.current ? 150 : 900);
          }
          break;
        }
        case 'SOUVENIR_DROPPED': {
          sceneRef.current?.revealSouvenir(effect.souvenir);
          setBannerNotice(SOUVENIR_DROP_NOTICES[effect.souvenir]);
          const autoEatingNow = siblingEffects.some((e) => e.type === 'TRIGGER_SOUVENIR_EAT');
          if (!autoEatingNow) {
            const eatDelay = turboModeRef.current ? 150 : 1050;
            if (eatTimeoutRef.current) clearTimeout(eatTimeoutRef.current);
            eatTimeoutRef.current = setTimeout(() => {
              runRoundActionRef.current({
                type: 'TRIGGER_SOUVENIR_EAT',
                roundId: effect.roundId,
                nowMs: Date.now(),
                bypassDebounce: true,
              });
            }, eatDelay);
          }
          break;
        }
        case 'TRIGGER_SOUVENIR_EAT':
          if (eatTimeoutRef.current) {
            clearTimeout(eatTimeoutRef.current);
            eatTimeoutRef.current = null;
          }
          if (sceneRef.current) {
            sceneRef.current.triggerSouvenirEatSequence(effect.souvenir, () => {
              runRoundActionRef.current({ type: 'COLLECT_SOUVENIR', roundId: effect.roundId });
            });
          } else {
            runRoundActionRef.current({ type: 'COLLECT_SOUVENIR', roundId: effect.roundId });
          }
          break;
        case 'SOUVENIR_COLLECTED':
          soundManager.playCollectItem(effect.souvenir);
          spawnEmotes(['✨', '❤️'], 'center');
          setBannerNotice(SOUVENIR_COLLECT_NOTICES[effect.souvenir]);
          break;
      }
    },
    [resetSceneVisuals, sceneRef, setBannerNotice, spawnEmotes]
  );

  const runRoundAction = useCallback(
    (action: RoundAction) => {
      const { state: next, effects } = reduceRoundState(roundStateRef.current, action);
      if (next !== roundStateRef.current) {
        roundStateRef.current = next;
        setRoundState(next);
      }
      for (const eff of effects) {
        executeRoundEffect(eff, effects);
      }
    },
    [executeRoundEffect]
  );

  useEffect(() => {
    runRoundActionRef.current = runRoundAction;
  }, [runRoundAction]);

  const startNewRound = useCallback(
    (force = false) => {
      const prevRoundId = roundStateRef.current.roundId;
      runRoundAction({
        type: 'START_NEW_ROUND',
        nowMs: Date.now(),
        firstMover,
        twoPlayerMode,
        force,
      });
      if (roundStateRef.current.roundId !== prevRoundId) {
        setBannerNotice(
          firstMover === 'cat'
            ? 'Your turn! Scratch your move in the sand! (Keys 1-9 or Click)'
            : twoPlayerMode
              ? "Dog's turn! Scratch your move in the sand!"
              : 'Buster is thinking...'
        );
      }
    },
    [firstMover, twoPlayerMode, runRoundAction, setBannerNotice]
  );

  const returnHome = useCallback(() => {
    clearRoundTimers();
    runRoundAction({ type: 'RETURN_HOME' });
    setBannerNotice(null);
  }, [clearRoundTimers, runRoundAction, setBannerNotice]);

  const handleCellClick = useCallback(
    (index: number) => {
      runRoundAction({ type: 'SELECT_CELL', index, twoPlayerMode });
    },
    [twoPlayerMode, runRoundAction]
  );

  const handleTriggerSouvenirEat = useCallback(() => {
    runRoundAction({
      type: 'TRIGGER_SOUVENIR_EAT',
      roundId: roundStateRef.current.roundId,
      nowMs: Date.now(),
    });
  }, [runRoundAction]);

  const handlePreBufferSouvenirCollect = useCallback(() => {
    runRoundAction({ type: 'PRE_BUFFER_SOUVENIR_COLLECT' });
  }, [runRoundAction]);

  const handleResetScore = useCallback(() => {
    runRoundAction({ type: 'RESET_SCORE' });
    setBannerNotice('Score stats reset!');
  }, [runRoundAction, setBannerNotice]);

  const handleRequestHint = useCallback(() => {
    const cur = roundStateRef.current;
    if (
      twoPlayerMode ||
      cur.gameOutcome !== 'playing' ||
      cur.currentTurn !== 'cat' ||
      cur.isDogThinking ||
      cur.isAnimatingMove
    ) {
      return;
    }
    const best = getBestMoveForPlayer(cur.board, 'cat');
    if (best >= 0) {
      runRoundAction({ type: 'REQUEST_HINT', cellIndex: best, twoPlayerMode });
      setBannerNotice(`Hint: Try cell ${best + 1}!`);
    }
  }, [twoPlayerMode, runRoundAction, setBannerNotice]);

  const syncTwoPlayerMode = useCallback(
    (nextTwoPlayer: boolean) => {
      runRoundAction({ type: 'SET_TWO_PLAYER_MODE', twoPlayerMode: nextTwoPlayer });
    },
    [runRoundAction]
  );

  useEffect(() => {
    if (
      inTitleScreen ||
      twoPlayerMode ||
      roundState.gameOutcome !== 'playing' ||
      roundState.currentTurn !== 'dog' ||
      roundState.isAnimatingMove
    ) {
      return;
    }

    const activeRound = roundState.roundId;
    const thinkingDelay = turboMode ? 50 : getAiThinkingDelay(difficultyRef.current);

    const timer = setTimeout(() => {
      const dogMove = getDogMove(roundStateRef.current.board, difficultyRef.current);
      runRoundAction({ type: 'DOG_AI_MOVE_READY', roundId: activeRound, cellIndex: dogMove });
    }, thinkingDelay);

    return () => clearTimeout(timer);
  }, [
    inTitleScreen,
    twoPlayerMode,
    turboMode,
    roundState.roundId,
    roundState.currentTurn,
    roundState.gameOutcome,
    roundState.isAnimatingMove,
    runRoundAction,
  ]);

  return {
    roundState,
    roundStateRef,
    startNewRound,
    returnHome,
    handleCellClick,
    handleTriggerSouvenirEat,
    handlePreBufferSouvenirCollect,
    handleResetScore,
    handleRequestHint,
    syncTwoPlayerMode,
  };
}

import {
  ACTION_DEBOUNCE_MS,
  createDefaultRoundConfig,
  createInitialRoundState,
  type RoundAction,
  type RoundConfig,
  type RoundEffect,
  type RoundPhase,
  type RoundState,
  type RoundTransition,
} from './roundStateTypes';
import { recordGameOutcomeStats, resolveSouvenirVariant, type RoundOutcome } from './souvenirs';
import {
  applyTideRulesMove,
  checkGameResult,
  createEmptyBoard,
  createEmptyMoveQueue,
  getAiThinkingDelay,
  getBestMoveForPlayer,
  getOpponent,
  isValidCellMove,
  rollCrabHazardCell,
  type BoardState,
  type MoveQueue,
  type Player,
} from './ticTacToe';

export {
  ACTION_DEBOUNCE_MS,
  createDefaultRoundConfig,
  createInitialRoundState,
  type RoundAction,
  type RoundConfig,
  type RoundEffect,
  type RoundPhase,
  type RoundState,
  type RoundTransition,
};

function executeCellPlacement(state: RoundState, index: number, player: Player): RoundTransition {
  const effects: RoundEffect[] = [];
  let nextBoard: BoardState;
  let nextQueue: MoveQueue = state.moveQueue;

  if (state.config.tideRulesEnabled) {
    const applied = applyTideRulesMove(state.board, state.moveQueue, index, player);
    nextBoard = applied.board;
    nextQueue = applied.moveQueue;
    if (applied.evictedCell !== null) {
      effects.push({
        type: 'EVICT_TIDE_MARK',
        roundId: state.roundId,
        index: applied.evictedCell,
        player,
      });
    }
  } else {
    nextBoard = [...state.board];
    nextBoard[index] = player;
  }

  effects.push({
    type: 'ANIMATE_MOVE',
    roundId: state.roundId,
    player,
    index,
  });

  return {
    state: {
      ...state,
      phase: 'animating_move',
      board: nextBoard,
      moveQueue: nextQueue,
      isMoveLocked: true,
      isDogThinking: false,
      isAnimatingMove: true,
      hintCell: null,
      peekedRivalCell: null,
      blockedCell: null,
    },
    effects,
  };
}

function handleStartNewRound(
  state: RoundState,
  action: Extract<RoundAction, { type: 'START_NEW_ROUND' }>,
): RoundTransition {
  if (
    !action.force &&
    state.phase !== 'home' &&
    action.nowMs - state.lastRestartAtMs < ACTION_DEBOUNCE_MS
  ) {
    return { state, effects: [] };
  }

  const nextConfig: RoundConfig = {
    ...state.config,
    ...action.config,
  };
  const nextRoundId = state.roundId + 1;
  const dogStartsAi = !nextConfig.twoPlayerMode && nextConfig.firstMover === 'dog';

  const nextState: RoundState = {
    ...state,
    roundId: nextRoundId,
    phase: 'playing',
    board: createEmptyBoard(),
    currentTurn: nextConfig.firstMover,
    gameStatus: 'playing',
    winningLine: null,
    isMoveLocked: dogStartsAi,
    isDogThinking: dogStartsAi,
    isAnimatingMove: false,
    bufferedCell: null,
    preBufferedSouvenirCollect: false,
    activeSouvenir: null,
    hintCell: null,
    peekedRivalCell: null,
    usedShellPeekThisRound: false,
    moveQueue: createEmptyMoveQueue(),
    blockedCell: null,
    lastRestartAtMs: action.nowMs,
    config: nextConfig,
  };

  const effects: RoundEffect[] = [{ type: 'RESET_BOARD_3D', roundId: nextRoundId }];
  if (dogStartsAi) {
    effects.push({
      type: 'SCHEDULE_DOG_AI',
      roundId: nextRoundId,
      delayMs: getAiThinkingDelay(nextConfig.difficulty, nextConfig.turboMode),
    });
  }

  return { state: nextState, effects };
}

function handleFinishMoveAnimation(
  state: RoundState,
  action: Extract<RoundAction, { type: 'FINISH_MOVE_ANIMATION' }>,
): RoundTransition {
  if (action.roundId !== state.roundId || !state.isAnimatingMove) {
    return { state, effects: [] };
  }

  const result = checkGameResult(state.board);
  if (result.status !== 'playing') {
    const outcome: RoundOutcome = result.status;
    const nextStats = recordGameOutcomeStats(state.scoreStats, outcome);
    const activeSouvenir = resolveSouvenirVariant(outcome, {
      winStreak: nextStats.winStreak,
      difficulty: state.config.difficulty,
      tiesCount: nextStats.ties,
      rival: state.config.rival,
    });
    const delayMs = state.config.turboMode ? 150 : outcome === 'tie' ? 900 : 650;

    return {
      state: {
        ...state,
        phase: 'tide_washing',
        gameStatus: outcome,
        winningLine: result.winningLine,
        isMoveLocked: true,
        isDogThinking: false,
        isAnimatingMove: false,
        bufferedCell: null,
        activeSouvenir,
        scoreStats: nextStats,
      },
      effects: [
        {
          type: 'CARVE_WIN_LINE_AND_TIDE_WASH',
          roundId: state.roundId,
          outcome,
          winningLine: result.winningLine,
          delayMs,
        },
      ],
    };
  }

  const nextTurn = getOpponent(state.currentTurn);
  const blockedCell = state.config.crabHazardEnabled
    ? rollCrabHazardCell(state.board, action.rng)
    : null;
  const isAiTurn = !state.config.twoPlayerMode && nextTurn === 'dog';

  const effects: RoundEffect[] = [];
  if (state.config.crabHazardEnabled) {
    effects.push({ type: 'UPDATE_CRAB_HAZARD', cell: blockedCell });
  }

  const unlockedState: RoundState = {
    ...state,
    phase: 'playing',
    currentTurn: nextTurn,
    isMoveLocked: isAiTurn,
    isDogThinking: isAiTurn,
    isAnimatingMove: false,
    blockedCell,
  };

  if (isAiTurn) {
    effects.push({
      type: 'SCHEDULE_DOG_AI',
      roundId: state.roundId,
      delayMs: getAiThinkingDelay(state.config.difficulty, state.config.turboMode),
    });
    return { state: unlockedState, effects };
  }

  if (
    unlockedState.bufferedCell !== null &&
    isValidCellMove(unlockedState.board, unlockedState.bufferedCell, blockedCell)
  ) {
    const moveIndex = unlockedState.bufferedCell;
    const placed = executeCellPlacement(
      { ...unlockedState, bufferedCell: null },
      moveIndex,
      nextTurn,
    );
    return {
      state: placed.state,
      effects: [...effects, ...placed.effects],
    };
  }

  return {
    state: { ...unlockedState, bufferedCell: null },
    effects,
  };
}

function handleTideWashComplete(
  state: RoundState,
  action: Extract<RoundAction, { type: 'TIDE_WASH_COMPLETE' }>,
): RoundTransition {
  if (action.roundId !== state.roundId || state.phase !== 'tide_washing' || !state.activeSouvenir) {
    return { state, effects: [] };
  }

  const autoEatDelayMs = state.config.turboMode ? 150 : 1050;
  const spawnEffect: RoundEffect = {
    type: 'SPAWN_SOUVENIR',
    roundId: state.roundId,
    souvenir: state.activeSouvenir,
    autoEatDelayMs,
  };

  if (state.preBufferedSouvenirCollect) {
    return {
      state: {
        ...state,
        phase: 'souvenir_eating',
        preBufferedSouvenirCollect: false,
      },
      effects: [
        spawnEffect,
        {
          type: 'ANIMATE_SOUVENIR_EAT',
          roundId: state.roundId,
          souvenir: state.activeSouvenir,
        },
      ],
    };
  }

  return {
    state: { ...state, phase: 'souvenir_waiting' },
    effects: [spawnEffect],
  };
}

export function reduceRoundState(state: RoundState, action: RoundAction): RoundTransition {
  switch (action.type) {
    case 'START_NEW_ROUND':
      return handleStartNewRound(state, action);

    case 'RETURN_HOME':
      return {
        state: {
          ...state,
          roundId: state.roundId + 1,
          phase: 'home',
          board: createEmptyBoard(),
          gameStatus: 'playing',
          winningLine: null,
          isMoveLocked: false,
          isDogThinking: false,
          isAnimatingMove: false,
          bufferedCell: null,
          preBufferedSouvenirCollect: false,
          activeSouvenir: null,
          hintCell: null,
          peekedRivalCell: null,
          moveQueue: createEmptyMoveQueue(),
          blockedCell: null,
        },
        effects: [],
      };

    case 'SYNC_CONFIG':
      return {
        state: { ...state, config: { ...state.config, ...action.config } },
        effects: [],
      };

    case 'SELECT_CELL': {
      if (
        state.phase !== 'playing' ||
        state.gameStatus !== 'playing' ||
        state.isMoveLocked ||
        state.isDogThinking ||
        state.isAnimatingMove
      ) {
        return { state, effects: [] };
      }
      if (!state.config.twoPlayerMode && state.currentTurn !== 'cat') {
        return { state, effects: [] };
      }
      if (!isValidCellMove(state.board, action.index, state.blockedCell)) {
        return { state, effects: [] };
      }
      return executeCellPlacement(state, action.index, state.currentTurn);
    }

    case 'BUFFER_CELL': {
      if (
        (state.phase !== 'animating_move' && !state.isDogThinking) ||
        state.gameStatus !== 'playing' ||
        !Number.isInteger(action.index) ||
        action.index < 0 ||
        action.index >= 9
      ) {
        return { state, effects: [] };
      }
      return { state: { ...state, bufferedCell: action.index }, effects: [] };
    }

    case 'CONSUME_BUFFERED_MOVE': {
      if (
        state.phase !== 'playing' ||
        state.isMoveLocked ||
        state.isDogThinking ||
        state.isAnimatingMove ||
        state.bufferedCell === null
      ) {
        return { state, effects: [] };
      }
      const idx = state.bufferedCell;
      const cleared = { ...state, bufferedCell: null };
      if (!isValidCellMove(cleared.board, idx, cleared.blockedCell)) {
        return { state: cleared, effects: [] };
      }
      return executeCellPlacement(cleared, idx, cleared.currentTurn);
    }

    case 'DOG_AI_THINK_START': {
      if (
        action.roundId !== state.roundId ||
        state.config.twoPlayerMode ||
        state.phase !== 'playing' ||
        state.currentTurn !== 'dog'
      ) {
        return { state, effects: [] };
      }
      return { state: { ...state, isMoveLocked: true, isDogThinking: true }, effects: [] };
    }

    case 'DOG_AI_MOVE_READY': {
      if (
        action.roundId !== state.roundId ||
        state.config.twoPlayerMode ||
        state.phase !== 'playing' ||
        !state.isDogThinking ||
        state.currentTurn !== 'dog'
      ) {
        return { state, effects: [] };
      }
      if (!isValidCellMove(state.board, action.index, state.blockedCell)) {
        return { state: { ...state, isDogThinking: false, isMoveLocked: false }, effects: [] };
      }
      return executeCellPlacement(state, action.index, 'dog');
    }

    case 'FINISH_MOVE_ANIMATION':
      return handleFinishMoveAnimation(state, action);

    case 'PRE_BUFFER_SOUVENIR_COLLECT':
      return state.phase === 'tide_washing'
        ? { state: { ...state, preBufferedSouvenirCollect: true }, effects: [] }
        : { state, effects: [] };

    case 'TIDE_WASH_COMPLETE':
      return handleTideWashComplete(state, action);

    case 'TRIGGER_SOUVENIR_EAT': {
      if (
        action.roundId !== state.roundId ||
        state.phase !== 'souvenir_waiting' ||
        !state.activeSouvenir
      ) {
        return { state, effects: [] };
      }
      const nowMs = action.nowMs ?? state.lastSouvenirClickAtMs + ACTION_DEBOUNCE_MS;
      if (!action.auto && nowMs - state.lastSouvenirClickAtMs < ACTION_DEBOUNCE_MS) {
        return { state, effects: [] };
      }
      return {
        state: {
          ...state,
          phase: 'souvenir_eating',
          lastSouvenirClickAtMs: action.auto ? state.lastSouvenirClickAtMs : nowMs,
        },
        effects: [
          { type: 'ANIMATE_SOUVENIR_EAT', roundId: state.roundId, souvenir: state.activeSouvenir },
        ],
      };
    }

    case 'COLLECT_SOUVENIR': {
      if (
        action.roundId !== state.roundId ||
        state.phase !== 'souvenir_eating' ||
        !state.activeSouvenir ||
        state.gameStatus === 'playing'
      ) {
        return { state, effects: [] };
      }
      return {
        state: { ...state, phase: 'round_complete', isMoveLocked: false },
        effects: [
          {
            type: 'PERSIST_ROUND_OUTCOME',
            outcome: state.gameStatus,
            souvenir: state.activeSouvenir,
          },
        ],
      };
    }

    case 'REQUEST_HINT': {
      if (
        state.config.twoPlayerMode ||
        state.phase !== 'playing' ||
        state.currentTurn !== 'cat' ||
        state.isMoveLocked ||
        state.isDogThinking ||
        state.isAnimatingMove
      ) {
        return { state, effects: [] };
      }
      const bestCell = getBestMoveForPlayer(state.board, 'cat', {
        tideRulesEnabled: state.config.tideRulesEnabled,
        moveQueue: state.moveQueue,
        blockedCell: state.blockedCell,
      });
      if (bestCell === -1) return { state, effects: [] };
      return {
        state: { ...state, hintCell: bestCell },
        effects: [{ type: 'SHOW_HINT', cell: bestCell }],
      };
    }

    case 'USE_LUCKY_SHELL_PEEK': {
      if (
        state.config.twoPlayerMode ||
        state.usedShellPeekThisRound ||
        state.phase !== 'playing' ||
        !isValidCellMove(state.board, action.rivalNextCell, state.blockedCell)
      ) {
        return { state, effects: [] };
      }
      return {
        state: {
          ...state,
          peekedRivalCell: action.rivalNextCell,
          usedShellPeekThisRound: true,
        },
        effects: [{ type: 'SHOW_SHELL_PEEK', cell: action.rivalNextCell }],
      };
    }
  }
}

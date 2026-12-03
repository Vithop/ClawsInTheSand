import {
  type BoardState,
  type Player,
  type WinningLine,
  checkGameResult,
  createEmptyBoard,
  isValidCellMove,
  resolveBufferedMove,
} from './ticTacToe';
import { type GameScoreStats, type SouvenirStats, type SouvenirType } from './souvenirs';

export type GameOutcome = 'playing' | 'cat_win' | 'dog_win' | 'tie';

export const RESTART_DEBOUNCE_MS = 250;
export const SOUVENIR_CLICK_DEBOUNCE_MS = 250;

export interface RoundState {
  roundId: number;
  board: BoardState;
  currentTurn: Player;
  gameOutcome: GameOutcome;
  winningLine: WinningLine | null;
  isMoveLocked: boolean;
  isDogThinking: boolean;
  isAnimatingMove: boolean;
  inputBuffer: number | null;
  hintCell: number | null;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  pendingSouvenirCollect: boolean;
  lastRoundRestartAt: number;
  lastSouvenirClickAt: number;
  scoreStats: GameScoreStats;
  souvenirStats: SouvenirStats;
}

export type RoundEffect =
  | { type: 'RESET_SCENE'; board: BoardState }
  | {
      type: 'PLAY_MOVE_ANIMATION';
      cellIndex: number;
      mover: Player;
      roundId: number;
      source: 'player' | 'ai';
    }
  | { type: 'TURN_CHANGED'; nextTurn: Player; twoPlayerMode: boolean }
  | { type: 'CONSUME_BUFFERED_MOVE'; cellIndex: number; roundId: number }
  | { type: 'PERSIST_SCORES'; scoreStats: GameScoreStats }
  | { type: 'PERSIST_SOUVENIRS'; souvenirStats: SouvenirStats }
  | {
      type: 'MATCH_ENDED';
      outcome: Exclude<GameOutcome, 'playing'>;
      winningLine: WinningLine | null;
      roundId: number;
    }
  | { type: 'SOUVENIR_DROPPED'; souvenir: SouvenirType; roundId: number }
  | { type: 'TRIGGER_SOUVENIR_EAT'; souvenir: SouvenirType; roundId: number }
  | { type: 'SOUVENIR_COLLECTED'; souvenir: SouvenirType; roundId: number };

export type RoundAction =
  | {
      type: 'START_NEW_ROUND';
      nowMs: number;
      firstMover: Player;
      twoPlayerMode: boolean;
      force?: boolean;
    }
  | { type: 'RETURN_HOME' }
  | { type: 'SELECT_CELL'; index: number; twoPlayerMode: boolean }
  | { type: 'BUFFER_CELL'; index: number }
  | { type: 'DOG_AI_THINK_START'; roundId: number }
  | { type: 'DOG_AI_MOVE_READY'; roundId: number; cellIndex: number }
  | { type: 'FINISH_MOVE_ANIMATION'; roundId: number; mover: Player; twoPlayerMode: boolean }
  | { type: 'SET_TWO_PLAYER_MODE'; twoPlayerMode: boolean }
  | { type: 'PRE_BUFFER_SOUVENIR_COLLECT' }
  | { type: 'TIDE_WASH_COMPLETE'; roundId: number }
  | {
      type: 'TRIGGER_SOUVENIR_EAT';
      roundId: number;
      nowMs: number;
      bypassDebounce?: boolean;
    }
  | { type: 'COLLECT_SOUVENIR'; roundId: number }
  | { type: 'REQUEST_HINT'; cellIndex: number; twoPlayerMode: boolean }
  | { type: 'RESET_SCORE' };

export interface RoundTransitionResult {
  state: RoundState;
  effects: RoundEffect[];
}

export function getSouvenirForOutcome(outcome: Exclude<GameOutcome, 'playing'>): SouvenirType {
  if (outcome === 'cat_win') return 'fish';
  if (outcome === 'tie') return 'kitten';
  return 'bone';
}

export function createInitialRoundState(options: {
  firstMover: Player;
  twoPlayerMode: boolean;
  inTitleScreen?: boolean;
  scoreStats: GameScoreStats;
  souvenirStats: SouvenirStats;
}): RoundState {
  const { firstMover, twoPlayerMode, inTitleScreen = false, scoreStats, souvenirStats } = options;
  return {
    roundId: 0,
    board: createEmptyBoard(),
    currentTurn: firstMover,
    gameOutcome: 'playing',
    winningLine: null,
    isMoveLocked: false,
    isDogThinking: !inTitleScreen && !twoPlayerMode && firstMover === 'dog',
    isAnimatingMove: false,
    inputBuffer: null,
    hintCell: null,
    souvenir: null,
    souvenirCollected: false,
    pendingSouvenirCollect: false,
    lastRoundRestartAt: 0,
    lastSouvenirClickAt: 0,
    scoreStats: { ...scoreStats },
    souvenirStats: { ...souvenirStats },
  };
}

function unchanged(state: RoundState): RoundTransitionResult {
  return { state, effects: [] };
}

function isAwaitingDogTurn(state: RoundState, roundId: number): boolean {
  return (
    roundId === state.roundId &&
    state.gameOutcome === 'playing' &&
    state.currentTurn === 'dog' &&
    !state.isAnimatingMove
  );
}

function handleFinishMove(
  state: RoundState,
  roundId: number,
  mover: Player,
  twoPlayerMode: boolean
): RoundTransitionResult {
  if (state.roundId !== roundId || !state.isAnimatingMove) return unchanged(state);

  const result = checkGameResult(state.board);
  if (result.winner !== null || result.isTie) {
    const outcome: Exclude<GameOutcome, 'playing'> =
      result.winner === 'cat' ? 'cat_win' : result.winner === 'dog' ? 'dog_win' : 'tie';
    const nextScores: GameScoreStats = {
      roundsPlayed: state.scoreStats.roundsPlayed + 1,
      catWins: outcome === 'cat_win' ? state.scoreStats.catWins + 1 : state.scoreStats.catWins,
      dogWins: outcome === 'dog_win' ? state.scoreStats.dogWins + 1 : state.scoreStats.dogWins,
      ties: outcome === 'tie' ? state.scoreStats.ties + 1 : state.scoreStats.ties,
      winStreak: outcome === 'cat_win' ? (state.scoreStats.winStreak || 0) + 1 : 0,
    };

    const nextState: RoundState = {
      ...state,
      isMoveLocked: true,
      isDogThinking: false,
      isAnimatingMove: false,
      inputBuffer: null,
      hintCell: null,
      gameOutcome: outcome,
      winningLine: result.winningLine,
      scoreStats: nextScores,
    };
    return {
      state: nextState,
      effects: [
        { type: 'PERSIST_SCORES', scoreStats: nextScores },
        { type: 'MATCH_ENDED', outcome, winningLine: result.winningLine, roundId },
      ],
    };
  }

  const nextTurn: Player = mover === 'cat' ? 'dog' : 'cat';
  const buffered = nextTurn === 'cat' ? resolveBufferedMove(state.inputBuffer, state.board) : null;
  const nextState: RoundState = {
    ...state,
    currentTurn: nextTurn,
    isMoveLocked: false,
    isAnimatingMove: false,
    isDogThinking: !twoPlayerMode && nextTurn === 'dog',
    inputBuffer: null,
  };

  const effects: RoundEffect[] = [{ type: 'TURN_CHANGED', nextTurn, twoPlayerMode }];
  if (buffered !== null) {
    effects.push({ type: 'CONSUME_BUFFERED_MOVE', cellIndex: buffered, roundId });
  }
  return { state: nextState, effects };
}

export function reduceRoundState(state: RoundState, action: RoundAction): RoundTransitionResult {
  switch (action.type) {
    case 'START_NEW_ROUND': {
      if (
        !action.force &&
        state.lastRoundRestartAt > 0 &&
        action.nowMs - state.lastRoundRestartAt < RESTART_DEBOUNCE_MS
      ) {
        return unchanged(state);
      }
      const empty = createEmptyBoard();
      const nextState: RoundState = {
        ...state,
        roundId: state.roundId + 1,
        board: empty,
        currentTurn: action.firstMover,
        gameOutcome: 'playing',
        winningLine: null,
        isMoveLocked: false,
        isDogThinking: !action.twoPlayerMode && action.firstMover === 'dog',
        isAnimatingMove: false,
        inputBuffer: null,
        hintCell: null,
        souvenir: null,
        souvenirCollected: false,
        pendingSouvenirCollect: false,
        lastRoundRestartAt: action.nowMs,
      };
      return { state: nextState, effects: [{ type: 'RESET_SCENE', board: empty }] };
    }

    case 'RETURN_HOME': {
      const empty = createEmptyBoard();
      return {
        state: {
          ...state,
          roundId: state.roundId + 1,
          board: empty,
          currentTurn: 'cat',
          gameOutcome: 'playing',
          winningLine: null,
          isMoveLocked: false,
          isDogThinking: false,
          isAnimatingMove: false,
          inputBuffer: null,
          hintCell: null,
          souvenir: null,
          souvenirCollected: false,
          pendingSouvenirCollect: false,
        },
        effects: [{ type: 'RESET_SCENE', board: empty }],
      };
    }

    case 'SELECT_CELL': {
      if (state.gameOutcome !== 'playing') return unchanged(state);
      if (state.isMoveLocked || state.isDogThinking || state.isAnimatingMove) {
        return unchanged(state);
      }
      if (!action.twoPlayerMode && state.currentTurn !== 'cat') return unchanged(state);
      if (!isValidCellMove(state.board, action.index)) return unchanged(state);

      const mover = state.currentTurn;
      const nextBoard = [...state.board];
      nextBoard[action.index] = mover;

      return {
        state: {
          ...state,
          board: nextBoard,
          isMoveLocked: true,
          isAnimatingMove: true,
          inputBuffer: null,
          hintCell: null,
        },
        effects: [
          {
            type: 'PLAY_MOVE_ANIMATION',
            cellIndex: action.index,
            mover,
            roundId: state.roundId,
            source: 'player',
          },
        ],
      };
    }

    case 'BUFFER_CELL': {
      if (state.gameOutcome !== 'playing') return unchanged(state);
      if (!isValidCellMove(state.board, action.index)) return unchanged(state);
      return {
        state: { ...state, inputBuffer: action.index },
        effects: [],
      };
    }

    case 'DOG_AI_THINK_START': {
      if (!isAwaitingDogTurn(state, action.roundId)) {
        return unchanged(state);
      }
      if (state.isDogThinking) return unchanged(state);
      return { state: { ...state, isDogThinking: true }, effects: [] };
    }

    case 'DOG_AI_MOVE_READY': {
      if (!isAwaitingDogTurn(state, action.roundId)) {
        return unchanged(state);
      }
      if (!isValidCellMove(state.board, action.cellIndex)) {
        return { state: { ...state, isDogThinking: false }, effects: [] };
      }

      const nextBoard = [...state.board];
      nextBoard[action.cellIndex] = 'dog';
      return {
        state: {
          ...state,
          board: nextBoard,
          isMoveLocked: true,
          isDogThinking: false,
          isAnimatingMove: true,
        },
        effects: [
          {
            type: 'PLAY_MOVE_ANIMATION',
            cellIndex: action.cellIndex,
            mover: 'dog',
            roundId: state.roundId,
            source: 'ai',
          },
        ],
      };
    }

    case 'FINISH_MOVE_ANIMATION':
      return handleFinishMove(state, action.roundId, action.mover, action.twoPlayerMode);

    case 'SET_TWO_PLAYER_MODE': {
      if (state.gameOutcome !== 'playing' || state.isAnimatingMove) return unchanged(state);
      const shouldThink = !action.twoPlayerMode && state.currentTurn === 'dog';
      if (shouldThink === state.isDogThinking) return unchanged(state);
      return { state: { ...state, isDogThinking: shouldThink }, effects: [] };
    }

    case 'PRE_BUFFER_SOUVENIR_COLLECT': {
      if (state.gameOutcome === 'playing' || state.souvenir !== null) return unchanged(state);
      if (state.pendingSouvenirCollect) return unchanged(state);
      return { state: { ...state, pendingSouvenirCollect: true }, effects: [] };
    }

    case 'TIDE_WASH_COMPLETE': {
      if (
        action.roundId !== state.roundId ||
        state.gameOutcome === 'playing' ||
        state.souvenir !== null
      ) {
        return unchanged(state);
      }
      const dropped = getSouvenirForOutcome(state.gameOutcome);
      const shouldEatNow = state.pendingSouvenirCollect;
      const nextState: RoundState = {
        ...state,
        souvenir: dropped,
        pendingSouvenirCollect: false,
      };
      const effects: RoundEffect[] = [
        { type: 'SOUVENIR_DROPPED', souvenir: dropped, roundId: state.roundId },
      ];
      if (shouldEatNow) {
        effects.push({ type: 'TRIGGER_SOUVENIR_EAT', souvenir: dropped, roundId: state.roundId });
      }
      return { state: nextState, effects };
    }

    case 'TRIGGER_SOUVENIR_EAT': {
      if (action.roundId !== state.roundId || state.souvenir === null || state.souvenirCollected) {
        return unchanged(state);
      }
      if (
        !action.bypassDebounce &&
        state.lastSouvenirClickAt > 0 &&
        action.nowMs - state.lastSouvenirClickAt < SOUVENIR_CLICK_DEBOUNCE_MS
      ) {
        return unchanged(state);
      }
      const nextState = action.bypassDebounce
        ? state
        : { ...state, lastSouvenirClickAt: action.nowMs };
      return {
        state: nextState,
        effects: [
          { type: 'TRIGGER_SOUVENIR_EAT', souvenir: state.souvenir, roundId: state.roundId },
        ],
      };
    }

    case 'COLLECT_SOUVENIR': {
      if (action.roundId !== state.roundId || state.souvenir === null || state.souvenirCollected) {
        return unchanged(state);
      }
      const type = state.souvenir;
      const nextSouvenirs: SouvenirStats = {
        fish: type === 'fish' ? state.souvenirStats.fish + 1 : state.souvenirStats.fish,
        kittens: type === 'kitten' ? state.souvenirStats.kittens + 1 : state.souvenirStats.kittens,
        bones: type === 'bone' ? state.souvenirStats.bones + 1 : state.souvenirStats.bones,
        total: state.souvenirStats.total + 1,
      };
      return {
        state: {
          ...state,
          souvenirCollected: true,
          souvenirStats: nextSouvenirs,
        },
        effects: [
          { type: 'PERSIST_SOUVENIRS', souvenirStats: nextSouvenirs },
          { type: 'SOUVENIR_COLLECTED', souvenir: type, roundId: state.roundId },
        ],
      };
    }

    case 'REQUEST_HINT': {
      if (
        action.twoPlayerMode ||
        state.gameOutcome !== 'playing' ||
        state.currentTurn !== 'cat' ||
        state.isDogThinking ||
        state.isAnimatingMove ||
        !isValidCellMove(state.board, action.cellIndex)
      ) {
        return unchanged(state);
      }
      return { state: { ...state, hintCell: action.cellIndex }, effects: [] };
    }

    case 'RESET_SCORE': {
      const fresh: GameScoreStats = {
        catWins: 0,
        dogWins: 0,
        ties: 0,
        roundsPlayed: 0,
        winStreak: 0,
      };
      return {
        state: { ...state, scoreStats: fresh },
        effects: [{ type: 'PERSIST_SCORES', scoreStats: fresh }],
      };
    }
  }
}

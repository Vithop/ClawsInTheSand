import {
  createDefaultGameStats,
  type GameStats,
  type ResolvedSouvenir,
  type RoundOutcome,
} from './souvenirs';
import {
  createEmptyBoard,
  createEmptyMoveQueue,
  type BoardState,
  type Difficulty,
  type GameStatus,
  type MoveQueue,
  type Player,
  type RivalId,
} from './ticTacToe';

export type RoundPhase =
  | 'home'
  | 'playing'
  | 'animating_move'
  | 'tide_washing'
  | 'souvenir_waiting'
  | 'souvenir_eating'
  | 'round_complete';

export interface RoundConfig {
  difficulty: Difficulty;
  firstMover: Player;
  turboMode: boolean;
  twoPlayerMode: boolean;
  rival: RivalId;
  tideRulesEnabled: boolean;
  crabHazardEnabled: boolean;
}

export interface RoundState {
  roundId: number;
  phase: RoundPhase;
  board: BoardState;
  currentTurn: Player;
  gameStatus: GameStatus;
  winningLine: readonly [number, number, number] | null;
  isMoveLocked: boolean;
  isDogThinking: boolean;
  isAnimatingMove: boolean;
  bufferedCell: number | null;
  preBufferedSouvenirCollect: boolean;
  activeSouvenir: ResolvedSouvenir | null;
  hintCell: number | null;
  peekedRivalCell: number | null;
  usedShellPeekThisRound: boolean;
  moveQueue: MoveQueue;
  blockedCell: number | null;
  lastRestartAtMs: number;
  lastSouvenirClickAtMs: number;
  scoreStats: GameStats;
  config: RoundConfig;
}

export type RoundAction =
  | { type: 'START_NEW_ROUND'; nowMs: number; config?: Partial<RoundConfig>; force?: boolean }
  | { type: 'RETURN_HOME' }
  | { type: 'SYNC_CONFIG'; config: Partial<RoundConfig> }
  | { type: 'SELECT_CELL'; index: number; nowMs?: number }
  | { type: 'BUFFER_CELL'; index: number }
  | { type: 'CONSUME_BUFFERED_MOVE' }
  | { type: 'DOG_AI_THINK_START'; roundId: number }
  | { type: 'DOG_AI_MOVE_READY'; roundId: number; index: number }
  | { type: 'FINISH_MOVE_ANIMATION'; roundId: number; rng?: () => number }
  | { type: 'PRE_BUFFER_SOUVENIR_COLLECT' }
  | { type: 'TIDE_WASH_COMPLETE'; roundId: number }
  | { type: 'TRIGGER_SOUVENIR_EAT'; roundId: number; nowMs?: number; auto?: boolean }
  | { type: 'COLLECT_SOUVENIR'; roundId: number }
  | { type: 'REQUEST_HINT' }
  | { type: 'USE_LUCKY_SHELL_PEEK'; rivalNextCell: number };

export type RoundEffect =
  | { type: 'RESET_BOARD_3D'; roundId: number }
  | { type: 'ANIMATE_MOVE'; roundId: number; player: Player; index: number }
  | { type: 'EVICT_TIDE_MARK'; roundId: number; index: number; player: Player }
  | { type: 'SCHEDULE_DOG_AI'; roundId: number; delayMs: number }
  | {
      type: 'CARVE_WIN_LINE_AND_TIDE_WASH';
      roundId: number;
      outcome: RoundOutcome;
      winningLine: readonly [number, number, number] | null;
      delayMs: number;
    }
  | {
      type: 'SPAWN_SOUVENIR';
      roundId: number;
      souvenir: ResolvedSouvenir;
      autoEatDelayMs: number;
    }
  | { type: 'ANIMATE_SOUVENIR_EAT'; roundId: number; souvenir: ResolvedSouvenir }
  | { type: 'PERSIST_ROUND_OUTCOME'; outcome: RoundOutcome; souvenir: ResolvedSouvenir }
  | { type: 'SHOW_HINT'; cell: number }
  | { type: 'SHOW_SHELL_PEEK'; cell: number }
  | { type: 'UPDATE_CRAB_HAZARD'; cell: number | null };

export interface RoundTransition {
  state: RoundState;
  effects: RoundEffect[];
}

export const ACTION_DEBOUNCE_MS = 250;

export function createDefaultRoundConfig(overrides?: Partial<RoundConfig>): RoundConfig {
  return {
    difficulty: 'medium',
    firstMover: 'cat',
    turboMode: false,
    twoPlayerMode: false,
    rival: 'buster',
    tideRulesEnabled: false,
    crabHazardEnabled: false,
    ...overrides,
  };
}

export function createInitialRoundState(
  configOverrides?: Partial<RoundConfig>,
  initialStats?: GameStats,
): RoundState {
  const config = createDefaultRoundConfig(configOverrides);
  return {
    roundId: 0,
    phase: 'home',
    board: createEmptyBoard(),
    currentTurn: config.firstMover,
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
    usedShellPeekThisRound: false,
    moveQueue: createEmptyMoveQueue(),
    blockedCell: null,
    lastRestartAtMs: -ACTION_DEBOUNCE_MS,
    lastSouvenirClickAtMs: -ACTION_DEBOUNCE_MS,
    scoreStats: initialStats ?? createDefaultGameStats(),
    config,
  };
}

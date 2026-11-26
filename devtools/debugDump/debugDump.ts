import { type RoundState, type GameOutcome } from '../../src/game/roundStateMachine';
import {
  type GameScoreStats,
  type SouvenirStats,
  type SouvenirType,
} from '../../src/game/souvenirs';
import { type TimeOfDay } from '../../src/threeJSAssets/environment/beachEnvironment';
import { type BeachSceneDebugState, type CameraMode } from '../../src/game/scene/beachScene3D';
import { type SceneTelemetrySnapshot } from '../../src/game/scene/sceneTelemetry';
import {
  type BoardState,
  type Difficulty,
  type Player,
  type WinningLine,
} from '../../src/game/ticTacToe';
import { LATEST_VERSION_LABEL } from '../../src/game/versionHistory';

const MAX_CONSOLE_ENTRIES = 60;
const MAX_ARG_CHARS = 500;

export interface DebugConsoleEntry {
  id: number;
  timestamp: string;
  level: 'error' | 'warn' | 'pageerror' | 'unhandledrejection';
  message: string;
}

export interface StorageEntrySnapshot {
  raw: string;
  bytes: number;
  parsed?: unknown;
  parseError?: string;
}

export interface StorageSnapshot {
  available: boolean;
  keyCount: number;
  keys: string[];
  entries: Record<string, StorageEntrySnapshot>;
  accessError?: string;
}

export interface PlaytestSettingsSnapshot {
  difficulty: Difficulty;
  timeOfDay: TimeOfDay;
  isMuted: boolean;
  firstMover: Player;
  reducedMotion: boolean;
  turboMode: boolean;
  twoPlayerMode: boolean;
  cameraMode: CameraMode;
  showKeyHints: boolean;
}

export interface PlaytestUiSnapshot {
  inTitleScreen: boolean;
  isAnimalEditorOpen: boolean;
  photoMode: boolean;
  showInfoBanner: boolean;
  isBagModalOpen: boolean;
  isImprovementsOpen: boolean;
  isPauseMenuOpen?: boolean;
  isSettingsOpen?: boolean;
  isControlsOpen?: boolean;
  bannerNotice: string;
  bondCount: number;
  recentlyPetted: 'cat' | 'dog' | null;
}

export interface PlaytestDumpScreenshotMeta {
  captured: boolean;
  method: string;
  width: number;
  height: number;
  warning?: string;
}

export interface PlaytestDumpPayload {
  schemaVersion: '1.0.0';
  dumpId: string;
  capturedAt: string;
  appVersion: string;
  playtesterNote: string;
  view: {
    activeScreen: 'animal_editor' | 'title_screen' | 'gameplay';
    url: string;
    viewport: {
      width: number;
      height: number;
      devicePixelRatio: number;
    };
    userAgent: string;
    ui: PlaytestUiSnapshot;
  };
  gameplay: {
    roundId: number;
    board: BoardState;
    boardAscii: string;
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
    scoreStats: GameScoreStats;
    souvenirStats: SouvenirStats;
  };
  settings: PlaytestSettingsSnapshot;
  scene3d: BeachSceneDebugState | null;
  telemetry: SceneTelemetrySnapshot | null;
  storage: {
    localStorage: StorageSnapshot;
    sessionStorage: StorageSnapshot;
  };
  console: {
    entries: DebugConsoleEntry[];
    errorCount: number;
    warnCount: number;
  };
  screenshot: PlaytestDumpScreenshotMeta;
}

export interface PlaytestDumpInput {
  roundState: RoundState;
  settings: PlaytestSettingsSnapshot;
  ui: PlaytestUiSnapshot;
  scene3d: BeachSceneDebugState | null;
  telemetry: SceneTelemetrySnapshot | null;
  screenshotMeta?: PlaytestDumpScreenshotMeta;
  playtesterNote?: string;
}

export interface PlaytestUploadSuccess {
  ok: true;
  dumpId: string;
  savedAt: string;
  captureSequence?: number;
  sendSequence?: number;
  sentForThisDump?: boolean;
  sendRequestedAt?: string | null;
  jsonPath: string;
  pngPath: string | null;
  latestJsonPath: string;
  latestPngPath: string | null;
  bytesWritten: {
    json: number;
    png: number;
  };
}

export interface PlaytestUploadFailure {
  ok: false;
  error: string;
}

export type PlaytestUploadResponse = PlaytestUploadSuccess | PlaytestUploadFailure;

const consoleEntries: DebugConsoleEntry[] = [];
let nextLogId = 1;
let trackerInstalled = false;

function formatLogArg(arg: unknown): string {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}`;
  }
  if (typeof arg === 'string') {
    return arg.slice(0, MAX_ARG_CHARS);
  }
  try {
    const serialized = JSON.stringify(arg);
    return (serialized ?? String(arg)).slice(0, MAX_ARG_CHARS);
  } catch {
    return String(arg).slice(0, MAX_ARG_CHARS);
  }
}

function pushLogEntry(level: DebugConsoleEntry['level'], args: unknown[]): void {
  const message = args.map(formatLogArg).join(' ').slice(0, 1200);
  consoleEntries.push({
    id: nextLogId++,
    timestamp: new Date().toISOString(),
    level,
    message,
  });
  if (consoleEntries.length > MAX_CONSOLE_ENTRIES) {
    consoleEntries.splice(0, consoleEntries.length - MAX_CONSOLE_ENTRIES);
  }
}

/**
 * Installs an idempotent listener capturing recent warnings, errors,
 * uncaught page exceptions, and unhandled rejections into a bounded ring buffer.
 */
export function installDebugConsoleTracker(): void {
  if (trackerInstalled || typeof window === 'undefined') return;
  trackerInstalled = true;

  const originalError = console.error.bind(console);
  const originalWarn = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    pushLogEntry('error', args);
    originalError(...args);
  };

  console.warn = (...args: unknown[]) => {
    pushLogEntry('warn', args);
    originalWarn(...args);
  };

  window.addEventListener('error', (event) => {
    const location = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : '';
    pushLogEntry('pageerror', [`${event.message || 'Uncaught error'}${location}`]);
  });

  window.addEventListener('unhandledrejection', (event) => {
    pushLogEntry('unhandledrejection', [event.reason ?? 'Unhandled promise rejection']);
  });
}

export function getRecentDebugLogs(): DebugConsoleEntry[] {
  return [...consoleEntries];
}

export function clearDebugLogsForTests(): void {
  consoleEntries.length = 0;
  nextLogId = 1;
}

function tryParseJsonValue(raw: string): { parsed?: unknown; parseError?: string } {
  const trimmed = raw.trim();
  const looksStructured =
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed === 'true' ||
    trimmed === 'false' ||
    trimmed === 'null' ||
    /^-?\d+(\.\d+)?$/.test(trimmed);

  if (!looksStructured) {
    return {};
  }

  try {
    return { parsed: JSON.parse(trimmed) };
  } catch (err) {
    return { parseError: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

/**
 * Reads all keys and parsed JSON structures from a Web Storage instance without throwing.
 */
export function readBrowserStorageSnapshot(storage?: Storage | null): StorageSnapshot {
  if (!storage) {
    return {
      available: false,
      keyCount: 0,
      keys: [],
      entries: {},
    };
  }

  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) keys.push(key);
    }
    keys.sort();

    const entries: Record<string, StorageEntrySnapshot> = {};
    for (const key of keys) {
      const raw = storage.getItem(key) ?? '';
      const parsedResult = tryParseJsonValue(raw);
      entries[key] = {
        raw,
        bytes: raw.length,
        ...parsedResult,
      };
    }

    return {
      available: true,
      keyCount: keys.length,
      keys,
      entries,
    };
  } catch (err) {
    return {
      available: false,
      keyCount: 0,
      keys: [],
      entries: {},
      accessError: err instanceof Error ? err.message : 'Storage access blocked',
    };
  }
}

export function formatBoardAscii(board: BoardState): string {
  const rows: string[] = [];
  for (let row = 0; row < 3; row += 1) {
    const start = row * 3;
    const cells = [0, 1, 2].map((offset) => {
      const idx = start + offset;
      const val = board[idx];
      if (val === 'cat') return '[CAT]';
      if (val === 'dog') return '[DOG]';
      return `[ ${idx + 1} ]`;
    });
    rows.push(`Row ${row + 1}: ${cells.join(' ')}`);
  }
  return rows.join('\n');
}

function createDumpId(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const nonce = Math.random().toString(36).slice(2, 6);
  return `${stamp}_${nonce}`;
}

function getSafeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window[kind];
  } catch {
    return null;
  }
}

/**
 * Collects the complete playtest snapshot across React round state, settings,
 * 3D scene/telemetry, browser storage, and captured console diagnostics.
 */
export function collectPlaytestDump(input: PlaytestDumpInput): PlaytestDumpPayload {
  const logs = getRecentDebugLogs();
  const errorCount = logs.filter((l) => l.level !== 'warn').length;
  const warnCount = logs.filter((l) => l.level === 'warn').length;
  const activeScreen = input.ui.isAnimalEditorOpen
    ? 'animal_editor'
    : input.ui.inTitleScreen
      ? 'title_screen'
      : 'gameplay';

  const fallbackTelemetry =
    input.telemetry ??
    (typeof window !== 'undefined' ? (window.__CLAWS_TELEMETRY__?.getSnapshot() ?? null) : null);

  return {
    schemaVersion: '1.0.0',
    dumpId: createDumpId(),
    capturedAt: new Date().toISOString(),
    appVersion: LATEST_VERSION_LABEL,
    playtesterNote: (input.playtesterNote ?? '').trim(),
    view: {
      activeScreen,
      url: typeof window !== 'undefined' ? window.location.href : '',
      viewport: {
        width: typeof window !== 'undefined' ? window.innerWidth : 0,
        height: typeof window !== 'undefined' ? window.innerHeight : 0,
        devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
      },
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      ui: { ...input.ui },
    },
    gameplay: {
      roundId: input.roundState.roundId,
      board: [...input.roundState.board],
      boardAscii: formatBoardAscii(input.roundState.board),
      currentTurn: input.roundState.currentTurn,
      gameOutcome: input.roundState.gameOutcome,
      winningLine: input.roundState.winningLine ? [...input.roundState.winningLine] : null,
      isMoveLocked: input.roundState.isMoveLocked,
      isDogThinking: input.roundState.isDogThinking,
      isAnimatingMove: input.roundState.isAnimatingMove,
      inputBuffer: input.roundState.inputBuffer,
      hintCell: input.roundState.hintCell,
      souvenir: input.roundState.souvenir,
      souvenirCollected: input.roundState.souvenirCollected,
      pendingSouvenirCollect: input.roundState.pendingSouvenirCollect,
      scoreStats: { ...input.roundState.scoreStats },
      souvenirStats: { ...input.roundState.souvenirStats },
    },
    settings: { ...input.settings },
    scene3d: input.scene3d,
    telemetry: fallbackTelemetry,
    storage: {
      localStorage: readBrowserStorageSnapshot(getSafeStorage('localStorage')),
      sessionStorage: readBrowserStorageSnapshot(getSafeStorage('sessionStorage')),
    },
    console: {
      entries: logs,
      errorCount,
      warnCount,
    },
    screenshot: input.screenshotMeta ?? {
      captured: false,
      method: 'unavailable',
      width: 0,
      height: 0,
    },
  };
}

/**
 * Sends the collected dump + PNG screenshot to the Vite dev endpoint (`/__debug/dump`)
 * so Antigravity can immediately inspect `playtest-dumps/latest.json` and `.png`.
 */
export async function sendPlaytestDumpToServer(
  dump: PlaytestDumpPayload,
  screenshotDataUrl: string | null,
  sendRequested = false
): Promise<PlaytestUploadResponse> {
  try {
    const response = await fetch('/__debug/dump', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        dump,
        screenshotDataUrl,
        sendRequested,
      }),
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as { error?: string };
        if (errJson?.error) detail = errJson.error;
      } catch {
        // Ignore parse failures on non-JSON error responses
      }
      return { ok: false, error: `Dev server rejected dump (${detail})` };
    }

    return (await response.json()) as PlaytestUploadSuccess;
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `${err.message} (dev dump endpoint is active under npm run dev)`
          : 'Could not reach /__debug/dump',
    };
  }
}

/**
 * Formats a concise message for the user to paste to Antigravity when reporting a bug.
 */
export function formatDumpShareMessage(
  dump: PlaytestDumpPayload,
  uploadResult?: PlaytestUploadSuccess | null
): string {
  const lines: string[] = [
    `Playtest Debug Dump (${dump.dumpId})`,
    uploadResult
      ? `Saved files: ${uploadResult.latestJsonPath} & ${uploadResult.latestPngPath ?? '(no PNG)'} (archive: ${uploadResult.jsonPath})`
      : 'Saved files: downloaded locally (dev server upload unavailable)',
  ];

  if (dump.playtesterNote) {
    lines.push(`Note: ${dump.playtesterNote}`);
  }

  lines.push(
    `View: ${dump.view.activeScreen} | Camera: ${dump.settings.cameraMode} | Time: ${dump.settings.timeOfDay} | Difficulty: ${dump.settings.difficulty} | Outcome: ${dump.gameplay.gameOutcome} | Turn: ${dump.gameplay.currentTurn}`,
    `Round #${dump.gameplay.roundId} | Souvenir: ${dump.gameplay.souvenir ?? 'none'} (collected=${dump.gameplay.souvenirCollected}) | Animating=${dump.gameplay.isAnimatingMove} | DogThinking=${dump.gameplay.isDogThinking}`,
    `localStorage keys (${dump.storage.localStorage.keyCount}): ${dump.storage.localStorage.keys.join(', ') || 'none'} | Console errors=${dump.console.errorCount}, warns=${dump.console.warnCount}`,
    'Board:',
    dump.gameplay.boardAscii
  );

  return lines.join('\n');
}

export function triggerFileDownload(url: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

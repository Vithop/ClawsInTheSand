import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

export interface CompanionPersistedState {
  lastForwardedSendSeq: number;
  lastForwardedDumpId: string | null;
  updatedAt: string | null;
}

export interface ArchivedDumpSummary {
  dumpId: string;
  capturedAt: string;
  playtesterNote: string;
  activeScreen: string;
  gameOutcome: string;
  currentTurn: string;
  captureSequence: number | null;
  sendSequence: number | null;
  jsonPath: string;
  pngPath: string | null;
}

export interface LatestPlaytestSnapshot {
  hasDump: boolean;
  workspaceRoot: string;
  dumpsDir: string;
  dump: Record<string, unknown> | null;
  summaryText: string;
  captureSequence: number;
  sendSequence: number;
  sentForThisDump: boolean;
  sendRequestedAt: string | null;
  screenshotDataUrl: string | null;
  screenshotBase64: string | null;
  companionState: CompanionPersistedState;
  archives: ArchivedDumpSummary[];
  latestJsonAbsPath: string;
  latestPngAbsPath: string | null;
}

const COMPANION_STATE_FILE = '.companion-state.json';
const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;

export function findWorkspaceRoot(startDir: string): string {
  const cliWorkspaceArg = process.argv.find((arg) => arg.startsWith('--workspace-dir='));
  if (cliWorkspaceArg) {
    return path.resolve(cliWorkspaceArg.slice('--workspace-dir='.length));
  }

  let current = path.resolve(startDir);
  for (let depth = 0; depth < 8; depth += 1) {
    if (
      existsSync(path.join(current, 'vite.config.ts')) &&
      existsSync(path.join(current, 'package.json'))
    ) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return path.resolve(startDir, '../../..');
}

export function getDumpsDir(workspaceRoot: string): string {
  return path.resolve(workspaceRoot, 'playtest-dumps');
}

export async function readCompanionState(dumpsDir: string): Promise<CompanionPersistedState> {
  try {
    const raw = await fs.readFile(path.join(dumpsDir, COMPANION_STATE_FILE), 'utf8');
    const parsed = JSON.parse(raw) as Partial<CompanionPersistedState>;
    return {
      lastForwardedSendSeq:
        typeof parsed.lastForwardedSendSeq === 'number' ? parsed.lastForwardedSendSeq : 0,
      lastForwardedDumpId:
        typeof parsed.lastForwardedDumpId === 'string' ? parsed.lastForwardedDumpId : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return {
      lastForwardedSendSeq: 0,
      lastForwardedDumpId: null,
      updatedAt: null,
    };
  }
}

export async function writeCompanionState(
  dumpsDir: string,
  state: Omit<CompanionPersistedState, 'updatedAt'>
): Promise<CompanionPersistedState> {
  await fs.mkdir(dumpsDir, { recursive: true });
  const next: CompanionPersistedState = {
    lastForwardedSendSeq: Math.max(0, Math.floor(state.lastForwardedSendSeq)),
    lastForwardedDumpId: state.lastForwardedDumpId,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(
    path.join(dumpsDir, COMPANION_STATE_FILE),
    `${JSON.stringify(next, null, 2)}\n`,
    'utf8'
  );
  return next;
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNumber(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function formatCompactDumpSummary(dump: Record<string, unknown>): string {
  const dumpId = asString(dump.dumpId, 'unknown');
  const note = asString(dump.playtesterNote).trim();
  const view = asRecord(dump.view);
  const gameplay = asRecord(dump.gameplay);
  const settings = asRecord(dump.settings);
  const consoleObj = asRecord(dump.console);
  const storage = asRecord(asRecord(dump.storage).localStorage);

  const lines = [
    `Playtest Dump: ${dumpId}`,
    `Screen: ${asString(view.activeScreen, 'unknown')} | Camera: ${asString(settings.cameraMode, 'board')} | Outcome: ${asString(gameplay.gameOutcome, 'unknown')} | Turn: ${asString(gameplay.currentTurn, 'unknown')}`,
  ];
  if (note) {
    lines.push(`Note: ${note}`);
  }
  lines.push(
    `localStorage keys (${asNumber(storage.keyCount)}): ${(Array.isArray(storage.keys) ? storage.keys : []).join(', ') || 'none'} | Console errors: ${asNumber(consoleObj.errorCount)}, warns: ${asNumber(consoleObj.warnCount)}`,
    'Files: playtest-dumps/latest.json & playtest-dumps/latest.png'
  );
  const ascii = asString(gameplay.boardAscii);
  if (ascii) {
    lines.push('Board:', ascii);
  }
  return lines.join('\n');
}

export async function listArchivedDumps(
  dumpsDir: string,
  limit = 12
): Promise<ArchivedDumpSummary[]> {
  try {
    const entries = await fs.readdir(dumpsDir, { withFileTypes: true });
    const dumpFiles = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('-dump.json'))
      .map((entry) => entry.name)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, Math.max(1, limit));

    const results: ArchivedDumpSummary[] = [];
    for (const filename of dumpFiles) {
      try {
        const raw = await fs.readFile(path.join(dumpsDir, filename), 'utf8');
        const parsed = asRecord(JSON.parse(raw));
        const view = asRecord(parsed.view);
        const gameplay = asRecord(parsed.gameplay);
        const savedFiles = asRecord(parsed.savedFiles);
        results.push({
          dumpId: asString(parsed.dumpId, filename.replace(/-dump\.json$/, '')),
          capturedAt: asString(parsed.capturedAt),
          playtesterNote: asString(parsed.playtesterNote),
          activeScreen: asString(view.activeScreen, 'unknown'),
          gameOutcome: asString(gameplay.gameOutcome, 'unknown'),
          currentTurn: asString(gameplay.currentTurn, 'unknown'),
          captureSequence:
            typeof parsed.captureSequence === 'number' ? parsed.captureSequence : null,
          sendSequence: typeof parsed.sendSequence === 'number' ? parsed.sendSequence : null,
          jsonPath: asString(savedFiles.json, `playtest-dumps/${filename}`),
          pngPath: typeof savedFiles.png === 'string' ? savedFiles.png : null,
        });
      } catch {
        // Ignore partially written or invalid archive JSON files
      }
    }
    return results;
  } catch {
    return [];
  }
}

export async function readLatestPlaytestDump(
  workspaceRoot: string,
  options: {
    includeScreenshotDataUrl?: boolean;
    includeScreenshotBase64?: boolean;
    archiveLimit?: number;
  } = {}
): Promise<LatestPlaytestSnapshot> {
  const dumpsDir = getDumpsDir(workspaceRoot);
  const latestJsonPath = path.join(dumpsDir, 'latest.json');
  const latestPngPath = path.join(dumpsDir, 'latest.png');
  const companionState = await readCompanionState(dumpsDir);
  const archives = await listArchivedDumps(dumpsDir, options.archiveLimit ?? 10);

  let dump: Record<string, unknown> | null;
  try {
    const raw = await fs.readFile(latestJsonPath, 'utf8');
    dump = asRecord(JSON.parse(raw));
  } catch {
    dump = null;
  }

  let screenshotBase64: string | null = null;
  let pngExists = false;
  if (existsSync(latestPngPath)) {
    pngExists = true;
    if (options.includeScreenshotDataUrl || options.includeScreenshotBase64) {
      try {
        const buf = await fs.readFile(latestPngPath);
        if (buf.length > 0 && buf.length <= MAX_SCREENSHOT_BYTES) {
          screenshotBase64 = buf.toString('base64');
        }
      } catch {
        screenshotBase64 = null;
      }
    }
  }

  if (!dump) {
    return {
      hasDump: false,
      workspaceRoot,
      dumpsDir,
      dump: null,
      summaryText:
        'No playtest dump saved yet. Click the 🐞 button (or press Shift+D / F9) in http://localhost:3000 first.',
      captureSequence: 0,
      sendSequence: 0,
      sentForThisDump: false,
      sendRequestedAt: null,
      screenshotDataUrl: null,
      screenshotBase64: null,
      companionState,
      archives,
      latestJsonAbsPath: latestJsonPath,
      latestPngAbsPath: pngExists ? latestPngPath : null,
    };
  }

  return {
    hasDump: true,
    workspaceRoot,
    dumpsDir,
    dump,
    summaryText: formatCompactDumpSummary(dump),
    captureSequence: asNumber(dump.captureSequence, 0),
    sendSequence: asNumber(dump.sendSequence, 0),
    sentForThisDump: dump.sentForThisDump === true,
    sendRequestedAt: typeof dump.sendRequestedAt === 'string' ? dump.sendRequestedAt : null,
    screenshotDataUrl:
      options.includeScreenshotDataUrl && screenshotBase64
        ? `data:image/png;base64,${screenshotBase64}`
        : null,
    screenshotBase64: options.includeScreenshotBase64 ? screenshotBase64 : null,
    companionState,
    archives,
    latestJsonAbsPath: latestJsonPath,
    latestPngAbsPath: pngExists ? latestPngPath : null,
  };
}

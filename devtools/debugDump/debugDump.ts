export interface ConsoleLogEntry {
  level: 'error' | 'warn';
  message: string;
  timestampMs: number;
}

export interface DebugDumpPayload {
  schemaVersion: '1.0.0';
  capturedAtIso: string;
  url: string;
  viewport: { width: number; height: number; dpr: number };
  note: string;
  telemetry: unknown;
  checkpoints: unknown;
  localStorage: Record<string, unknown>;
  consoleErrors: ConsoleLogEntry[];
  screenshotDataUrl: string | null;
}

const CONSOLE_RING_MAX = 40;
const consoleRing: ConsoleLogEntry[] = [];
let consoleHooked = false;

export function installDevConsoleRingBuffer(): void {
  if (consoleHooked || typeof window === 'undefined') return;
  consoleHooked = true;

  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  const pushEntry = (level: 'error' | 'warn', args: unknown[]) => {
    const message = args
      .map((arg) => {
        if (typeof arg === 'string') return arg;
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      })
      .join(' ');
    consoleRing.push({ level, message, timestampMs: Date.now() });
    if (consoleRing.length > CONSOLE_RING_MAX) {
      consoleRing.shift();
    }
  };

  console.error = (...args: unknown[]) => {
    pushEntry('error', args);
    origError(...args);
  };
  console.warn = (...args: unknown[]) => {
    pushEntry('warn', args);
    origWarn(...args);
  };
}

export function collectLocalStorageSnapshot(): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const raw = window.localStorage.getItem(key);
      if (raw === null) continue;
      try {
        result[key] = JSON.parse(raw);
      } catch {
        result[key] = raw;
      }
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return result;
}

export function buildDebugDumpPayload(
  note: string,
  captureCanvasPng: () => string | null,
): DebugDumpPayload {
  const win = window as unknown as {
    __CLAWS_TELEMETRY__?: { getSnapshot: () => unknown };
    __CLAWS_CHECKPOINTS__?: unknown;
  };

  let screenshotDataUrl: string | null;
  try {
    screenshotDataUrl = captureCanvasPng();
  } catch {
    screenshotDataUrl = null;
  }

  return {
    schemaVersion: '1.0.0',
    capturedAtIso: new Date().toISOString(),
    url: window.location.href,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
    },
    note,
    telemetry: win.__CLAWS_TELEMETRY__?.getSnapshot() ?? null,
    checkpoints: win.__CLAWS_CHECKPOINTS__ ?? null,
    localStorage: collectLocalStorageSnapshot(),
    consoleErrors: [...consoleRing],
    screenshotDataUrl,
  };
}

export async function postDebugDump(
  payload: DebugDumpPayload,
): Promise<{ ok: boolean; jsonPath?: string; pngPath?: string | null; error?: string }> {
  const res = await fetch('/__debug/dump', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as {
    ok: boolean;
    jsonPath?: string;
    pngPath?: string | null;
    error?: string;
  };
}

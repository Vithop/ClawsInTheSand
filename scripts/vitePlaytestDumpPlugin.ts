import fs from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

const DUMP_ENDPOINT = '/__debug/dump';
const LATEST_ENDPOINT = '/__debug/dump/latest';
const DUMP_DIR_NAME = 'playtest-dumps';
const MAX_BODY_BYTES = 16 * 1024 * 1024;
const PNG_DATA_URL_RE = /^data:image\/png;base64,([A-Za-z0-9+/=\r\n]+)$/;

export interface PlaytestDumpSaveResult {
  ok: true;
  dumpId: string;
  savedAt: string;
  captureSequence: number;
  sendSequence: number;
  sentForThisDump: boolean;
  sendRequestedAt: string | null;
  jsonPath: string;
  pngPath: string | null;
  latestJsonPath: string;
  latestPngPath: string | null;
  bytesWritten: {
    json: number;
    png: number;
  };
}

interface IncomingDumpBody {
  dump?: Record<string, unknown>;
  screenshotDataUrl?: string | null;
  sendRequested?: boolean;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readRequestBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        reject(new Error(`Payload exceeds ${maxBytes} bytes limit`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function sanitizeDumpId(rawId: unknown): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  if (typeof rawId === 'string') {
    const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (cleaned.length >= 6) {
      return cleaned;
    }
  }
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${stamp}_${suffix}`;
}

function decodePngDataUrl(dataUrl: string | null | undefined): Buffer | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = PNG_DATA_URL_RE.exec(dataUrl.trim());
  if (!match) return null;
  const buffer = Buffer.from(match[1], 'base64');
  return buffer.length > 0 ? buffer : null;
}

async function readSequenceState(dumpDir: string): Promise<{
  captureSequence: number;
  sendSequence: number;
  sendRequestedAt: string | null;
}> {
  try {
    const raw = await fs.readFile(path.join(dumpDir, 'latest.json'), 'utf8');
    const parsed = JSON.parse(raw) as {
      captureSequence?: unknown;
      sendSequence?: unknown;
      sendRequestedAt?: unknown;
    };
    return {
      captureSequence:
        typeof parsed.captureSequence === 'number' && Number.isFinite(parsed.captureSequence)
          ? parsed.captureSequence
          : 0,
      sendSequence:
        typeof parsed.sendSequence === 'number' && Number.isFinite(parsed.sendSequence)
          ? parsed.sendSequence
          : 0,
      sendRequestedAt: typeof parsed.sendRequestedAt === 'string' ? parsed.sendRequestedAt : null,
    };
  } catch {
    return { captureSequence: 0, sendSequence: 0, sendRequestedAt: null };
  }
}

/**
 * Persists a playtest dump JSON payload and optional PNG screenshot under
 * `<rootDir>/playtest-dumps/` along with rolling `latest.json` / `latest.png` copies.
 */
export async function savePlaytestDumpToDisk(
  rootDir: string,
  payload: IncomingDumpBody
): Promise<PlaytestDumpSaveResult> {
  if (!payload.dump || typeof payload.dump !== 'object' || Array.isArray(payload.dump)) {
    throw new Error('Request payload must contain a "dump" object');
  }

  const dumpDir = path.resolve(rootDir, DUMP_DIR_NAME);
  await fs.mkdir(dumpDir, { recursive: true });

  const prevSeq = await readSequenceState(dumpDir);
  const savedAt = new Date().toISOString();
  const captureSequence = prevSeq.captureSequence + 1;
  const sendRequested = payload.sendRequested === true;
  const sendSequence = sendRequested ? prevSeq.sendSequence + 1 : prevSeq.sendSequence;
  const sendRequestedAt = sendRequested ? savedAt : prevSeq.sendRequestedAt;

  const dumpId = sanitizeDumpId(payload.dump.dumpId);
  const jsonRelPath = `${DUMP_DIR_NAME}/${dumpId}-dump.json`;
  const latestJsonRelPath = `${DUMP_DIR_NAME}/latest.json`;

  const pngBuffer = decodePngDataUrl(payload.screenshotDataUrl);
  const pngRelPath = pngBuffer ? `${DUMP_DIR_NAME}/${dumpId}-dump.png` : null;
  const latestPngRelPath = pngBuffer ? `${DUMP_DIR_NAME}/latest.png` : null;

  const enrichedDump = {
    ...payload.dump,
    dumpId,
    serverSavedAt: savedAt,
    captureSequence,
    sendSequence,
    sentForThisDump: sendRequested,
    sendRequestedAt,
    savedFiles: {
      json: jsonRelPath,
      png: pngRelPath,
      latestJson: latestJsonRelPath,
      latestPng: latestPngRelPath,
    },
  };

  const jsonContent = `${JSON.stringify(enrichedDump, null, 2)}\n`;
  await fs.writeFile(path.join(dumpDir, `${dumpId}-dump.json`), jsonContent, 'utf8');
  await fs.writeFile(path.join(dumpDir, 'latest.json'), jsonContent, 'utf8');

  let pngBytes = 0;
  if (pngBuffer) {
    await fs.writeFile(path.join(dumpDir, `${dumpId}-dump.png`), pngBuffer);
    await fs.writeFile(path.join(dumpDir, 'latest.png'), pngBuffer);
    pngBytes = pngBuffer.length;
  }

  return {
    ok: true,
    dumpId,
    savedAt,
    captureSequence,
    sendSequence,
    sentForThisDump: sendRequested,
    sendRequestedAt,
    jsonPath: jsonRelPath,
    pngPath: pngRelPath,
    latestJsonPath: latestJsonRelPath,
    latestPngPath: latestPngRelPath,
    bytesWritten: {
      json: Buffer.byteLength(jsonContent, 'utf8'),
      png: pngBytes,
    },
  };
}

function attachDumpMiddleware(server: ViteDevServer): void {
  const rootDir = server.config.root || process.cwd();

  server.middlewares.use(async (req, res, next) => {
    const pathname = (req.url ?? '').split('?')[0];

    if (pathname === LATEST_ENDPOINT && req.method === 'GET') {
      try {
        const latestPath = path.resolve(rootDir, DUMP_DIR_NAME, 'latest.json');
        const content = await fs.readFile(latestPath, 'utf8');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(content);
      } catch {
        sendJson(res, 404, { ok: false, error: 'No playtest dumps saved yet' });
      }
      return;
    }

    if (pathname === DUMP_ENDPOINT && req.method === 'POST') {
      try {
        const raw = await readRequestBody(req, MAX_BODY_BYTES);
        const parsed = JSON.parse(raw) as IncomingDumpBody;
        const result = await savePlaytestDumpToDisk(rootDir, parsed);
        sendJson(res, 200, result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save playtest dump';
        sendJson(res, 400, { ok: false, error: message });
      }
      return;
    }

    next();
  });
}

/**
 * Vite dev-only plugin exposing `/__debug/dump` so interactive browser playtests
 * can persist screenshots and full game/localStorage snapshots to `playtest-dumps/`.
 */
export function playtestDumpPlugin(): Plugin {
  return {
    name: 'claws-playtest-dump',
    apply: 'serve',
    configureServer(server) {
      attachDumpMiddleware(server);
    },
  };
}

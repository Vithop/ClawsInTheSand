import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

interface DumpPayload {
  schemaVersion?: string;
  screenshotDataUrl?: string | null;
  note?: string;
  [key: string]: unknown;
}

/**
 * Dev-only Vite plugin (`apply: 'serve'`) handling `POST /__debug/dump`
 * and writing synchronous PNG + schema 1.0.0 JSON dumps to `playtest-dumps/`.
 */
export function vitePlaytestDumpPlugin(): Plugin {
  return {
    name: 'claws-playtest-dump',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__debug/dump', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const payload = JSON.parse(raw) as DumpPayload;
            const outDir = path.resolve(process.cwd(), 'playtest-dumps');
            fs.mkdirSync(outDir, { recursive: true });

            const stamp = new Date().toISOString().replace(/[:.]/g, '-');
            let pngPath: string | null = null;
            if (
              typeof payload.screenshotDataUrl === 'string' &&
              payload.screenshotDataUrl.startsWith('data:image/png;base64,')
            ) {
              const base64 = payload.screenshotDataUrl.slice('data:image/png;base64,'.length);
              const buf = Buffer.from(base64, 'base64');
              fs.writeFileSync(path.join(outDir, 'latest.png'), buf);
              fs.writeFileSync(path.join(outDir, `dump-${stamp}.png`), buf);
              pngPath = 'playtest-dumps/latest.png';
            }

            const jsonCopy = { ...payload };
            delete jsonCopy.screenshotDataUrl;
            const jsonStr = JSON.stringify(jsonCopy, null, 2);
            fs.writeFileSync(path.join(outDir, 'latest.json'), jsonStr, 'utf8');
            fs.writeFileSync(path.join(outDir, `dump-${stamp}.json`), jsonStr, 'utf8');

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                jsonPath: 'playtest-dumps/latest.json',
                pngPath,
              }),
            );
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : 'Invalid dump payload',
              }),
            );
          }
        });
      });
    },
  };
}

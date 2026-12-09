import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium } from '@playwright/test';

interface EvalShotResult {
  name: string;
  sky: 'sunny' | 'sunset' | 'starlight';
  mode: 'title' | 'board' | 'firstPersonCat';
  file: string;
  overflowPx: number;
  drawCalls: number;
  triangles: number;
  consoleErrors: number;
}

interface EvalPackManifest {
  label: string;
  capturedAt: string;
  viewport: { width: number; height: number };
  totalConsoleErrors: number;
  shots: EvalShotResult[];
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url} within ${timeoutMs}ms`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const label = getArg(args, '--label') || `pack_${Date.now()}`;
  const outDir = path.resolve(
    process.cwd(),
    getArg(args, '--out') || path.join('evolution', 'packs', label)
  );
  const port = Number(getArg(args, '--port') || 4179);
  const baseUrl = `http://127.0.0.1:${port}`;

  fs.mkdirSync(outDir, { recursive: true });

  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1'], {
    cwd: process.cwd(),
    stdio: 'ignore',
    shell: true,
  });

  try {
    await waitForServer(`${baseUrl}/`);
    const browser = await chromium.launch({ headless: true });
    const shots: EvalShotResult[] = [];
    let totalConsoleErrors = 0;

    try {
      const captureShot = async (
        name: string,
        sky: 'sunny' | 'sunset' | 'starlight',
        mode: 'title' | 'board' | 'firstPersonCat' | 'fpGrandSandcastle' | 'fpScratch'
      ) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(String(e)));

        const url = mode === 'title' ? `${baseUrl}/` : `${baseUrl}/?autostart=1`;
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.evaluate((targetSky) => {
          window.localStorage.setItem(
            'beach_tictactoe_settings_v1',
            JSON.stringify({
              difficulty: 'medium',
              timeOfDay: targetSky,
              isMuted: true,
              showKeyHints: true,
              firstMover: 'cat',
              reducedMotion: false,
              turboMode: true,
              twoPlayerMode: false,
            })
          );
          window.localStorage.setItem(
            'claws_world_progress_v1',
            JSON.stringify({
              round1Completed: true,
              discoveredFreeRoam: true,
              runesCollected: ['sand'],
              runesSocketed: [],
              kittensFound: ['kitten_dunes'],
              isKingOfTheBeach: false,
              npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
            })
          );
        }, sky);

        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('canvas', { timeout: 15_000 });
        await page.waitForTimeout(700);

        if (mode === 'firstPersonCat' || mode === 'fpGrandSandcastle' || mode === 'fpScratch') {
          await page.keyboard.press('Escape');
          await page.waitForSelector('[data-testid="pause-explore-btn"]', { timeout: 8_000 });
          await page.click('[data-testid="pause-explore-btn"]');
          await page.waitForTimeout(750);
          if (mode === 'fpGrandSandcastle') {
            // Walk back (+Z) and strafe right (+X) without Shift to frame Grand Sandcastle gatehouse (12.2, 3.6)
            await page.keyboard.down('KeyS');
            await page.waitForTimeout(4500);
            await page.keyboard.up('KeyS');
            await page.keyboard.down('KeyD');
            await page.waitForTimeout(7800);
            await page.keyboard.up('KeyD');
            await page.waitForTimeout(400);
          } else if (mode === 'fpScratch') {
            await page.keyboard.down('KeyS');
            await page.waitForTimeout(600);
            await page.keyboard.up('KeyS');
            await page.mouse.move(640, 300);
            await page.mouse.down();
            await page.mouse.move(640, 390, { steps: 6 });
            await page.mouse.up();
            await page.waitForTimeout(150);
            await page.mouse.click(640, 360);
            await page.waitForTimeout(140);
          } else {
            await page.keyboard.down('KeyS');
            await page.waitForTimeout(900);
            await page.keyboard.up('KeyS');
            await page.waitForTimeout(350);
          }
        }

        const metrics = await page.evaluate(() => {
          const snap = (
            window as unknown as {
              __CLAWS_TELEMETRY__?: {
                getSnapshot: () => { render: { calls: number; triangles: number } };
              };
            }
          ).__CLAWS_TELEMETRY__?.getSnapshot();
          return {
            overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
            drawCalls: snap?.render?.calls ?? 0,
            triangles: snap?.render?.triangles ?? 0,
          };
        });

        const fileName = `${name}.png`;
        await page.screenshot({ path: path.join(outDir, fileName) });
        totalConsoleErrors += errors.length;
        shots.push({
          name,
          sky,
          mode: mode === 'fpGrandSandcastle' || mode === 'fpScratch' ? 'firstPersonCat' : mode,
          file: fileName,
          overflowPx: metrics.overflowPx,
          drawCalls: metrics.drawCalls,
          triangles: metrics.triangles,
          consoleErrors: errors.length,
        });
        await context.close();
      };

      await captureShot('board_sunny', 'sunny', 'board');
      await captureShot('board_sunset', 'sunset', 'board');
      await captureShot('board_starlight', 'starlight', 'board');
      await captureShot('fp_cove_sunny', 'sunny', 'firstPersonCat');
      await captureShot('fp_scratch_sunny', 'sunny', 'fpScratch');
      await captureShot('fp_scratch_starlight', 'starlight', 'fpScratch');
      await captureShot('fp_grand_sandcastle_starlight', 'starlight', 'fpGrandSandcastle');
      await captureShot('fp_grand_sandcastle_sunny', 'sunny', 'fpGrandSandcastle');
    } finally {
      await browser.close();
    }

    const manifest: EvalPackManifest = {
      label,
      capturedAt: new Date().toISOString(),
      viewport: { width: 1280, height: 720 },
      totalConsoleErrors,
      shots,
    };
    fs.writeFileSync(
      path.join(outDir, 'manifest.json'),
      `${JSON.stringify(manifest, null, 2)}\n`,
      'utf8'
    );
    console.log(JSON.stringify(manifest, null, 2));
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

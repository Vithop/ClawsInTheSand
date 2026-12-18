import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { preview } from 'vite';
import {
  closePreviewServer,
  pressInteract,
  readShotMetrics,
  seedPageStorage,
  walkTo,
} from './playthrough_nav.ts';

type SkyTime = 'sunny' | 'sunset' | 'starlight';
type CaptureMode =
  | 'title'
  | 'board'
  | 'firstPersonCat'
  | 'fpGrandSandcastle'
  | 'fpScratch'
  | 'npcDialogue'
  | 'mgShellShuffle'
  | 'mgConchMelody'
  | 'mgConnect4'
  | 'mgVolleyball';

interface EvalShotResult {
  name: string;
  sky: SkyTime;
  mode: 'title' | 'board' | 'firstPersonCat' | 'minigame';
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

async function enterFirstPerson(page: Parameters<typeof walkTo>[0]): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-testid="pause-explore-btn"]', { timeout: 8_000 });
  await page.click('[data-testid="pause-explore-btn"]');
  await page.waitForTimeout(750);
}

async function navigateForMode(
  page: Parameters<typeof walkTo>[0],
  mode: CaptureMode
): Promise<void> {
  if (mode === 'title' || mode === 'board') return;

  if (mode === 'fpGrandSandcastle') {
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(4500);
    await page.keyboard.up('KeyS');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(7800);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(400);
    return;
  }
  if (mode === 'fpScratch') {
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
    return;
  }
  if (mode === 'firstPersonCat') {
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyS');
    await page.waitForTimeout(350);
    return;
  }
  if (mode === 'npcDialogue') {
    await walkTo(page, 0, 1.8);
    const prompt = await walkTo(page, 5.0, 1.8, 'Pinchy');
    if (!prompt?.includes('Pinchy')) throw new Error(`Missed Pinchy: ${prompt}`);
    await pressInteract(page);
    await page.waitForSelector('[data-testid="npc-dialogue-modal"]', { timeout: 5_000 });
    await page.waitForTimeout(250);
    return;
  }
  if (mode === 'mgShellShuffle') {
    await walkTo(page, 0, 1.8);
    const prompt = await walkTo(page, 5.0, 1.8, 'Pinchy');
    if (!prompt?.includes('Pinchy')) throw new Error(`Missed Pinchy: ${prompt}`);
    await pressInteract(page);
    await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
    await page.click('[data-testid="npc-play-minigame-btn"]');
    await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
    await page.waitForTimeout(850);
    return;
  }
  if (mode === 'mgConnect4') {
    await walkTo(page, 5.0, 7.3);
    await walkTo(page, 15.75, 7.3);
    const prompt = await walkTo(page, 15.75, 4.4, 'Barnacle');
    if (!prompt?.includes('Barnacle')) throw new Error(`Missed Barnacle: ${prompt}`);
    await pressInteract(page);
    await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
    await page.click('[data-testid="npc-play-minigame-btn"]');
    await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
    await page.waitForTimeout(750);
    await page.keyboard.press('4');
    await page.waitForTimeout(650);
    return;
  }
  if (mode === 'mgVolleyball') {
    const prompt = await walkTo(page, -11.2, 1.06, 'Sammy & Pip');
    if (!prompt?.includes('Sammy')) throw new Error(`Missed Sammy & Pip: ${prompt}`);
    await pressInteract(page);
    await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
    await page.click('[data-testid="npc-play-minigame-btn"]');
    await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
    await page.waitForTimeout(1250);
    await page.keyboard.press('Space');
    await page.waitForTimeout(140);
    return;
  }
  if (mode === 'mgConchMelody') {
    await walkTo(page, -14.0, 7.6);
    const prompt = await walkTo(page, -13.5, 5.4, 'Captain Squawk');
    if (!prompt?.includes('Captain Squawk')) throw new Error(`Missed Captain Squawk: ${prompt}`);
    await pressInteract(page);
    await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
    await page.click('[data-testid="npc-play-minigame-btn"]');
    await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
    await page.waitForTimeout(1150);
  }
}

async function captureShot(
  browser: Browser,
  baseUrl: string,
  outDir: string,
  name: string,
  sky: SkyTime,
  mode: CaptureMode
): Promise<{ shot: EvalShotResult; errors: number }> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  const url = mode === 'title' ? `${baseUrl}/` : `${baseUrl}/?autostart=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await seedPageStorage(page, {
    timeOfDay: sky,
    twoPlayerMode: false,
    worldProgress: {
      round1Completed: true,
      discoveredFreeRoam: true,
      runesCollected: ['sand'],
      runesSocketed: [],
      kittensFound: ['kitten_dunes'],
      isKingOfTheBeach: false,
      npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
    },
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas', { timeout: 15_000 });
  await page.waitForTimeout(700);

  if (mode !== 'title' && mode !== 'board') {
    await enterFirstPerson(page);
  }
  await navigateForMode(page, mode);
  const metrics = await readShotMetrics(page);
  const fileName = `${name}.png`;
  await page.screenshot({ path: path.join(outDir, fileName) });
  await context.close();

  const reportedMode: EvalShotResult['mode'] =
    mode === 'mgShellShuffle' ||
    mode === 'mgConchMelody' ||
    mode === 'mgConnect4' ||
    mode === 'mgVolleyball'
      ? 'minigame'
      : mode === 'fpGrandSandcastle' || mode === 'fpScratch' || mode === 'npcDialogue'
        ? 'firstPersonCat'
        : mode;

  return {
    errors: errors.length,
    shot: {
      name,
      sky,
      mode: reportedMode,
      file: fileName,
      overflowPx: metrics.overflowPx,
      drawCalls: metrics.drawCalls,
      triangles: metrics.triangles,
      consoleErrors: errors.length,
    },
  };
}

async function captureMobileMinigameShots(
  browser: Browser,
  baseUrl: string,
  outDir: string
): Promise<{ shots: EvalShotResult[]; errors: number }> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(`${baseUrl}/?autostart=1`, { waitUntil: 'domcontentloaded' });
  await seedPageStorage(page, {
    timeOfDay: 'sunny',
    twoPlayerMode: false,
    worldProgress: {
      round1Completed: true,
      discoveredFreeRoam: true,
      runesCollected: ['sand'],
      runesSocketed: [],
      kittensFound: ['kitten_dunes'],
      isKingOfTheBeach: false,
      npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
    },
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas', { timeout: 15_000 });
  await page.waitForTimeout(700);
  await enterFirstPerson(page);

  const mobileShots: EvalShotResult[] = [];
  await page.waitForTimeout(350);
  const fpMobileMetrics = await readShotMetrics(page);
  await page.screenshot({ path: path.join(outDir, 'mobile_fp_390x844.png') });
  mobileShots.push({
    name: 'mobile_fp_390x844',
    sky: 'sunny',
    mode: 'firstPersonCat',
    file: 'mobile_fp_390x844.png',
    overflowPx: fpMobileMetrics.overflowPx,
    drawCalls: fpMobileMetrics.drawCalls,
    triangles: fpMobileMetrics.triangles,
    consoleErrors: errors.length,
  });

  const mobilePlan: Array<[string, CaptureMode, boolean]> = [
    ['mobile_volleyball_390x844', 'mgVolleyball', false],
    ['mobile_conch_390x844', 'mgConchMelody', false],
    ['mobile_connect4_390x844', 'mgConnect4', true],
  ];

  for (let i = 0; i < mobilePlan.length; i++) {
    const [shotName, mode, stepOffPierFirst] = mobilePlan[i];
    if (i > 0) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);
    }
    if (stepOffPierFirst) {
      await walkTo(page, -14.0, 7.6);
    }
    await navigateForMode(page, mode);
    const metrics = await readShotMetrics(page);
    await page.screenshot({ path: path.join(outDir, `${shotName}.png`) });
    mobileShots.push({
      name: shotName,
      sky: 'sunny',
      mode: 'minigame',
      file: `${shotName}.png`,
      overflowPx: metrics.overflowPx,
      drawCalls: metrics.drawCalls,
      triangles: metrics.triangles,
      consoleErrors: errors.length,
    });
  }

  await context.close();
  return { shots: mobileShots, errors: errors.length };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const label = getArg(args, '--label') || `pack_${Date.now()}`;
  const outDir = path.resolve(
    process.cwd(),
    getArg(args, '--out') || path.join('evolution', 'packs', label)
  );
  const port = Number(getArg(args, '--port') || 4179);
  fs.mkdirSync(outDir, { recursive: true });

  const server = await preview({
    root: process.cwd(),
    preview: { port, host: '127.0.0.1', strictPort: true },
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  const plan: Array<[string, SkyTime, CaptureMode]> = [
    ['board_sunny', 'sunny', 'board'],
    ['board_sunset', 'sunset', 'board'],
    ['board_starlight', 'starlight', 'board'],
    ['fp_cove_sunny', 'sunny', 'firstPersonCat'],
    ['fp_scratch_sunny', 'sunny', 'fpScratch'],
    ['fp_scratch_starlight', 'starlight', 'fpScratch'],
    ['fp_grand_sandcastle_starlight', 'starlight', 'fpGrandSandcastle'],
    ['fp_grand_sandcastle_sunny', 'sunny', 'fpGrandSandcastle'],
    ['npc_dialogue_sunny', 'sunny', 'npcDialogue'],
    ['mg_shell_shuffle_sunny', 'sunny', 'mgShellShuffle'],
    ['mg_conch_melody_sunny', 'sunny', 'mgConchMelody'],
    ['mg_connect4_sunny', 'sunny', 'mgConnect4'],
    ['mg_volleyball_sunny', 'sunny', 'mgVolleyball'],
  ];

  const shots: EvalShotResult[] = [];
  let totalConsoleErrors = 0;

  try {
    for (const [name, sky, mode] of plan) {
      const { shot, errors } = await captureShot(browser, baseUrl, outDir, name, sky, mode);
      totalConsoleErrors += errors;
      shots.push(shot);
    }
    const mobileRes = await captureMobileMinigameShots(browser, baseUrl, outDir);
    totalConsoleErrors += mobileRes.errors;
    shots.push(...mobileRes.shots);
  } finally {
    await browser.close();
    await closePreviewServer(server);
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
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

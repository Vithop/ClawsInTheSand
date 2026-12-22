import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import {
  closePreviewServer,
  pressInteract,
  readShotMetrics,
  seedPageStorage,
  walkTo,
} from './playthrough_nav.ts';

interface DeepPlaythroughReport {
  label: string;
  ranAt: string;
  passed: boolean;
  totalConsoleErrors: number;
  consoleErrors: string[];
  stationsVisited: string[];
  route1IntegrityVerified: boolean;
  route2TamperGuardTriggered: boolean;
  shots: Array<{ name: string; overflowPx: number; drawCalls: number }>;
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

async function captureStationShot(
  page: Page,
  outDir: string,
  name: string,
  shots: DeepPlaythroughReport['shots']
): Promise<void> {
  const { overflowPx, drawCalls } = await readShotMetrics(page);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  shots.push({ name, overflowPx, drawCalls });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const label = getArg(args, '--label') || `deep_${Date.now()}`;
  const port = Number(getArg(args, '--port') || 4187);
  const outDir = path.resolve(process.cwd(), 'evolution', 'packs', 'deep_playthrough', label);
  fs.mkdirSync(outDir, { recursive: true });

  const server = await preview({
    root: process.cwd(),
    preview: { port, host: '127.0.0.1', strictPort: true },
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  const consoleErrors: string[] = [];
  const stationsVisited: string[] = [];
  const shots: DeepPlaythroughReport['shots'] = [];
  const ledgerChecks = {
    route1IntegrityVerified: false,
    route2TamperGuardTriggered: false,
  };

  const openSeededPage = async (worldProgress?: Record<string, unknown>) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));

    await page.goto(`${baseUrl}/?autostart=1`, { waitUntil: 'domcontentloaded' });
    await seedPageStorage(page, {
      timeOfDay: 'sunny',
      twoPlayerMode: true,
      worldProgress: worldProgress ?? null,
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas', { timeout: 15_000 });
    await page.waitForTimeout(450);
    return { ctx, page };
  };

  try {
    // Route 1: Buster Board Win -> Stand Up & Explore -> Pinchy Shell Shuffle -> Barnacle Connect-4 -> Shrine
    {
      const { ctx, page } = await openSeededPage();
      for (const idx of [0, 3, 1, 4, 2]) {
        await page.waitForSelector(`[data-testid="cell-${idx}"]:not([disabled])`, {
          timeout: 15_000,
        });
        await page.keyboard.press(String(idx + 1));
        await page.waitForSelector(`[data-testid="cell-${idx}"][disabled]`, { timeout: 5_000 });
      }
      await page.waitForSelector('[data-testid="stand-explore-btn"]', { timeout: 15_000 });
      await page.click('[data-testid="stand-explore-btn"]');
      await page.waitForTimeout(550);
      stationsVisited.push('buster_board_win');
      console.log('[deep] 1/7 Buster win -> FP Cat');

      // Pinchy (5.08, 2.75) via z=1.8 clear of cove palm (3.4, 2.8)
      await walkTo(page, 0, 1.8);
      const pinchy = await walkTo(page, 5.0, 1.8, 'Pinchy');
      if (!pinchy?.includes('Pinchy')) throw new Error(`Missed Pinchy: ${pinchy}`);
      await pressInteract(page);
      await page.waitForSelector('[data-testid="npc-dialogue-modal"]', { timeout: 5_000 });
      await page.fill('[data-testid="npc-chat-input"]', 'Ready to shuffle!');
      await page.click('[data-testid="npc-chat-send"]');
      await page.waitForTimeout(200);
      await page.click('[data-testid="npc-play-minigame-btn"]');
      await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
      await page.waitForTimeout(750);
      await captureStationShot(page, outDir, 'deep_shell_shuffle', shots);
      stationsVisited.push('castle_shell_shuffle');
      console.log('[deep] 2/7 Shell Shuffle captured');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);

      // Barnacle (15.75, 4.25) south around palm (5.6, 3.6) & Grand Sandcastle (12.2, 3.5)
      // Rescue kitten_castle (14.2, 6.8) en route so PlaythroughCheckpointLedger verifies real FP rescue
      await walkTo(page, 5.0, 7.3);
      const kittenPrompt = await walkTo(page, 14.2, 7.3, 'Escaped Kitten');
      if (!kittenPrompt?.includes('Escaped Kitten')) {
        throw new Error(`Missed kitten_castle: ${kittenPrompt}`);
      }
      await pressInteract(page);
      await page.waitForTimeout(250);
      await walkTo(page, 15.75, 7.3);
      const barnacle = await walkTo(page, 15.75, 4.4, 'Barnacle');
      if (!barnacle?.includes('Barnacle')) throw new Error(`Missed Barnacle: ${barnacle}`);
      await pressInteract(page);
      await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
      await page.click('[data-testid="npc-play-minigame-btn"]');
      await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
      await page.waitForTimeout(750);
      await page.keyboard.press('4');
      await page.waitForTimeout(650);
      await captureStationShot(page, outDir, 'deep_connect4', shots);
      stationsVisited.push('deep_connect4');
      console.log('[deep] 3/7 Connect-4 captured');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);

      // Beach Shrine (15.0, 12.85)
      const shrine = await walkTo(page, 15.0, 12.4, 'Beach Shrine');
      if (!shrine?.includes('Beach Shrine')) throw new Error(`Missed Beach Shrine: ${shrine}`);
      await pressInteract(page);
      await page.waitForTimeout(300);
      await captureStationShot(page, outDir, 'deep_shrine', shots);
      stationsVisited.push('beach_shrine');
      ledgerChecks.route1IntegrityVerified = await page.evaluate(() => {
        const cp = (
          window as unknown as {
            __CLAWS_CHECKPOINTS__?: {
              tamperDetected: boolean;
              realmWins: Record<string, { verifiedInSession?: boolean; proofSource?: string }>;
              kittensRescuedAtMs: Record<string, number>;
            };
          }
        ).__CLAWS_CHECKPOINTS__;
        return Boolean(
          cp &&
          cp.tamperDetected === false &&
          cp.realmWins?.sand?.verifiedInSession === true &&
          cp.realmWins?.sand?.proofSource === 'buster_board' &&
          typeof cp.kittensRescuedAtMs?.kitten_castle === 'number'
        );
      });
      if (!ledgerChecks.route1IntegrityVerified) {
        throw new Error('PlaythroughCheckpointLedger failed genuine Route 1 integrity check');
      }
      console.log('[deep] 4/7 Beach Shrine captured (checkpoint ledger verified)');
      await ctx.close();
    }

    // Route 2: West Realms (Sammy & Pip Volleyball -> Captain Squawk Conch Melody -> Coronation)
    {
      const { ctx, page } = await openSeededPage({
        round1Completed: true,
        discoveredFreeRoam: true,
        runesCollected: ['sand', 'castle', 'surf', 'sky', 'deep'],
        runesSocketed: ['sand', 'castle', 'surf', 'sky', 'deep'],
        kittensFound: [
          'kitten_pier',
          'kitten_dunes',
          'kitten_castle',
          'kitten_tidepool',
          'kitten_surf',
        ],
        isKingOfTheBeach: true,
        npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
      });
      await page.keyboard.press('v');
      await page.waitForTimeout(550);

      const surf = await walkTo(page, -11.2, 1.06, 'Sammy & Pip');
      if (!surf?.includes('Sammy')) throw new Error(`Missed Sammy & Pip: ${surf}`);
      await pressInteract(page);
      await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
      await page.click('[data-testid="npc-play-minigame-btn"]');
      await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
      await page.waitForTimeout(1250);
      await page.keyboard.press('Space');
      await page.waitForTimeout(140);
      await captureStationShot(page, outDir, 'deep_volleyball', shots);
      stationsVisited.push('surf_volleyball');
      console.log('[deep] 5/7 Volleyball captured');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);

      // Driftwood Pier ramp (x=-14.0, z=7.6 -> 5.4) to Captain Squawk
      await walkTo(page, -14.0, 7.6);
      const squawk = await walkTo(page, -13.5, 5.4, 'Captain Squawk');
      if (!squawk?.includes('Captain Squawk')) throw new Error(`Missed Captain Squawk: ${squawk}`);
      await pressInteract(page);
      await page.waitForSelector('[data-testid="npc-play-minigame-btn"]', { timeout: 5_000 });
      await page.click('[data-testid="npc-play-minigame-btn"]');
      await page.waitForSelector('[data-testid="minigame-station-hud"]', { timeout: 5_000 });
      await page.waitForTimeout(1150);
      await captureStationShot(page, outDir, 'deep_conch_melody', shots);
      stationsVisited.push('sky_conch_melody');
      console.log('[deep] 6/7 Conch Melody captured');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);

      await page.click('[data-testid="open-coronation-btn"]', { timeout: 8_000 });
      await page.waitForSelector('[data-testid="coronation-victory-screen"]', { timeout: 5_000 });
      await page.waitForTimeout(200);
      await captureStationShot(page, outDir, 'deep_coronation', shots);
      stationsVisited.push('royal_coronation');
      ledgerChecks.route2TamperGuardTriggered = await page.evaluate(() => {
        const cp = (
          window as unknown as {
            __CLAWS_CHECKPOINTS__?: {
              tamperDetected: boolean;
              isVerifiedCompleteRun: boolean;
            };
          }
        ).__CLAWS_CHECKPOINTS__;
        return Boolean(cp && cp.tamperDetected === true && cp.isVerifiedCompleteRun === false);
      });
      if (!ledgerChecks.route2TamperGuardTriggered) {
        throw new Error('PlaythroughCheckpointLedger failed to flag seeded localStorage state');
      }
      console.log('[deep] 7/7 Coronation captured (anti-spoof guard verified)');
      await ctx.close();
    }
  } finally {
    await browser.close();
    await closePreviewServer(server);
  }

  const report: DeepPlaythroughReport = {
    label,
    ranAt: new Date().toISOString(),
    passed:
      consoleErrors.length === 0 &&
      stationsVisited.length === 7 &&
      ledgerChecks.route1IntegrityVerified &&
      ledgerChecks.route2TamperGuardTriggered,
    totalConsoleErrors: consoleErrors.length,
    consoleErrors,
    stationsVisited,
    route1IntegrityVerified: ledgerChecks.route1IntegrityVerified,
    route2TamperGuardTriggered: ledgerChecks.route2TamperGuardTriggered,
    shots,
  };
  fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

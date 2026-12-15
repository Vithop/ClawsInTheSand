import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  attachErrorCollector,
  enableGameModes,
  playDeterministicCatWinViaKeys,
  returnToBoardViaBuster,
} from './testUtils';

const FIVE_KITTENS_PROGRESS = JSON.stringify({
  round1Completed: true,
  discoveredFreeRoam: true,
  runesCollected: ['sand', 'castle', 'surf'],
  runesSocketed: [],
  kittensFound: ['kitten_pier', 'kitten_dunes', 'kitten_castle', 'kitten_tidepool', 'kitten_surf'],
  isKingOfTheBeach: false,
  npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
});

test.describe('WebGL Telemetry & Memory Leak Gates', () => {
  test('enforces Board & FP draw-call budgets, 0 geometry/texture leaks across rounds & FP cycles, and context loss recovery', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const errors = attachErrorCollector(page);

    await page.addInitScript((seed) => {
      if (!sessionStorage.getItem('__telemetry_seeded')) {
        localStorage.setItem('claws_world_progress_v1', seed);
        sessionStorage.setItem('__telemetry_seeded', '1');
      }
    }, FIVE_KITTENS_PROGRESS);

    const navStart = Date.now();
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 5,
      null,
      { timeout: 15_000 }
    );
    const timeToCanvasReadyMs = Date.now() - navStart;

    // 1. Measure idle board telemetry (~30 frames) & enforce <= 115 draw-call budget
    await page.evaluate(() => window.__CLAWS_TELEMETRY__?.resetSamples());
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().sampleCount ?? 0) >= 30,
      null,
      { timeout: 15_000 }
    );
    const boardTelemetry = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot());
    expect(boardTelemetry.render.calls).toBeLessThanOrEqual(115);

    // 2. Switch to First-Person Cat POV [V] with 5/5 kittens rescued -> verify lounging corner & <= 175 draw calls
    await page.keyboard.press('v');
    await page.evaluate(() => window.__CLAWS_TELEMETRY__?.resetSamples());
    await page.waitForFunction(
      () =>
        window.__CLAWS_TELEMETRY__?.getSnapshot().cameraMode === 'firstPersonCat' &&
        (window.__CLAWS_TELEMETRY__?.getSnapshot().sampleCount ?? 0) >= 25,
      null,
      { timeout: 15_000 }
    );
    await expect(page.getByTestId('lounging-kittens-corner')).toBeVisible();
    const fpTelemetry = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot());
    expect(fpTelemetry.render.calls).toBeLessThanOrEqual(175);

    // 3. Multi-cycle FP -> Crouch -> Jump/Land -> Pause -> Resume leak check (0 delta after warmup)
    const runFpCycle = async () => {
      await page.keyboard.press('KeyC');
      await page.keyboard.press('Space');
      await page.waitForTimeout(420);
      const beforePauseFrame = await page.evaluate(
        () => window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0
      );
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('pause-resume-btn')).toBeVisible({ timeout: 5_000 });
      await page.waitForFunction(
        (n) => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= n + 2,
        beforePauseFrame,
        { timeout: 5_000 }
      );
      const beforeResumeFrame = await page.evaluate(
        () => window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0
      );
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('pause-resume-btn')).toHaveCount(0);
      await page.waitForFunction(
        (n) => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= n + 2,
        beforeResumeFrame,
        { timeout: 5_000 }
      );
    };
    await runFpCycle(); // warmup upload
    const fpWarmMem = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot().memory);
    await runFpCycle();
    await runFpCycle();
    const fpFinalMem = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot().memory);
    expect(fpFinalMem.geometries - fpWarmMem.geometries).toBeLessThanOrEqual(0);
    expect(fpFinalMem.textures - fpWarmMem.textures).toBeLessThanOrEqual(0);

    // Return to Board View by talking to Buster
    await returnToBoardViaBuster(page);
    await page.waitForFunction(
      () => window.__CLAWS_TELEMETRY__?.getSnapshot().cameraMode === 'board',
      null,
      { timeout: 10_000 }
    );

    // 4. Enable Turbo + 2P mode and run 1 Tide-Wash/souvenir warmup round before 3 measured rounds
    await enableGameModes(page, { turbo: true, twoPlayer: true });
    let round1Memory = { geometries: 0, textures: 0 };
    let round3Memory = { geometries: 0, textures: 0 };

    for (let round = 0; round <= 3; round++) {
      await playDeterministicCatWinViaKeys(page);
      await expect(page.getByTestId('new-round-btn')).toBeVisible({ timeout: 25_000 });
      if (round === 0) {
        // Let winning celebration, Tide Wash waveMesh, and souvenir drop finish GPU upload cleanly.
        await page.waitForTimeout(1000);
      }
      await page.getByTestId('new-round-btn').click();
      await expect.poll(() => page.evaluate(() => document.body.dataset.state)).toBe('playing');
      await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });
      const postResetFrame = await page.evaluate(
        () => window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0
      );
      await page.waitForFunction(
        (n) => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= n + 2,
        postResetFrame,
        { timeout: 5_000 }
      );

      const mem = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot().memory);
      if (round === 1) round1Memory = mem;
      if (round === 3) round3Memory = mem;
    }

    const roundGeoDelta = round3Memory.geometries - round1Memory.geometries;
    const roundTexDelta = round3Memory.textures - round1Memory.textures;
    expect(roundGeoDelta).toBeLessThanOrEqual(0);
    expect(roundTexDelta).toBeLessThanOrEqual(0);

    // 5. Return to Title Screen -> Continue -> verify remount memory stays clean
    await page.getByTestId('seashell-esc-btn').click();
    await page.getByTestId('home-btn').click();
    await expect(page.getByTestId('sand-title-play')).toBeVisible();
    await page.getByTestId('sand-title-play').click();
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 5,
      null,
      { timeout: 15_000 }
    );
    const remountMemory = await page.evaluate(
      () => window.__CLAWS_TELEMETRY__!.getSnapshot().memory
    );
    const remountGeoDelta = remountMemory.geometries - round1Memory.geometries;
    const remountTexDelta = remountMemory.textures - round1Memory.textures;
    expect(remountGeoDelta).toBeLessThanOrEqual(0);
    expect(remountTexDelta).toBeLessThanOrEqual(0);

    // 6. Synthetic WebGL context loss triggers graceful recovery UI
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    await expect(page.getByRole('alert')).toContainText('3D Graphics Paused');

    fs.mkdirSync(path.resolve(process.cwd(), 'metrics'), { recursive: true });
    fs.writeFileSync(
      path.resolve(process.cwd(), 'metrics', '.tmp-webgl.json'),
      JSON.stringify(
        {
          timeToCanvasReadyMs,
          board: boardTelemetry,
          firstPersonCat: fpTelemetry,
          memoryCheck: {
            round1Memory,
            round3Memory,
            remountMemory,
            geometryLeakDelta: Math.max(
              roundGeoDelta,
              remountGeoDelta,
              fpFinalMem.geometries - fpWarmMem.geometries
            ),
            textureLeakDelta: Math.max(
              roundTexDelta,
              remountTexDelta,
              fpFinalMem.textures - fpWarmMem.textures
            ),
          },
        },
        null,
        2
      )
    );

    errors.assertNoErrors();
  });
});

import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachErrorCollector, enableGameModes, playDeterministicCatWinViaKeys } from './testUtils';

test.describe('WebGL Telemetry & Memory Leak Gates', () => {
  test('measures render performance, verifies zero geometry/texture leaks across 5 rounds, and handles context loss', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const errors = attachErrorCollector(page);

    const navStart = Date.now();
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 5,
      null,
      { timeout: 15_000 }
    );
    const timeToCanvasReadyMs = Date.now() - navStart;

    // Measure idle board telemetry (~30 frames)
    await page.evaluate(() => window.__CLAWS_TELEMETRY__?.resetSamples());
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().sampleCount ?? 0) >= 30,
      null,
      { timeout: 15_000 }
    );
    const boardTelemetry = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot());

    // Switch to First-Person Cat POV [V] and sample ~30 frames
    await page.getByTestId('toggle-fp-cat').click();
    await page.evaluate(() => window.__CLAWS_TELEMETRY__?.resetSamples());
    await page.waitForFunction(
      () =>
        window.__CLAWS_TELEMETRY__?.getSnapshot().cameraMode === 'firstPersonCat' &&
        (window.__CLAWS_TELEMETRY__?.getSnapshot().sampleCount ?? 0) >= 30,
      null,
      { timeout: 15_000 }
    );
    const fpTelemetry = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot());
    await page.getByTestId('toggle-fp-cat').click();

    // Enable Turbo + 2P mode for fast, deterministic 5-round leak verification
    await enableGameModes(page, { turbo: true, twoPlayer: true });

    let round1Memory = { geometries: 0, textures: 0 };
    let round5Memory = { geometries: 0, textures: 0 };

    for (let round = 1; round <= 5; round++) {
      await playDeterministicCatWinViaKeys(page);
      await expect(page.getByTestId('corner-hud-counter')).toContainText(`${round} Collected`, {
        timeout: 25_000,
      });
      await page.getByTestId('new-round-btn').click();
      await expect.poll(() => page.evaluate(() => document.body.dataset.state)).toBe('playing');
      await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });
      await page.waitForTimeout(150);

      const mem = await page.evaluate(() => window.__CLAWS_TELEMETRY__!.getSnapshot().memory);
      if (round === 1) round1Memory = mem;
      if (round === 5) round5Memory = mem;
    }

    const round5GeoDelta = round5Memory.geometries - round1Memory.geometries;
    const round5TexDelta = round5Memory.textures - round1Memory.textures;
    expect(round5GeoDelta).toBeLessThanOrEqual(0);
    expect(round5TexDelta).toBeLessThanOrEqual(0);

    // Return Home -> Re-enter game -> verify remount memory stays clean
    await page.getByTestId('home-btn').click();
    await expect(page.getByText('Step onto the Beach')).toBeVisible();
    await page.getByText('Step onto the Beach').click();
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

    // Synthetic WebGL context loss triggers graceful recovery UI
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
            round5Memory,
            remountMemory,
            geometryLeakDelta: Math.max(round5GeoDelta, remountGeoDelta),
            textureLeakDelta: Math.max(round5TexDelta, remountTexDelta),
          },
        },
        null,
        2
      )
    );

    errors.assertNoErrors();
  });
});

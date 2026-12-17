import { expect, test, type Page } from '@playwright/test';

async function getTelemetry(page: Page) {
  return page.evaluate(() => window.__CLAWS_TELEMETRY__?.getSnapshot() ?? null);
}

async function waitFrames(page: Page, count = 4): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let i = 0;
        const step = () => {
          i++;
          if (i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

test.describe('WebGL Telemetry, Draw-Call Budgets & Leak Gate', () => {
  test('Board <= 115 calls, FP <= 175 calls, 0 geometry/texture leak delta, context-loss recovery', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.localStorage.setItem(
        'beach_tictactoe_settings_v1',
        JSON.stringify({
          version: 1,
          difficulty: 'easy',
          timeOfDay: 'sunny',
          isMuted: true,
          sfxVolume: 0,
          musicVolume: 0,
          showKeyHints: true,
          firstMover: 'cat',
          reducedMotion: true,
          turboMode: true,
          twoPlayerMode: false,
        }),
      );
      window.localStorage.setItem(
        'claws_world_progress_v1',
        JSON.stringify({
          version: 1,
          round1Completed: true,
          discoveredFreeRoam: true,
          runesCollected: [],
          runesSocketed: [],
          kittensFound: [],
          isKingOfTheBeach: false,
          npcMemories: { buster: [], pinchy: [], sammy_pip: [], squawk: [], barnacle: [] },
        }),
      );
    });

    await page.goto('/');
    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('cell-0')).toBeVisible();
    await page.waitForTimeout(1500);
    await waitFrames(page, 6);

    const boardSnap = await getTelemetry(page);
    expect(boardSnap).not.toBeNull();
    expect(boardSnap!.cameraMode).toBe('board');
    expect(boardSnap!.render.calls).toBeLessThanOrEqual(115);

    // Complete 1 warm-up round so one-time lazy WebGL buffers (particles, win line) are uploaded
    for (let step = 0; step < 90; step++) {
      if (await page.getByTestId('souvenir-collect-btn').isVisible()) {
        await page.keyboard.press('Space');
      }
      if (await page.getByTestId('hud-new-round-btn').isVisible()) {
        await page.waitForTimeout(800);
        break;
      }
      for (let i = 0; i < 9; i++) {
        const c = page.getByTestId(`cell-${i}`);
        if (await c.isEnabled()) {
          await page.keyboard.press(String(i + 1));
          break;
        }
      }
      await page.waitForTimeout(400);
    }

    await page.getByTestId('hud-new-round-btn').click();
    await page.waitForTimeout(500);
    await waitFrames(page, 6);
    const steadySnap = await getTelemetry(page);
    const baselineGeoms = steadySnap!.memory.geometries;
    const baselineTexs = steadySnap!.memory.textures;

    // Play Round 2 through tide wash & souvenir collect and assert 0 leak delta
    for (let step = 0; step < 90; step++) {
      if (await page.getByTestId('souvenir-collect-btn').isVisible()) {
        await page.keyboard.press('Space');
      }
      if (await page.getByTestId('hud-new-round-btn').isVisible()) {
        await page.waitForTimeout(800);
        break;
      }
      for (let i = 0; i < 9; i++) {
        const c = page.getByTestId(`cell-${i}`);
        if (await c.isEnabled()) {
          await page.keyboard.press(String(i + 1));
          break;
        }
      }
      await page.waitForTimeout(400);
    }

    await waitFrames(page, 6);
    const afterRoundSnap = await getTelemetry(page);
    expect(afterRoundSnap!.memory.geometries - baselineGeoms).toBeLessThanOrEqual(0);
    expect(afterRoundSnap!.memory.textures - baselineTexs).toBeLessThanOrEqual(0);

    // Switch to FP Cat POV and check draw calls <= 175
    await page.getByTestId('hud-explore-btn').click();
    await expect(page.getByTestId('fp-reticle')).toBeVisible();
    await page.waitForTimeout(1000);
    await waitFrames(page, 6);

    const fpSnap = await getTelemetry(page);
    expect(fpSnap!.cameraMode).toBe('fp');
    expect(fpSnap!.render.calls).toBeLessThanOrEqual(175);

    // Baseline after both Board & FP one-time lazy GPU uploads have settled
    const fpBaselineGeoms = fpSnap!.memory.geometries;
    const fpBaselineTexs = fpSnap!.memory.textures;

    // Cycle FP -> Pause -> Resume -> Board -> FP -> Title -> Play and assert 0 leak delta
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sand-menu-resume')).toBeVisible();
    await page.getByTestId('sand-menu-resume').click();
    await page.keyboard.press('KeyV');
    await expect(page.getByTestId('cell-0')).toBeVisible();
    await waitFrames(page, 6);

    const afterCycleBoard = await getTelemetry(page);
    expect(afterCycleBoard!.memory.geometries - fpBaselineGeoms).toBeLessThanOrEqual(0);
    expect(afterCycleBoard!.memory.textures - fpBaselineTexs).toBeLessThanOrEqual(0);

    // Return to Title & re-enter Board
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /title|home|main menu/i }).click();
    await expect(page.getByTestId('sand-menu-play')).toBeVisible();
    await page.getByTestId('sand-menu-play').click();
    await waitFrames(page, 6);

    const afterRemount = await getTelemetry(page);
    expect(afterRemount!.memory.geometries - fpBaselineGeoms).toBeLessThanOrEqual(0);
    expect(afterRemount!.memory.textures - fpBaselineTexs).toBeLessThanOrEqual(0);

    // Synthetic webglcontextlost recovery alert
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('Canvas not found');
      const evt = new Event('webglcontextlost', { cancelable: true });
      canvas.dispatchEvent(evt);
    });
    await expect(page.getByRole('alert')).toContainText('3D Graphics Paused');

    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextrestored'));
    });
    await expect(page.getByRole('alert')).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

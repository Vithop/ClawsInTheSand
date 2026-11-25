import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  attachErrorCollector,
  clickCellOnCanvas,
  enableGameModes,
  playDeterministicCatWinViaKeys,
  playOneRoundToGameOver,
} from './testUtils';

const latencySamples: number[] = [];
let observedErrors = 0;

test.describe('Real-Browser Gameplay Flows', () => {
  test.afterAll(() => {
    fs.mkdirSync(path.resolve(process.cwd(), 'metrics'), { recursive: true });
    const sorted = [...latencySamples].sort((a, b) => a - b);
    const p95 =
      sorted.length > 0
        ? sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)]
        : 0;
    const avg = sorted.length > 0 ? sorted.reduce((acc, v) => acc + v, 0) / sorted.length : 0;
    fs.writeFileSync(
      path.resolve(process.cwd(), 'metrics', '.tmp-gameplay.json'),
      JSON.stringify(
        {
          inputLatencyP95Ms: Math.round(p95 * 100) / 100,
          inputLatencyAvgMs: Math.round(avg * 100) / 100,
          samples: sorted.map((v) => Math.round(v * 100) / 100),
          consoleAndPageErrors: observedErrors,
        },
        null,
        2
      )
    );
  });

  test('plays a full keyboard-only match, collects souvenir, persists across reload, and restarts', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await enableGameModes(page, { turbo: true });

    await playOneRoundToGameOver(page, {
      useKeyboard: true,
      onCellPlayed: (ms) => latencySamples.push(ms),
    });

    expect(await page.evaluate(() => document.body.dataset.state)).toBe('gameover');

    await expect(page.getByTestId('corner-hud-counter')).toContainText('1 Collected', {
      timeout: 25_000,
    });

    await page.reload();
    await expect(page.getByTestId('corner-hud-counter')).toContainText('1 Collected', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });

    await page.keyboard.press('r');
    await expect.poll(() => page.evaluate(() => document.body.dataset.state)).toBe('playing');
    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });

  test('handles rapid clicking during AI turn and mid-turn restart safely', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 2,
      null,
      { timeout: 10_000 }
    );

    // Capture projected cell coords first, then click cell 0 and rapidly spam cells 1, 2, 3
    const boxes = await Promise.all(
      [1, 2, 3].map((i) => page.getByTestId(`cell-${i}`).boundingBox())
    );
    await clickCellOnCanvas(page, 0);
    for (const box of boxes) {
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }
    }

    await page.waitForFunction(
      () =>
        document.body.dataset.state === 'gameover' ||
        Array.from(document.querySelectorAll('[data-testid^="cell-"]')).some(
          (el) => el instanceof HTMLButtonElement && !el.disabled
        ),
      null,
      { timeout: 15_000 }
    );

    await page.getByRole('button', { name: 'Restart round [R]' }).click();
    await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });
    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });

  test('supports 2-Player Pass & Play, Hint, Share Result, and Cat POV without devtools leakage', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();

    await expect(page.getByTestId('debug-dump-btn')).toHaveCount(0);
    await expect(page.getByTestId('toggle-anim-inspector')).toHaveCount(0);

    await page.getByTestId('hint-btn').click();
    await enableGameModes(page, { turbo: true, twoPlayer: true });

    await playDeterministicCatWinViaKeys(page);
    await page.getByTestId('share-result-btn').click();

    await page.getByTestId('toggle-fp-cat').click();
    await expect(page.getByTestId('toggle-fp-cat')).toContainText('Board View');
    await page.getByTestId('toggle-fp-cat').click();

    await page.goto('/?editor=1');
    await expect(page.getByTestId('threejs-editor-root')).toHaveCount(0);

    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });
});

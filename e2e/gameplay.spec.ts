import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  attachErrorCollector,
  clickCellOnCanvas,
  enableGameModes,
  playDeterministicCatWinViaKeys,
  playOneRoundToGameOver,
  returnToBoardViaBuster,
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

  test('plays a full keyboard-only match, unlocks Stand Up & Explore, persists across reload, and restarts', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await enableGameModes(page, { turbo: true });

    // Fresh save hides Stand Up & Explore until Round 1 finishes
    await expect(page.getByTestId('stand-explore-btn')).toHaveCount(0);

    await playOneRoundToGameOver(page, {
      useKeyboard: true,
      onCellPlayed: (ms) => latencySamples.push(ms),
    });

    expect(await page.evaluate(() => document.body.dataset.state)).toBe('gameover');
    await expect(page.getByTestId('stand-explore-btn')).toBeVisible({ timeout: 10_000 });

    // Reload and confirm score & free-roam unlock persist cleanly
    await page.reload();
    await expect(page.getByTestId('stand-explore-btn')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });

    // Pause menu also exposes Stand Up & Explore once unlocked
    await page.getByTestId('seashell-esc-btn').click();
    await expect(page.getByTestId('pause-explore-btn')).toBeVisible();
    await page.getByTestId('pause-resume-btn').click();

    await page.keyboard.press('r');
    await expect.poll(() => page.evaluate(() => document.body.dataset.state)).toBe('playing');
    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });

  test('handles rapid clicking during AI turn and mid-turn restart safely', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await enableGameModes(page, { turbo: true });
    await page.waitForFunction(
      () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 2,
      null,
      { timeout: 10_000 }
    );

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
      { timeout: 20_000 }
    );

    await page.keyboard.press('r');
    await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });
    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });

  test('supports 2P Pass & Play, Hint, FP Sprint 1 movement, Pause teardown, Talk-to-Buster return, and zero devtools leakage', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();

    // Production bundle must emit zero dev-only buttons
    await expect(page.getByTestId('hud-debug-dump-btn')).toHaveCount(0);
    await expect(page.getByTestId('hud-clear-state-btn')).toHaveCount(0);
    await expect(page.getByTestId('toggle-anim-inspector')).toHaveCount(0);

    await page.getByTestId('hint-btn').click();
    await enableGameModes(page, { turbo: true, twoPlayer: true });
    await playDeterministicCatWinViaKeys(page);

    // Enter First-Person Cat POV via Stand Up & Explore (board resets, Return to Board shortcut hidden)
    await page.getByTestId('stand-explore-btn').click();
    await expect(page.getByTestId('stand-explore-btn')).toHaveCount(0);

    // Verify Crouch/Stalk [C] and Pause Menu [Esc] clean teardown & resume
    await page.keyboard.press('KeyC');
    await expect(page.getByTestId('fp-posture-pill')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Pause Menu' })).toBeVisible();
    await expect(page.getByTestId('pause-explore-btn')).toHaveCount(0);
    await page.getByTestId('pause-resume-btn').click();

    // Crouch works cleanly after Pause resume, then walk up to Buster to start a fresh board
    await page.keyboard.press('KeyC');
    await expect(page.getByTestId('fp-posture-pill')).toBeVisible();
    await page.keyboard.press('KeyC');
    await returnToBoardViaBuster(page, { sendChatMessage: 'Ready for a rematch!' });
    await expect(page.getByTestId('cell-0')).toBeEnabled({ timeout: 10_000 });

    // Production ?editor=1 must not mount ThreeJSEditor
    await page.goto('/?editor=1');
    await expect(page.getByTestId('threejs-editor-root')).toHaveCount(0);

    observedErrors += errors.getErrors().length;
    errors.assertNoErrors();
  });
});

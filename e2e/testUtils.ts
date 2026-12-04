import { expect, type Page } from '@playwright/test';

export interface ErrorCollector {
  getErrors: () => string[];
  assertNoErrors: () => void;
}

/**
 * Attaches console.error and pageerror listeners for zero-tolerance runtime error checks.
 */
export function attachErrorCollector(page: Page): ErrorCollector {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  return {
    getErrors: () => [...errors],
    assertNoErrors: () => {
      expect(errors, `Unexpected browser errors:\n${errors.join('\n')}`).toEqual([]);
    },
  };
}

/**
 * Opens the diegetic Sand Pause Menu -> Settings and enables Turbo / 2P Local modes cleanly.
 */
export async function enableGameModes(
  page: Page,
  options: { turbo?: boolean; twoPlayer?: boolean } = {}
): Promise<void> {
  const { turbo = false, twoPlayer = false } = options;
  await page.getByTestId('seashell-esc-btn').click();
  await page.getByTestId('pause-settings-btn').click();

  if (turbo) {
    const turboBtn = page.getByTestId('turbo-mode-toggle');
    await expect(turboBtn).toBeVisible();
    if ((await turboBtn.textContent())?.includes('Off')) {
      await turboBtn.click();
      await expect(turboBtn).toContainText('Turbo Mode: On');
    }
  }

  if (twoPlayer) {
    const twoPBtn = page.getByTestId('two-player-toggle');
    await expect(twoPBtn).toBeVisible();
    if ((await twoPBtn.textContent())?.includes('Off')) {
      await twoPBtn.click();
      await expect(twoPBtn).toContainText('2P Local: On');
    }
  }

  await page.getByTestId('settings-back-btn').click();
  await page.getByTestId('pause-resume-btn').click();
}

/**
 * Clicks the 3D sand cell at its projected screen coordinates so events hit the Three.js raycaster.
 */
export async function clickCellOnCanvas(page: Page, index: number): Promise<void> {
  await page.waitForFunction(
    () => (window.__CLAWS_TELEMETRY__?.getSnapshot().frameCount ?? 0) >= 2,
    null,
    { timeout: 10_000 }
  );
  const cell = page.getByTestId(`cell-${index}`);
  await expect(cell).toBeEnabled({ timeout: 10_000 });
  const box = await cell.boundingBox();
  if (!box) throw new Error(`Missing boundingBox for cell-${index}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

export async function playOneRoundToGameOver(
  page: Page,
  options: { useKeyboard?: boolean; onCellPlayed?: (latencyMs: number) => void } = {}
): Promise<void> {
  const { useKeyboard = false, onCellPlayed } = options;

  for (let step = 0; step < 12; step++) {
    const state = await page.evaluate(() => document.body.dataset.state);
    if (state === 'gameover') return;

    await page.waitForFunction(
      () => {
        if (document.body.dataset.state === 'gameover') return true;
        return Array.from(document.querySelectorAll('[data-testid^="cell-"]')).some(
          (el) => el instanceof HTMLButtonElement && !el.disabled
        );
      },
      null,
      { timeout: 15_000 }
    );

    const postWaitState = await page.evaluate(() => document.body.dataset.state);
    if (postWaitState === 'gameover') return;

    const targetIndex = await page.evaluate(() => {
      for (let i = 0; i < 9; i++) {
        const btn = document.querySelector(`[data-testid="cell-${i}"]`);
        if (btn instanceof HTMLButtonElement && !btn.disabled) return i;
      }
      return -1;
    });

    if (targetIndex < 0) continue;

    if (useKeyboard) {
      await page.evaluate((idx) => {
        const w = window as Window & { __lastMoveStart?: number; __lastMoveLatency?: number };
        const el = document.querySelector(`[data-testid="cell-${idx}"]`);
        if (!el) return;
        w.__lastMoveStart = performance.now();
        const obs = new MutationObserver(() => {
          if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-label') !== null) {
            w.__lastMoveLatency = performance.now() - (w.__lastMoveStart ?? performance.now());
            obs.disconnect();
          }
        });
        obs.observe(el, { attributes: true, attributeFilter: ['disabled', 'aria-label'] });
      }, targetIndex);

      await page.keyboard.press(String(targetIndex + 1));
      await expect(page.getByTestId(`cell-${targetIndex}`)).toBeDisabled({ timeout: 5_000 });

      const latency = await page.evaluate(() => {
        const w = window as Window & { __lastMoveLatency?: number };
        return w.__lastMoveLatency ?? 0;
      });
      if (onCellPlayed && latency > 0) onCellPlayed(latency);
    } else {
      await clickCellOnCanvas(page, targetIndex);
    }
  }

  await page.waitForFunction(() => document.body.dataset.state === 'gameover', null, {
    timeout: 15_000,
  });
}

export async function playDeterministicCatWinViaKeys(page: Page): Promise<void> {
  for (const idx of [0, 3, 1, 4, 2]) {
    await expect(page.getByTestId(`cell-${idx}`)).toBeEnabled({ timeout: 20_000 });
    await page.keyboard.press(String(idx + 1));
    await expect(page.getByTestId(`cell-${idx}`)).toBeDisabled({ timeout: 5_000 });
  }
  await expect
    .poll(() => page.evaluate(() => document.body.dataset.state), { timeout: 20_000 })
    .toBe('gameover');
}

/**
 * Walks forward from the board FP spawn to Buster, opens his dialogue with [E],
 * optionally exchanges a chat message, and starts a fresh Sand Tic-Tac-Toe game.
 */
export async function returnToBoardViaBuster(
  page: Page,
  options: { sendChatMessage?: string } = {}
): Promise<void> {
  const prompt = page.getByTestId('fp-interact-prompt');
  if (!(await prompt.isVisible())) {
    await page.keyboard.down('KeyW');
    try {
      await expect(prompt).toContainText('Talk to Buster', { timeout: 12_000 });
    } finally {
      await page.keyboard.up('KeyW');
    }
  }

  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('npc-dialogue-modal')).toBeVisible({ timeout: 5_000 });

  if (options.sendChatMessage) {
    await page.getByTestId('npc-chat-input').fill(options.sendChatMessage);
    await page.getByTestId('npc-chat-send').click();
    await expect(page.getByTestId('npc-dialogue-modal')).toContainText(options.sendChatMessage);
  }

  await page.getByTestId('npc-play-minigame-btn').click();
  await expect(page.getByTestId('npc-dialogue-modal')).toHaveCount(0);
  await expect(page.getByTestId('board-score-strip')).toBeVisible({ timeout: 10_000 });
}

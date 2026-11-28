import { expect, test } from '@playwright/test';
import { attachErrorCollector } from './testUtils';

test.describe('Devtools Studio, Debug Dump & Typing Safety (build:devtools)', () => {
  test('opens ThreeJSEditor via ?editor=1, switches assets, triggers presets, and verifies Debug Dump + Clear Local State + Spacebar typing', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);

    // vite preview serves static dist/ without the dev-only /__debug/dump middleware
    await page.route('**/__debug/dump', async (route) => {
      const body = route.request().postDataJSON() as { dump?: { dumpId?: string } };
      const dumpId = body?.dump?.dumpId ?? 'preview_mock';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          dumpId,
          savedAt: new Date().toISOString(),
          captureSequence: 1,
          sendSequence: 0,
          sentForThisDump: false,
          sendRequestedAt: null,
          jsonPath: `playtest-dumps/${dumpId}-dump.json`,
          pngPath: `playtest-dumps/${dumpId}-dump.png`,
          latestJsonPath: 'playtest-dumps/latest.json',
          latestPngPath: 'playtest-dumps/latest.png',
          bytesWritten: { json: 1024, png: 2048 },
        }),
      });
    });

    await page.goto('/?editor=1&asset=taboon');
    await expect(page.getByTestId('threejs-editor-root')).toBeVisible();
    await expect(page.getByTestId('editor-preset-run')).toBeVisible();
    await page.getByTestId('editor-preset-run').click();

    await page.getByTestId('editor-animal-shark').click();
    await expect(page).toHaveURL(/asset=shark/);

    await page.getByTestId('editor-debug-dump-btn').click();
    await expect(page.getByTestId('debug-dump-modal')).toBeVisible();
    await expect(page.getByTestId('debug-dump-saved-badge')).toContainText(
      'playtest-dumps/latest.json'
    );
    await page.getByTestId('debug-dump-close-btn').click();
    await expect(page.getByTestId('debug-dump-modal')).toBeHidden();

    // Verify Spacebar typing inside Debug Dump textarea during live FP gameplay + 2-click Clear Local State
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByTestId('hud-clear-state-btn')).toBeVisible();
    await page.keyboard.press('v');
    await page.getByTestId('hud-debug-dump-btn').click();
    const noteInput = page.getByTestId('debug-dump-note-input');
    await expect(noteInput).toBeVisible();
    await noteInput.click();
    await page.keyboard.type('I can type spaces while the game is on!', { delay: 5 });
    await expect(noteInput).toHaveValue('I can type spaces while the game is on!');

    const clearBtn = page.getByTestId('debug-dump-clear-state-btn');
    await clearBtn.click();
    await expect(clearBtn).toContainText('Confirm Wipe & Reload?');

    errors.assertNoErrors();
  });
});

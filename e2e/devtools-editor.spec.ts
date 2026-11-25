import { expect, test } from '@playwright/test';
import { attachErrorCollector } from './testUtils';

test.describe('Devtools Studio & Debug Dump (build:devtools)', () => {
  test('opens ThreeJSEditor via ?editor=1, switches assets, triggers presets, and opens debug dump', async ({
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

    errors.assertNoErrors();
  });
});

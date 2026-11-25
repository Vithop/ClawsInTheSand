import { expect, test } from '@playwright/test';
import { attachErrorCollector } from './testUtils';

test.describe('Devtools Studio & Debug Dump (build:devtools)', () => {
  test('opens ThreeJSEditor via ?editor=1, switches assets, triggers presets, and opens debug dump', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);

    await page.goto('/?editor=1&asset=taboon');
    await expect(page.getByTestId('threejs-editor-root')).toBeVisible();
    await expect(page.getByTestId('editor-preset-run')).toBeVisible();
    await page.getByTestId('editor-preset-run').click();

    await page.getByTestId('editor-animal-shark').click();
    await expect(page).toHaveURL(/asset=shark/);

    await page.getByTestId('editor-debug-dump-btn').click();
    await expect(page.getByTestId('debug-dump-modal')).toBeVisible();
    await page.getByTestId('debug-dump-close-btn').click();
    await expect(page.getByTestId('debug-dump-modal')).toBeHidden();

    errors.assertNoErrors();
  });
});

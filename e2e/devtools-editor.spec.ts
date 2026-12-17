import { expect, test } from '@playwright/test';

test.describe('DevTools Suite (devtools build)', () => {
  test('?editor=1 ThreeJSEditor, [F10] AnimationInspector, [F8] DebugDumpModal + Spacebar guard + 2-click Clear Local State', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.localStorage.setItem('claws_test_sentinel', 'keep_until_2nd_click');
    });

    // 1. ?editor=1 opens ThreeJSEditor
    await page.goto('/?editor=1');
    await expect(page.getByTestId('threejs-editor-overlay')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('editor-asset-select').selectOption('buster_dog');
    await page.getByTestId('editor-asset-select').selectOption('souvenir_fish');
    await page.getByTestId('editor-close-btn').click();
    await expect(page.getByTestId('threejs-editor-overlay')).toHaveCount(0);

    // 2. [F10] opens AnimationInspector
    await page.keyboard.press('F10');
    await expect(page.getByTestId('animation-inspector-overlay')).toBeVisible();
    await page.getByTestId('inspector-preset-walk').click();
    await page.getByTestId('inspector-export-pose-btn').click();
    await expect(page.getByTestId('inspector-pose-json')).toBeVisible();
    await page.getByTestId('inspector-close-btn').click();
    await expect(page.getByTestId('animation-inspector-overlay')).toHaveCount(0);

    // 3. Enter Board, then [F8] opens DebugDumpModal
    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('cell-0')).toBeVisible();

    await page.keyboard.press('F8');
    await expect(page.getByTestId('debug-dump-modal')).toBeVisible();

    // Typing Spacebar inside note textarea must not trigger game actions
    const note = page.getByTestId('debug-dump-note');
    await note.click();
    await page.keyboard.type('hello world space test');
    await expect(note).toHaveValue('hello world space test');
    await expect(page.getByTestId('debug-dump-modal')).toBeVisible();

    // 2-click Clear Local State
    const clearBtn = page.getByTestId('clear-local-state-btn');
    await clearBtn.click();
    await expect(clearBtn).toContainText('Confirm Clear Local State');
    const afterFirstClick = await page.evaluate(() =>
      window.localStorage.getItem('claws_test_sentinel'),
    );
    expect(afterFirstClick).toBe('keep_until_2nd_click');

    await clearBtn.click();
    await expect(page.getByTestId('debug-dump-status')).toContainText('Local state cleared.');
    const afterSecondClick = await page.evaluate(() => window.localStorage.length);
    expect(afterSecondClick).toBe(0);

    await page.getByTestId('debug-dump-close-btn').click();
    await expect(page.getByTestId('debug-dump-modal')).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function assertNoCriticalOrSeriousAxe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(severe, `Axe violations on ${label}`).toEqual([]);
}

async function assertZeroHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return !(
    a.x + a.width <= b.x + 1 ||
    b.x + b.width <= a.x + 1 ||
    a.y + a.height <= b.y + 1 ||
    b.y + b.height <= a.y + 1
  );
}

test.describe('Accessibility (WCAG 2.1 A/AA) & Responsive Mobile Layout', () => {
  test('0 critical/serious axe violations across Title, Controls, Active Board, Pause, and Souvenirs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    // 1. Title
    await expect(page.getByTestId('sand-menu-play')).toBeVisible();
    await assertNoCriticalOrSeriousAxe(page, 'Title');
    await assertZeroHorizontalOverflow(page);

    // 2. Controls
    await page.getByTestId('sand-menu-controls').click();
    await expect(page.getByRole('heading', { name: /controls/i })).toBeVisible();
    await assertNoCriticalOrSeriousAxe(page, 'Controls');
    await page.getByRole('button', { name: /back/i }).click();

    // 3. Souvenirs
    await page.getByTestId('sand-menu-souvenirs').click();
    await expect(page.getByRole('heading', { name: /souvenirs/i })).toBeVisible();
    await assertNoCriticalOrSeriousAxe(page, 'Souvenirs');
    await page.getByRole('button', { name: /back/i }).click();

    // 4. Active Board
    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('cell-0')).toBeVisible();
    await assertNoCriticalOrSeriousAxe(page, 'Active Board');

    // 5. Pause
    await page.getByTestId('seashell-esc-btn').click();
    await expect(page.getByTestId('sand-menu-resume')).toBeVisible();
    await assertNoCriticalOrSeriousAxe(page, 'Pause');
  });

  for (const vp of [
    { width: 375, height: 667 },
    { width: 390, height: 844 },
  ]) {
    test(`0px overflow and zero overlapping mobile gamepad buttons at ${vp.width}x${vp.height}`, async ({
      page,
    }) => {
      await page.addInitScript(() => {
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

      await page.setViewportSize(vp);
      await page.goto('/');
      await assertZeroHorizontalOverflow(page);

      await page.getByTestId('sand-menu-play').click();
      await expect(page.getByTestId('hud-explore-btn')).toBeVisible();
      await assertZeroHorizontalOverflow(page);

      await page.getByTestId('hud-explore-btn').click();
      await expect(page.getByTestId('mobile-joystick')).toBeVisible();
      await assertZeroHorizontalOverflow(page);

      const ids = [
        'mobile-joystick',
        'mobile-action-boop',
        'mobile-action-jump',
        'mobile-action-crouch',
        'mobile-action-interact',
      ];
      const boxes: Array<{
        id: string;
        box: { x: number; y: number; width: number; height: number };
      }> = [];
      for (const id of ids) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box, `Missing boundingBox for ${id}`).not.toBeNull();
        boxes.push({ id, box: box! });
      }

      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(
            rectsOverlap(boxes[i].box, boxes[j].box),
            `${boxes[i].id} overlaps ${boxes[j].id}`,
          ).toBe(false);
        }
      }
    });
  }
});

import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { attachErrorCollector } from './testUtils';

interface A11yScanRecord {
  name: string;
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  total: number;
  ruleIds: string[];
}

interface OverflowRecord {
  label: string;
  width: number;
  height: number;
  scrollWidth: number;
  innerWidth: number;
  overflowPx: number;
}

const scans: A11yScanRecord[] = [];
const overflowChecks: OverflowRecord[] = [];

test.describe('Accessibility (WCAG 2.1 A/AA) & Responsive Overflow Gates', () => {
  test.afterAll(() => {
    fs.mkdirSync(path.resolve(process.cwd(), 'metrics'), { recursive: true });
    const maxCriticalSerious = scans.reduce((m, s) => Math.max(m, s.critical + s.serious), 0);
    const totalViolationsAllSeverities = scans.reduce((sum, s) => sum + s.total, 0);
    const maxOverflowPx = overflowChecks.reduce((m, o) => Math.max(m, o.overflowPx), 0);
    fs.writeFileSync(
      path.resolve(process.cwd(), 'metrics', '.tmp-a11y.json'),
      JSON.stringify(
        {
          scans,
          maxCriticalSerious,
          totalViolationsAllSeverities,
          overflowChecks,
          maxOverflowPx,
        },
        null,
        2
      )
    );
  });

  async function runAxeScan(page: Parameters<typeof attachErrorCollector>[0], name: string) {
    const res = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const v of res.violations) {
      if (v.impact === 'critical') counts.critical += 1;
      else if (v.impact === 'serious') counts.serious += 1;
      else if (v.impact === 'moderate') counts.moderate += 1;
      else counts.minor += 1;
    }
    scans.push({
      name,
      ...counts,
      total: res.violations.length,
      ruleIds: res.violations.map((v) => `${v.impact ?? 'unknown'}:${v.id}`),
    });
    expect(
      counts.critical + counts.serious,
      `Critical/serious axe violations on ${name}: ${JSON.stringify(res.violations, null, 2)}`
    ).toBe(0);
  }

  test('passes WCAG 2.1 A/AA checks on Title, Active Board, Treasure Bag, and Improvements modals', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);

    // 1. Title Screen
    await page.goto('/');
    await expect(page.getByText('Claws in the Sand')).toBeVisible();
    await runAxeScan(page, 'TitleScreen');

    // 2. Versioned Improvements Modal from Title Screen
    await page.getByRole('button', { name: /View Improvements and Reflections/i }).click();
    const improvementsDialog = page.getByRole('dialog');
    await expect(improvementsDialog).toBeVisible();
    await expect
      .poll(() => improvementsDialog.evaluate((el) => getComputedStyle(el).opacity))
      .toBe('1');
    await runAxeScan(page, 'VersionedImprovementsModal');
    await page.keyboard.press('Escape');

    // 3. Active Board
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();
    await runAxeScan(page, 'ActiveBoard');

    // 4. Treasure Bag Modal
    await page.keyboard.press('b');
    const bagDialog = page.getByRole('dialog');
    await expect(bagDialog).toBeVisible();
    await expect.poll(() => bagDialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    await runAxeScan(page, 'TreasureBagModal');

    errors.assertNoErrors();
  });

  test('has 0px horizontal overflow across mobile and desktop viewports', async ({ page }) => {
    const errors = attachErrorCollector(page);
    const viewports = [
      { width: 375, height: 667, label: 'mobile-375x667' },
      { width: 390, height: 844, label: 'mobile-390x844' },
      { width: 1280, height: 720, label: 'desktop-1280x720' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ['/', '/?autostart=1']) {
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        const overflowPx = Math.max(0, metrics.scrollWidth - metrics.innerWidth);
        overflowChecks.push({
          label: `${vp.label}:${route}`,
          width: vp.width,
          height: vp.height,
          scrollWidth: metrics.scrollWidth,
          innerWidth: metrics.innerWidth,
          overflowPx,
        });
        expect(overflowPx, `Horizontal overflow on ${vp.label} ${route}`).toBe(0);
      }
    }

    errors.assertNoErrors();
  });
});

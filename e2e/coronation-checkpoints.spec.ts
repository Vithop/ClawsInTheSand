import { expect, test } from '@playwright/test';
import { attachErrorCollector, enableGameModes, playDeterministicCatWinViaKeys } from './testUtils';

test.describe('Anti-Cheat Playthrough Checkpoints & Coronation Screen', () => {
  test('verifies read-only __CLAWS_CHECKPOINTS__, records genuine Buster win, and flags localStorage spoofing', async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/?autostart=1');
    await expect(page.locator('canvas')).toBeVisible();

    // 1. Fresh session starts clean and read-only (cannot be mutated by scripts)
    const initial = await page.evaluate(() => {
      const cp = window.__CLAWS_CHECKPOINTS__;
      try {
        (cp as unknown as { isVerifiedCompleteRun: boolean }).isVerifiedCompleteRun = true;
      } catch {
        // Expected TypeError in strict mode on frozen object
      }
      return window.__CLAWS_CHECKPOINTS__;
    });
    expect(initial).toBeDefined();
    expect(initial?.verifiedRealmCount).toBe(0);
    expect(initial?.tamperDetected).toBe(false);
    expect(initial?.isVerifiedCompleteRun).toBe(false);

    // 2. Genuine Buster board win records verified Sand Realm checkpoint
    await enableGameModes(page, { turbo: true, twoPlayer: true });
    await playDeterministicCatWinViaKeys(page);

    await expect
      .poll(
        () =>
          page.evaluate(() => ({
            sandVerified: window.__CLAWS_CHECKPOINTS__?.realmWins?.sand?.verifiedInSession ?? false,
            proofSource: window.__CLAWS_CHECKPOINTS__?.realmWins?.sand?.proofSource ?? null,
            tamperDetected: window.__CLAWS_CHECKPOINTS__?.tamperDetected ?? true,
          })),
        { timeout: 10_000 }
      )
      .toEqual({
        sandVerified: true,
        proofSource: 'buster_board',
        tamperDetected: false,
      });

    // 3. Injecting spoofed 5/5 runes + King status via localStorage triggers tamperDetected
    await page.evaluate(() => {
      window.localStorage.setItem(
        'claws_world_progress_v1',
        JSON.stringify({
          round1Completed: true,
          discoveredFreeRoam: true,
          runesCollected: ['sand', 'castle', 'surf', 'sky', 'deep'],
          runesSocketed: ['sand', 'castle', 'surf', 'sky', 'deep'],
          kittensFound: [
            'kitten_dunes',
            'kitten_castle',
            'kitten_pier',
            'kitten_surf',
            'kitten_tidepool',
          ],
          isKingOfTheBeach: true,
          npcMemories: { buster: [], pinchy: [], chompers: [], squawk: [], barnacle: [] },
        })
      );
    });
    await page.reload();
    await expect(page.locator('canvas')).toBeVisible();

    const afterSpoof = await page.evaluate(() => window.__CLAWS_CHECKPOINTS__);
    expect(afterSpoof?.tamperDetected).toBe(true);
    expect(afterSpoof?.allRealmsVerifiedInSession).toBe(false);
    expect(afterSpoof?.isVerifiedCompleteRun).toBe(false);

    // 4. Open Coronation screen via Royal Crown badge and confirm tamper-warning + clean dismissal
    await page.getByTestId('open-coronation-btn').click();
    await expect(page.getByTestId('coronation-victory-screen')).toBeVisible();
    await expect(page.getByTestId('coronation-verification-badge')).toHaveAttribute(
      'data-tamper-detected',
      'true'
    );
    await expect(page.getByTestId('coronation-verification-badge')).toHaveAttribute(
      'data-verified-complete',
      'false'
    );
    const overflowPx = await page.evaluate(() =>
      Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
    );
    expect(overflowPx).toBe(0);
    await page.getByTestId('coronation-continue-btn').click();
    await expect(page.getByTestId('coronation-victory-screen')).toHaveCount(0);

    errors.assertNoErrors();
  });
});

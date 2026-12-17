import { expect, test } from '@playwright/test';

test.describe('Coronation Anti-Cheat Checkpoints & Tamper Detection', () => {
  test('window.__CLAWS_CHECKPOINTS__ is frozen/non-writable and genuine Buster win logs buster_board', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'beach_tictactoe_settings_v1',
        JSON.stringify({
          version: 1,
          difficulty: 'easy',
          timeOfDay: 'sunny',
          isMuted: true,
          sfxVolume: 0,
          musicVolume: 0,
          showKeyHints: true,
          firstMover: 'cat',
          reducedMotion: true,
          turboMode: true,
          twoPlayerMode: false,
        }),
      );
    });

    await page.goto('/');

    const integrity = await page.evaluate(() => {
      const desc = Object.getOwnPropertyDescriptor(window, '__CLAWS_CHECKPOINTS__');
      const cp = (window as unknown as { __CLAWS_CHECKPOINTS__?: { sessionNonce?: string } })
        .__CLAWS_CHECKPOINTS__;
      const isFrozen = Object.isFrozen(cp);
      let threwOnWrite = false;
      try {
        (window as unknown as Record<string, unknown>).__CLAWS_CHECKPOINTS__ = { spoofed: true };
      } catch {
        threwOnWrite = true;
      }
      const cpAfter = (window as unknown as { __CLAWS_CHECKPOINTS__?: { sessionNonce?: string } })
        .__CLAWS_CHECKPOINTS__;
      return {
        exists: Boolean(cp),
        isNonWritable: !desc?.writable && !desc?.set,
        configurable: desc?.configurable ?? true,
        isFrozen,
        stillSame: cpAfter?.sessionNonce === cp?.sessionNonce && !('spoofed' in (cpAfter ?? {})),
        threwOnWrite,
      };
    });

    expect(integrity.exists).toBe(true);
    expect(integrity.isNonWritable).toBe(true);
    expect(integrity.configurable).toBe(false);
    expect(integrity.isFrozen).toBe(true);
    expect(integrity.stillSame).toBe(true);

    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('cell-0')).toBeVisible();
    await page.waitForTimeout(500);

    // Play up to 3 quick rounds until Cat wins vs Easy Buster
    let sandWinRecorded = false;
    for (let round = 0; round < 3 && !sandWinRecorded; round++) {
      if (round > 0 && (await page.getByTestId('hud-new-round-btn').isVisible())) {
        await page.getByTestId('hud-new-round-btn').click();
        await page.waitForTimeout(350);
      }

      const preferredOrder = [4, 0, 2, 6, 8, 1, 3, 5, 7];
      for (let step = 0; step < 90; step++) {
        const hasSandWin = await page.evaluate(() => {
          const cp = (
            window as unknown as {
              __CLAWS_CHECKPOINTS__?: { realmWins?: { sand?: { proofSource?: string } } };
            }
          ).__CLAWS_CHECKPOINTS__;
          return cp?.realmWins?.sand?.proofSource === 'buster_board';
        });
        if (hasSandWin) {
          sandWinRecorded = true;
          break;
        }
        if (await page.getByTestId('souvenir-collect-btn').isVisible()) {
          await page.keyboard.press('Space');
          await page.waitForTimeout(350);
          continue;
        }
        if (await page.getByTestId('hud-new-round-btn').isVisible()) break;

        for (const idx of preferredOrder) {
          const cell = page.getByTestId(`cell-${idx}`);
          if (await cell.isEnabled()) {
            await page.keyboard.press(String(idx + 1));
            break;
          }
        }
        await page.waitForTimeout(400);
      }
    }

    expect(sandWinRecorded).toBe(true);
  });

  test('localStorage save-spoofing triggers tamperDetected=true and isVerifiedCompleteRun=false on SandCoronationScreen', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'claws_world_progress_v1',
        JSON.stringify({
          version: 1,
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
          npcMemories: { buster: [], pinchy: [], sammy_pip: [], squawk: [], barnacle: [] },
        }),
      );
    });

    await page.goto('/');
    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('open-coronation-btn')).toBeVisible({ timeout: 5_000 });

    const cpState = await page.evaluate(() => {
      const cp = (
        window as unknown as {
          __CLAWS_CHECKPOINTS__?: {
            tamperDetected: boolean;
            isVerifiedCompleteRun: boolean;
          };
        }
      ).__CLAWS_CHECKPOINTS__;
      return cp ?? null;
    });

    expect(cpState).not.toBeNull();
    expect(cpState!.tamperDetected).toBe(true);
    expect(cpState!.isVerifiedCompleteRun).toBe(false);

    await page.getByTestId('open-coronation-btn').click();
    await expect(page.getByTestId('coronation-victory-screen')).toBeVisible();
    await expect(page.getByTestId('coronation-verified-badge')).toContainText('Restored Save');
  });
});

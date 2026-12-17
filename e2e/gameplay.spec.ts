import { expect, test, type Page } from '@playwright/test';

async function enableTurboSunnySettings(page: Page): Promise<void> {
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
}

async function playOneBoardRound(page: Page): Promise<void> {
  for (let step = 0; step < 100; step++) {
    if (await page.getByTestId('hud-explore-btn').isVisible()) return;

    const collectBtn = page.getByTestId('souvenir-collect-btn');
    if (await collectBtn.isVisible()) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(350);
      continue;
    }

    if (await page.getByTestId('hud-new-round-btn').isVisible()) {
      return;
    }

    for (let idx = 0; idx < 9; idx++) {
      const cell = page.getByTestId(`cell-${idx}`);
      if (await cell.isEnabled()) {
        await page.keyboard.press(String(idx + 1));
        break;
      }
    }
    await page.waitForTimeout(400);
  }
}

async function walkToTarget(page: Page, targetX: number, targetZ: number): Promise<void> {
  await page.keyboard.down('ShiftLeft');
  for (let step = 0; step < 110; step++) {
    const pos = await page.evaluate(() => {
      return window.__CLAWS_TELEMETRY__?.getSnapshot().playerPos ?? null;
    });
    if (!pos) break;
    const dx = targetX - pos[0];
    const dz = targetZ - pos[1];
    if (Math.hypot(dx, dz) < 1.05) break;

    const keys: string[] = [];
    if (dx > 0.35) keys.push('KeyD');
    else if (dx < -0.35) keys.push('KeyA');
    if (dz < -0.35) keys.push('KeyW');
    else if (dz > 0.35) keys.push('KeyS');

    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(220);
    for (const k of keys) await page.keyboard.up(k);
  }
  await page.keyboard.up('ShiftLeft');
}

test.describe('Core Gameplay, Free-Roam, NPCs & Mini-Games (Production)', () => {
  test('Title -> Round 1 unlock -> reload persistence -> FP -> Buster -> 4 Mini-Games -> 0 devtools leak', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await enableTurboSunnySettings(page);
    await page.goto('/?editor=1');

    // Prod build must ignore ?editor=1
    await expect(page.getByTestId('threejs-editor-overlay')).toHaveCount(0);
    await expect(page.getByTestId('sand-menu-play')).toBeVisible();

    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('cell-0')).toBeVisible();
    await page.waitForTimeout(500);

    // Play Round 1 until Free-Roam unlocks
    await playOneBoardRound(page);
    await expect(page.getByTestId('hud-explore-btn')).toBeVisible({ timeout: 10_000 });

    // Reload persistence check
    await page.reload();
    await page.getByTestId('sand-menu-play').click();
    await expect(page.getByTestId('hud-explore-btn')).toBeVisible({ timeout: 5_000 });

    // Enter FP Cat POV
    await page.getByTestId('hud-explore-btn').click();
    await expect(page.getByTestId('fp-reticle')).toBeVisible();

    // FP movement, crouch, jump, scratch, Cat-Sense, Field Guide [B]
    await page.keyboard.press('KeyC');
    await expect(page.getByTestId('fp-posture-pill')).toContainText(/stalking/i);
    await page.keyboard.press('KeyC');
    await page.keyboard.press('Space');
    await page.mouse.click(640, 360);
    await page.keyboard.down('KeyQ');
    await page.waitForTimeout(150);
    await page.keyboard.up('KeyQ');

    await page.keyboard.press('KeyB');
    await expect(page.getByTestId('field-guide-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('field-guide-modal')).toHaveCount(0);

    // Talk to Buster (offline fallback reply)
    await walkToTarget(page, 0, -0.4);
    await expect(page.getByTestId('fp-interact-prompt')).toBeVisible({ timeout: 5_000 });
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('npc-dialogue-modal')).toBeVisible();
    await page.getByTestId('npc-dialogue-input').fill('Any tips for the beach?');
    await page.getByTestId('npc-dialogue-send').click();
    await expect(page.getByTestId('npc-dialogue-modal')).toContainText('Any tips for the beach?');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('npc-dialogue-modal')).toHaveCount(0);

    // Launch & exit each of the 4 Mini-Games via their NPC stations
    const stations: Array<{ name: RegExp; x: number; z: number }> = [
      { name: /Pinchy/i, x: 5.08, z: 2.75 }, // Pinchy: Shell Shuffle
      { name: /Sammy/i, x: -11.5, z: 0.95 }, // Sammy & Pip: Volleyball
      { name: /Squawk/i, x: -13.4, z: 5.35 }, // Captain Squawk: Conch Melody
      { name: /Barnacle/i, x: 15.75, z: 4.25 }, // Barnacle: Connect-4
    ];

    for (const st of stations) {
      // Route south of Grand Sandcastle (12.2, 3.6, r=2.8) when crossing from west to Barnacle
      if (st.x > 14) {
        await walkToTarget(page, 12.2, 8.2);
      }
      await walkToTarget(page, st.x, st.z);
      await expect(page.getByTestId('fp-interact-prompt')).toContainText(st.name, {
        timeout: 5_000,
      });
      await page.keyboard.press('KeyE');
      await expect(page.getByTestId('npc-dialogue-modal')).toBeVisible();
      const playBtn = page.getByTestId('npc-dialogue-modal').getByRole('button', { name: /play/i });
      await playBtn.click();
      await expect(page.getByTestId('minigame-hud')).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('minigame-hud')).toHaveCount(0);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

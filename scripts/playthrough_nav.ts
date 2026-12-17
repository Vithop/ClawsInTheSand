import type { Page } from '@playwright/test';
import type { PreviewServer } from 'vite';

export interface NavState {
  pos: [number, number] | null;
  prompt: string | null;
}

export interface ShotMetrics {
  overflowPx: number;
  drawCalls: number;
  triangles: number;
}

export async function readNavState(page: Page): Promise<NavState> {
  return await page.evaluate(() => {
    const snap = (
      window as unknown as {
        __CLAWS_TELEMETRY__?: { getSnapshot: () => { playerPos?: [number, number] | null } };
      }
    ).__CLAWS_TELEMETRY__?.getSnapshot();
    const prompt =
      document.querySelector('[data-testid="fp-interact-prompt"]')?.textContent ??
      document.querySelector('[data-testid="mobile-interact-btn"]')?.getAttribute('aria-label') ??
      null;
    return { pos: snap?.playerPos ?? null, prompt };
  });
}

export async function walkTo(
  page: Page,
  targetX: number,
  targetZ: number,
  stopOnPrompt?: string,
  maxMs = 14_000
): Promise<string | null> {
  const start = Date.now();
  const held = new Set<string>();
  const setKey = async (code: string, down: boolean) => {
    if (down && !held.has(code)) {
      held.add(code);
      await page.keyboard.down(code);
    } else if (!down && held.has(code)) {
      held.delete(code);
      await page.keyboard.up(code);
    }
  };

  try {
    while (Date.now() - start < maxMs) {
      const { pos, prompt } = await readNavState(page);
      if (stopOnPrompt && prompt?.includes(stopOnPrompt)) {
        return prompt;
      }
      if (!pos) {
        await page.waitForTimeout(50);
        continue;
      }
      const dx = targetX - pos[0];
      const dz = targetZ - pos[1];
      if (Math.abs(dx) <= 0.35 && Math.abs(dz) <= 0.35) {
        return prompt;
      }
      // Steer along Z before X to route cleanly around fixed palm and landmark colliders.
      if (Math.abs(dz) > 0.35) {
        await setKey('KeyA', false);
        await setKey('KeyD', false);
        await setKey('KeyS', dz > 0);
        await setKey('KeyW', dz < 0);
      } else {
        await setKey('KeyW', false);
        await setKey('KeyS', false);
        await setKey('KeyD', dx > 0);
        await setKey('KeyA', dx < 0);
      }
      await page.waitForTimeout(60);
    }
  } finally {
    for (const code of held) {
      await page.keyboard.up(code);
    }
  }
  return (await readNavState(page)).prompt;
}

export async function pressInteract(page: Page): Promise<void> {
  await page.waitForTimeout(260);
  await page.keyboard.press('KeyE');
}

export async function seedPageStorage(
  page: Page,
  options: {
    timeOfDay: 'sunny' | 'sunset' | 'starlight';
    twoPlayerMode?: boolean;
    worldProgress?: Record<string, unknown> | null;
  }
): Promise<void> {
  await page.evaluate(
    ({ timeOfDay, twoPlayerMode, worldProgress }) => {
      localStorage.setItem(
        'beach_tictactoe_settings_v1',
        JSON.stringify({
          difficulty: 'medium',
          timeOfDay,
          isMuted: true,
          showKeyHints: true,
          firstMover: 'cat',
          reducedMotion: false,
          turboMode: true,
          twoPlayerMode,
        })
      );
      if (worldProgress) {
        localStorage.setItem('claws_world_progress_v1', JSON.stringify(worldProgress));
      }
    },
    {
      timeOfDay: options.timeOfDay,
      twoPlayerMode: options.twoPlayerMode ?? false,
      worldProgress: options.worldProgress ?? null,
    }
  );
}

export async function readShotMetrics(page: Page): Promise<ShotMetrics> {
  return await page.evaluate(() => {
    const snap = (
      window as unknown as {
        __CLAWS_TELEMETRY__?: {
          getSnapshot: () => { render: { calls: number; triangles: number } };
        };
      }
    ).__CLAWS_TELEMETRY__?.getSnapshot();
    return {
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      drawCalls: snap?.render?.calls ?? 0,
      triangles: snap?.render?.triangles ?? 0,
    };
  });
}

export async function closePreviewServer(server: PreviewServer): Promise<void> {
  const httpServer = server.httpServer as {
    closeAllConnections?: () => void;
    close: (cb: () => void) => void;
  };
  httpServer.closeAllConnections?.();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
}

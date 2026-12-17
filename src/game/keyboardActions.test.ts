import { describe, expect, it } from 'vitest';
import { resolveKeyboardAction, type KeyboardContext } from './keyboardActions';

function makeCtx(overrides: Partial<KeyboardContext> = {}): KeyboardContext {
  return {
    mode: 'board',
    activeOverlay: 'none',
    hasActiveSouvenir: false,
    isTideWashing: false,
    isStarlight: false,
    hasActiveShootingStar: false,
    enableDevtools: false,
    ...overrides,
  };
}

describe('resolveKeyboardAction (Section 3.7 conflict-free control map)', () => {
  it('unwinds overlays on Escape and toggles pause when clear', () => {
    expect(
      resolveKeyboardAction({ key: 'Escape' }, makeCtx({ activeOverlay: 'npc_modal' })),
    ).toEqual({ type: 'CLOSE_OVERLAY', overlay: 'npc_modal' });

    expect(resolveKeyboardAction({ key: 'Escape' }, makeCtx({ mode: 'board' }))).toEqual({
      type: 'TOGGLE_PAUSE',
    });

    expect(resolveKeyboardAction({ key: 'Escape' }, makeCtx({ mode: 'menu' }))).toEqual({
      type: 'NONE',
    });
  });

  it('handles Board mode controls including 1..9, souvenir collect, H/R/P/B/V and secret WASD', () => {
    expect(resolveKeyboardAction({ key: '5' }, makeCtx())).toEqual({
      type: 'BOARD_SELECT_CELL',
      index: 4,
    });
    expect(resolveKeyboardAction({ key: ' ' }, makeCtx({ hasActiveSouvenir: true }))).toEqual({
      type: 'BOARD_COLLECT_OR_PREBUFFER_SOUVENIR',
    });
    expect(resolveKeyboardAction({ key: 'Enter' }, makeCtx({ isTideWashing: true }))).toEqual({
      type: 'BOARD_COLLECT_OR_PREBUFFER_SOUVENIR',
    });
    expect(resolveKeyboardAction({ key: 'h' }, makeCtx())).toEqual({ type: 'BOARD_HINT' });
    expect(resolveKeyboardAction({ key: 'r' }, makeCtx())).toEqual({ type: 'BOARD_NEW_ROUND' });
    expect(resolveKeyboardAction({ key: 'p' }, makeCtx())).toEqual({ type: 'BOARD_PET_COMPANION' });
    expect(resolveKeyboardAction({ key: 'b' }, makeCtx())).toEqual({ type: 'OPEN_FIELD_GUIDE' });
    expect(resolveKeyboardAction({ key: 'v' }, makeCtx())).toEqual({
      type: 'TOGGLE_FP_MODE',
      viaSecretWasd: false,
    });
    expect(resolveKeyboardAction({ key: 'w' }, makeCtx())).toEqual({
      type: 'TOGGLE_FP_MODE',
      viaSecretWasd: true,
    });
  });

  it('handles FP Cat POV controls, Photo Mode, Starlight wish [X], and suppresses [T] in minigames', () => {
    const fpCtx = makeCtx({ mode: 'fp' });
    expect(resolveKeyboardAction({ key: 'v' }, fpCtx)).toEqual({
      type: 'TOGGLE_FP_MODE',
      viaSecretWasd: false,
    });
    expect(resolveKeyboardAction({ key: 'f' }, fpCtx)).toEqual({ type: 'FP_TOGGLE_SKETCH_MODE' });
    expect(resolveKeyboardAction({ key: 'e' }, fpCtx)).toEqual({ type: 'FP_INTERACT' });
    expect(resolveKeyboardAction({ key: 'g' }, fpCtx)).toEqual({ type: 'FP_DROP_PROP' });
    expect(resolveKeyboardAction({ key: 'n' }, fpCtx)).toEqual({ type: 'FP_TOGGLE_COMPASS' });
    expect(resolveKeyboardAction({ key: 'l' }, fpCtx)).toEqual({
      type: 'FP_ACTIVATE_LOW_TIDE_CHARM',
    });
    expect(resolveKeyboardAction({ key: 'k' }, fpCtx)).toEqual({ type: 'TOGGLE_PHOTO_MODE' });
    expect(resolveKeyboardAction({ key: 't' }, fpCtx)).toEqual({ type: 'CYCLE_SKY' });
    expect(resolveKeyboardAction({ key: 'm' }, fpCtx)).toEqual({ type: 'TOGGLE_MUTE' });

    // Wishing on Starlight shooting star uses [X] (zero conflict with [P])
    expect(
      resolveKeyboardAction(
        { key: 'x' },
        makeCtx({ mode: 'fp', isStarlight: true, hasActiveShootingStar: true }),
      ),
    ).toEqual({ type: 'WISH_SHOOTING_STAR' });
    expect(resolveKeyboardAction({ key: 'x' }, fpCtx)).toEqual({ type: 'NONE' });

    // [T] is strictly disabled during active mini-games, while [M] still mutes
    expect(
      resolveKeyboardAction({ key: 't' }, makeCtx({ mode: 'fp', activeOverlay: 'minigame' })),
    ).toEqual({ type: 'NONE' });
    expect(
      resolveKeyboardAction({ key: 'm' }, makeCtx({ mode: 'fp', activeOverlay: 'minigame' })),
    ).toEqual({ type: 'TOGGLE_MUTE' });

    // Photo mode shutter & exit
    const photoCtx = makeCtx({ mode: 'fp', activeOverlay: 'photo_mode' });
    expect(resolveKeyboardAction({ key: ' ' }, photoCtx)).toEqual({ type: 'PHOTO_SHUTTER' });
    expect(resolveKeyboardAction({ key: 'k' }, photoCtx)).toEqual({
      type: 'CLOSE_OVERLAY',
      overlay: 'photo_mode',
    });
  });

  it('gates DevTools shortcuts behind enableDevtools and ignores Ctrl/Meta shortcuts', () => {
    expect(resolveKeyboardAction({ key: 'F9' }, makeCtx({ enableDevtools: false }))).toEqual({
      type: 'NONE',
    });
    expect(resolveKeyboardAction({ key: 'F8' }, makeCtx({ enableDevtools: true }))).toEqual({
      type: 'OPEN_DEBUG_DUMP',
    });
    expect(
      resolveKeyboardAction({ key: 'D', shiftKey: true }, makeCtx({ enableDevtools: true })),
    ).toEqual({ type: 'OPEN_DEBUG_DUMP' });
    expect(resolveKeyboardAction({ key: 'F9' }, makeCtx({ enableDevtools: true }))).toEqual({
      type: 'OPEN_STUDIO_EDITOR',
    });
    expect(resolveKeyboardAction({ key: 'F10' }, makeCtx({ enableDevtools: true }))).toEqual({
      type: 'OPEN_ANIMATION_INSPECTOR',
    });
    expect(resolveKeyboardAction({ key: 'r', ctrlKey: true }, makeCtx())).toEqual({
      type: 'NONE',
    });
  });
});

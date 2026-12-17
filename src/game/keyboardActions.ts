export type GameViewMode = 'menu' | 'board' | 'fp';

export type ActiveOverlay =
  | 'none'
  | 'npc_modal'
  | 'minigame'
  | 'photo_mode'
  | 'field_guide'
  | 'settings'
  | 'controls'
  | 'souvenirs'
  | 'debug_dump'
  | 'pause_menu';

export interface KeyboardContext {
  mode: GameViewMode;
  activeOverlay: ActiveOverlay;
  hasActiveSouvenir: boolean;
  isTideWashing: boolean;
  isStarlight: boolean;
  hasActiveShootingStar: boolean;
  enableDevtools: boolean;
}

export interface KeyEventLike {
  key: string;
  code?: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}

export type ResolvedKeyboardAction =
  | { type: 'NONE' }
  | { type: 'CLOSE_OVERLAY'; overlay: Exclude<ActiveOverlay, 'none'> }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'CYCLE_SKY' }
  | { type: 'OPEN_DEBUG_DUMP' }
  | { type: 'OPEN_STUDIO_EDITOR' }
  | { type: 'OPEN_ANIMATION_INSPECTOR' }
  | { type: 'BOARD_SELECT_CELL'; index: number }
  | { type: 'BOARD_COLLECT_OR_PREBUFFER_SOUVENIR' }
  | { type: 'BOARD_HINT' }
  | { type: 'BOARD_NEW_ROUND' }
  | { type: 'BOARD_PET_COMPANION' }
  | { type: 'OPEN_FIELD_GUIDE' }
  | { type: 'TOGGLE_FP_MODE'; viaSecretWasd?: boolean }
  | { type: 'FP_TOGGLE_SKETCH_MODE' }
  | { type: 'FP_INTERACT' }
  | { type: 'FP_DROP_PROP' }
  | { type: 'FP_TOGGLE_COMPASS' }
  | { type: 'FP_ACTIVATE_LOW_TIDE_CHARM' }
  | { type: 'TOGGLE_PHOTO_MODE' }
  | { type: 'PHOTO_SHUTTER' }
  | { type: 'WISH_SHOOTING_STAR' };

export function resolveActiveOverlay(
  menuScreen: string,
  photoMode: boolean,
  hasNpc: boolean,
  hasMinigame: boolean,
  hasFieldGuide: boolean,
  hasDevPanel = false,
): ActiveOverlay {
  if (hasDevPanel) return 'debug_dump';
  if (hasNpc) return 'npc_modal';
  if (hasMinigame) return 'minigame';
  if (photoMode) return 'photo_mode';
  if (hasFieldGuide) return 'field_guide';
  if (menuScreen === 'pause') return 'pause_menu';
  if (menuScreen === 'settings' || menuScreen === 'controls' || menuScreen === 'souvenirs') {
    return menuScreen;
  }
  return 'none';
}

const WASD_KEYS = new Set(['w', 'a', 's', 'd']);

/**
 * Pure conflict-free keyboard action resolver matching Section 3.7's full control map.
 * Callers MUST guard editable targets with isEditableEventTarget(e.target) before invoking.
 */
export function resolveKeyboardAction(
  event: KeyEventLike,
  ctx: KeyboardContext,
): ResolvedKeyboardAction {
  const rawKey = event.key;
  const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return { type: 'NONE' };
  }

  // DevTools shortcuts (compile-time & runtime gated)
  if (ctx.enableDevtools) {
    if (rawKey === 'F8' || (event.shiftKey && key === 'd')) {
      return { type: 'OPEN_DEBUG_DUMP' };
    }
    if (rawKey === 'F9') {
      return { type: 'OPEN_STUDIO_EDITOR' };
    }
    if (rawKey === 'F10') {
      return { type: 'OPEN_ANIMATION_INSPECTOR' };
    }
  }

  // Strict Escape unwind hierarchy
  if (rawKey === 'Escape') {
    if (ctx.activeOverlay !== 'none') {
      return { type: 'CLOSE_OVERLAY', overlay: ctx.activeOverlay };
    }
    if (ctx.mode !== 'menu') {
      return { type: 'TOGGLE_PAUSE' };
    }
    return { type: 'NONE' };
  }

  // Photo Mode dedicated shortcuts
  if (ctx.activeOverlay === 'photo_mode') {
    if (key === 'k') {
      return { type: 'CLOSE_OVERLAY', overlay: 'photo_mode' };
    }
    if (rawKey === ' ' || rawKey === 'Enter') {
      return { type: 'PHOTO_SHUTTER' };
    }
    return { type: 'NONE' };
  }

  // Suppress gameplay shortcuts while modal overlays or active mini-games own input
  if (ctx.activeOverlay !== 'none') {
    if (ctx.activeOverlay === 'field_guide' && key === 'b') {
      return { type: 'CLOSE_OVERLAY', overlay: 'field_guide' };
    }
    if (ctx.activeOverlay === 'minigame' && key === 'm') {
      return { type: 'TOGGLE_MUTE' };
    }
    return { type: 'NONE' };
  }

  // Global non-modal shortcuts (M mute, T sky cycle disabled during mini-games)
  if (key === 'm') {
    return { type: 'TOGGLE_MUTE' };
  }
  if (key === 't' && ctx.mode !== 'menu') {
    return { type: 'CYCLE_SKY' };
  }

  if (ctx.mode === 'menu') {
    return { type: 'NONE' };
  }

  if (ctx.mode === 'board') {
    if (key >= '1' && key <= '9') {
      return { type: 'BOARD_SELECT_CELL', index: Number(key) - 1 };
    }
    if ((rawKey === ' ' || rawKey === 'Enter') && (ctx.hasActiveSouvenir || ctx.isTideWashing)) {
      return { type: 'BOARD_COLLECT_OR_PREBUFFER_SOUVENIR' };
    }
    if (key === 'h') return { type: 'BOARD_HINT' };
    if (key === 'r') return { type: 'BOARD_NEW_ROUND' };
    if (key === 'p') return { type: 'BOARD_PET_COMPANION' };
    if (key === 'b') return { type: 'OPEN_FIELD_GUIDE' };
    if (key === 'v') return { type: 'TOGGLE_FP_MODE', viaSecretWasd: false };
    if (WASD_KEYS.has(key)) return { type: 'TOGGLE_FP_MODE', viaSecretWasd: true };
    return { type: 'NONE' };
  }

  // First-Person Cat POV controls
  if (key === 'v') return { type: 'TOGGLE_FP_MODE', viaSecretWasd: false };
  if (key === 'f') return { type: 'FP_TOGGLE_SKETCH_MODE' };
  if (key === 'e') return { type: 'FP_INTERACT' };
  if (key === 'g') return { type: 'FP_DROP_PROP' };
  if (key === 'b') return { type: 'OPEN_FIELD_GUIDE' };
  if (key === 'n') return { type: 'FP_TOGGLE_COMPASS' };
  if (key === 'l') return { type: 'FP_ACTIVATE_LOW_TIDE_CHARM' };
  if (key === 'k') return { type: 'TOGGLE_PHOTO_MODE' };
  if (key === 'x' && ctx.isStarlight && ctx.hasActiveShootingStar) {
    return { type: 'WISH_SHOOTING_STAR' };
  }

  return { type: 'NONE' };
}

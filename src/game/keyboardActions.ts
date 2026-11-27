import { type Player } from './ticTacToe';
import { type SouvenirType } from './souvenirs';
import { type GameOutcome } from './roundStateMachine';

export interface KeyboardGuardInput {
  key: string;
  isRepeat: boolean;
  isFormTarget: boolean;
  inTitleScreen: boolean;
  hasModalOpen: boolean;
  isBagModalOpen: boolean;
  isImprovementsOpen: boolean;
  isAnimatingMove: boolean;
  gameOutcome: GameOutcome;
  cameraMode: 'board' | 'firstPersonCat';
  currentTurn: Player;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
}

export type KeyboardAction =
  | { type: 'CLOSE_OVERLAYS' }
  | { type: 'TOGGLE_BAG' }
  | { type: 'TOGGLE_CAMERA_MODE' }
  | { type: 'SECRET_WASD_EXPLORE' }
  | { type: 'INTERACT_NEAREST'; preventDefault: boolean }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'CYCLE_TIME_OF_DAY' }
  | { type: 'TOGGLE_FULLSCREEN' }
  | { type: 'COLLECT_SOUVENIR'; souvenir: SouvenirType; preventDefault: boolean }
  | { type: 'PRE_BUFFER_SOUVENIR_COLLECT'; preventDefault: boolean }
  | { type: 'NEXT_ROUND'; preventDefault: boolean }
  | { type: 'SELECT_CELL'; index: number }
  | { type: 'TOGGLE_KEY_HINTS' }
  | { type: 'PET_CHARACTER'; who: 'cat' | 'dog' };

/**
 * Returns true when a keyboard event originated inside an editable form field
 * or contenteditable region where global game shortcuts must yield to typing.
 */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Pure keyboard shortcut precedence resolver for Claws in the Sand.
 */
export function resolveKeyboardAction(input: KeyboardGuardInput): KeyboardAction | null {
  if (input.inTitleScreen || input.isRepeat) {
    return null;
  }

  const { key } = input;
  if (key === 'Escape') {
    return { type: 'CLOSE_OVERLAYS' };
  }

  if (input.isFormTarget) {
    return null;
  }

  // Prevent modal stacking: [B] cannot open Treasure Bag if Improvements modal is open.
  if (input.hasModalOpen) {
    if (input.isImprovementsOpen) return null;
    if (input.isBagModalOpen && (key === 'b' || key === 'B')) {
      return { type: 'TOGGLE_BAG' };
    }
    return null;
  }

  if (key === 'v' || key === 'V') {
    return { type: 'TOGGLE_CAMERA_MODE' };
  }

  // In First-Person Cat mode, Space, C, Ctrl, and WASD/Arrows belong to movement, jump/pounce & stalk.
  if (input.cameraMode === 'firstPersonCat') {
    if (key === 'e' || key === 'E') return { type: 'INTERACT_NEAREST', preventDefault: true };
    if (key === 'm' || key === 'M') return { type: 'TOGGLE_MUTE' };
    if (key === 't' || key === 'T') return { type: 'CYCLE_TIME_OF_DAY' };
    if (key === 'f' || key === 'F') return { type: 'TOGGLE_FULLSCREEN' };
    return null;
  }

  // Secret WASD walk-away from the board into First-Person Cat POV
  if (
    key === 'w' ||
    key === 'W' ||
    key === 'a' ||
    key === 'A' ||
    key === 's' ||
    key === 'S' ||
    key === 'd' ||
    key === 'D'
  ) {
    return { type: 'SECRET_WASD_EXPLORE' };
  }

  if (key === ' ' || key === 'Enter') {
    if (input.souvenir) {
      if (!input.souvenirCollected) {
        return { type: 'COLLECT_SOUVENIR', souvenir: input.souvenir, preventDefault: true };
      }
      return { type: 'NEXT_ROUND', preventDefault: true };
    }
    if (input.gameOutcome !== 'playing') {
      return { type: 'PRE_BUFFER_SOUVENIR_COLLECT', preventDefault: true };
    }
  }

  if (key >= '1' && key <= '9') {
    return { type: 'SELECT_CELL', index: Number(key) - 1 };
  }

  const lower = key.toLowerCase();
  if (lower === 'm') return { type: 'TOGGLE_MUTE' };
  if (lower === 'r') {
    if (!input.isAnimatingMove && (input.gameOutcome === 'playing' || input.souvenirCollected)) {
      return { type: 'NEXT_ROUND', preventDefault: false };
    }
    return null;
  }
  if (lower === 'b') return { type: 'TOGGLE_BAG' };
  if (lower === 'h') return { type: 'TOGGLE_KEY_HINTS' };
  if (lower === 'f') return { type: 'TOGGLE_FULLSCREEN' };
  if (lower === 't') return { type: 'CYCLE_TIME_OF_DAY' };
  if (lower === 'p') return { type: 'PET_CHARACTER', who: input.currentTurn };

  return null;
}

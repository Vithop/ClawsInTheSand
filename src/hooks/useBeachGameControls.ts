import { useEffect, useRef } from 'react';
import { type Player } from '../game/ticTacToe';
import { type SouvenirType } from '../game/souvenirs';
import { type GameOutcome } from '../game/roundStateMachine';
import { isEditableEventTarget, resolveKeyboardAction } from '../game/keyboardActions';

interface BeachGameControlsOptions {
  inTitleScreen: boolean;
  hasModalOpen: boolean;
  isBagModalOpen?: boolean;
  isImprovementsOpen?: boolean;
  isAnimatingMove?: boolean;
  gameOutcome?: GameOutcome;
  cameraMode?: 'board' | 'firstPersonCat';
  currentTurn: Player;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  onCellSelect: (index: number) => void;
  onCollectSouvenir: (type: SouvenirType) => void;
  onPreBufferSouvenirCollect?: () => void;
  onNextRound: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onCycleTimeOfDay: () => void;
  onPetCharacter: (who: 'cat' | 'dog') => void;
  onToggleKeyHints: () => void;
  onToggleBag: () => void;
  onToggleCameraMode?: () => void;
  onSecretWasdExplore?: () => void;
  onInteractNearest?: () => void;
  onCloseOverlays: () => void;
}

/**
 * Composes global keyboard controls for cell scratching, souvenir collection,
 * atmosphere toggling, companion petting, camera mode toggling, and modal dismissal.
 * Uses a ref-backed callback snapshot so transient prompt updates never rebind or drop keys.
 */
export function useBeachGameControls(options: BeachGameControlsOptions) {
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      const current = optionsRef.current;
      const isFormTarget = isEditableEventTarget(e.target);

      const action = resolveKeyboardAction({
        key: e.key,
        isRepeat: e.repeat,
        isFormTarget,
        inTitleScreen: current.inTitleScreen,
        hasModalOpen: current.hasModalOpen,
        isBagModalOpen: current.isBagModalOpen ?? false,
        isImprovementsOpen: current.isImprovementsOpen ?? false,
        isAnimatingMove: current.isAnimatingMove ?? false,
        gameOutcome: current.gameOutcome ?? 'playing',
        cameraMode: current.cameraMode ?? 'board',
        currentTurn: current.currentTurn,
        souvenir: current.souvenir,
        souvenirCollected: current.souvenirCollected,
      });
      if (!action) return;

      if ('preventDefault' in action && action.preventDefault) {
        e.preventDefault();
      }

      switch (action.type) {
        case 'CLOSE_OVERLAYS':
          current.onCloseOverlays();
          break;
        case 'TOGGLE_BAG':
          current.onToggleBag();
          break;
        case 'TOGGLE_CAMERA_MODE':
          current.onToggleCameraMode?.();
          break;
        case 'SECRET_WASD_EXPLORE':
          current.onSecretWasdExplore?.();
          break;
        case 'INTERACT_NEAREST':
          current.onInteractNearest?.();
          break;
        case 'TOGGLE_MUTE':
          current.onToggleMute();
          break;
        case 'CYCLE_TIME_OF_DAY':
          current.onCycleTimeOfDay();
          break;
        case 'TOGGLE_FULLSCREEN':
          current.onToggleFullscreen();
          break;
        case 'COLLECT_SOUVENIR':
          current.onCollectSouvenir(action.souvenir);
          break;
        case 'PRE_BUFFER_SOUVENIR_COLLECT':
          current.onPreBufferSouvenirCollect?.();
          break;
        case 'NEXT_ROUND':
          current.onNextRound();
          break;
        case 'SELECT_CELL':
          current.onCellSelect(action.index);
          break;
        case 'TOGGLE_KEY_HINTS':
          current.onToggleKeyHints();
          break;
        case 'PET_CHARACTER':
          current.onPetCharacter(action.who);
          break;
      }
    };

    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);
}

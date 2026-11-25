import { useEffect } from 'react';
import { type Player } from '../game/ticTacToe';
import { type SouvenirType } from '../game/souvenirs';
import { type GameOutcome } from '../game/roundStateMachine';
import { resolveKeyboardAction } from '../game/keyboardActions';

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
  onSecretExploreStandUp?: () => void;
  onCloseOverlays: () => void;
}

/**
 * Composes global keyboard controls for cell scratching, souvenir collection,
 * atmosphere toggling, companion petting, camera mode toggling, and modal dismissal.
 */
export function useBeachGameControls({
  inTitleScreen,
  hasModalOpen,
  isBagModalOpen = false,
  isImprovementsOpen = false,
  isAnimatingMove = false,
  gameOutcome = 'playing',
  cameraMode = 'board',
  currentTurn,
  souvenir,
  souvenirCollected,
  onCellSelect,
  onCollectSouvenir,
  onPreBufferSouvenirCollect,
  onNextRound,
  onToggleMute,
  onToggleFullscreen,
  onCycleTimeOfDay,
  onPetCharacter,
  onToggleKeyHints,
  onToggleBag,
  onToggleCameraMode,
  onSecretExploreStandUp,
  onCloseOverlays,
}: BeachGameControlsOptions) {
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormTarget = Boolean(
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      );

      // Secret discovery hook: pressing WASD while seated at Buster's board stands Whiskers up to explore
      if (
        !inTitleScreen &&
        !hasModalOpen &&
        !e.repeat &&
        !isFormTarget &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        cameraMode === 'board' &&
        onSecretExploreStandUp &&
        (e.key === 'w' ||
          e.key === 'W' ||
          e.key === 'a' ||
          e.key === 'A' ||
          e.key === 's' ||
          e.key === 'S' ||
          e.key === 'd' ||
          e.key === 'D')
      ) {
        onSecretExploreStandUp();
        return;
      }

      const action = resolveKeyboardAction({
        key: e.key,
        isRepeat: e.repeat,
        isFormTarget,
        inTitleScreen,
        hasModalOpen,
        isBagModalOpen,
        isImprovementsOpen,
        isAnimatingMove,
        gameOutcome,
        cameraMode,
        currentTurn,
        souvenir,
        souvenirCollected,
      });
      if (!action) return;

      if ('preventDefault' in action && action.preventDefault) {
        e.preventDefault();
      }

      switch (action.type) {
        case 'CLOSE_OVERLAYS':
          onCloseOverlays();
          break;
        case 'TOGGLE_BAG':
          onToggleBag();
          break;
        case 'TOGGLE_CAMERA_MODE':
          onToggleCameraMode?.();
          break;
        case 'TOGGLE_MUTE':
          onToggleMute();
          break;
        case 'CYCLE_TIME_OF_DAY':
          onCycleTimeOfDay();
          break;
        case 'TOGGLE_FULLSCREEN':
          onToggleFullscreen();
          break;
        case 'COLLECT_SOUVENIR':
          onCollectSouvenir(action.souvenir);
          break;
        case 'PRE_BUFFER_SOUVENIR_COLLECT':
          onPreBufferSouvenirCollect?.();
          break;
        case 'NEXT_ROUND':
          onNextRound();
          break;
        case 'SELECT_CELL':
          onCellSelect(action.index);
          break;
        case 'TOGGLE_KEY_HINTS':
          onToggleKeyHints();
          break;
        case 'PET_CHARACTER':
          onPetCharacter(action.who);
          break;
      }
    };

    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [
    inTitleScreen,
    hasModalOpen,
    isBagModalOpen,
    isImprovementsOpen,
    isAnimatingMove,
    gameOutcome,
    cameraMode,
    currentTurn,
    souvenir,
    souvenirCollected,
    onCellSelect,
    onCollectSouvenir,
    onPreBufferSouvenirCollect,
    onNextRound,
    onToggleMute,
    onToggleFullscreen,
    onCycleTimeOfDay,
    onPetCharacter,
    onToggleKeyHints,
    onToggleBag,
    onToggleCameraMode,
    onSecretExploreStandUp,
    onCloseOverlays,
  ]);
}

import { useEffect } from 'react';
import { type Player } from '../game/ticTacToe';
import { type SouvenirType } from '../game/souvenirs';

interface BeachGameControlsOptions {
  inTitleScreen: boolean;
  hasModalOpen: boolean;
  isBagModalOpen?: boolean;
  isImprovementsOpen?: boolean;
  isAnimatingMove?: boolean;
  gameOutcome?: 'playing' | 'cat_win' | 'dog_win' | 'tie';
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
  onCloseOverlays,
}: BeachGameControlsOptions) {
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (inTitleScreen) return;

      // Ignore repeating keys to prevent runaway audio/lighting oscillation
      if (e.repeat) return;

      // Ignore global shortcut triggers when focused on form controls
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        onCloseOverlays();
        return;
      }

      // Prevent modal stacking: [B] cannot open Bag if Improvements modal is open
      if (hasModalOpen) {
        if (isImprovementsOpen) return;
        if (isBagModalOpen && (e.key === 'b' || e.key === 'B')) {
          onToggleBag();
        }
        return;
      }

      if (e.key === 'v' || e.key === 'V') {
        onToggleCameraMode?.();
        return;
      }

      // In First-Person Cat mode, Space is reserved for sand scratching
      if (cameraMode === 'firstPersonCat') {
        if (e.key === 'm' || e.key === 'M') {
          onToggleMute();
        } else if (e.key === 't' || e.key === 'T') {
          onCycleTimeOfDay();
        } else if (e.key === 'f' || e.key === 'F') {
          onToggleFullscreen();
        }
        return;
      }

      // Space / Enter for souvenir eat trigger and round restart
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (souvenir) {
          if (!souvenirCollected) {
            onCollectSouvenir(souvenir);
          } else {
            onNextRound();
          }
          return;
        } else if (gameOutcome !== 'playing') {
          // Pre-buffer immediate eat during post-game tide sequence
          onPreBufferSouvenirCollect?.();
          return;
        }
      }

      if (e.key >= '1' && e.key <= '9') {
        onCellSelect(Number(e.key) - 1);
      } else if (e.key === 'm' || e.key === 'M') {
        onToggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        // Guard against destructive resets during active move animations or match-end tide/eat
        if (!isAnimatingMove && (gameOutcome === 'playing' || souvenirCollected)) {
          onNextRound();
        }
      } else if (e.key === 'b' || e.key === 'B') {
        onToggleBag();
      } else if (e.key === 'h' || e.key === 'H') {
        onToggleKeyHints();
      } else if (e.key === 'f' || e.key === 'F') {
        onToggleFullscreen();
      } else if (e.key === 't' || e.key === 'T') {
        onCycleTimeOfDay();
      } else if (e.key === 'p' || e.key === 'P') {
        onPetCharacter(currentTurn);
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
    onCloseOverlays,
  ]);
}

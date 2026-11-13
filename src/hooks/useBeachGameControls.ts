import { useEffect } from 'react';
import { type Player } from '../game/ticTacToe';
import { type SouvenirType } from '../game/souvenirs';

interface BeachGameControlsOptions {
  inTitleScreen: boolean;
  hasModalOpen: boolean;
  currentTurn: Player;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  onCellSelect: (index: number) => void;
  onCollectSouvenir: (type: SouvenirType) => void;
  onNextRound: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onCycleTimeOfDay: () => void;
  onPetCharacter: (who: 'cat' | 'dog') => void;
  onToggleKeyHints: () => void;
  onToggleBag: () => void;
  onCloseOverlays: () => void;
}

/**
 * Composes global keyboard controls for cell scratching, souvenir collection,
 * atmosphere toggling, companion petting, and modal dismissal.
 */
export function useBeachGameControls({
  inTitleScreen,
  hasModalOpen,
  currentTurn,
  souvenir,
  souvenirCollected,
  onCellSelect,
  onCollectSouvenir,
  onNextRound,
  onToggleMute,
  onToggleFullscreen,
  onCycleTimeOfDay,
  onPetCharacter,
  onToggleKeyHints,
  onToggleBag,
  onCloseOverlays,
}: BeachGameControlsOptions) {
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (inTitleScreen) return;

      if (e.key === 'Escape') {
        onCloseOverlays();
        return;
      }

      if (hasModalOpen) {
        if (e.key === 'b' || e.key === 'B') {
          onToggleBag();
        }
        return;
      }

      if (souvenir && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        if (!souvenirCollected) {
          onCollectSouvenir(souvenir);
        } else {
          onNextRound();
        }
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        onCellSelect(Number(e.key) - 1);
      } else if (e.key === 'm' || e.key === 'M') {
        onToggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        onNextRound();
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
    currentTurn,
    souvenir,
    souvenirCollected,
    onCellSelect,
    onCollectSouvenir,
    onNextRound,
    onToggleMute,
    onToggleFullscreen,
    onCycleTimeOfDay,
    onPetCharacter,
    onToggleKeyHints,
    onToggleBag,
    onCloseOverlays,
  ]);
}

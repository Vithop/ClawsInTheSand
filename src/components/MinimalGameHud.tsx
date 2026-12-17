import { useEffect, useState } from 'react';
import type { RoundState } from '../game/roundStateMachine';
import type { IslandLiveHudSnapshot } from '../game/scene/islandRuntimeController';
import type { WorldProgress } from '../game/worldProgress';
import type { FpGamepadHandlers } from '../hooks/useFpGamepadHandlers';
import { BoardHudStrip } from './BoardHudStrip';
import { FpHudOverlay } from './FpHudOverlay';
import { LoungingKittensCorner } from './LoungingKittensCorner';
import { MobileExplorationGamepad } from './MobileExplorationGamepad';

export interface MinimalGameHudProps {
  visible: boolean;
  viewMode: 'board' | 'fp';
  roundState: RoundState;
  worldProgress: WorldProgress;
  islandHud: IslandLiveHudSnapshot;
  showKeyHints: boolean;
  audioCaption: string | null;
  gamepadHandlers: FpGamepadHandlers;
  onOpenPause: () => void;
  onOpenJournal: () => void;
  onOpenCoronation: () => void;
  onHint: () => void;
  onNewRound: () => void;
  onCollectSouvenir: () => void;
  onToggleFpMode: () => void;
  onTriggerInteract: () => void;
  onOpenPhotoMode: () => void;
  onToggleCompass: () => void;
  onToggleSketch: () => void;
  onCycleSky: () => void;
  onActivateLowTide: () => void;
  onWishShootingStar: () => void;
}

function useIsCompactTouchViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  useEffect(() => {
    const check = () => {
      const coarse =
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      setCompact(window.innerWidth < 768 || (coarse && window.innerWidth < 1024));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return compact;
}

/**
 * Minimal clutter-free in-game HUD switching seamlessly between Board POV and FP Cat POV
 * (auto-selecting MobileExplorationGamepad on <768px / coarse-pointer viewports).
 */
export function MinimalGameHud({
  visible,
  viewMode,
  roundState,
  worldProgress,
  islandHud,
  showKeyHints,
  audioCaption,
  gamepadHandlers,
  onOpenPause,
  onOpenJournal,
  onOpenCoronation,
  onHint,
  onNewRound,
  onCollectSouvenir,
  onToggleFpMode,
  onTriggerInteract,
  onOpenPhotoMode,
  onToggleCompass,
  onToggleSketch,
  onCycleSky,
  onActivateLowTide,
  onWishShootingStar,
}: MinimalGameHudProps) {
  const isMobileViewport = useIsCompactTouchViewport();

  if (!visible) return null;

  if (viewMode === 'fp') {
    if (isMobileViewport) {
      return (
        <MobileExplorationGamepad
          snapshot={islandHud}
          worldProgress={worldProgress}
          handlers={gamepadHandlers}
          onOpenPause={onOpenPause}
          onOpenJournal={onOpenJournal}
          onOpenPhotoMode={onOpenPhotoMode}
          onToggleCompass={onToggleCompass}
          onCycleSky={onCycleSky}
          onActivateLowTide={onActivateLowTide}
          onReturnBoard={onToggleFpMode}
        />
      );
    }

    return (
      <FpHudOverlay
        snapshot={islandHud}
        worldProgress={worldProgress}
        showKeyHints={showKeyHints}
        audioCaption={audioCaption}
        onOpenPause={onOpenPause}
        onOpenCoronation={onOpenCoronation}
        onReturnBoard={onToggleFpMode}
        onTriggerInteract={onTriggerInteract}
        onOpenPhotoMode={onOpenPhotoMode}
        onToggleCompass={onToggleCompass}
        onToggleSketch={onToggleSketch}
        onWishShootingStar={onWishShootingStar}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-testid="seashell-esc-btn"
          onClick={onOpenPause}
          aria-label="ESC — Open Pause Menu"
          className="sand-carved-pill font-sand-title pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold hover:scale-[1.03] sm:px-3.5 sm:text-base"
        >
          <span aria-hidden="true">🐚</span>
          <span>{showKeyHints ? 'ESC' : 'Menu'}</span>
        </button>

        <div className="flex flex-1 justify-center">
          <BoardHudStrip
            roundState={roundState}
            showKeyHints={showKeyHints}
            onHint={onHint}
            onNewRound={onNewRound}
            onCollectSouvenir={onCollectSouvenir}
          />
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {worldProgress.isKingOfTheBeach && (
            <button
              type="button"
              data-testid="open-coronation-btn"
              onClick={onOpenCoronation}
              className="sand-carved-pill font-sand-title pointer-events-auto rounded-full px-2.5 py-0.5 text-xs font-bold hover:scale-105"
            >
              👑 King
            </button>
          )}
          <LoungingKittensCorner kittensFound={worldProgress.kittensFound} />
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        {audioCaption && (
          <div
            role="status"
            aria-live="polite"
            data-testid="audio-caption-pill"
            className="sand-carved-pill font-sand-hand rounded-full px-3.5 py-1 text-sm"
          >
            🔊 {audioCaption}
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onNewRound}
            className="sand-carved-pill font-sand-hand min-h-10 rounded-full px-4 py-1.5 text-sm font-semibold hover:scale-[1.02] sm:text-base"
          >
            🏖️ Carve New Board{showKeyHints ? ' [R]' : ''}
          </button>

          {worldProgress.round1Completed && (
            <button
              type="button"
              data-testid="hud-explore-btn"
              onClick={onToggleFpMode}
              className="sand-carved-pill font-sand-hand min-h-10 rounded-full px-4 py-1.5 text-sm font-bold hover:scale-[1.02] sm:text-base"
            >
              🐾 Stand Up &amp; Explore{showKeyHints ? ' [V]' : ''}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import type { RoundState } from '../game/roundStateMachine';
import { BoardHudStrip } from './BoardHudStrip';

export interface MinimalGameHudProps {
  visible: boolean;
  roundState: RoundState;
  round1Completed: boolean;
  showKeyHints: boolean;
  audioCaption: string | null;
  onOpenPause: () => void;
  onHint: () => void;
  onNewRound: () => void;
  onCollectSouvenir: () => void;
  onExplore: () => void;
}

/**
 * Minimal clutter-free in-game HUD:
 * - Top-left: sculpted seashell ESC pause badge (`data-testid="seashell-esc-btn"`)
 * - Top-center: compact BoardHudStrip
 * - Bottom: unified non-overlapping flex row with Carve New Board & post-Round-1 Explore button
 * - Opt-in Audio Captions Pill (#98)
 */
export function MinimalGameHud({
  visible,
  roundState,
  round1Completed,
  showKeyHints,
  audioCaption,
  onOpenPause,
  onHint,
  onNewRound,
  onCollectSouvenir,
  onExplore,
}: MinimalGameHudProps) {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Seashell ESC + Board Score Strip */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-testid="seashell-esc-btn"
          onClick={onOpenPause}
          aria-label="Open Pause Menu"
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

        <div className="w-16 shrink-0 sm:w-20" aria-hidden="true" />
      </div>

      {/* Bottom Row: Audio Captions Pill (#98) + Unified Action Row */}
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

          {/* Revealed strictly after Round 1 completion (preserves zero-spoiler Round 1!) */}
          {round1Completed && (
            <button
              type="button"
              data-testid="hud-explore-btn"
              onClick={onExplore}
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

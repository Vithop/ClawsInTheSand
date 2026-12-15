import React from 'react';
import { type MinigameHudState } from '../game/minigames/minigameTypes';

interface MinigameStationHudProps {
  hud: MinigameHudState;
  onAction: (actionId: string) => void;
  onExit: () => void;
}

/**
 * Lightweight contextual overlay rendered during in-world 3D mini-game stations.
 */
export const MinigameStationHud: React.FC<MinigameStationHudProps> = ({
  hud,
  onAction,
  onExit,
}) => {
  return (
    <div
      data-testid="minigame-station-hud"
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4"
    >
      {/* Top Station Banner (drops below top corner ESC/Crown pills on < 640px mobile) */}
      <div className="mt-11 sm:mt-0 mx-auto max-w-xl w-full rounded-2xl bg-amber-50/92 backdrop-blur-sm border-2 border-amber-400/80 px-3.5 sm:px-4 py-2 sm:py-2.5 shadow-xl text-center">
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-x-3 gap-y-1">
          <span className="font-sand-title text-sm sm:text-lg font-bold text-amber-950 sm:whitespace-nowrap">
            {hud.title}
          </span>
          <span className="rounded-full bg-amber-200 px-2.5 sm:px-3 py-0.5 text-xs font-bold text-amber-950 whitespace-nowrap">
            {hud.scoreLabel}
          </span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-amber-900 mt-1">{hud.subtitle}</p>
      </div>

      {/* Bottom Controls & Action Strip */}
      <div className="pointer-events-auto mx-auto flex flex-col items-center gap-2">
        {hud.actionButtons && hud.actionButtons.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.actionButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-testid={`minigame-action-${btn.id}`}
                onClick={() => onAction(btn.id)}
                className="rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm px-4 py-1.5 shadow-md cursor-pointer active:scale-95"
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          {hud.status !== 'playing' && (
            <button
              type="button"
              data-testid="minigame-retry-btn"
              onClick={() => onAction('retry')}
              className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-4 py-1.5 shadow-md cursor-pointer"
            >
              Play Again
            </button>
          )}
          <button
            type="button"
            data-testid="minigame-exit-btn"
            onClick={onExit}
            className="rounded-full bg-amber-950/90 hover:bg-amber-900 text-amber-100 font-bold text-xs sm:text-sm px-4 py-1.5 shadow-md cursor-pointer"
          >
            Return to Beach [Esc]
          </button>
        </div>

        <div className="rounded-full bg-amber-950/75 text-amber-100 px-3 py-0.5 text-[11px]">
          {hud.controlsHint}
        </div>
      </div>
    </div>
  );
};

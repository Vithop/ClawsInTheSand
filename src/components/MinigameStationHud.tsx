import React from 'react';
import { type MinigameHudState } from '../game/minigames/minigameTypes';

interface MinigameStationHudProps {
  hud: MinigameHudState | null;
  onExit: () => void;
  onRetry: () => void;
}

const TONE_CLASS: Record<string, string> = {
  amber: 'bg-amber-300 hover:bg-amber-200 text-amber-950 border-amber-800/40',
  coral: 'bg-rose-200 hover:bg-rose-100 text-rose-950 border-rose-700/40',
  azure: 'bg-sky-200 hover:bg-sky-100 text-sky-950 border-sky-700/40',
  pearl: 'bg-teal-100 hover:bg-teal-50 text-teal-950 border-teal-700/40',
  emerald: 'bg-emerald-200 hover:bg-emerald-100 text-emerald-950 border-emerald-800/40',
};

export const MinigameStationHud: React.FC<MinigameStationHudProps> = ({
  hud,
  onExit,
  onRetry,
}) => {
  if (!hud) return null;

  return (
    <div
      data-testid={`minigame-hud-${hud.minigameId}`}
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-5"
    >
      {/* Top Station Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 pl-14">
        <div className="pointer-events-auto px-4 py-2 rounded-2xl bg-amber-100/95 border-2 border-amber-800/40 text-amber-950 shadow-lg">
          <div className="text-sm sm:text-base font-black leading-tight">{hud.title}</div>
          <div className="text-xs font-bold text-amber-900">
            {hud.subtitle} · {hud.roundLabel} · {hud.scoreLabel}
          </div>
        </div>

        <button
          type="button"
          data-testid="minigame-exit-btn"
          onClick={onExit}
          className="pointer-events-auto px-4 py-2 rounded-full bg-amber-900 hover:bg-amber-950 text-amber-50 text-xs sm:text-sm font-bold shadow-lg cursor-pointer touch-manipulation"
        >
          ← Stand Back [Esc]
        </button>
      </div>

      {/* Bottom Interactive Controls & Status */}
      <div className="flex flex-col items-center gap-2 pb-2">
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto px-4 py-1.5 rounded-full bg-amber-50/95 border-2 border-amber-800/40 text-amber-950 text-xs sm:text-sm font-black shadow-lg text-center max-w-xl"
        >
          {hud.statusText}
        </div>

        {hud.phase === 'won' ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="minigame-claim-btn"
              onClick={onExit}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-amber-950 border-2 border-amber-900/40 font-black text-sm shadow-xl cursor-pointer"
            >
              ✨ Claim Shell Rune &amp; Continue
            </button>
          </div>
        ) : hud.canRetry ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="minigame-retry-btn"
              onClick={onRetry}
              className="px-6 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-amber-950 border-2 border-amber-900/40 font-black text-sm shadow-xl cursor-pointer"
            >
              🔄 Try Again [R]
            </button>
          </div>
        ) : (
          hud.actionButtons.length > 0 && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-2xl">
              {hud.actionButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  data-testid={btn.id}
                  disabled={btn.disabled}
                  onClick={btn.onPress}
                  className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border-2 text-xs sm:text-sm font-black shadow-md transition-transform active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer touch-manipulation ${
                    TONE_CLASS[btn.tone ?? 'amber']
                  } ${btn.active ? 'ring-3 ring-amber-500 scale-105' : ''}`}
                >
                  <span className="opacity-70 mr-1">[{btn.keyHint}]</span>
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};

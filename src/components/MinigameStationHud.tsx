import { Heart, LogOut } from 'lucide-react';
import type { MinigameHudState } from '../game/minigames/minigameTypes';

interface MinigameStationHudProps {
  state: MinigameHudState;
  onAction: (actionId: string) => void;
  onExit: () => void;
}

/**
 * Diegetic, zero-overlap HUD for all 4 in-world 3D mini-games.
 * Uses mt-11 sm:mt-0 on mobile so it clears the top-left seashell button & top-right rune pill.
 */
export function MinigameStationHud({ state, onAction, onExit }: MinigameStationHudProps) {
  return (
    <div
      data-testid="minigame-hud"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5"
    >
      {/* Top Banner */}
      <div className="mt-11 flex flex-col items-center gap-1.5 sm:mt-0">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-950/35 bg-[#f4d79e]/92 px-4 py-2 shadow-md">
          <span className="font-sand-title text-base text-amber-950 sm:text-lg">{state.title}</span>
          {state.scoreLine && (
            <span className="rounded-full bg-amber-900/15 px-2.5 py-0.5 font-sand-hand text-sm font-semibold text-amber-950">
              {state.scoreLine}
            </span>
          )}
          {typeof state.hearts === 'number' && typeof state.maxHearts === 'number' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-rose-700">
              {Array.from({ length: state.maxHearts }, (_, i) => (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 ${
                    i < state.hearts! ? 'fill-rose-500 text-rose-600' : 'text-rose-300'
                  }`}
                />
              ))}
            </span>
          )}
          <button
            type="button"
            onClick={onExit}
            className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-950/30 bg-amber-50/80 px-2.5 py-0.5 font-sand-hand text-xs font-semibold text-amber-950 hover:bg-amber-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit [Esc]
          </button>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="rounded-full border border-amber-950/25 bg-[#fff5dc]/90 px-3.5 py-1 font-sand-hand text-sm text-amber-950 shadow-sm"
        >
          {state.statusLine}
        </div>
      </div>

      {/* Bottom Action Controls */}
      {state.actions.length > 0 && (
        <div className="mb-1 flex justify-center">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-950/35 bg-[#f4d79e]/92 px-3 py-2 shadow-md">
            {state.actions.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={action.disabled}
                onClick={() => onAction(action.id)}
                className={`rounded-xl border px-3 py-1.5 font-sand-hand text-sm font-semibold transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                  action.tone === 'accent'
                    ? 'border-emerald-800/40 bg-emerald-500/85 text-white hover:bg-emerald-500'
                    : action.tone === 'secondary'
                      ? 'border-amber-950/30 bg-amber-50/85 text-amber-950 hover:bg-amber-100'
                      : 'border-amber-950/35 bg-amber-400/85 text-amber-950 hover:bg-amber-400'
                }`}
              >
                {action.label}
                {action.keyHint && (
                  <span className="ml-1.5 rounded bg-amber-950/15 px-1 text-xs">
                    {action.keyHint}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import type { MoodEmoteBubble } from '../hooks/useMoodEmotes';

export interface MoodEmoteOverlayProps {
  emotes: readonly MoodEmoteBubble[];
}

export function MoodEmoteOverlay({ emotes }: MoodEmoteOverlayProps) {
  if (emotes.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-15 overflow-hidden">
      {emotes.map((e) => (
        <div
          key={e.id}
          className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform duration-500"
          style={{ left: `${e.xPct}%`, top: `${e.yPct}%` }}
        >
          <span className="text-3xl drop-shadow">{e.emoji}</span>
          {e.label && (
            <span className="sand-carved-pill font-sand-title mt-0.5 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap">
              {e.label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

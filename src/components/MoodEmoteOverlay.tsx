import React from 'react';

export interface MoodEmoteItem {
  id: number;
  glyph: string;
  zone: 'cat' | 'dog' | 'center';
  offsetX: number;
}

interface MoodEmoteOverlayProps {
  emotes: MoodEmoteItem[];
}

export const MoodEmoteOverlay: React.FC<MoodEmoteOverlayProps> = ({ emotes }) => {
  if (emotes.length === 0) return null;

  const zonePositionClass: Record<MoodEmoteItem['zone'], string> = {
    cat: 'left-1/4 top-28 sm:top-32',
    dog: 'left-3/4 top-28 sm:top-32',
    center: 'left-1/2 top-1/2',
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none overflow-hidden" aria-hidden="true">
      {emotes.map((emote) => (
        <span
          key={emote.id}
          style={{ marginLeft: `${emote.offsetX}px` }}
          className={`absolute ${zonePositionClass[emote.zone]} text-2xl sm:text-3xl drop-shadow-md animate-float-emote select-none`}
        >
          {emote.glyph}
        </span>
      ))}
    </div>
  );
};

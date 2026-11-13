import { useCallback, useEffect, useRef, useState } from 'react';
import { type MoodEmoteItem } from '../components/MoodEmoteOverlay';

/**
 * Manages transient floating mood emotes (hearts, sparkles, music notes)
 * with automatic cleanup on expiry and unmount.
 */
export function useMoodEmotes() {
  const [emotes, setEmotes] = useState<MoodEmoteItem[]>([]);
  const emoteIdRef = useRef<number>(0);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const spawnEmotes = useCallback((glyphs: string[], zone: MoodEmoteItem['zone']) => {
    const created: MoodEmoteItem[] = glyphs.map((glyph, idx) => ({
      id: ++emoteIdRef.current,
      glyph,
      zone,
      offsetX: (idx - (glyphs.length - 1) / 2) * 34 + (Math.random() - 0.5) * 10,
    }));

    setEmotes((prev) => [...prev.slice(-12), ...created]);
    const ids = new Set(created.map((c) => c.id));
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      setEmotes((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 1300);
    timersRef.current.add(timer);
  }, []);

  return { emotes, spawnEmotes };
}

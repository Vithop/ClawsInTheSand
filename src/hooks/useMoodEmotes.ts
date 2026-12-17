import { useCallback, useEffect, useRef, useState } from 'react';

export interface MoodEmoteBubble {
  id: number;
  emoji: string;
  label?: string;
  xPct: number;
  yPct: number;
}

export function useMoodEmotes() {
  const [emotes, setEmotes] = useState<MoodEmoteBubble[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Set<number>>(new Set());

  const spawnEmote = useCallback(
    (
      emoji: string,
      options?: { xPct?: number; yPct?: number; label?: string; durationMs?: number },
    ) => {
      const id = nextIdRef.current++;
      const bubble: MoodEmoteBubble = {
        id,
        emoji,
        label: options?.label,
        xPct: options?.xPct ?? 46 + Math.random() * 8,
        yPct: options?.yPct ?? 36 + Math.random() * 8,
      };
      setEmotes((prev) => [...prev.slice(-8), bubble]);

      const timer = window.setTimeout(() => {
        timersRef.current.delete(timer);
        setEmotes((prev) => prev.filter((item) => item.id !== id));
      }, options?.durationMs ?? 1350);
      timersRef.current.add(timer);
    },
    [],
  );

  const spawnBurst = useCallback(
    (emojis: readonly string[], centerX = 50, centerY = 42, label?: string) => {
      emojis.forEach((emoji, idx) => {
        spawnEmote(emoji, {
          xPct: centerX + (idx - (emojis.length - 1) / 2) * 7,
          yPct: centerY - (idx % 2) * 5,
          label: idx === 0 ? label : undefined,
          durationMs: 1450 + idx * 90,
        });
      });
    },
    [spawnEmote],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  return { emotes, spawnEmote, spawnBurst };
}

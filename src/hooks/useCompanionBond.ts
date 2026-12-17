import { useCallback, useRef, useState } from 'react';
import { soundEffects } from '../audio/soundEffects';
import {
  canTriggerPetReaction,
  shouldTriggerBuddyCombo,
  type PettableCharacter,
} from '../game/interactionGuards';

const BUDDY_COMBO_EMOTES = ['💖', '🐾', '🌟', '🎉'] as const;

export function useCompanionBond(options: {
  onBuddyCelebration: () => void;
  onSpawnEmote: (emoji: string, opts?: { xPct?: number; yPct?: number; label?: string }) => void;
  onSpawnBurst: (
    emojis: readonly string[],
    centerX?: number,
    centerY?: number,
    label?: string,
  ) => void;
}) {
  const [bondCount, setBondCount] = useState(0);
  const lastPetMsRef = useRef<Record<PettableCharacter, number>>({ cat: -1000, dog: -1000 });
  const prevPettedRef = useRef<PettableCharacter | null>(null);
  const bondCountRef = useRef(0);

  const petCompanion = useCallback(
    (who: PettableCharacter) => {
      const now = performance.now();
      if (!canTriggerPetReaction(lastPetMsRef.current[who], now, 350)) {
        return;
      }
      lastPetMsRef.current[who] = now;

      const nextCount = bondCountRef.current + 1;
      bondCountRef.current = nextCount;
      setBondCount(nextCount);

      if (who === 'cat') {
        soundEffects.playCatPurr(true);
      } else {
        soundEffects.playDogBark({ x: 0, y: 0.5, z: -1.34 });
      }

      const isBuddyCombo = shouldTriggerBuddyCombo(prevPettedRef.current, who, nextCount);
      prevPettedRef.current = who;

      if (isBuddyCombo) {
        soundEffects.playSparkleChime();
        options.onBuddyCelebration();
        options.onSpawnBurst(BUDDY_COMBO_EMOTES, 50, 36, 'Best Beach Buddies!');
      } else {
        options.onSpawnEmote(who === 'cat' ? '😻' : '💛', {
          xPct: who === 'cat' ? 62 : 50,
          yPct: who === 'cat' ? 74 : 26,
        });
      }
    },
    [options],
  );

  const petAlternating = useCallback(() => {
    const next: PettableCharacter = prevPettedRef.current === 'dog' ? 'cat' : 'dog';
    petCompanion(next);
  }, [petCompanion]);

  return { bondCount, petCompanion, petAlternating };
}

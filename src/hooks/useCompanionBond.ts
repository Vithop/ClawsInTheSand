import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { canTriggerPetReaction, shouldTriggerBuddyCombo } from '../game/interactionGuards';
import { BUDDY_COMBO_NOTICE, PET_NOTICES } from '../game/bannerCopy';
import { type BeachScene3D } from '../game/scene/beachScene3D';

interface UseCompanionBondOptions {
  sceneRef: MutableRefObject<BeachScene3D | null>;
  spawnEmotes: (symbols: string[], anchor: 'cat' | 'dog' | 'center') => void;
  setBannerNotice: (msg: string | null) => void;
}

/**
 * Composes companion petting reactions, cooldown throttling, bond hearts, and Best Beach Buddies combos.
 */
export function useCompanionBond({
  sceneRef,
  spawnEmotes,
  setBannerNotice,
}: UseCompanionBondOptions) {
  const [bondCount, setBondCount] = useState<number>(0);
  const [recentlyPetted, setRecentlyPetted] = useState<'cat' | 'dog' | null>(null);
  const bondCountRef = useRef<number>(0);
  const lastPetWhoRef = useRef<'cat' | 'dog' | null>(null);
  const lastPetMsRef = useRef<Record<'cat' | 'dog', number>>({ cat: 0, dog: 0 });
  const petStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (petStatusTimeoutRef.current) clearTimeout(petStatusTimeoutRef.current);
    };
  }, []);

  const handlePetCharacter = useCallback(
    (who: 'cat' | 'dog') => {
      const nowMs = Date.now();
      if (!canTriggerPetReaction(lastPetMsRef.current[who], nowMs)) return;
      lastPetMsRef.current[who] = nowMs;

      const nextBond = bondCountRef.current + 1;
      bondCountRef.current = nextBond;
      setBondCount(nextBond);

      const isBuddyCombo = shouldTriggerBuddyCombo(lastPetWhoRef.current, who, nextBond);
      lastPetWhoRef.current = who;

      if (isBuddyCombo) {
        sceneRef.current?.triggerCharacterPet('cat');
        sceneRef.current?.triggerCharacterPet('dog');
        spawnEmotes(['💖', '🐾', '🌟', '🎉'], 'center');
        setBannerNotice(BUDDY_COMBO_NOTICE);
      } else {
        sceneRef.current?.triggerCharacterPet(who);
        spawnEmotes(who === 'cat' ? ['❤️', '🎵', '🐾'] : ['❤️', '✨', '🦴'], who);
        setBannerNotice(PET_NOTICES[who]);
      }

      setRecentlyPetted(who);
      if (petStatusTimeoutRef.current) clearTimeout(petStatusTimeoutRef.current);
      petStatusTimeoutRef.current = setTimeout(() => setRecentlyPetted(null), 1600);
    },
    [sceneRef, spawnEmotes, setBannerNotice]
  );

  return { bondCount, recentlyPetted, handlePetCharacter };
}

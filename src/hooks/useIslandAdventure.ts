import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEffects } from '../audio/soundEffects';
import {
  createPlaythroughCheckpointLedger,
  publishCheckpointsToWindow,
} from '../game/coronationCheckpoints';
import {
  advanceBottleQuest,
  BOTTLE_QUESTS,
  collectKeepsake,
  completePhotoQuest,
  craftRecipe,
  LOST_KEEPSAKES,
  PHOTO_QUESTS,
  solveCoveRiddle,
  startBottleQuest,
  type CraftingRecipe,
  type KeepsakeDefinition,
} from '../game/rpg/rpgActivities';
import {
  addCraftingMaterials,
  addMasteryXp,
  canActivateLowTideCharm,
  discoverConstellation,
  discoverReefFish,
  LOW_TIDE_CHARM_DURATION_MS,
  loadRpgSandboxState,
  recordDugMound,
  saveRpgSandboxState,
  toggleLanternSlot,
  toggleTotemPerk,
  upgradeSandcastle,
  type RpgSandboxState,
} from '../game/rpg/rpgSandboxStore';
import type { RoundOutcome } from '../game/souvenirs';
import {
  appendNpcMemory,
  collectRealmRune,
  KITTEN_DEFINITIONS,
  loadWorldProgress,
  markFreeRoamDiscovered,
  markRound1Completed,
  rescueKitten,
  saveWorldProgress,
  socketAllCollectedRunes,
  type KittenId,
  type NpcId,
  type RealmId,
  type WorldProgress,
} from '../game/worldProgress';

const REEF_FISH_SPECIES = [
  'Sunburst Clownfish',
  'Turquoise Tang',
  'Starlight Mandarin',
  'Golden Sand Goby',
] as const;

const TOTEM_PERKS = [
  'perk_deep_claws',
  'perk_swift_paws',
  'perk_sunny_scent',
  'perk_tide_whisper',
] as const;

export function useIslandAdventure(options: {
  timeOfDay: 'sunny' | 'sunset' | 'starlight';
  catWins: number;
  onSetTimeOfDay: (tod: 'sunny' | 'sunset' | 'starlight') => void;
  onSpawnEmote: (emoji: string, opts?: { label?: string; xPct?: number; yPct?: number }) => void;
  onAnnouncement: (msg: string) => void;
  onCoronationTriggered?: () => void;
}) {
  const {
    timeOfDay,
    catWins,
    onSetTimeOfDay,
    onSpawnEmote,
    onAnnouncement,
    onCoronationTriggered,
  } = options;

  const checkpointLedger = useMemo(() => createPlaythroughCheckpointLedger(), []);
  const [worldProgress, setWorldProgress] = useState<WorldProgress>(loadWorldProgress);
  const [rpgState, setRpgState] = useState<RpgSandboxState>(loadRpgSandboxState);
  const [lowTideActivatedAtMs, setLowTideActivatedAtMs] = useState<number | null>(null);
  const [isLowTideActive, setIsLowTideActive] = useState(false);
  const lowTideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (lowTideTimerRef.current !== null) window.clearTimeout(lowTideTimerRef.current);
    };
  }, []);

  const progressRef = useRef(worldProgress);
  useEffect(() => {
    progressRef.current = worldProgress;
    saveWorldProgress(worldProgress);
  }, [worldProgress]);

  useEffect(() => {
    saveRpgSandboxState(rpgState);
  }, [rpgState]);

  useEffect(() => {
    publishCheckpointsToWindow(() => checkpointLedger.getSnapshot(progressRef.current));
  }, [checkpointLedger]);

  const updateRpg = useCallback((fn: (prev: RpgSandboxState) => RpgSandboxState) => {
    setRpgState((prev) => fn(prev));
  }, []);

  const recordBoardOutcome = useCallback(
    (outcome: RoundOutcome, isTwoPlayerMode: boolean) => {
      setWorldProgress((prev) => {
        let next = markRound1Completed(prev);
        if (outcome === 'cat_win' && !isTwoPlayerMode) {
          const res = collectRealmRune(next, 'sand', { isTwoPlayerMode: false });
          next = res.progress;
          checkpointLedger.recordRealmWin('sand', 'buster_board');
          if (res.newlyCollected) {
            soundEffects.playRuneChime(next.runesCollected.length);
            onSpawnEmote('✨', { label: 'Amber Sand Rune Claimed!', xPct: 50, yPct: 30 });
          }
        }
        return next;
      });
    },
    [checkpointLedger, onSpawnEmote],
  );

  const discoverFreeRoam = useCallback(() => {
    setWorldProgress((prev) => markFreeRoamDiscovered(prev));
  }, []);

  const handleRescueKitten = useCallback(
    (kittenId: KittenId) => {
      setWorldProgress((prev) => {
        const res = rescueKitten(prev, kittenId);
        if (!res.newlyRescued) return prev;
        checkpointLedger.recordKittenRescue(kittenId);
        soundEffects.playCatMeow();
        soundEffects.playSparkleChime();
        const def = KITTEN_DEFINITIONS[kittenId];
        onSpawnEmote('🐱', { label: `Rescued ${def.label}!`, xPct: 50, yPct: 38 });
        onAnnouncement(`Rescued escaped kitten: ${def.label}.`);
        return res.progress;
      });
      updateRpg((s) => addMasteryXp(s, 'bond', 2));
    },
    [checkpointLedger, onSpawnEmote, onAnnouncement, updateRpg],
  );

  const handleInteractShrine = useCallback(() => {
    setWorldProgress((prev) => {
      const res = socketAllCollectedRunes(prev);
      if (res.newlySocketed.length === 0) {
        onSpawnEmote('🏛️', {
          label: `${prev.runesSocketed.length}/5 Shell Runes Socketed`,
          xPct: 50,
          yPct: 40,
        });
        return prev;
      }

      res.newlySocketed.forEach((_, idx) => {
        window.setTimeout(
          () => soundEffects.playRuneChime(prev.runesSocketed.length + idx),
          idx * 240,
        );
      });

      if (res.triggeredCoronation) {
        checkpointLedger.recordCoronation(res.progress);
        onSetTimeOfDay('starlight');
        soundEffects.playCoronationFanfare();
        onSpawnEmote('👑', { label: 'King of the Beach! Royal Coronation!', xPct: 50, yPct: 32 });
        onAnnouncement('All 5 Shell Runes socketed! Royal Coronation triggered under Starlight!');
        onCoronationTriggered?.();
      } else {
        onSpawnEmote('✨', {
          label: `Socketed ${res.newlySocketed.length} Rune${res.newlySocketed.length > 1 ? 's' : ''}!`,
          xPct: 50,
          yPct: 38,
        });
      }
      return res.progress;
    });
  }, [checkpointLedger, onSetTimeOfDay, onSpawnEmote, onAnnouncement, onCoronationTriggered]);

  const handleMoundDug = useCallback(
    (moundId: string) => {
      updateRpg((prev) => {
        const res = recordDugMound(prev, moundId);
        if (!res.newlyDug) return prev;
        let next = addCraftingMaterials(res.state, { seaGlass: 1, shells: 1 });
        const adv = advanceBottleQuest(next, 'dig_2_mounds', 1);
        next = adv.state;
        onSpawnEmote('💎', { label: 'Buried Treasure! +1 Shell Charm', xPct: 50, yPct: 44 });
        return next;
      });
    },
    [updateRpg, onSpawnEmote],
  );

  const handleCollectKeepsake = useCallback(
    (keepsakeId: KeepsakeDefinition['id']) => {
      updateRpg((prev) => {
        const res = collectKeepsake(prev, keepsakeId);
        if (!res.newlyCollected) return prev;
        soundEffects.playSparkleChime();
        const def = LOST_KEEPSAKES.find((k) => k.id === keepsakeId);
        onSpawnEmote('🗝️', { label: `Found ${def?.name ?? 'Keepsake'}!`, xPct: 50, yPct: 42 });
        return addMasteryXp(res.state, 'nose', 2);
      });
    },
    [updateRpg, onSpawnEmote],
  );

  const handlePickupBottle = useCallback(
    (_bottleId: string) => {
      updateRpg((prev) => {
        const nextQuest =
          BOTTLE_QUESTS.find(
            (q) =>
              !prev.completedBottleQuests.includes(q.id) && prev.activeBottleQuest?.id !== q.id,
          ) ?? BOTTLE_QUESTS[0];
        soundEffects.playSparkleChime();
        onSpawnEmote('🍾', { label: `Bottle Quest: ${nextQuest.title}`, xPct: 50, yPct: 42 });
        return startBottleQuest(prev, nextQuest.id);
      });
    },
    [updateRpg, onSpawnEmote],
  );

  const handleBeachBallBooped = useCallback(() => {
    updateRpg((prev) => {
      const adv = advanceBottleQuest(addMasteryXp(prev, 'agility', 1), 'bounce_ball_5', 1);
      if (adv.completed) {
        soundEffects.playSparkleChime();
        onSpawnEmote('🌟', { label: 'Bottle Quest Complete!', xPct: 50, yPct: 38 });
      }
      return adv.state;
    });
  }, [updateRpg, onSpawnEmote]);

  const handleBusterPettedFp = useCallback(() => {
    updateRpg((prev) => {
      let next = addMasteryXp(prev, 'bond', 1);
      if (timeOfDay === 'sunset') {
        const adv = advanceBottleQuest(next, 'pet_buster_sunset', 1);
        next = adv.state;
      }
      return next;
    });
    onSpawnEmote('💖', { label: 'Buster wags happily!', xPct: 50, yPct: 44 });
  }, [timeOfDay, updateRpg, onSpawnEmote]);

  const handleBusterGiftedProp = useCallback(() => {
    updateRpg((prev) => {
      const adv = advanceBottleQuest(addMasteryXp(prev, 'bond', 3), 'gift_buster_prop', 1);
      return adv.state;
    });
    onSpawnEmote('🎁', { label: 'Buster loved your gift! +3 Bond XP', xPct: 50, yPct: 40 });
  }, [updateRpg, onSpawnEmote]);

  const handleBusterFetchComplete = useCallback(() => {
    updateRpg((prev) => {
      let next = addMasteryXp(prev, 'bond', 2);
      if (timeOfDay === 'sunset') {
        const solved = solveCoveRiddle(next, 'riddle_sunset_fetch');
        next = solved.state;
        if (solved.newlySolved) {
          soundEffects.playSparkleChime();
          onSpawnEmote('🌅', { label: 'Cove Riddle Solved: Golden Fetch!', xPct: 50, yPct: 34 });
        }
      }
      return next;
    });
    onSpawnEmote('🐶', { label: 'Good boy Buster!', xPct: 50, yPct: 45 });
  }, [timeOfDay, updateRpg, onSpawnEmote]);

  const handleSandcastleRepaired = useCallback(() => {
    updateRpg((prev) => {
      const next = upgradeSandcastle(addMasteryXp(prev, 'claw', 1));
      if (next.sandcastleLevel > prev.sandcastleLevel) {
        soundEffects.playSparkleChime();
        onSpawnEmote('🏰', {
          label: `Cove Sandcastle Level ${next.sandcastleLevel}!`,
          xPct: 50,
          yPct: 42,
        });
      }
      return next;
    });
  }, [updateRpg, onSpawnEmote]);

  const handleCampNap = useCallback(() => {
    soundEffects.playCatPurr(false);
    const nextSky =
      timeOfDay === 'sunny' ? 'sunset' : timeOfDay === 'sunset' ? 'starlight' : 'sunny';
    onSetTimeOfDay(nextSky);
    onSpawnEmote('💤', { label: `Cozy nap... now ${nextSky}!`, xPct: 50, yPct: 40 });
  }, [timeOfDay, onSetTimeOfDay, onSpawnEmote]);

  const handleCampLanternToggle = useCallback(() => {
    soundEffects.playShellTap();
    updateRpg((prev) => {
      const nextSlot = prev.placedLanterns.length % 3;
      return toggleLanternSlot(prev, nextSlot);
    });
    onSpawnEmote('🏮', { label: 'Toggled Camp Lanterns', xPct: 50, yPct: 44 });
  }, [updateRpg, onSpawnEmote]);

  const handleSkillTotemToggle = useCallback(() => {
    soundEffects.playRuneChime(1);
    updateRpg((prev) => {
      const nextPerk = TOTEM_PERKS[prev.activeTotemPerks.length % TOTEM_PERKS.length];
      return toggleTotemPerk(prev, nextPerk);
    });
    onSpawnEmote('🐚', { label: 'Totem Perk Toggled!', xPct: 50, yPct: 42 });
  }, [updateRpg, onSpawnEmote]);

  const handleCatchReefFish = useCallback(() => {
    soundEffects.playSparkleChime();
    updateRpg((prev) => {
      const nextFish =
        REEF_FISH_SPECIES.find((f) => !prev.reefFishDiscovered.includes(f)) ?? REEF_FISH_SPECIES[0];
      onSpawnEmote('🐠', { label: `Caught & Released ${nextFish}!`, xPct: 50, yPct: 42 });
      return addMasteryXp(discoverReefFish(prev, nextFish), 'agility', 2);
    });
  }, [updateRpg, onSpawnEmote]);

  const handleSpotConstellation = useCallback(
    (constellationId: string) => {
      soundEffects.playSparkleChime();
      updateRpg((prev) => addMasteryXp(discoverConstellation(prev, constellationId), 'nose', 3));
      onSpawnEmote('✨', { label: 'Constellation Discovered!', xPct: 50, yPct: 34 });
    },
    [updateRpg, onSpawnEmote],
  );

  const handleCompletePhotoQuests = useCallback(
    (matchedIds: readonly string[]) => {
      if (matchedIds.length === 0) return;
      updateRpg((prev) => {
        let next = prev;
        for (const id of matchedIds) {
          const res = completePhotoQuest(next, id);
          next = res.state;
          if (res.newlyCompleted) {
            const def = PHOTO_QUESTS.find((q) => q.id === id);
            onSpawnEmote('📸', { label: `Photo Quest: ${def?.title ?? id}!`, xPct: 50, yPct: 36 });
          }
        }
        return next;
      });
    },
    [updateRpg, onSpawnEmote],
  );

  const activateLowTideCharm = useCallback(() => {
    const now = Date.now();
    if (!canActivateLowTideCharm(catWins, lowTideActivatedAtMs, now)) {
      onSpawnEmote('🐚', {
        label: catWins < 5 ? 'Unlock Low-Tide Charm at 5 wins' : 'Low-Tide Charm recharging',
        xPct: 50,
        yPct: 44,
      });
      return false;
    }
    setLowTideActivatedAtMs(now);
    setIsLowTideActive(true);
    if (lowTideTimerRef.current !== null) window.clearTimeout(lowTideTimerRef.current);
    lowTideTimerRef.current = window.setTimeout(
      () => setIsLowTideActive(false),
      LOW_TIDE_CHARM_DURATION_MS,
    );
    soundEffects.playRuneChime(2);
    onSpawnEmote('🌊', { label: 'Low-Tide Shell Charm Active (45s)!', xPct: 50, yPct: 40 });
    return true;
  }, [catWins, lowTideActivatedAtMs, onSpawnEmote]);

  const grantRealmRune = useCallback(
    (realm: RealmId, source: 'buster_board' | 'minigame_3d') => {
      setWorldProgress((prev) => {
        const res = collectRealmRune(prev, realm);
        if (res.newlyCollected) {
          checkpointLedger.recordRealmWin(realm, source);
        }
        return res.progress;
      });
    },
    [checkpointLedger],
  );

  const recordNpcMemory = useCallback((npcId: NpcId, memory: string) => {
    setWorldProgress((prev) => appendNpcMemory(prev, npcId, memory));
  }, []);

  const handleCraftItem = useCallback(
    (recipeId: CraftingRecipe['id']) => {
      updateRpg((s) => {
        const res = craftRecipe(s, recipeId);
        if (res.crafted) {
          soundEffects.playSparkleChime();
          onSpawnEmote('🔨', { label: 'Crafted new beach item!', xPct: 50, yPct: 40 });
        }
        return res.state;
      });
    },
    [updateRpg, onSpawnEmote],
  );

  return {
    checkpointLedger,
    worldProgress,
    rpgState,
    isLowTideActive,
    recordBoardOutcome,
    discoverFreeRoam,
    grantRealmRune,
    recordNpcMemory,
    handleCraftItem,
    handleRescueKitten,
    handleInteractShrine,
    handleMoundDug,
    handleCollectKeepsake,
    handlePickupBottle,
    handleBeachBallBooped,
    handleBusterPettedFp,
    handleBusterGiftedProp,
    handleBusterFetchComplete,
    handleSandcastleRepaired,
    handleCampNap,
    handleCampLanternToggle,
    handleSkillTotemToggle,
    handleCatchReefFish,
    handleSpotConstellation,
    handleCompletePhotoQuests,
    activateLowTideCharm,
  };
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEffects } from '../audio/soundEffects';
import { npcAiManager, type AiWorkerStatus } from '../game/ai/npcAiManager';
import type { NpcDialogueContext } from '../game/ai/npcFallbackBrain';
import type { MinigameHudState, MinigameId } from '../game/minigames/minigameTypes';
import { BOTTLE_QUESTS } from '../game/rpg/rpgActivities';
import { getMasteryLevel, type RpgSandboxState } from '../game/rpg/rpgSandboxStore';
import type { BeachScene3D } from '../game/scene/beachScene3D';
import type { NpcId, RealmId, WorldProgress } from '../game/worldProgress';
import type { TimeOfDay } from '../threeJSAssets/environment/atmospherePresets';

export function usePhase4Session(options: {
  sceneRef: React.RefObject<BeachScene3D | null>;
  timeOfDay: TimeOfDay;
  worldProgress: WorldProgress;
  rpgState: RpgSandboxState;
  onGrantRealmRune: (realm: RealmId, source: 'buster_board' | 'minigame_3d') => void;
  onSpawnEmote: (emoji: string, opts?: { label?: string; xPct?: number; yPct?: number }) => void;
  onSetPlayViewMode: (mode: 'board' | 'fp') => void;
  onSetTimeOfDay: (tod: TimeOfDay) => void;
}) {
  const {
    sceneRef,
    timeOfDay,
    worldProgress,
    rpgState,
    onGrantRealmRune,
    onSpawnEmote,
    onSetPlayViewMode,
    onSetTimeOfDay,
  } = options;

  const [activeNpcId, setActiveNpcId] = useState<NpcId | null>(null);
  const [minigameHud, setMinigameHud] = useState<MinigameHudState | null>(null);
  const [fieldGuideOpen, setFieldGuideOpen] = useState(false);
  const [coronationOpen, setCoronationOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiWorkerStatus>(() => npcAiManager.getStatus());

  useEffect(() => npcAiManager.subscribeStatus(setAiStatus), []);

  // Lazy-spawn Tiny-AI Web Worker only after Free-Roam discovery
  useEffect(() => {
    if (worldProgress.discoveredFreeRoam) {
      npcAiManager.warmup();
    }
  }, [worldProgress.discoveredFreeRoam]);

  const progressRef = useRef(worldProgress);
  useEffect(() => {
    progressRef.current = worldProgress;
  }, [worldProgress]);

  const syncMinigameHud = useCallback(() => {
    const island = sceneRef.current?.getIslandRuntime();
    setMinigameHud(island ? island.minigames.getActiveHudState() : null);
  }, [sceneRef]);

  const launchMinigame = useCallback(
    (id: MinigameId | 'sand_board') => {
      setActiveNpcId(null);
      if (id === 'sand_board') {
        soundEffects.playDogBark();
        onSetPlayViewMode('board');
        return;
      }
      const island = sceneRef.current?.getIslandRuntime();
      if (!island) return;
      const aspect = Math.max(0.4, window.innerWidth / Math.max(1, window.innerHeight));
      const launched = island.launchMinigame(
        id,
        {
          timeOfDay,
          kittensFoundCount: progressRef.current.kittensFound.length,
          hasEarnedRune: progressRef.current.runesCollected.includes(
            id === 'shell_shuffle'
              ? 'castle'
              : id === 'beach_volleyball'
                ? 'surf'
                : id === 'conch_melody'
                  ? 'sky'
                  : 'deep',
          ),
          onWinRune: (realmId) => {
            onGrantRealmRune(realmId, 'minigame_3d');
            soundEffects.playRuneChime(progressRef.current.runesCollected.length);
            onSpawnEmote('✨', { label: 'Realm Shell Rune Claimed!', xPct: 50, yPct: 30 });
          },
          onSpawnBurst: (pos, count, sparkle) => {
            island.spawnSandBurst(pos, count, sparkle);
          },
          onHudChanged: syncMinigameHud,
        },
        aspect,
      );
      if (launched) {
        syncMinigameHud();
      }
    },
    [sceneRef, timeOfDay, onSetPlayViewMode, onGrantRealmRune, onSpawnEmote, syncMinigameHud],
  );

  const exitMinigame = useCallback(() => {
    const island = sceneRef.current?.getIslandRuntime();
    setMinigameHud(null);
    island?.exitMinigame();
  }, [sceneRef]);

  const handleMinigameAction = useCallback(
    (actionId: string) => {
      const island = sceneRef.current?.getIslandRuntime();
      island?.minigames.handleHudAction(actionId);
      syncMinigameHud();
    },
    [sceneRef, syncMinigameHud],
  );

  const switchToSunnyAndPlayVolleyball = useCallback(() => {
    onSetTimeOfDay('sunny');
    launchMinigame('beach_volleyball');
  }, [onSetTimeOfDay, launchMinigame]);

  const activeBottleTitle = rpgState.activeBottleQuest
    ? (BOTTLE_QUESTS.find((b) => b.id === rpgState.activeBottleQuest?.id)?.title ?? null)
    : null;

  const dialogueContext: NpcDialogueContext = useMemo(
    () => ({
      timeOfDay,
      progress: worldProgress,
      bondRank: getMasteryLevel(rpgState.xp.bond),
      activeBottleQuestTitle: activeBottleTitle,
    }),
    [timeOfDay, worldProgress, rpgState.xp.bond, activeBottleTitle],
  );

  const askNpc = useCallback(
    (npcId: NpcId, message: string) => npcAiManager.askNpc(npcId, message, dialogueContext),
    [dialogueContext],
  );

  return {
    activeNpcId,
    setActiveNpcId,
    minigameHud,
    fieldGuideOpen,
    setFieldGuideOpen,
    coronationOpen,
    setCoronationOpen,
    aiStatus,
    dialogueContext,
    askNpc,
    launchMinigame,
    exitMinigame,
    handleMinigameAction,
    switchToSunnyAndPlayVolleyball,
  };
}

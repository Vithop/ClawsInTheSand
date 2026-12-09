import { useState, useEffect, useCallback, type MutableRefObject } from 'react';
import { soundManager } from '../audio/soundEffects';
import { npcAiManager } from '../game/ai/npcAiManager';
import { type MinigameHudState } from '../game/minigames/minigameTypes';
import { type BeachScene3D, type CameraMode } from '../game/scene/beachScene3D';
import { type IslandInteractable } from '../threeJSAssets/environment/islandLandmarks';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { type GameOutcome } from '../game/roundStateMachine';
import {
  createCheckpointLedger,
  evaluateCheckpointIntegrity,
  publishReadonlyCheckpoints,
  recordCoronationCheckpoint,
  recordKittenCheckpoint,
  recordRealmWinCheckpoint,
  type PlaythroughCheckpointLedger,
} from '../game/coronationCheckpoints';
import {
  ALL_KITTENS,
  ALL_REALMS,
  collectRune,
  findKitten,
  loadWorldProgress,
  markFreeRoamDiscovered,
  markRound1Completed,
  REALM_METADATA,
  recordNpcMemory,
  resetWorldProgress,
  saveWorldProgress,
  socketNextRunes,
  type KittenId,
  type NpcId,
  type RealmId,
  type WorldProgressState,
} from '../game/worldProgress';

interface UseIslandAdventureOptions {
  sceneRef: MutableRefObject<BeachScene3D | null>;
  gameOutcome: GameOutcome;
  setCameraMode: (mode: CameraMode | ((prev: CameraMode) => CameraMode)) => void;
  setTimeOfDay: (mode: TimeOfDay) => void;
  setBannerNotice: (msg: string | null) => void;
  onLeaveBoard?: () => void;
  onStartBoardGame?: () => void;
}

/**
 * Composes RPG world progression, 5-Realm mini-games, NPC dialogue,
 * escaped kittens, and Beach Shrine coronation state.
 */
export function useIslandAdventure({
  sceneRef,
  gameOutcome,
  setCameraMode,
  setTimeOfDay,
  setBannerNotice,
  onLeaveBoard,
  onStartBoardGame,
}: UseIslandAdventureOptions) {
  const [worldProgress, setWorldProgress] = useState<WorldProgressState>(() => loadWorldProgress());
  const [checkpointLedger, setCheckpointLedger] = useState<PlaythroughCheckpointLedger>(() =>
    createCheckpointLedger()
  );
  const [isCoronationOpen, setIsCoronationOpen] = useState(false);
  const [nearestInteractable, setNearestInteractable] = useState<IslandInteractable | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<NpcId | null>(null);
  const [activeMinigameHud, setActiveMinigameHud] = useState<MinigameHudState | null>(null);

  const verifiedLedger = evaluateCheckpointIntegrity(checkpointLedger, worldProgress);

  useEffect(() => {
    saveWorldProgress(worldProgress);
    sceneRef.current?.syncWorldProgress?.(worldProgress);
    publishReadonlyCheckpoints(verifiedLedger);
  }, [worldProgress, verifiedLedger, sceneRef]);

  useEffect(() => {
    if (gameOutcome === 'playing') return;
    const id = window.setTimeout(() => {
      setWorldProgress((prev) => {
        let next = markRound1Completed(prev);
        if (gameOutcome === 'cat_win') {
          next = collectRune(next, 'sand');
        }
        return next;
      });
      if (gameOutcome === 'cat_win') {
        setCheckpointLedger((prev) => recordRealmWinCheckpoint(prev, 'sand', 'buster_board'));
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [gameOutcome]);

  const enterFreeRoam = useCallback(() => {
    onLeaveBoard?.();
    setCameraMode('firstPersonCat');
    setWorldProgress((prev) => markFreeRoamDiscovered(prev));
    npcAiManager.warmup();
  }, [onLeaveBoard, setCameraMode]);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      if (prev !== 'board') return prev;
      onLeaveBoard?.();
      setWorldProgress((wp) => markFreeRoamDiscovered(wp));
      npcAiManager.warmup();
      return 'firstPersonCat';
    });
  }, [onLeaveBoard, setCameraMode]);

  const handleWinRealm = useCallback(
    (realm: RealmId) => {
      setWorldProgress((prev) => collectRune(prev, realm));
      setCheckpointLedger((prev) =>
        recordRealmWinCheckpoint(prev, realm, realm === 'sand' ? 'buster_board' : 'minigame_3d')
      );
      setBannerNotice(`✨ Earned the ${REALM_METADATA[realm].runeName}!`);
    },
    [setBannerNotice]
  );

  const handleInteractNearest = useCallback(() => {
    if (!nearestInteractable) return;
    if (nearestInteractable.kind === 'npc' && nearestInteractable.npcId) {
      setActiveNpcId(nearestInteractable.npcId);
      return;
    }
    if (nearestInteractable.kind === 'kitten') {
      const kittenId = nearestInteractable.id as KittenId;
      soundManager.playCatMeow();
      setCheckpointLedger((prev) => recordKittenCheckpoint(prev, kittenId));
      setWorldProgress((prev) => {
        const next = findKitten(prev, kittenId);
        setBannerNotice(
          `🐾 Kitten #${next.kittensFound.length}/${ALL_KITTENS.length} rescued and curled up to lounge with you!`
        );
        return next;
      });
      return;
    }
    if (nearestInteractable.kind === 'shrine') {
      const { nextState, newlySocketed, triggeredCoronation } = socketNextRunes(worldProgress);
      if (newlySocketed.length === 0) {
        if (worldProgress.isKingOfTheBeach) {
          setIsCoronationOpen(true);
          setBannerNotice('👑 The Sunken Pirate Hoard gleams! All hail King Whiskers!');
        } else {
          setBannerNotice(
            `⛩️ Beach Shrine: ${worldProgress.runesSocketed.length}/${ALL_REALMS.length} Shell Runes socketed.`
          );
        }
        return;
      }
      setWorldProgress(nextState);
      if (triggeredCoronation) {
        setTimeOfDay('starlight');
        soundManager.playCoronationFanfare();
        setCheckpointLedger((prev) => recordCoronationCheckpoint(prev));
        setIsCoronationOpen(true);
        setBannerNotice(
          '👑 5/5 Runes Socketed! You are crowned King of the Beach and the 5 Realms!'
        );
      } else {
        soundManager.playRuneChime(nextState.runesSocketed.length);
        setBannerNotice(
          `✨ Socketed ${newlySocketed.length} Shell Rune(s)! (${nextState.runesSocketed.length}/${ALL_REALMS.length})`
        );
      }
    }
  }, [nearestInteractable, worldProgress, setTimeOfDay, setBannerNotice]);

  const handlePlayMinigameFromDialogue = useCallback(
    (realmId: RealmId, forceSunny = false) => {
      setActiveNpcId(null);
      if (forceSunny) {
        setTimeOfDay('sunny');
        setBannerNotice('☀️ Sunny skies return — safe to splash into Beach Volleyball!');
      }
      if (realmId === 'sand') {
        onStartBoardGame?.();
        setCameraMode('board');
        return;
      }
      sceneRef.current?.startMinigame(realmId);
    },
    [sceneRef, onStartBoardGame, setCameraMode, setTimeOfDay, setBannerNotice]
  );

  const handleRecordNpcMemory = useCallback((npc: NpcId, summary: string) => {
    setWorldProgress((prev) => recordNpcMemory(prev, npc, summary));
  }, []);

  const openCoronation = useCallback(() => setIsCoronationOpen(true), []);
  const closeCoronation = useCallback(() => setIsCoronationOpen(false), []);

  const resetAdventureProgress = useCallback(() => {
    setWorldProgress(resetWorldProgress());
    setCheckpointLedger(createCheckpointLedger());
    setIsCoronationOpen(false);
  }, []);

  return {
    worldProgress,
    checkpointLedger: verifiedLedger,
    isCoronationOpen,
    openCoronation,
    closeCoronation,
    nearestInteractable,
    setNearestInteractable,
    activeNpcId,
    setActiveNpcId,
    activeMinigameHud,
    setActiveMinigameHud,
    enterFreeRoam,
    toggleCameraMode,
    handleWinRealm,
    handleInteractNearest,
    handlePlayMinigameFromDialogue,
    handleRecordNpcMemory,
    resetAdventureProgress,
  };
}

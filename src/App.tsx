/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { TIME_MODE_NOTICES, KEY_HINTS_NOTICES } from './game/bannerCopy';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D, type CameraMode } from './game/scene/beachScene3D';
import { type TimeOfDay } from './threeJSAssets/environment/beachEnvironment';
import { type IslandInteractable } from './threeJSAssets/environment/islandLandmarks';
import { BeachBoard3D } from './components/BeachBoard3D';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { MinimalGameHud } from './components/MinimalGameHud';
import { MinigameStationHud } from './components/MinigameStationHud';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { SandTitleScreen } from './components/SandTitleScreen';
import { SandPauseMenu } from './components/SandPauseMenu';
import { SandSettingsMenu } from './components/SandSettingsMenu';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SouvenirModal } from './components/SouvenirModal';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { useRoundController } from './hooks/useRoundController';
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
} from './game/worldProgress';
import { npcAiManager } from './game/ai/npcAiManager';
import { type MinigameHudState } from './game/minigames/minigameTypes';

const TIME_MODES: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];
const LazyDevToolsHost = __ENABLE_DEVTOOLS__ ? lazy(() => import('@devtools/DevToolsHost')) : null;

interface DevToolsControlBridge {
  triggerDebugDump: () => void;
  closeDebugDump: () => void;
}

export default function App() {
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(() => {
    if (!__ENABLE_DEVTOOLS__ || typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('editor') === '1';
  });
  const [isDebugModalOpen, setIsDebugModalOpen] = useState(false);

  const [inTitleScreen, setInTitleScreen] = useState<boolean>(() => {
    return typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('autostart') !== '1'
      : true;
  });

  const {
    difficulty,
    setDifficulty,
    timeOfDay,
    setTimeOfDay,
    isMuted,
    toggleMute: handleToggleMute,
    showKeyHints,
    setShowKeyHints,
    firstMover,
    toggleFirstMover,
    reducedMotion,
    toggleReducedMotion,
    turboMode,
    toggleTurboMode,
    twoPlayerMode,
    toggleTwoPlayerMode,
    isFullscreen,
    toggleFullscreen,
  } = useBeachSettings();

  const [worldProgress, setWorldProgress] = useState<WorldProgressState>(() => loadWorldProgress());
  const [photoMode, setPhotoMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('board');
  const [isPauseMenuOpen, setIsPauseMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [isBagModalOpen, setIsBagModalOpen] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [nearestInteractable, setNearestInteractable] = useState<IslandInteractable | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<NpcId | null>(null);
  const [activeMinigameHud, setActiveMinigameHud] = useState<MinigameHudState | null>(null);

  const sceneRef = useRef<BeachScene3D | null>(null);
  const devtoolsControlsRef = useRef<DevToolsControlBridge | null>(null);

  const { emotes, spawnEmotes } = useMoodEmotes();
  const { bondCount, recentlyPetted, handlePetCharacter } = useCompanionBond({
    sceneRef,
    spawnEmotes,
    setBannerNotice,
  });

  const {
    roundState,
    roundStateRef,
    startNewRound,
    returnHome,
    handleCellClick,
    handleTriggerSouvenirEat,
    handlePreBufferSouvenirCollect,
    handleResetScore,
    handleRequestHint,
    syncTwoPlayerMode,
  } = useRoundController({
    inTitleScreen,
    difficulty,
    firstMover,
    twoPlayerMode,
    reducedMotion,
    turboMode,
    sceneRef,
    spawnEmotes,
    setBannerNotice,
  });

  // Persist worldProgress to localStorage and sync 3D Shrine/Kittens
  useEffect(() => {
    saveWorldProgress(worldProgress);
    sceneRef.current?.syncWorldProgress?.(worldProgress);
  }, [worldProgress]);

  // Organic Round 1 discovery hook & Sand Rune reward on Tic-Tac-Toe win
  useEffect(() => {
    if (roundState.gameOutcome === 'playing') return;
    const id = window.setTimeout(() => {
      setWorldProgress((prev) => {
        let next = markRound1Completed(prev);
        if (roundState.gameOutcome === 'cat_win') {
          next = collectRune(next, 'sand');
        }
        return next;
      });
    }, 0);
    return () => window.clearTimeout(id);
  }, [roundState.gameOutcome]);

  const enterFreeRoam = useCallback(() => {
    setCameraMode('firstPersonCat');
    setWorldProgress((prev) => markFreeRoamDiscovered(prev));
    npcAiManager.warmup();
  }, []);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === 'board' ? 'firstPersonCat' : 'board';
      if (next === 'firstPersonCat') {
        setWorldProgress((wp) => markFreeRoamDiscovered(wp));
        npcAiManager.warmup();
      }
      return next;
    });
  }, []);

  const cycleTimeOfDay = useCallback(() => {
    const next = TIME_MODES[(TIME_MODES.indexOf(timeOfDay) + 1) % TIME_MODES.length];
    setTimeOfDay(next);
    if (roundStateRef.current.gameOutcome === 'playing' && !roundStateRef.current.souvenir) {
      setBannerNotice(TIME_MODE_NOTICES[next]);
    }
  }, [timeOfDay, setTimeOfDay, roundStateRef]);

  useEffect(() => {
    document.body.dataset.state = inTitleScreen
      ? 'title'
      : roundState.gameOutcome !== 'playing'
        ? 'gameover'
        : 'playing';
  }, [inTitleScreen, roundState.gameOutcome]);

  useEffect(() => {
    if (!inTitleScreen) soundManager.startBeachAmbiance();
  }, [inTitleScreen]);

  const handleStartGame = useCallback(() => {
    setInTitleScreen(false);
    startNewRound(true);
  }, [startNewRound]);

  const handleReturnHome = useCallback(() => {
    returnHome();
    setIsPauseMenuOpen(false);
    setIsSettingsOpen(false);
    setInTitleScreen(true);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('autostart')) {
        url.searchParams.delete('autostart');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
  }, [returnHome]);

  const handleToggleTwoPlayerMode = useCallback(() => {
    const nextTwoPlayer = !twoPlayerMode;
    toggleTwoPlayerMode();
    syncTwoPlayerMode(nextTwoPlayer);
  }, [twoPlayerMode, toggleTwoPlayerMode, syncTwoPlayerMode]);

  const handleResetAdventure = useCallback(() => {
    handleResetScore();
    setWorldProgress(resetWorldProgress());
    setCameraMode('board');
    setIsSettingsOpen(false);
    setIsPauseMenuOpen(false);
    setBannerNotice('Adventure reset! Fresh sand awaits.');
  }, [handleResetScore]);

  const toggleKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      setBannerNotice(next ? KEY_HINTS_NOTICES.shown : KEY_HINTS_NOTICES.hidden);
      return next;
    });
  }, [setShowKeyHints]);

  const hasModalOpen =
    isPauseMenuOpen ||
    isSettingsOpen ||
    isControlsOpen ||
    isBagModalOpen ||
    isDebugModalOpen ||
    activeNpcId !== null ||
    activeMinigameHud !== null;

  useEffect(() => {
    sceneRef.current?.setFirstPersonInputPaused(hasModalOpen);
  }, [hasModalOpen]);

  useEffect(() => {
    if (!activeMinigameHud) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return;
      sceneRef.current?.handleMinigameKeyDown(e);
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest('button')) return;
      sceneRef.current?.handleMinigameClick(e.clientX, e.clientY);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [activeMinigameHud]);

  const handleEscapeOrClose = useCallback(() => {
    if (activeNpcId) {
      setActiveNpcId(null);
      return;
    }
    if (activeMinigameHud) {
      sceneRef.current?.exitMinigame();
      setActiveMinigameHud(null);
      return;
    }
    if (isSettingsOpen) {
      setIsSettingsOpen(false);
      return;
    }
    if (isControlsOpen) {
      setIsControlsOpen(false);
      return;
    }
    if (isBagModalOpen) {
      setIsBagModalOpen(false);
      return;
    }
    if (photoMode) {
      setPhotoMode(false);
      return;
    }
    if (isDebugModalOpen) {
      devtoolsControlsRef.current?.closeDebugDump();
      return;
    }
    setIsPauseMenuOpen((prev) => !prev);
  }, [
    activeNpcId,
    activeMinigameHud,
    isSettingsOpen,
    isControlsOpen,
    isBagModalOpen,
    photoMode,
    isDebugModalOpen,
  ]);

  const handleWinRealm = useCallback((realm: RealmId) => {
    setWorldProgress((prev) => collectRune(prev, realm));
    setBannerNotice(`✨ Earned the ${REALM_METADATA[realm].runeName}!`);
  }, []);

  const handleInteractNearest = useCallback(() => {
    if (!nearestInteractable) return;
    if (nearestInteractable.kind === 'npc' && nearestInteractable.npcId) {
      setActiveNpcId(nearestInteractable.npcId);
      return;
    }
    if (nearestInteractable.kind === 'kitten') {
      const kittenId = nearestInteractable.id as KittenId;
      soundManager.playCatMeow();
      setWorldProgress((prev) => {
        const next = findKitten(prev, kittenId);
        setBannerNotice(
          `🐾 Kitten #${next.kittensFound.length}/${ALL_KITTENS.length} hopped over to the Beach Shrine!`
        );
        return next;
      });
      return;
    }
    if (nearestInteractable.kind === 'shrine') {
      const { nextState, newlySocketed, triggeredCoronation } = socketNextRunes(worldProgress);
      if (newlySocketed.length === 0) {
        if (worldProgress.isKingOfTheBeach) {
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
  }, [nearestInteractable, worldProgress, setTimeOfDay]);

  const handlePlayMinigameFromDialogue = useCallback((realmId: RealmId) => {
    setActiveNpcId(null);
    if (realmId === 'sand') {
      setCameraMode('board');
      return;
    }
    sceneRef.current?.startMinigame(realmId);
  }, []);

  useBeachGameControls({
    inTitleScreen,
    hasModalOpen,
    isBagModalOpen,
    isImprovementsOpen: false,
    isAnimatingMove: roundState.isAnimatingMove,
    gameOutcome: roundState.gameOutcome,
    cameraMode,
    currentTurn: roundState.currentTurn,
    souvenir: roundState.souvenir,
    souvenirCollected: roundState.souvenirCollected,
    onCellSelect: handleCellClick,
    onCollectSouvenir: handleTriggerSouvenirEat,
    onPreBufferSouvenirCollect: handlePreBufferSouvenirCollect,
    onNextRound: () => startNewRound(false),
    onToggleMute: handleToggleMute,
    onToggleFullscreen: toggleFullscreen,
    onCycleTimeOfDay: cycleTimeOfDay,
    onPetCharacter: handlePetCharacter,
    onToggleKeyHints: toggleKeyHints,
    onToggleBag: () => setIsBagModalOpen((prev) => !prev),
    onToggleCameraMode: toggleCameraMode,
    onSecretWasdExplore: enterFreeRoam,
    onInteractNearest: handleInteractNearest,
    onCloseOverlays: handleEscapeOrClose,
  });

  const devtoolsOverlay =
    __ENABLE_DEVTOOLS__ && LazyDevToolsHost ? (
      <Suspense fallback={null}>
        <LazyDevToolsHost
          isEditorOpen={isEditorOpen}
          onExitEditor={() => setIsEditorOpen(false)}
          sceneRef={sceneRef}
          roundStateRef={roundStateRef}
          settings={{
            difficulty,
            timeOfDay,
            isMuted,
            firstMover,
            reducedMotion,
            turboMode,
            twoPlayerMode,
            cameraMode,
            showKeyHints,
          }}
          ui={{
            inTitleScreen,
            isAnimalEditorOpen: isEditorOpen,
            photoMode,
            showInfoBanner: false,
            isBagModalOpen,
            isImprovementsOpen: false,
            bannerNotice: bannerNotice ?? '',
            bondCount,
            recentlyPetted,
          }}
          setBannerNotice={setBannerNotice}
          controlsRef={devtoolsControlsRef}
          onDebugOpenChange={setIsDebugModalOpen}
        />
      </Suspense>
    ) : null;

  if (__ENABLE_DEVTOOLS__ && isEditorOpen) {
    return devtoolsOverlay;
  }

  if (inTitleScreen) {
    const hasSaved =
      worldProgress.round1Completed ||
      worldProgress.discoveredFreeRoam ||
      worldProgress.runesCollected.length > 0;
    return (
      <>
        <SandTitleScreen
          onStart={handleStartGame}
          hasSavedProgress={hasSaved}
          difficulty={difficulty}
          onSetDifficulty={setDifficulty}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          twoPlayerMode={twoPlayerMode}
          onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
          reducedMotion={reducedMotion}
          onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? () => setIsEditorOpen(true) : undefined}
        />
        {devtoolsOverlay}
      </>
    );
  }

  const {
    board,
    currentTurn,
    gameOutcome,
    winningLine,
    hintCell,
    souvenir,
    souvenirCollected,
    isDogThinking,
    isAnimatingMove,
    scoreStats,
    souvenirStats,
  } = roundState;

  const isInteractive =
    cameraMode === 'board' &&
    gameOutcome === 'playing' &&
    (twoPlayerMode || currentTurn === 'cat') &&
    !isDogThinking &&
    !isAnimatingMove &&
    !souvenir &&
    !hasModalOpen;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden font-sans select-none bg-sky-300">
      <BeachBoard3D
        board={board}
        turn={currentTurn}
        isInteractive={isInteractive}
        isMatchOver={gameOutcome !== 'playing'}
        showKeyHints={showKeyHints}
        winningLine={winningLine}
        hintCell={hintCell}
        souvenir={souvenir}
        souvenirCollected={souvenirCollected}
        timeOfDay={timeOfDay}
        cameraMode={cameraMode}
        onToggleCameraMode={toggleCameraMode}
        onCellClick={handleCellClick}
        onCollectSouvenir={handleTriggerSouvenirEat}
        onNextRound={() => startNewRound(false)}
        onPetCharacter={handlePetCharacter}
        onNearestInteractableChange={setNearestInteractable}
        onMinigameHudChange={setActiveMinigameHud}
        onWinRealm={handleWinRealm}
        sceneRef={sceneRef}
      />

      <MinimalGameHud
        cameraMode={cameraMode}
        turn={currentTurn}
        gameOutcome={gameOutcome}
        isAiThinking={isDogThinking}
        twoPlayerMode={twoPlayerMode}
        catScore={scoreStats.catWins}
        dogScore={scoreStats.dogWins}
        ties={scoreStats.ties}
        photoMode={photoMode}
        worldProgress={worldProgress}
        interactionPrompt={nearestInteractable?.label ?? null}
        bannerNotice={bannerNotice}
        activeMinigameId={activeMinigameHud?.realmId ?? null}
        onOpenPauseMenu={() => setIsPauseMenuOpen(true)}
        onToggleCameraMode={toggleCameraMode}
        onNextRound={() => startNewRound(false)}
        onRequestHint={handleRequestHint}
      />

      {activeMinigameHud && (
        <MinigameStationHud
          hud={activeMinigameHud}
          onAction={(actionId) => sceneRef.current?.handleMinigameAction(actionId)}
          onExit={() => {
            sceneRef.current?.exitMinigame();
            setActiveMinigameHud(null);
          }}
        />
      )}

      {activeNpcId && (
        <NpcDialogueModal
          npcId={activeNpcId}
          worldProgress={worldProgress}
          timeOfDay={timeOfDay}
          onSendMemory={(npc, summary) =>
            setWorldProgress((prev) => recordNpcMemory(prev, npc, summary))
          }
          onPlayMinigame={handlePlayMinigameFromDialogue}
          onClose={() => setActiveNpcId(null)}
        />
      )}

      {!photoMode && <MoodEmoteOverlay emotes={emotes} />}

      {photoMode && (
        <div className="fixed bottom-5 right-5 z-50 pointer-events-auto">
          <button
            type="button"
            data-testid="exit-photo-mode-btn"
            onClick={() => setPhotoMode(false)}
            className="px-4 py-2 rounded-full bg-stone-900/80 hover:bg-stone-800 text-amber-200 border border-amber-400/40 text-xs font-bold shadow-xl cursor-pointer"
          >
            📷 Exit Photo Mode
          </button>
        </div>
      )}

      {isPauseMenuOpen && !isSettingsOpen && !isControlsOpen && !isBagModalOpen && (
        <SandPauseMenu
          onResume={() => setIsPauseMenuOpen(false)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenSouvenirs={() => setIsBagModalOpen(true)}
          onOpenControls={() => setIsControlsOpen(true)}
          onTogglePhotoMode={() => {
            setPhotoMode((p) => !p);
            setIsPauseMenuOpen(false);
          }}
          photoMode={photoMode}
          onReturnTitle={handleReturnHome}
          reducedMotion={reducedMotion}
        />
      )}

      {isSettingsOpen && (
        <SandSettingsMenu
          timeOfDay={timeOfDay}
          onSetTimeOfDay={setTimeOfDay}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          difficulty={difficulty}
          onSetDifficulty={setDifficulty}
          firstMover={firstMover}
          onToggleFirstMover={toggleFirstMover}
          twoPlayerMode={twoPlayerMode}
          onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
          showKeyHints={showKeyHints}
          onToggleKeyHints={toggleKeyHints}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={toggleReducedMotion}
          turboMode={turboMode}
          onToggleTurboMode={toggleTurboMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onResetAdventure={handleResetAdventure}
          onBack={() => setIsSettingsOpen(false)}
        />
      )}

      <HowToPlayModal isOpen={isControlsOpen} onClose={() => setIsControlsOpen(false)} />

      <SouvenirModal
        isOpen={isBagModalOpen}
        onClose={() => setIsBagModalOpen(false)}
        stats={souvenirStats}
      />
      {devtoolsOverlay}
    </div>
  );
}

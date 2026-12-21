/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { TIME_MODE_NOTICES, KEY_HINTS_NOTICES } from './game/bannerCopy';
import { isEditableEventTarget } from './game/keyboardActions';
import { soundManager } from './audio/soundEffects';
import { type FpPostureState } from './game/fpMovementPhysics';
import { BeachScene3D, type CameraMode } from './game/scene/beachScene3D';
import { type TimeOfDay } from './threeJSAssets/environment/beachEnvironment';
import { AppDevToolsOverlay, type DevToolsControlBridge } from './components/AppDevToolsOverlay';
import { BeachBoard3D } from './components/BeachBoard3D';
import { clearLocalStateAndReload, stripUrlQueryParams } from './components/DevClearStateButton';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { MinimalGameHud } from './components/MinimalGameHud';
import { SandMenuOverlays } from './components/SandMenuOverlays';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useFpGamepadHandlers } from './hooks/useFpGamepadHandlers';
import { useIslandAdventure } from './hooks/useIslandAdventure';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { useRoundController } from './hooks/useRoundController';

const TIME_MODES: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];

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

  const beachSettings = useBeachSettings();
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
  } = beachSettings;

  const [photoMode, setPhotoMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('board');
  const [fpPosture, setFpPosture] = useState<FpPostureState | null>(null);
  const [isPauseMenuOpen, setIsPauseMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [isBagModalOpen, setIsBagModalOpen] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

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

  const {
    worldProgress,
    checkpointLedger,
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
  } = useIslandAdventure({
    sceneRef,
    gameOutcome: roundState.gameOutcome,
    setCameraMode,
    setTimeOfDay,
    setBannerNotice,
    onLeaveBoard: returnHome,
    onStartBoardGame: () => startNewRound(true),
  });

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
    stripUrlQueryParams(['autostart']);
  }, [returnHome]);

  const handleToggleTwoPlayerMode = useCallback(() => {
    const nextTwoPlayer = !twoPlayerMode;
    toggleTwoPlayerMode();
    syncTwoPlayerMode(nextTwoPlayer);
  }, [twoPlayerMode, toggleTwoPlayerMode, syncTwoPlayerMode]);

  const handleResetAdventure = useCallback(() => {
    handleResetScore();
    resetAdventureProgress();
    setCameraMode('board');
    setIsSettingsOpen(false);
    setIsPauseMenuOpen(false);
    setBannerNotice('Adventure reset! Fresh sand awaits.');
  }, [handleResetScore, resetAdventureProgress]);

  const toggleKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      setBannerNotice(next ? KEY_HINTS_NOTICES.shown : KEY_HINTS_NOTICES.hidden);
      return next;
    });
  }, [setShowKeyHints]);

  const triggerDebugDump = useCallback(() => devtoolsControlsRef.current?.triggerDebugDump(), []);
  const handleOpenEditor = useCallback(() => setIsEditorOpen(true), []);
  const handleToggleExploreFromPause = useCallback(() => {
    setIsPauseMenuOpen(false);
    toggleCameraMode();
  }, [toggleCameraMode]);

  const handleExitEditor = useCallback(() => {
    setIsEditorOpen(false);
    stripUrlQueryParams(['editor', 'asset', 'animal']);
  }, []);

  const handleMenuPointerMove = useCallback((nx: number, ny: number) => {
    sceneRef.current?.island?.sandMenu?.setPointer(nx, ny);
  }, []);

  const handleMenuPawTap = useCallback(() => {
    sceneRef.current?.island?.sandMenu?.triggerPawTap();
  }, []);
  const fpGamepad = useFpGamepadHandlers(sceneRef);

  const hasModalOpen =
    isPauseMenuOpen ||
    isSettingsOpen ||
    isControlsOpen ||
    isBagModalOpen ||
    isCoronationOpen ||
    isDebugModalOpen ||
    activeNpcId !== null ||
    activeMinigameHud !== null;

  useEffect(() => {
    sceneRef.current?.setFirstPersonInputPaused(hasModalOpen);
  }, [hasModalOpen]);

  useEffect(() => {
    if (!activeMinigameHud || isDebugModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (e.key !== 'Escape') sceneRef.current?.handleMinigameKeyDown(e);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (!(e.target as HTMLElement)?.closest('button')) {
        sceneRef.current?.handleMinigameClick(e.clientX, e.clientY);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (isEditableEventTarget(e.target)) return;
      sceneRef.current?.handleMinigamePointerMove(e.clientX, e.clientY);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [activeMinigameHud, isDebugModalOpen]);

  const handleEscapeOrClose = useCallback(() => {
    if (activeNpcId) return setActiveNpcId(null);
    if (activeMinigameHud) {
      sceneRef.current?.exitMinigame();
      return setActiveMinigameHud(null);
    }
    if (isSettingsOpen) return setIsSettingsOpen(false);
    if (isControlsOpen) return setIsControlsOpen(false);
    if (isBagModalOpen) return setIsBagModalOpen(false);
    if (photoMode) return setPhotoMode(false);
    if (isDebugModalOpen) return devtoolsControlsRef.current?.closeDebugDump();
    setIsPauseMenuOpen((prev) => !prev);
  }, [
    activeNpcId,
    setActiveNpcId,
    activeMinigameHud,
    setActiveMinigameHud,
    isSettingsOpen,
    isControlsOpen,
    isBagModalOpen,
    photoMode,
    isDebugModalOpen,
  ]);

  useBeachGameControls({
    inTitleScreen,
    hasModalOpen,
    isBagModalOpen,
    isImprovementsOpen: false,
    isAnimatingMove: roundState.isAnimatingMove,
    gameOutcome: roundState.gameOutcome,
    cameraMode: cameraMode === 'firstPersonCat' ? 'firstPersonCat' : 'board',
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

  const isSandMenuActive =
    inTitleScreen || isPauseMenuOpen || isSettingsOpen || isControlsOpen || isBagModalOpen;
  const effectiveCameraMode: CameraMode = isSandMenuActive ? 'menu' : cameraMode;

  const devtoolsOverlay = __ENABLE_DEVTOOLS__ ? (
    <AppDevToolsOverlay
      isEditorOpen={isEditorOpen}
      onExitEditor={handleExitEditor}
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
        cameraMode: effectiveCameraMode,
        showKeyHints,
      }}
      ui={{
        inTitleScreen,
        isAnimalEditorOpen: isEditorOpen,
        photoMode,
        isBagModalOpen,
        isPauseMenuOpen,
        isSettingsOpen,
        isControlsOpen,
        bannerNotice: bannerNotice ?? '',
        bondCount,
        recentlyPetted,
      }}
      setBannerNotice={setBannerNotice}
      controlsRef={devtoolsControlsRef}
      onDebugOpenChange={setIsDebugModalOpen}
      onClearLocalState={clearLocalStateAndReload}
    />
  ) : null;

  if (__ENABLE_DEVTOOLS__ && isEditorOpen) return devtoolsOverlay;

  const { board, currentTurn, gameOutcome, souvenir, isDogThinking, isAnimatingMove } = roundState;

  const isInteractive =
    !inTitleScreen &&
    effectiveCameraMode === 'board' &&
    gameOutcome === 'playing' &&
    (twoPlayerMode || currentTurn === 'cat') &&
    !isDogThinking &&
    !isAnimatingMove &&
    !souvenir &&
    !hasModalOpen;

  const hasSaved =
    worldProgress.round1Completed ||
    worldProgress.discoveredFreeRoam ||
    worldProgress.runesCollected.length > 0;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden font-sans select-none bg-sky-300">
      <BeachBoard3D
        board={board}
        turn={currentTurn}
        isInteractive={isInteractive}
        isMatchOver={!inTitleScreen && gameOutcome !== 'playing'}
        showKeyHints={showKeyHints}
        winningLine={roundState.winningLine}
        hintCell={roundState.hintCell}
        souvenir={souvenir}
        souvenirCollected={roundState.souvenirCollected}
        timeOfDay={timeOfDay}
        reducedMotion={reducedMotion}
        cameraMode={effectiveCameraMode}
        onToggleCameraMode={toggleCameraMode}
        onCellClick={handleCellClick}
        onCollectSouvenir={handleTriggerSouvenirEat}
        onNextRound={() => startNewRound(false)}
        onPetCharacter={handlePetCharacter}
        onNearestInteractableChange={setNearestInteractable}
        onFpPostureChange={setFpPosture}
        onMinigameHudChange={setActiveMinigameHud}
        onWinRealm={handleWinRealm}
        sceneRef={sceneRef}
      />

      {!inTitleScreen && !isCoronationOpen && (
        <>
          <MinimalGameHud
            cameraMode={effectiveCameraMode}
            turn={currentTurn}
            gameOutcome={gameOutcome}
            isAiThinking={isDogThinking}
            twoPlayerMode={twoPlayerMode}
            catScore={roundState.scoreStats.catWins}
            dogScore={roundState.scoreStats.dogWins}
            ties={roundState.scoreStats.ties}
            photoMode={photoMode}
            reducedMotion={reducedMotion}
            worldProgress={worldProgress}
            interactionPrompt={nearestInteractable?.label ?? null}
            fpPosture={fpPosture}
            bannerNotice={bannerNotice}
            activeMinigameId={activeMinigameHud?.realmId ?? null}
            hasModalOpen={hasModalOpen}
            onOpenPauseMenu={() => setIsPauseMenuOpen(true)}
            onToggleCameraMode={toggleCameraMode}
            onNextRound={() => startNewRound(false)}
            onRequestHint={handleRequestHint}
            fpGamepad={fpGamepad}
            onFpInteract={handleInteractNearest}
            onOpenCoronation={openCoronation}
            onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
            onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
            onClearLocalState={__ENABLE_DEVTOOLS__ ? clearLocalStateAndReload : undefined}
          />
          {!photoMode && <MoodEmoteOverlay emotes={emotes} />}
        </>
      )}

      <SandMenuOverlays
        settings={{
          timeOfDay,
          isMuted,
          difficulty,
          firstMover,
          twoPlayerMode,
          showKeyHints,
          reducedMotion,
          turboMode,
          isFullscreen,
        }}
        ui={{
          inTitleScreen,
          hasSavedProgress: hasSaved,
          isPauseMenuOpen,
          isSettingsOpen,
          isControlsOpen,
          isBagModalOpen,
          photoMode,
          cameraMode,
          canExplore: worldProgress.round1Completed || worldProgress.discoveredFreeRoam,
          activeMinigameHud,
          activeNpcId,
          isCoronationOpen,
        }}
        souvenirStats={roundState.souvenirStats}
        worldProgress={worldProgress}
        checkpointLedger={checkpointLedger}
        handlers={{
          onStartGame: handleStartGame,
          onResumePause: () => setIsPauseMenuOpen(false),
          onToggleExploreFromPause: handleToggleExploreFromPause,
          onOpenSettings: () => setIsSettingsOpen(true),
          onCloseSettings: () => setIsSettingsOpen(false),
          onOpenSouvenirs: () => setIsBagModalOpen(true),
          onCloseSouvenirs: () => setIsBagModalOpen(false),
          onOpenControls: () => setIsControlsOpen(true),
          onCloseControls: () => setIsControlsOpen(false),
          onTogglePhotoMode: () => {
            setPhotoMode((p) => !p);
            setIsPauseMenuOpen(false);
          },
          onExitPhotoMode: () => setPhotoMode(false),
          onReturnTitle: handleReturnHome,
          onSetTimeOfDay: setTimeOfDay,
          onToggleMute: handleToggleMute,
          onSetDifficulty: setDifficulty,
          onToggleFirstMover: toggleFirstMover,
          onToggleTwoPlayerMode: handleToggleTwoPlayerMode,
          onToggleKeyHints: toggleKeyHints,
          onToggleReducedMotion: toggleReducedMotion,
          onToggleTurboMode: toggleTurboMode,
          onToggleFullscreen: toggleFullscreen,
          onResetAdventure: handleResetAdventure,
          onPointerMoveNormalized: handleMenuPointerMove,
          onMenuPawTap: handleMenuPawTap,
          onMinigameAction: (actionId) => sceneRef.current?.handleMinigameAction(actionId),
          onExitMinigame: () => {
            sceneRef.current?.exitMinigame();
            setActiveMinigameHud(null);
          },
          onRecordNpcMemory: handleRecordNpcMemory,
          onPlayMinigameFromDialogue: handlePlayMinigameFromDialogue,
          onCloseNpc: () => setActiveNpcId(null),
          onCloseCoronation: closeCoronation,
          onOpenAnimalEditor: __ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined,
          onOpenDebugDump: __ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined,
          onClearLocalState: __ENABLE_DEVTOOLS__ ? clearLocalStateAndReload : undefined,
        }}
      />

      {devtoolsOverlay}
    </div>
  );
}

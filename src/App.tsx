/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { TIME_MODE_NOTICES, KEY_HINTS_NOTICES } from './game/bannerCopy';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D, type CameraMode } from './game/scene/beachScene3D';
import { type TimeOfDay } from './threeJSAssets/environment/beachEnvironment';
import { BeachBoard3D } from './components/BeachBoard3D';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { MinimalGameHud } from './components/MinimalGameHud';
import { MinigameStationHud } from './components/MinigameStationHud';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { SandTitleScreen } from './components/SandTitleScreen';
import { SandPauseMenu } from './components/SandPauseMenu';
import { SandSettingsMenu } from './components/SandSettingsMenu';
import { SandControlsScreen } from './components/SandControlsScreen';
import { SandSouvenirsScreen } from './components/SandSouvenirsScreen';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useIslandAdventure } from './hooks/useIslandAdventure';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { useRoundController } from './hooks/useRoundController';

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

  const [photoMode, setPhotoMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('board');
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

  const triggerDebugDump = useCallback(() => {
    devtoolsControlsRef.current?.triggerDebugDump();
  }, []);

  const handleOpenEditor = useCallback(() => {
    setIsEditorOpen(true);
  }, []);

  const handleExitEditor = useCallback(() => {
    setIsEditorOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('editor');
      url.searchParams.delete('asset');
      url.searchParams.delete('animal');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const handleMenuPointerMove = useCallback((nx: number, ny: number) => {
    sceneRef.current?.island?.sandMenu?.setPointer(nx, ny);
  }, []);

  const handleMenuPawTap = useCallback(() => {
    sceneRef.current?.island?.sandMenu?.triggerPawTap();
  }, []);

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
      if (e.key !== 'Escape') sceneRef.current?.handleMinigameKeyDown(e);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement)?.closest('button')) {
        sceneRef.current?.handleMinigameClick(e.clientX, e.clientY);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [activeMinigameHud]);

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

  const devtoolsOverlay =
    __ENABLE_DEVTOOLS__ && LazyDevToolsHost ? (
      <Suspense fallback={null}>
        <LazyDevToolsHost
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
            showInfoBanner: false,
            isBagModalOpen,
            isImprovementsOpen: false,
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
        />
      </Suspense>
    ) : null;

  if (__ENABLE_DEVTOOLS__ && isEditorOpen) return devtoolsOverlay;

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
      {/* Persistent live 3D Beach Canvas powering Title, Pause, Settings, Board, and Free-Roam */}
      <BeachBoard3D
        board={board}
        turn={currentTurn}
        isInteractive={isInteractive}
        isMatchOver={!inTitleScreen && gameOutcome !== 'playing'}
        showKeyHints={showKeyHints}
        winningLine={winningLine}
        hintCell={hintCell}
        souvenir={souvenir}
        souvenirCollected={souvenirCollected}
        timeOfDay={timeOfDay}
        cameraMode={effectiveCameraMode}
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

      {inTitleScreen && !isControlsOpen && (
        <SandTitleScreen
          onStart={handleStartGame}
          hasSavedProgress={hasSaved}
          difficulty={difficulty}
          onSetDifficulty={setDifficulty}
          timeOfDay={timeOfDay}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          twoPlayerMode={twoPlayerMode}
          onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
          reducedMotion={reducedMotion}
          onPointerMoveNormalized={handleMenuPointerMove}
          onMenuPawTap={handleMenuPawTap}
          onOpenControls={() => setIsControlsOpen(true)}
          onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
          onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
        />
      )}

      {!inTitleScreen && (
        <>
          <MinimalGameHud
            cameraMode={effectiveCameraMode}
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
            onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
            onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
          />

          {!photoMode && <MoodEmoteOverlay emotes={emotes} />}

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
              onSendMemory={handleRecordNpcMemory}
              onPlayMinigame={handlePlayMinigameFromDialogue}
              onClose={() => setActiveNpcId(null)}
            />
          )}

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
              timeOfDay={timeOfDay}
              reducedMotion={reducedMotion}
              onPointerMoveNormalized={handleMenuPointerMove}
              onMenuPawTap={handleMenuPawTap}
              onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
              onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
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
              onPointerMoveNormalized={handleMenuPointerMove}
              onMenuPawTap={handleMenuPawTap}
            />
          )}

          {isBagModalOpen && (
            <SandSouvenirsScreen
              stats={souvenirStats}
              worldProgress={worldProgress}
              timeOfDay={timeOfDay}
              reducedMotion={reducedMotion}
              onBack={() => setIsBagModalOpen(false)}
              onPointerMoveNormalized={handleMenuPointerMove}
              onMenuPawTap={handleMenuPawTap}
              onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
              onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
            />
          )}
        </>
      )}

      {isControlsOpen && (
        <SandControlsScreen
          onBack={() => setIsControlsOpen(false)}
          timeOfDay={timeOfDay}
          reducedMotion={reducedMotion}
          showFreeRoamControls={!inTitleScreen && worldProgress.discoveredFreeRoam}
          onPointerMoveNormalized={handleMenuPointerMove}
          onMenuPawTap={handleMenuPawTap}
          onOpenAnimalEditor={__ENABLE_DEVTOOLS__ ? handleOpenEditor : undefined}
          onOpenDebugDump={__ENABLE_DEVTOOLS__ ? triggerDebugDump : undefined}
        />
      )}

      {devtoolsOverlay}
    </div>
  );
}

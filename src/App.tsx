/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { getBoardThreatState } from './game/ticTacToe';
import { KEY_HINTS_NOTICES, TIME_MODE_NOTICES } from './game/bannerCopy';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D, type CameraMode } from './game/scene/beachScene3D';
import { type TimeOfDay } from './threeJSAssets/environment/beachEnvironment';
import { BeachBoard3D } from './components/BeachBoard3D';
import { CharacterAvatars } from './components/CharacterAvatars';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { TopHudBar } from './components/TopHudBar';
import { TitleScreen } from './components/TitleScreen';
import { SouvenirModal } from './components/SouvenirModal';
import { VersionedImprovementsModal } from './components/VersionedImprovementsModal';
import { AnimalEditor } from './components/AnimalEditor';
import { DebugDumpModal } from './components/DebugDumpModal';
import { ANIMAL_CATALOG, type AnimalId } from './game/three/animalFactory';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { usePlaytestDebugDump } from './hooks/usePlaytestDebugDump';
import { useRoundController } from './hooks/useRoundController';

const TIME_MODES: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];

function getInitialEditorAnimal(): AnimalId {
  if (typeof window === 'undefined') return 'dog';
  const raw = new URLSearchParams(window.location.search).get('animal');
  const param = raw === 'cat' ? 'taboon' : raw;
  return ANIMAL_CATALOG.some((a) => a.id === param) ? (param as AnimalId) : 'dog';
}

export default function App() {
  const [isAnimalEditorOpen, setIsAnimalEditorOpen] = useState<boolean>(() => {
    return typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('editor') === '1'
      : false;
  });
  const [initialEditorAnimal] = useState<AnimalId>(getInitialEditorAnimal);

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
  const [isBagModalOpen, setIsBagModalOpen] = useState(false);
  const [showInfoBanner, setShowInfoBanner] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isImprovementsOpen, setIsImprovementsOpen] = useState(false);

  const sceneRef = useRef<BeachScene3D | null>(null);
  const editorCaptureRef = useRef<(() => string | null) | null>(null);
  const registerEditorCapture = useCallback((fn: (() => string | null) | null) => {
    editorCaptureRef.current = fn;
  }, []);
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

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => (prev === 'board' ? 'firstPersonCat' : 'board'));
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

  const handleShareResult = useCallback(() => {
    const { board: currentBoard, gameOutcome: outcome } = roundStateRef.current;
    const emojiGrid = [0, 3, 6]
      .map((rowStart) =>
        [0, 1, 2]
          .map((offset) => {
            const val = currentBoard[rowStart + offset];
            return val === 'cat' ? '🐾' : val === 'dog' ? '🐶' : '🟨';
          })
          .join('')
      )
      .join('\n');
    const title =
      outcome === 'cat_win'
        ? 'Claws in the Sand — Cat Victory!'
        : outcome === 'dog_win'
          ? 'Claws in the Sand — Buster Won!'
          : 'Claws in the Sand — Tie Match!';
    const text = `${title}\n${emojiGrid}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setBannerNotice('Result copied to clipboard! 📋');
  }, [roundStateRef]);

  const toggleKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      setBannerNotice(next ? KEY_HINTS_NOTICES.shown : KEY_HINTS_NOTICES.hidden);
      return next;
    });
  }, [setShowKeyHints]);

  const {
    isDebugModalOpen,
    isDebugOpenRaw,
    isUploading,
    dump,
    screenshotDataUrl,
    uploadResult,
    triggerDebugDump,
    retakeScreenshot,
    sendWithNote,
    closeDebugDump,
  } = usePlaytestDebugDump({
    sceneRef,
    editorCaptureRef,
    roundStateRef,
    settings: {
      difficulty,
      timeOfDay,
      isMuted,
      firstMover,
      reducedMotion,
      turboMode,
      twoPlayerMode,
      cameraMode,
      showKeyHints,
    },
    ui: {
      inTitleScreen,
      isAnimalEditorOpen,
      photoMode,
      showInfoBanner,
      isBagModalOpen,
      isImprovementsOpen,
      bannerNotice: bannerNotice ?? '',
      bondCount,
      recentlyPetted,
    },
    setBannerNotice,
  });

  const hasModalOpen = isBagModalOpen || isImprovementsOpen || showInfoBanner || isDebugOpenRaw;
  const closeOverlays = useCallback(() => {
    setIsBagModalOpen(false);
    setIsImprovementsOpen(false);
    setShowInfoBanner(false);
    setPhotoMode(false);
    closeDebugDump();
  }, [closeDebugDump]);

  useBeachGameControls({
    inTitleScreen,
    hasModalOpen,
    isBagModalOpen,
    isImprovementsOpen,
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
    onCloseOverlays: closeOverlays,
  });

  const handleExitAnimalEditor = useCallback(() => {
    setIsAnimalEditorOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('editor');
      url.searchParams.delete('animal');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const debugDumpModalElement = (
    <DebugDumpModal
      key={dump?.dumpId ?? 'empty'}
      isOpen={isDebugModalOpen}
      dump={dump}
      screenshotDataUrl={screenshotDataUrl}
      uploadResult={uploadResult}
      isUploading={isUploading}
      onClose={closeDebugDump}
      onRetakeScreenshot={retakeScreenshot}
      onSendWithNote={sendWithNote}
    />
  );

  if (isAnimalEditorOpen) {
    return (
      <>
        <AnimalEditor
          initialAnimal={initialEditorAnimal}
          onExit={handleExitAnimalEditor}
          onRegisterCapture={registerEditorCapture}
        />
        <button
          type="button"
          data-testid="editor-debug-dump-btn"
          aria-label="Capture Playtest Debug Dump [Shift+D]"
          title="Capture Debug Dump + Screenshot [Shift+D / F9]"
          onClick={triggerDebugDump}
          className="fixed bottom-3 right-3 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-900/90 hover:bg-amber-600 text-amber-200 hover:text-stone-950 border border-amber-400/40 text-xs font-bold shadow-lg cursor-pointer"
        >
          <span aria-hidden="true">🐞</span>
          <span>Dump</span>
        </button>
        {debugDumpModalElement}
      </>
    );
  }

  if (inTitleScreen) {
    return (
      <>
        <TitleScreen
          onStart={handleStartGame}
          difficulty={difficulty}
          onSetDifficulty={setDifficulty}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          totalSouvenirs={roundState.souvenirStats.total}
          twoPlayerMode={twoPlayerMode}
          onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
          onOpenAnimalEditor={() => setIsAnimalEditorOpen(true)}
          onOpenDebugDump={triggerDebugDump}
        />
        {debugDumpModalElement}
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

  const hasThreat = gameOutcome === 'playing' && getBoardThreatState(board).hasThreat;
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
        sceneRef={sceneRef}
      />

      {!photoMode && (
        <>
          <TopHudBar
            bannerNotice={bannerNotice}
            difficulty={difficulty}
            onSetDifficulty={setDifficulty}
            timeOfDay={timeOfDay}
            onCycleTimeOfDay={cycleTimeOfDay}
            onRestartRound={() => startNewRound(false)}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            showKeyHints={showKeyHints}
            onToggleKeyHints={toggleKeyHints}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onOpenImprovements={() => setIsImprovementsOpen(true)}
            showInfoBanner={showInfoBanner}
            onToggleInfo={() => setShowInfoBanner((prev) => !prev)}
            souvenirTotal={souvenirStats.total}
            roundsPlayed={scoreStats.roundsPlayed}
            ties={scoreStats.ties}
            onOpenBag={() => setIsBagModalOpen(true)}
            firstMover={firstMover}
            onToggleFirstMover={toggleFirstMover}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={toggleReducedMotion}
            turboMode={turboMode}
            onToggleTurboMode={toggleTurboMode}
            twoPlayerMode={twoPlayerMode}
            onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
            onResetScore={handleResetScore}
            onRequestHint={handleRequestHint}
            canRequestHint={isInteractive && !twoPlayerMode}
            onTogglePhotoMode={() => setPhotoMode(true)}
            onOpenAnimalEditor={() => setIsAnimalEditorOpen(true)}
            onReturnHome={handleReturnHome}
            onOpenDebugDump={triggerDebugDump}
          />

          <MoodEmoteOverlay emotes={emotes} />

          <div className="fixed top-14 sm:top-16 inset-x-3 sm:inset-x-6 z-20 pointer-events-none flex flex-col items-center gap-2">
            <div className="pointer-events-auto md:hidden inline-flex items-center gap-1.5 px-3.5 py-1 bg-stone-900/75 rounded-full border border-amber-400/30 text-amber-200 shadow-md text-xs font-bold">
              <span className="text-xs">🌊</span>
              <span>{bannerNotice || 'Carve 3 in a row in the sand!'}</span>
            </div>
            <div className="w-full max-w-2xl pointer-events-none">
              <CharacterAvatars
                currentTurn={currentTurn}
                isThinking={isDogThinking}
                gameOutcome={gameOutcome}
                catScore={scoreStats.catWins}
                dogScore={scoreStats.dogWins}
                winStreak={scoreStats.winStreak}
                bondCount={bondCount}
                hasThreat={hasThreat}
                recentlyPetted={recentlyPetted}
                onPetCharacter={handlePetCharacter}
              />
            </div>
            {gameOutcome !== 'playing' && (
              <div className="pointer-events-auto">
                <button
                  type="button"
                  data-testid="share-result-btn"
                  onClick={handleShareResult}
                  className="px-4 py-1.5 rounded-full bg-stone-900/85 hover:bg-stone-800 text-amber-200 border border-amber-400/40 text-xs font-bold shadow-lg cursor-pointer touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:outline-none"
                >
                  📋 Share Result
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {photoMode && (
        <div className="fixed bottom-5 right-5 z-50 pointer-events-auto">
          <button
            type="button"
            data-testid="exit-photo-mode-btn"
            onClick={() => setPhotoMode(false)}
            className="px-4 py-2 rounded-full bg-stone-900/80 hover:bg-stone-800 text-amber-200 border border-amber-400/40 text-xs font-bold shadow-xl cursor-pointer touch-manipulation"
          >
            📷 Exit Photo Mode
          </button>
        </div>
      )}

      <SouvenirModal
        isOpen={isBagModalOpen}
        onClose={() => setIsBagModalOpen(false)}
        stats={souvenirStats}
      />
      <VersionedImprovementsModal
        isOpen={isImprovementsOpen}
        onClose={() => setIsImprovementsOpen(false)}
      />
      {debugDumpModalElement}
    </div>
  );
}

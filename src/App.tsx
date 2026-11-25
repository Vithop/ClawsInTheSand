/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { KEY_HINTS_NOTICES, TIME_MODE_NOTICES } from './game/bannerCopy';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D, type CameraMode } from './game/three/beachScene3D';
import { type TimeOfDay } from './game/three/beachEnvironment';
import { type InteractTarget } from './game/three/islandInteractionManager';
import { type ActiveMinigameId, type MinigameHudState } from './game/minigames/minigameTypes';
import { type GameOutcome } from './game/roundStateMachine';
import { npcAiManager } from './game/ai/npcAiManager';
import { NPC_PERSONAS } from './game/ai/npcPersonas';
import {
  HIDDEN_KITTEN_LOCATIONS,
  REALM_METADATA,
  appendNpcMemory,
  awardRealmVictory,
  loadWorldProgress,
  markDiscoveryNudgeSeen,
  markExplorationDiscovered,
  markKittenFound,
  placeCarriedRunesAtShrine,
  recordBoardRoundCompleted,
  resetWorldProgress,
  saveWorldProgress,
  type NpcId,
  type WorldProgressState,
} from './game/worldProgress';
import { BeachBoard3D } from './components/BeachBoard3D';
import { MinimalGameHud } from './components/MinimalGameHud';
import { MinigameStationHud } from './components/MinigameStationHud';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { SandPauseMenu } from './components/SandPauseMenu';
import { SandTitleScreen } from './components/SandTitleScreen';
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
  const [isPauseMenuOpen, setIsPauseMenuOpen] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [worldProgress, setWorldProgress] = useState<WorldProgressState>(() => loadWorldProgress());
  const worldProgressRef = useRef<WorldProgressState>(worldProgress);
  const [interactTarget, setInteractTarget] = useState<InteractTarget | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<NpcId | null>(null);
  const [minigameHud, setMinigameHud] = useState<MinigameHudState | null>(null);
  const [isCoronationPlaying, setIsCoronationPlaying] = useState(false);
  const [showCoronationBanner, setShowCoronationBanner] = useState(false);

  const commitWorldProgress = useCallback(
    (updater: (current: WorldProgressState) => WorldProgressState) => {
      const next = updater(worldProgressRef.current);
      worldProgressRef.current = next;
      setWorldProgress(next);
      saveWorldProgress(next);
      return next;
    },
    []
  );

  const handleSouvenirCollected = useCallback(
    (outcome: GameOutcome) => {
      const catWon = outcome === 'cat_win';
      commitWorldProgress((prev) => recordBoardRoundCompleted(prev, catWon));
    },
    [commitWorldProgress]
  );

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
    onSouvenirCollected: handleSouvenirCollected,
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
    setIsPauseMenuOpen(false);
    setActiveNpcId(null);
    setShowCoronationBanner(false);
    setInteractTarget(null);
    setPhotoMode(false);
    sceneRef.current?.stopMinigame();
    setCameraMode('board');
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
      showInfoBanner: false,
      isBagModalOpen: isPauseMenuOpen,
      isImprovementsOpen: Boolean(activeNpcId),
      bannerNotice: bannerNotice ?? '',
      bondCount,
      recentlyPetted,
    },
    setBannerNotice,
  });

  useEffect(() => {
    npcAiManager.warmUpAfterDiscovery(worldProgress.hasDiscoveredExploration);
  }, [worldProgress.hasDiscoveredExploration]);

  const handleExploreToggle = useCallback(() => {
    if (cameraMode === 'board') {
      commitWorldProgress(markExplorationDiscovered);
    }
    toggleCameraMode();
  }, [cameraMode, commitWorldProgress, toggleCameraMode]);

  const handleSecretExploreStandUp = useCallback(() => {
    soundManager.playPawScrape(true);
    commitWorldProgress(markExplorationDiscovered);
    if (cameraMode === 'board') {
      toggleCameraMode();
    }
    setBannerNotice('🐾 Whiskers stood up! WASD to roam the 5 Realms, [E] to talk or play.');
  }, [cameraMode, commitWorldProgress, setBannerNotice, toggleCameraMode]);

  const handleExploreFromNudge = useCallback(() => {
    soundManager.playPawScrape(true);
    commitWorldProgress(markExplorationDiscovered);
    if (cameraMode === 'board') {
      toggleCameraMode();
    }
    setBannerNotice('🐾 Welcome to Sunny Beach Cove! Visit all 5 Realms & the Eastern Shrine.');
  }, [cameraMode, commitWorldProgress, setBannerNotice, toggleCameraMode]);

  const handleDismissNudge = useCallback(() => {
    commitWorldProgress(markDiscoveryNudgeSeen);
  }, [commitWorldProgress]);

  const handleMinigameWin = useCallback(
    (id: ActiveMinigameId) => {
      soundManager.playRuneChime(Object.values(worldProgressRef.current.runesCollected).filter(Boolean).length + 1);
      spawnEmotes(['✨', '🏆'], 'center');
      const next = commitWorldProgress((prev) => awardRealmVictory(prev, id));
      const meta = REALM_METADATA[id];
      const count = Object.values(next.runesCollected).filter(Boolean).length;
      setBannerNotice(
        `${meta.emoji} ${meta.runeName} claimed! (${count}/5 Runes — bring them to the Eastern Cat-Ear Shrine)`
      );
    },
    [commitWorldProgress, spawnEmotes, setBannerNotice]
  );

  const handleInteractTrigger = useCallback(
    (target: InteractTarget) => {
      commitWorldProgress(markExplorationDiscovered);
      if (target.kind === 'npc') {
        setActiveNpcId(target.npcId);
        return;
      }
      if (target.kind === 'kitten') {
        const res = markKittenFound(worldProgressRef.current, target.kittenId);
        worldProgressRef.current = res.nextState;
        setWorldProgress(res.nextState);
        saveWorldProgress(res.nextState);
        sceneRef.current?.syncWorldProgress(res.nextState);
        spawnEmotes(['🐱', '💕'], 'center');
        const kittenMeta = HIDDEN_KITTEN_LOCATIONS[target.kittenId];
        setBannerNotice(
          res.totalFound >= 5
            ? `🐱 Rescued ${kittenMeta.name}! All 5 beach kittens are cheering at the Eastern Shrine!`
            : `🐱 Petted ${kittenMeta.name}! (${res.totalFound}/5 rescued — hopping to the Shrine)`
        );
        return;
      }
      if (target.kind === 'shrine') {
        const placed = placeCarriedRunesAtShrine(worldProgressRef.current);
        worldProgressRef.current = placed.nextState;
        setWorldProgress(placed.nextState);
        saveWorldProgress(placed.nextState);
        sceneRef.current?.syncWorldProgress(placed.nextState);

        if (placed.newlyPlaced.length > 0) {
          soundManager.playRuneChime(placed.totalPlaced);
          spawnEmotes(['✨', '🐚'], 'center');
          if (placed.justCrowned) {
            setIsCoronationPlaying(true);
            setTimeOfDay('starlight');
            setBannerNotice('✨ All 5 Shell Runes awakened the Sunken Cat Kingdom! ✨');
            sceneRef.current?.triggerCoronationSequence(() => {
              setIsCoronationPlaying(false);
              setShowCoronationBanner(true);
              soundManager.playCoronationFanfare();
            });
          } else {
            setBannerNotice(
              `🐚 Socketed ${placed.newlyPlaced.length} Shell Rune${placed.newlyPlaced.length > 1 ? 's' : ''} (${placed.totalPlaced}/5 at Cat-Ear Shrine)!`
            );
          }
        } else if (placed.allFivePlaced) {
          setShowCoronationBanner(true);
        } else {
          setBannerNotice(
            `🏛️ Cat-Ear Shrine: ${placed.totalPlaced}/5 Runes placed. Beat each Realm champion & collect their Rune!`
          );
        }
      }
    },
    [commitWorldProgress, sceneRef, setBannerNotice, setTimeOfDay, spawnEmotes]
  );

  const handlePlayMinigameFromNpc = useCallback(
    (npcId: NpcId) => {
      setActiveNpcId(null);
      if (npcId === 'buster') {
        if (cameraMode !== 'board') {
          toggleCameraMode();
        }
        if (roundState.gameOutcome !== 'playing') {
          startNewRound(false);
        }
        return;
      }
      const stationMap: Record<Exclude<NpcId, 'buster'>, ActiveMinigameId> = {
        pinchy: 'castle',
        chompers_inky: 'surf',
        squawk: 'sky',
        barnacle: 'deep',
      };
      sceneRef.current?.startMinigame(stationMap[npcId]);
    },
    [cameraMode, roundState.gameOutcome, sceneRef, startNewRound, toggleCameraMode]
  );

  const handleRecordNpcMemory = useCallback(
    (npcId: NpcId, note: string) => {
      commitWorldProgress((prev) => appendNpcMemory(prev, npcId, `${NPC_PERSONAS[npcId].name}: ${note}`));
    },
    [commitWorldProgress]
  );

  const handleResetAdventure = useCallback(() => {
    const fresh = resetWorldProgress();
    worldProgressRef.current = fresh;
    setWorldProgress(fresh);
    sceneRef.current?.syncWorldProgress(fresh);
    setShowCoronationBanner(false);
    setInteractTarget(null);
    if (cameraMode === 'firstPersonCat') {
      toggleCameraMode();
    }
    setIsPauseMenuOpen(false);
    setBannerNotice('🌊 Tide washed the island clean! Fresh adventure awaits.');
  }, [cameraMode, sceneRef, setBannerNotice, toggleCameraMode]);

  const hasModalOpen =
    isPauseMenuOpen ||
    Boolean(activeNpcId) ||
    Boolean(minigameHud) ||
    isCoronationPlaying ||
    isDebugOpenRaw;

  const isInputPaused =
    inTitleScreen ||
    isPauseMenuOpen ||
    Boolean(activeNpcId) ||
    Boolean(minigameHud) ||
    isCoronationPlaying ||
    photoMode ||
    isDebugOpenRaw;

  const closeOverlays = useCallback(() => {
    if (photoMode) {
      setPhotoMode(false);
      return;
    }
    if (isDebugOpenRaw) {
      closeDebugDump();
      return;
    }
    if (minigameHud) {
      sceneRef.current?.stopMinigame();
      return;
    }
    if (!isPauseMenuOpen && !activeNpcId) {
      setIsPauseMenuOpen(true);
    }
  }, [activeNpcId, closeDebugDump, isDebugOpenRaw, isPauseMenuOpen, minigameHud, photoMode, sceneRef]);

  useBeachGameControls({
    inTitleScreen,
    hasModalOpen,
    isBagModalOpen: isPauseMenuOpen,
    isImprovementsOpen: Boolean(activeNpcId),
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
    onToggleBag: () => setIsPauseMenuOpen((prev) => !prev),
    onToggleCameraMode: handleExploreToggle,
    onSecretExploreStandUp: handleSecretExploreStandUp,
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
        <SandTitleScreen
          onStart={handleStartGame}
          difficulty={difficulty}
          onSetDifficulty={setDifficulty}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          totalSouvenirs={roundState.souvenirStats.total}
          roundsPlayed={worldProgress.roundsCompleted}
          twoPlayerMode={twoPlayerMode}
          onToggleTwoPlayerMode={handleToggleTwoPlayerMode}
          reducedMotion={reducedMotion}
          onOpenAnimalEditor={() => setIsAnimalEditorOpen(true)}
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
        showExploreToggle={
          worldProgress.hasDiscoveredExploration || cameraMode === 'firstPersonCat'
        }
        worldProgress={worldProgress}
        isInputPaused={isInputPaused}
        onToggleCameraMode={handleExploreToggle}
        onCellClick={handleCellClick}
        onCollectSouvenir={handleTriggerSouvenirEat}
        onNextRound={() => startNewRound(false)}
        onPetCharacter={handlePetCharacter}
        onInteractTargetChange={setInteractTarget}
        onInteractTrigger={handleInteractTrigger}
        onMinigameWin={handleMinigameWin}
        onMinigameHudUpdate={setMinigameHud}
        sceneRef={sceneRef}
      />

      <MinimalGameHud
        cameraMode={cameraMode}
        photoMode={photoMode}
        bannerNotice={bannerNotice}
        currentTurn={currentTurn}
        gameOutcome={gameOutcome}
        isDogThinking={isDogThinking}
        isInteractive={isInteractive}
        twoPlayerMode={twoPlayerMode}
        catWins={scoreStats.catWins}
        dogWins={scoreStats.dogWins}
        ties={scoreStats.ties}
        worldProgress={worldProgress}
        interactTarget={interactTarget}
        isMinigameActive={Boolean(minigameHud) || isCoronationPlaying}
        showCoronationBanner={showCoronationBanner}
        onDismissCoronationBanner={() => setShowCoronationBanner(false)}
        onOpenPauseMenu={() => setIsPauseMenuOpen(true)}
        onRequestHint={handleRequestHint}
        onShareResult={handleShareResult}
        onTriggerInteract={() => sceneRef.current?.triggerCurrentInteract()}
        onExploreFromNudge={handleExploreFromNudge}
        onDismissNudge={handleDismissNudge}
        onExitPhotoMode={() => setPhotoMode(false)}
      />

      {!photoMode && <MoodEmoteOverlay emotes={emotes} />}

      <MinigameStationHud
        hud={minigameHud}
        onExit={() => sceneRef.current?.stopMinigame()}
        onRetry={() => sceneRef.current?.retryActiveMinigame()}
      />

      <NpcDialogueModal
        npcId={activeNpcId}
        worldProgress={worldProgress}
        onClose={() => setActiveNpcId(null)}
        onPlayMinigame={handlePlayMinigameFromNpc}
        onRecordMemory={handleRecordNpcMemory}
      />

      <SandPauseMenu
        isOpen={isPauseMenuOpen}
        onClose={() => setIsPauseMenuOpen(false)}
        onNewBoard={() => startNewRound(false)}
        onEnterPhotoMode={() => setPhotoMode(true)}
        onReturnTitle={handleReturnHome}
        difficulty={difficulty}
        onSetDifficulty={setDifficulty}
        timeOfDay={timeOfDay}
        onCycleTimeOfDay={cycleTimeOfDay}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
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
        onResetScore={handleResetScore}
        onResetAdventure={handleResetAdventure}
        souvenirStats={souvenirStats}
        worldProgress={worldProgress}
      />

      {debugDumpModalElement}
    </div>
  );
}

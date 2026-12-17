import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEffects } from './audio/soundEffects';
import { BeachBoard3D } from './components/BeachBoard3D';
import { MinimalGameHud } from './components/MinimalGameHud';
import { AppDevToolsOverlay, type DevToolPanel } from './components/AppDevToolsOverlay';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { Phase4Overlays } from './components/Phase4Overlays';
import { PhotoModeOverlay } from './components/PhotoModeOverlay';
import { SandMenuOverlays, type MenuScreen } from './components/SandMenuOverlays';
import { resolveActiveOverlay } from './game/keyboardActions';
import type { RoundConfig } from './game/roundStateMachine';
import type { BeachScene3D } from './game/scene/beachScene3D';
import type { IslandLiveHudSnapshot } from './game/scene/islandRuntimeController';
import type { NpcId } from './game/worldProgress';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useFpGamepadHandlers } from './hooks/useFpGamepadHandlers';
import { useIslandAdventure } from './hooks/useIslandAdventure';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { usePhase4Session } from './hooks/usePhase4Session';
import { useRoundController } from './hooks/useRoundController';

const INITIAL_ISLAND_HUD: IslandLiveHudSnapshot = {
  fp: {
    posture: 'standing',
    pounceChargePct: 0,
    isMoving: false,
    sketchMode: false,
    catSenseActive: false,
    carryingLabel: null,
    compassActive: false,
    crabRaceActive: false,
    crabRaceTimeSec: 0,
  },
  interactable: null,
  hasActiveShootingStar: false,
};

export function App() {
  const sceneRef = useRef<BeachScene3D | null>(null);

  const { settings, updateSettings, cycleSky, toggleMute, isFullscreen, toggleFullscreen } =
    useBeachSettings();
  const { emotes, spawnEmote, spawnBurst } = useMoodEmotes();

  const [menuScreen, setMenuScreen] = useState<MenuScreen>('title');
  const [returnTarget, setReturnTarget] = useState<'title' | 'pause'>('title');
  const [playViewMode, setPlayViewMode] = useState<'board' | 'fp'>('board');
  const [photoMode, setPhotoMode] = useState(false);
  const [devPanel, setDevPanel] = useState<DevToolPanel>(() => {
    if (__ENABLE_DEVTOOLS__ && typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('editor') === '1') return 'editor';
    }
    return 'none';
  });
  const [photoShutterSignal, setPhotoShutterSignal] = useState(0);
  const [islandHud, setIslandHud] = useState<IslandLiveHudSnapshot>(INITIAL_ISLAND_HUD);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [audioCaption, setAudioCaption] = useState<string | null>(null);
  const captionTimerRef = useRef<number | null>(null);

  const roundConfig = useMemo<RoundConfig>(
    () => ({
      difficulty: settings.difficulty,
      firstMover: settings.firstMover,
      turboMode: settings.turboMode,
      twoPlayerMode: settings.twoPlayerMode,
      rival: settings.rpgDuelEnabled ? settings.selectedRival : 'buster',
      tideRulesEnabled: settings.rpgDuelEnabled && settings.tideRulesEnabled,
      crabHazardEnabled: settings.rpgDuelEnabled && settings.crabHazardEnabled,
    }),
    [
      settings.difficulty,
      settings.firstMover,
      settings.turboMode,
      settings.twoPlayerMode,
      settings.rpgDuelEnabled,
      settings.selectedRival,
      settings.tideRulesEnabled,
      settings.crabHazardEnabled,
    ],
  );

  const roundOutcomeBridgeRef = useRef<
    (outcome: 'cat_win' | 'dog_win' | 'tie', twoP: boolean) => void
  >(() => {});

  const {
    roundState,
    souvenirs,
    startNewRound,
    returnHome,
    selectOrBufferCell,
    collectOrPreBufferSouvenir,
    requestHint,
  } = useRoundController({
    sceneRef,
    config: roundConfig,
    onRoundOutcome: (outcome, twoP) => roundOutcomeBridgeRef.current(outcome, twoP),
    onAnnouncement: setLiveAnnouncement,
  });

  const coronationTriggerRef = useRef<() => void>(() => {});

  const adventure = useIslandAdventure({
    timeOfDay: settings.timeOfDay,
    catWins: roundState.scoreStats.catWins,
    onSetTimeOfDay: (tod) => updateSettings({ timeOfDay: tod }),
    onSpawnEmote: spawnEmote,
    onAnnouncement: setLiveAnnouncement,
    onCoronationTriggered: () => coronationTriggerRef.current(),
  });

  const phase4 = usePhase4Session({
    sceneRef,
    timeOfDay: settings.timeOfDay,
    worldProgress: adventure.worldProgress,
    rpgState: adventure.rpgState,
    onGrantRealmRune: adventure.grantRealmRune,
    onSpawnEmote: spawnEmote,
    onSetPlayViewMode: setPlayViewMode,
    onSetTimeOfDay: (tod) => updateSettings({ timeOfDay: tod }),
  });

  useEffect(() => {
    coronationTriggerRef.current = () => phase4.setCoronationOpen(true);
  }, [phase4]);

  useEffect(() => {
    roundOutcomeBridgeRef.current = adventure.recordBoardOutcome;
  }, [adventure.recordBoardOutcome]);

  const gamepadHandlers = useFpGamepadHandlers(sceneRef);

  // Opt-in Audio Captions Pill (#98)
  useEffect(() => {
    if (!settings.audioCaptions) {
      soundEffects.setCaptionListener(null);
      return;
    }
    soundEffects.setCaptionListener((text) => {
      setAudioCaption(text);
      if (captionTimerRef.current !== null) window.clearTimeout(captionTimerRef.current);
      captionTimerRef.current = window.setTimeout(() => setAudioCaption(null), 2100);
    });
    return () => {
      soundEffects.setCaptionListener(null);
      if (captionTimerRef.current !== null) window.clearTimeout(captionTimerRef.current);
    };
  }, [settings.audioCaptions]);

  // Optional Live Cove Clock (#81): gentle Sunny -> Sunset -> Starlight drift (paused during mini-games)
  useEffect(() => {
    if (!settings.liveCoveClock || menuScreen !== 'none' || phase4.minigameHud) return;
    const id = window.setInterval(() => cycleSky(), 120_000);
    return () => window.clearInterval(id);
  }, [settings.liveCoveClock, menuScreen, phase4.minigameHud, cycleSky]);

  const { petCompanion, petAlternating } = useCompanionBond({
    onBuddyCelebration: () => sceneRef.current?.triggerBuddyCelebration(),
    onSpawnEmote: spawnEmote,
    onSpawnBurst: spawnBurst,
  });

  const isInPlaySession = menuScreen !== 'title' && returnTarget !== 'title';
  const sceneMode: 'menu' | 'board' | 'fp' =
    menuScreen === 'title' || (menuScreen !== 'none' && returnTarget === 'title')
      ? 'menu'
      : playViewMode;
  const isPaused = sceneMode !== 'menu' && menuScreen !== 'none';

  const handleToggleFpMode = useCallback(() => {
    soundEffects.unlock();
    setPhotoMode(false);
    setPlayViewMode((prev) => {
      if (prev === 'board') {
        adventure.discoverFreeRoam();
        soundEffects.playCatMeow();
        setLiveAnnouncement('Entered First-Person Cat Exploration mode.');
        return 'fp';
      }
      setLiveAnnouncement('Returned to the Sand Tic-Tac-Toe Board.');
      return 'board';
    });
  }, [adventure]);

  const handlePlay = useCallback(() => {
    soundEffects.unlock();
    setReturnTarget('pause');
    setMenuScreen('none');
    setPlayViewMode('board');
    setPhotoMode(false);
    startNewRound(true);
  }, [startNewRound]);

  const handleReturnTitle = useCallback(() => {
    phase4.exitMinigame();
    phase4.setActiveNpcId(null);
    phase4.setFieldGuideOpen(false);
    phase4.setCoronationOpen(false);
    returnHome();
    setPlayViewMode('board');
    setPhotoMode(false);
    setReturnTarget('title');
    setMenuScreen('title');
  }, [phase4, returnHome]);

  const handleInteractNpc = useCallback(
    (npcId: NpcId) => {
      soundEffects.playCatMeow();
      phase4.setActiveNpcId(npcId);
    },
    [phase4],
  );

  const handlePhotoCapture = useCallback(() => {
    const res = sceneRef.current?.capturePhotoModeShot() ?? {
      matchedQuests: [],
      canvasDataUrl: null,
    };
    adventure.handleCompletePhotoQuests(res.matchedQuests);
    return res;
  }, [adventure]);

  const activeOverlay = resolveActiveOverlay(
    menuScreen,
    photoMode,
    phase4.activeNpcId !== null,
    phase4.minigameHud !== null,
    phase4.fieldGuideOpen,
    devPanel !== 'none',
  );

  useBeachGameControls(
    {
      mode: sceneMode,
      activeOverlay,
      hasActiveSouvenir: roundState.phase === 'souvenir_waiting',
      isTideWashing: roundState.phase === 'tide_washing',
      isStarlight: settings.timeOfDay === 'starlight',
      hasActiveShootingStar: islandHud.hasActiveShootingStar,
      enableDevtools: __ENABLE_DEVTOOLS__,
    },
    (action) => {
      switch (action.type) {
        case 'CLOSE_OVERLAY':
          if (action.overlay === 'npc_modal') phase4.setActiveNpcId(null);
          else if (action.overlay === 'minigame') phase4.exitMinigame();
          else if (action.overlay === 'field_guide') phase4.setFieldGuideOpen(false);
          else if (action.overlay === 'photo_mode') setPhotoMode(false);
          else if (action.overlay === 'debug_dump') setDevPanel('none');
          else if (action.overlay === 'pause_menu') setMenuScreen('none');
          else setMenuScreen(returnTarget);
          break;
        case 'TOGGLE_PAUSE':
          setMenuScreen((prev) => (prev === 'none' ? 'pause' : 'none'));
          break;
        case 'TOGGLE_MUTE':
          toggleMute();
          break;
        case 'CYCLE_SKY':
          cycleSky();
          break;
        case 'BOARD_SELECT_CELL':
          selectOrBufferCell(action.index);
          break;
        case 'BOARD_COLLECT_OR_PREBUFFER_SOUVENIR':
          collectOrPreBufferSouvenir();
          break;
        case 'BOARD_HINT':
          requestHint();
          break;
        case 'BOARD_NEW_ROUND':
          startNewRound(false);
          break;
        case 'BOARD_PET_COMPANION':
          petAlternating();
          break;
        case 'OPEN_FIELD_GUIDE':
          phase4.setFieldGuideOpen(true);
          break;
        case 'TOGGLE_FP_MODE':
          handleToggleFpMode();
          break;
        case 'FP_INTERACT':
          sceneRef.current?.triggerFpInteract();
          break;
        case 'FP_DROP_PROP':
          sceneRef.current?.dropFpProp();
          break;
        case 'FP_TOGGLE_SKETCH_MODE':
          sceneRef.current?.toggleFpSketchMode();
          break;
        case 'FP_TOGGLE_COMPASS':
          sceneRef.current?.toggleFpCompass();
          break;
        case 'FP_ACTIVATE_LOW_TIDE_CHARM':
          adventure.activateLowTideCharm();
          break;
        case 'TOGGLE_PHOTO_MODE':
          setPhotoMode((v) => !v);
          break;
        case 'PHOTO_SHUTTER':
          setPhotoShutterSignal((n) => n + 1);
          break;
        case 'WISH_SHOOTING_STAR':
          sceneRef.current?.wishOnShootingStar();
          break;
        case 'OPEN_DEBUG_DUMP':
          setDevPanel((p) => (p === 'dump' ? 'none' : 'dump'));
          break;
        case 'OPEN_STUDIO_EDITOR':
          setDevPanel((p) => (p === 'editor' ? 'none' : 'editor'));
          break;
        case 'OPEN_ANIMATION_INSPECTOR':
          setDevPanel((p) => (p === 'inspector' ? 'none' : 'inspector'));
          break;
        default:
          break;
      }
    },
  );

  const sceneCallbacks = useMemo(
    () => ({
      onCellClick: (idx: number) => {
        soundEffects.unlock();
        selectOrBufferCell(idx);
      },
      onSouvenirClick: () => {
        soundEffects.unlock();
        collectOrPreBufferSouvenir();
      },
      onPetCompanion: (who: 'cat' | 'dog') => {
        soundEffects.unlock();
        petCompanion(who);
      },
      onCrabClick: () => spawnEmote('🦀', { xPct: 72, yPct: 34 }),
      onBeachBallClick: () => spawnEmote('🏖️', { xPct: 26, yPct: 38 }),
      onToggleFpFromGamepad: handleToggleFpMode,
      onInteractNpc: handleInteractNpc,
      onRescueKitten: adventure.handleRescueKitten,
      onInteractShrine: adventure.handleInteractShrine,
      onCollectKeepsake: adventure.handleCollectKeepsake,
      onPickupBottle: adventure.handlePickupBottle,
      onMoundDug: adventure.handleMoundDug,
      onBeachBallBooped: adventure.handleBeachBallBooped,
      onSandcastleRepaired: adventure.handleSandcastleRepaired,
      onBusterPetted: adventure.handleBusterPettedFp,
      onBusterGiftedProp: adventure.handleBusterGiftedProp,
      onBusterFetchComplete: adventure.handleBusterFetchComplete,
      onCrabBooped: () =>
        spawnEmote('🦀', { label: 'Pinchy snaps playfully!', xPct: 50, yPct: 45 }),
      onCrabRaceResult: (won: boolean) =>
        spawnEmote(won ? '🏆' : '🦀', {
          label: won ? 'You outran the beach crab!' : 'Crab won the sprint! Try again!',
          xPct: 50,
          yPct: 40,
        }),
      onCampNap: adventure.handleCampNap,
      onCampLanternToggle: adventure.handleCampLanternToggle,
      onTrophyRackInspect: () => setMenuScreen('souvenirs'),
      onSkillTotemToggle: adventure.handleSkillTotemToggle,
      onCatchReefFish: adventure.handleCatchReefFish,
      onSpotConstellation: adventure.handleSpotConstellation,
      onShootingStarWish: () =>
        spawnEmote('🌠', { label: 'Wish granted under Starlight!', xPct: 50, yPct: 34 }),
      onIslandHudUpdate: setIslandHud,
    }),
    [
      selectOrBufferCell,
      collectOrPreBufferSouvenir,
      petCompanion,
      spawnEmote,
      handleToggleFpMode,
      handleInteractNpc,
      adventure,
    ],
  );

  const canInteractBoard =
    sceneMode === 'board' &&
    !isPaused &&
    roundState.phase === 'playing' &&
    !roundState.isMoveLocked &&
    !roundState.isDogThinking &&
    !roundState.isAnimatingMove;

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none">
      <BeachBoard3D
        sceneRef={sceneRef}
        mode={sceneMode}
        paused={isPaused || photoMode}
        photoMode={photoMode}
        lowTideOpen={adventure.isLowTideActive || settings.timeOfDay !== 'sunset'}
        settings={settings}
        board={roundState.board}
        canInteractBoard={canInteractBoard}
        worldProgress={adventure.worldProgress}
        rpgState={adventure.rpgState}
        souvenirs={souvenirs}
        callbacks={sceneCallbacks}
      />

      <MinimalGameHud
        visible={
          isInPlaySession &&
          menuScreen === 'none' &&
          !photoMode &&
          !phase4.minigameHud &&
          !phase4.activeNpcId
        }
        viewMode={playViewMode}
        roundState={roundState}
        worldProgress={adventure.worldProgress}
        islandHud={islandHud}
        showKeyHints={settings.showKeyHints}
        audioCaption={settings.audioCaptions ? audioCaption : null}
        gamepadHandlers={gamepadHandlers}
        onOpenPause={() => setMenuScreen('pause')}
        onOpenJournal={() => phase4.setFieldGuideOpen(true)}
        onOpenCoronation={() => phase4.setCoronationOpen(true)}
        onHint={requestHint}
        onNewRound={() => startNewRound(false)}
        onCollectSouvenir={collectOrPreBufferSouvenir}
        onToggleFpMode={handleToggleFpMode}
        onTriggerInteract={() => sceneRef.current?.triggerFpInteract()}
        onOpenPhotoMode={() => setPhotoMode(true)}
        onToggleCompass={() => sceneRef.current?.toggleFpCompass()}
        onToggleSketch={() => sceneRef.current?.toggleFpSketchMode()}
        onCycleSky={cycleSky}
        onActivateLowTide={() => adventure.activateLowTideCharm()}
        onWishShootingStar={() => sceneRef.current?.wishOnShootingStar()}
      />

      <PhotoModeOverlay
        visible={photoMode && sceneMode === 'fp' && menuScreen === 'none'}
        shutterSignal={photoShutterSignal}
        completedPhotoQuests={adventure.rpgState.completedPhotoQuests}
        onCaptureShot={handlePhotoCapture}
        onClose={() => setPhotoMode(false)}
      />

      <Phase4Overlays
        menuScreen={menuScreen}
        phase4={phase4}
        worldProgress={adventure.worldProgress}
        rpgState={adventure.rpgState}
        souvenirs={souvenirs}
        isVerifiedCompleteRun={
          adventure.checkpointLedger.getSnapshot(adventure.worldProgress).isVerifiedCompleteRun
        }
        onRecordNpcMemory={adventure.recordNpcMemory}
        onCraftItem={adventure.handleCraftItem}
      />

      <MoodEmoteOverlay emotes={emotes} />

      <SandMenuOverlays
        screen={menuScreen}
        settings={settings}
        stats={roundState.scoreStats}
        souvenirs={souvenirs}
        isFullscreen={isFullscreen}
        onPlay={handlePlay}
        onResume={() => {
          soundEffects.unlock();
          setMenuScreen('none');
        }}
        onReturnTitle={handleReturnTitle}
        onNavigate={setMenuScreen}
        onBackFromSubmenu={() => setMenuScreen(returnTarget)}
        onUpdateSettings={updateSettings}
        onToggleFullscreen={toggleFullscreen}
        onHoverTap={() => sceneRef.current?.triggerMenuHoverTap()}
      />

      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      {__ENABLE_DEVTOOLS__ && (
        <AppDevToolsOverlay
          sceneRef={sceneRef}
          requestedPanel={devPanel}
          onPanelChange={setDevPanel}
        />
      )}
    </main>
  );
}

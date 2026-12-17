import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEffects } from './audio/soundEffects';
import { BeachBoard3D } from './components/BeachBoard3D';
import { MinimalGameHud } from './components/MinimalGameHud';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { SandMenuOverlays, type MenuScreen } from './components/SandMenuOverlays';
import {
  createPlaythroughCheckpointLedger,
  publishCheckpointsToWindow,
} from './game/coronationCheckpoints';
import type { ActiveOverlay } from './game/keyboardActions';
import type { RoundConfig } from './game/roundStateMachine';
import type { BeachScene3D } from './game/scene/beachScene3D';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useMoodEmotes } from './hooks/useMoodEmotes';
import { useRoundController } from './hooks/useRoundController';

function menuScreenToOverlay(screen: MenuScreen): ActiveOverlay {
  if (screen === 'pause') return 'pause_menu';
  if (screen === 'settings') return 'settings';
  if (screen === 'controls') return 'controls';
  if (screen === 'souvenirs') return 'souvenirs';
  return 'none';
}

export function App() {
  const sceneRef = useRef<BeachScene3D | null>(null);
  const checkpointLedger = useMemo(() => createPlaythroughCheckpointLedger(), []);

  const { settings, updateSettings, cycleSky, toggleMute, isFullscreen, toggleFullscreen } =
    useBeachSettings();
  const { emotes, spawnEmote, spawnBurst } = useMoodEmotes();

  const [menuScreen, setMenuScreen] = useState<MenuScreen>('title');
  const [returnTarget, setReturnTarget] = useState<'title' | 'pause'>('title');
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

  const {
    roundState,
    souvenirs,
    worldProgress,
    startNewRound,
    returnHome,
    selectOrBufferCell,
    collectOrPreBufferSouvenir,
    requestHint,
  } = useRoundController({
    sceneRef,
    config: roundConfig,
    checkpointLedger,
    onAnnouncement: setLiveAnnouncement,
  });

  // Publish immutable anti-cheat checkpoint ledger snapshot on window.__CLAWS_CHECKPOINTS__
  const progressRef = useRef(worldProgress);
  useEffect(() => {
    progressRef.current = worldProgress;
  }, [worldProgress]);
  useEffect(() => {
    publishCheckpointsToWindow(() => checkpointLedger.getSnapshot(progressRef.current));
  }, [checkpointLedger]);

  // Opt-in Audio Captions Pill (#98)
  useEffect(() => {
    if (!settings.audioCaptions) {
      soundEffects.setCaptionListener(null);
      return;
    }
    soundEffects.setCaptionListener((text) => {
      setAudioCaption(text);
      if (captionTimerRef.current !== null) {
        window.clearTimeout(captionTimerRef.current);
      }
      captionTimerRef.current = window.setTimeout(() => setAudioCaption(null), 2100);
    });
    return () => {
      soundEffects.setCaptionListener(null);
      if (captionTimerRef.current !== null) {
        window.clearTimeout(captionTimerRef.current);
      }
    };
  }, [settings.audioCaptions]);

  // Optional Live Cove Clock (#81): 6-minute gentle sky progression (120s per phase)
  useEffect(() => {
    if (!settings.liveCoveClock || menuScreen !== 'none') return;
    const id = window.setInterval(() => cycleSky(), 120_000);
    return () => window.clearInterval(id);
  }, [settings.liveCoveClock, menuScreen, cycleSky]);

  const { petCompanion, petAlternating } = useCompanionBond({
    onBuddyCelebration: () => sceneRef.current?.triggerBuddyCelebration(),
    onSpawnEmote: spawnEmote,
    onSpawnBurst: spawnBurst,
  });

  const isInBoardMode = menuScreen !== 'title' && returnTarget !== 'title';
  const sceneMode: 'menu' | 'board' =
    menuScreen === 'title' || (menuScreen !== 'none' && returnTarget === 'title')
      ? 'menu'
      : 'board';
  const isPaused = sceneMode === 'board' && menuScreen !== 'none';

  const handlePlay = useCallback(() => {
    soundEffects.unlock();
    setReturnTarget('pause');
    setMenuScreen('none');
    startNewRound(true);
  }, [startNewRound]);

  const handleResume = useCallback(() => {
    soundEffects.unlock();
    setMenuScreen('none');
  }, []);

  const handleReturnTitle = useCallback(() => {
    returnHome();
    setReturnTarget('title');
    setMenuScreen('title');
  }, [returnHome]);

  const handleNavigateMenu = useCallback((next: MenuScreen) => {
    setMenuScreen(next);
  }, []);

  const handleBackFromSubmenu = useCallback(() => {
    setMenuScreen(returnTarget);
  }, [returnTarget]);

  const handleHoverTap = useCallback(() => {
    sceneRef.current?.triggerMenuHoverTap();
  }, []);

  const handleExplorePrompt = useCallback(() => {
    soundEffects.playCatMeow();
    spawnEmote('🐾', { label: 'Island Free-Roam arriving in Phase 3!', xPct: 50, yPct: 72 });
    setLiveAnnouncement('First-Person Cat Island Exploration unlocks in Phase 3.');
  }, [spawnEmote]);

  // Single ref-stable global keyboard handler (strictly guarded by isEditableEventTarget)
  useBeachGameControls(
    {
      mode: sceneMode === 'menu' ? 'menu' : 'board',
      activeOverlay: menuScreenToOverlay(menuScreen),
      hasActiveSouvenir: roundState.phase === 'souvenir_waiting',
      isTideWashing: roundState.phase === 'tide_washing',
      isStarlight: settings.timeOfDay === 'starlight',
      hasActiveShootingStar: false,
      enableDevtools: __ENABLE_DEVTOOLS__,
    },
    (action) => {
      switch (action.type) {
        case 'CLOSE_OVERLAY':
          if (action.overlay === 'pause_menu') {
            setMenuScreen('none');
          } else {
            setMenuScreen(returnTarget);
          }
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
          setMenuScreen('souvenirs');
          break;
        case 'TOGGLE_FP_MODE':
          handleExplorePrompt();
          break;
        default:
          break;
      }
    },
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
        paused={isPaused}
        settings={settings}
        board={roundState.board}
        canInteractBoard={canInteractBoard}
        onCellClick={(idx) => {
          soundEffects.unlock();
          selectOrBufferCell(idx);
        }}
        onSouvenirClick={() => {
          soundEffects.unlock();
          collectOrPreBufferSouvenir();
        }}
        onPetCompanion={(who) => {
          soundEffects.unlock();
          petCompanion(who);
        }}
        onCrabClick={() => spawnEmote('🦀', { xPct: 72, yPct: 34 })}
        onBeachBallClick={() => spawnEmote('🏖️', { xPct: 26, yPct: 38 })}
      />

      <MinimalGameHud
        visible={isInBoardMode && menuScreen === 'none'}
        roundState={roundState}
        round1Completed={worldProgress.round1Completed}
        showKeyHints={settings.showKeyHints}
        audioCaption={settings.audioCaptions ? audioCaption : null}
        onOpenPause={() => setMenuScreen('pause')}
        onHint={requestHint}
        onNewRound={() => startNewRound(false)}
        onCollectSouvenir={collectOrPreBufferSouvenir}
        onExplore={handleExplorePrompt}
      />

      <MoodEmoteOverlay emotes={emotes} />

      <SandMenuOverlays
        screen={menuScreen}
        settings={settings}
        stats={roundState.scoreStats}
        souvenirs={souvenirs}
        isFullscreen={isFullscreen}
        onPlay={handlePlay}
        onResume={handleResume}
        onReturnTitle={handleReturnTitle}
        onNavigate={handleNavigateMenu}
        onBackFromSubmenu={handleBackFromSubmenu}
        onUpdateSettings={updateSettings}
        onToggleFullscreen={toggleFullscreen}
        onHoverTap={handleHoverTap}
      />

      {/* Screen-reader polite status announcer */}
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>
    </main>
  );
}

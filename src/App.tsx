/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  type BoardState, type Player, type WinningLine,
  createEmptyBoard, checkGameResult, getBoardThreatState,
  getDogMove, getAiThinkingDelay, isValidCellMove,
} from './game/ticTacToe';
import {
  type SouvenirType, type SouvenirStats, type GameScoreStats,
  loadSouvenirs, saveSouvenirs, loadScoreStats, saveScoreStats,
} from './game/souvenirs';
import {
  KEY_HINTS_NOTICES, SOUVENIR_COLLECT_NOTICES,
  SOUVENIR_DROP_NOTICES, TIME_MODE_NOTICES,
} from './game/bannerCopy';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D, type CameraMode } from './game/three/beachScene3D';
import { type TimeOfDay } from './game/three/beachEnvironment';
import { BeachBoard3D } from './components/BeachBoard3D';
import { CharacterAvatars } from './components/CharacterAvatars';
import { MoodEmoteOverlay } from './components/MoodEmoteOverlay';
import { TopHudBar } from './components/TopHudBar';
import { TitleScreen } from './components/TitleScreen';
import { SouvenirModal } from './components/SouvenirModal';
import { VersionedImprovementsModal } from './components/VersionedImprovementsModal';
import { useBeachGameControls } from './hooks/useBeachGameControls';
import { useBeachSettings } from './hooks/useBeachSettings';
import { useCompanionBond } from './hooks/useCompanionBond';
import { useMoodEmotes } from './hooks/useMoodEmotes';

const TIME_MODES: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];

export default function App() {
  const [inTitleScreen, setInTitleScreen] = useState<boolean>(() => {
    return typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('autostart') !== '1'
      : true;
  });

  const {
    difficulty, setDifficulty, timeOfDay, setTimeOfDay, isMuted,
    toggleMute: handleToggleMute, showKeyHints, setShowKeyHints,
    isFullscreen, toggleFullscreen,
  } = useBeachSettings();

  const difficultyRef = useRef(difficulty);
  useEffect(() => { difficultyRef.current = difficulty; }, [difficulty]);

  const boardRef = useRef<BoardState>(createEmptyBoard());
  const [board, setBoard] = useState<BoardState>(boardRef.current);
  const [currentTurn, setCurrentTurn] = useState<Player>('cat');
  const [isDogThinking, setIsDogThinking] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [winningLine, setWinningLine] = useState<WinningLine | null>(null);

  const [gameOutcome, setGameOutcome] = useState<'playing' | 'cat_win' | 'dog_win' | 'tie'>('playing');
  const [souvenir, setSouvenir] = useState<SouvenirType | null>(null);
  const [souvenirCollected, setSouvenirCollected] = useState(false);
  const souvenirCollectedRef = useRef(false);
  const souvenirRef = useRef<SouvenirType | null>(null);
  const roundIdRef = useRef(0);
  const tideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eatTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMoveLockedRef = useRef(false);
  const inputBufferRef = useRef<number | null>(null);
  const pendingSouvenirCollectRef = useRef(false);

  const [souvenirStats, setSouvenirStats] = useState<SouvenirStats>(loadSouvenirs);
  const [scoreStats, setScoreStats] = useState<GameScoreStats>(loadScoreStats);
  const [winStreak, setWinStreak] = useState(0);
  const { emotes, spawnEmotes } = useMoodEmotes();

  const [cameraMode, setCameraMode] = useState<CameraMode>('board');
  const [isBagModalOpen, setIsBagModalOpen] = useState(false);
  const [showInfoBanner, setShowInfoBanner] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isImprovementsOpen, setIsImprovementsOpen] = useState(false);

  const sceneRef = useRef<BeachScene3D | null>(null);
  const { bondCount, recentlyPetted, handlePetCharacter } = useCompanionBond({
    sceneRef, spawnEmotes, setBannerNotice,
  });

  useEffect(() => {
    return () => {
      if (tideTimeoutRef.current) clearTimeout(tideTimeoutRef.current);
      if (eatTimeoutRef.current) clearTimeout(eatTimeoutRef.current);
    };
  }, []);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => (prev === 'board' ? 'firstPersonCat' : 'board'));
  }, []);

  const cycleTimeOfDay = useCallback(() => {
    setTimeOfDay((prev) => {
      const next = TIME_MODES[(TIME_MODES.indexOf(prev) + 1) % TIME_MODES.length];
      if (gameOutcome === 'playing' && !souvenirRef.current) setBannerNotice(TIME_MODE_NOTICES[next]);
      return next;
    });
  }, [gameOutcome, setTimeOfDay]);

  useEffect(() => {
    document.body.dataset.state = inTitleScreen ? 'title' : gameOutcome !== 'playing' ? 'gameover' : 'playing';
  }, [inTitleScreen, gameOutcome]);

  useEffect(() => {
    if (!inTitleScreen) soundManager.startBeachAmbiance();
  }, [inTitleScreen]);

  const startNewRound = useCallback(() => {
    roundIdRef.current += 1;
    isMoveLockedRef.current = false;
    inputBufferRef.current = null;
    pendingSouvenirCollectRef.current = false;
    if (tideTimeoutRef.current) {
      clearTimeout(tideTimeoutRef.current);
      tideTimeoutRef.current = null;
    }
    if (eatTimeoutRef.current) {
      clearTimeout(eatTimeoutRef.current);
      eatTimeoutRef.current = null;
    }

    const empty = createEmptyBoard();
    boardRef.current = empty;
    setBoard(empty);
    setWinningLine(null);
    setGameOutcome('playing');
    setSouvenir(null);
    souvenirRef.current = null;
    setSouvenirCollected(false);
    souvenirCollectedRef.current = false;
    setCurrentTurn('cat');
    setIsDogThinking(false);
    setIsAnimatingMove(false);
    setBannerNotice('Scratch your move in the sand! (Keys 1-9 or Click)');

    if (sceneRef.current) {
      sceneRef.current.resetAnimations();
      sceneRef.current.setBoardState(empty);
      sceneRef.current.dog.setBoardThreat(false);
      sceneRef.current.boardTexture.clear();
      sceneRef.current.boardTexture.drawGrid(1.0);
      sceneRef.current.hideSouvenir();
    }
  }, []);

  const handleStartGame = useCallback(() => {
    setInTitleScreen(false);
    startNewRound();
  }, [startNewRound]);

  const handleCollectSouvenir = useCallback(
    (type: SouvenirType) => {
      if (!souvenirRef.current || souvenirCollectedRef.current) return;
      souvenirCollectedRef.current = true;
      soundManager.playCollectItem(type);
      setSouvenirCollected(true);
      spawnEmotes(['✨', '❤️'], 'center');

      setSouvenirStats((prev) => {
        const updated: SouvenirStats = {
          fish: type === 'fish' ? prev.fish + 1 : prev.fish,
          kittens: type === 'kitten' ? prev.kittens + 1 : prev.kittens,
          bones: type === 'bone' ? prev.bones + 1 : prev.bones,
          total: prev.total + 1,
        };
        saveSouvenirs(updated);
        return updated;
      });
      setBannerNotice(SOUVENIR_COLLECT_NOTICES[type]);
    },
    [spawnEmotes]
  );

  const triggerSouvenirEat = useCallback(
    (dropped: SouvenirType, activeRound: number) => {
      if (roundIdRef.current !== activeRound || souvenirCollectedRef.current) return;
      if (eatTimeoutRef.current) {
        clearTimeout(eatTimeoutRef.current);
        eatTimeoutRef.current = null;
      }
      if (sceneRef.current) {
        sceneRef.current.triggerSouvenirEatSequence(dropped, () => {
          if (roundIdRef.current !== activeRound) return;
          handleCollectSouvenir(dropped);
        });
      } else {
        handleCollectSouvenir(dropped);
      }
    },
    [handleCollectSouvenir]
  );

  const handleTriggerSouvenirEat = useCallback(
    (type: SouvenirType) => {
      triggerSouvenirEat(type, roundIdRef.current);
    },
    [triggerSouvenirEat]
  );

  const handleMatchEnd = useCallback(
    (outcome: 'cat_win' | 'dog_win' | 'tie', winLine: WinningLine | null, activeRound: number) => {
      if (roundIdRef.current !== activeRound) return;
      isMoveLockedRef.current = true;
      inputBufferRef.current = null;
      setGameOutcome(outcome);
      setWinningLine(winLine);
      setWinStreak((prev) => (outcome === 'cat_win' ? prev + 1 : 0));

      setScoreStats((prev) => {
        const updated = {
          ...prev, roundsPlayed: prev.roundsPlayed + 1,
          catWins: outcome === 'cat_win' ? prev.catWins + 1 : prev.catWins,
          dogWins: outcome === 'dog_win' ? prev.dogWins + 1 : prev.dogWins,
          ties: outcome === 'tie' ? prev.ties + 1 : prev.ties,
        };
        saveScoreStats(updated);
        return updated;
      });

      if (winLine && sceneRef.current) sceneRef.current.triggerWinningCelebration(winLine);

      if (outcome === 'cat_win') {
        soundManager.playCatMeow();
        sceneRef.current?.catPaws.triggerHappyWave();
        spawnEmotes(['✨', '🐟', '🐾'], 'center');
        setBannerNotice('Victory! Golden sand glows as the tide washes in your snack...');
      } else if (outcome === 'dog_win') {
        soundManager.playDogBark();
        sceneRef.current?.dog.triggerPetReaction();
        spawnEmotes(['🦴', '✨', '🐶'], 'center');
        setBannerNotice('Buster won! The tide washes in a treat for the pup...');
      } else {
        spawnEmotes(['🐚', '🐱', '✨'], 'center');
        setBannerNotice('Tie match! The gentle tide brings a cute souvenir...');
      }

      if (tideTimeoutRef.current) clearTimeout(tideTimeoutRef.current);
      tideTimeoutRef.current = setTimeout(() => {
        if (roundIdRef.current !== activeRound || !sceneRef.current) return;
        sceneRef.current.triggerTideWash(() => {
          if (roundIdRef.current !== activeRound) return;
          const dropped: SouvenirType = outcome === 'cat_win' ? 'fish' : outcome === 'tie' ? 'kitten' : 'bone';
          souvenirRef.current = dropped;
          setSouvenir(dropped);
          sceneRef.current?.revealSouvenir(dropped);
          setBannerNotice(SOUVENIR_DROP_NOTICES[dropped]);
          if (pendingSouvenirCollectRef.current) {
            pendingSouvenirCollectRef.current = false;
            triggerSouvenirEat(dropped, activeRound);
          } else {
            if (eatTimeoutRef.current) clearTimeout(eatTimeoutRef.current);
            eatTimeoutRef.current = setTimeout(() => {
              triggerSouvenirEat(dropped, activeRound);
            }, 650);
          }
        });
      }, 900);
    },
    [spawnEmotes, triggerSouvenirEat]
  );

  const handleCellClick = useCallback(
    (index: number) => {
      if (gameOutcome !== 'playing') return;
      if (isMoveLockedRef.current || currentTurn !== 'cat' || isDogThinking || isAnimatingMove) {
        if (isValidCellMove(boardRef.current, index)) inputBufferRef.current = index;
        return;
      }
      if (!isValidCellMove(boardRef.current, index)) return;

      isMoveLockedRef.current = true;
      inputBufferRef.current = null;
      const activeRound = roundIdRef.current;
      boardRef.current[index] = 'cat';
      setBoard([...boardRef.current]);
      setIsAnimatingMove(true);
      setBannerNotice('Whiskers is lifting paw to scratch...');

      const finishCatMove = () => {
        if (roundIdRef.current !== activeRound) return;
        isMoveLockedRef.current = false;
        setIsAnimatingMove(false);
        const result = checkGameResult(boardRef.current);
        if (result.winner === 'cat') handleMatchEnd('cat_win', result.winningLine, activeRound);
        else if (result.isTie) handleMatchEnd('tie', null, activeRound);
        else {
          setCurrentTurn('dog');
          setBannerNotice('Buster is watching and sniffing out a move...');
        }
      };

      if (sceneRef.current) sceneRef.current.triggerCatClawMove(index, finishCatMove);
      else finishCatMove();
    },
    [gameOutcome, currentTurn, isDogThinking, isAnimatingMove, handleMatchEnd]
  );

  useEffect(() => {
    if (gameOutcome !== 'playing' || currentTurn !== 'dog' || isAnimatingMove) return;

    const activeRound = roundIdRef.current;
    setIsDogThinking(true);
    const thinkingDelay = getAiThinkingDelay(difficultyRef.current);

    const timer = setTimeout(() => {
      if (roundIdRef.current !== activeRound) return;
      const currentBoard = boardRef.current;
      const dogMove = getDogMove(currentBoard, difficultyRef.current);
      if (!isValidCellMove(currentBoard, dogMove)) {
        setIsDogThinking(false);
        return;
      }

      currentBoard[dogMove] = 'dog';
      setBoard([...currentBoard]);
      setIsDogThinking(false);
      setIsAnimatingMove(true);

      const finishDogMove = () => {
        if (roundIdRef.current !== activeRound) return;
        isMoveLockedRef.current = false;
        setIsAnimatingMove(false);
        const result = checkGameResult(currentBoard);
        if (result.winner === 'dog') handleMatchEnd('dog_win', result.winningLine, activeRound);
        else if (result.isTie) handleMatchEnd('tie', null, activeRound);
        else {
          setCurrentTurn('cat');
          setBannerNotice('Your turn! Click a spot or press [1-9] to scratch.');
          if (inputBufferRef.current !== null) {
            const buffered = inputBufferRef.current;
            inputBufferRef.current = null;
            if (isValidCellMove(currentBoard, buffered)) {
              setTimeout(() => { if (roundIdRef.current === activeRound) handleCellClick(buffered); }, 20);
            }
          }
        }
      };

      if (sceneRef.current) sceneRef.current.triggerDogMove(dogMove, finishDogMove);
      else finishDogMove();
    }, thinkingDelay);

    return () => clearTimeout(timer);
  }, [currentTurn, gameOutcome, isAnimatingMove, handleCellClick, handleMatchEnd]);

  const toggleKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      setBannerNotice(next ? KEY_HINTS_NOTICES.shown : KEY_HINTS_NOTICES.hidden);
      return next;
    });
  }, [setShowKeyHints]);

  const hasModalOpen = isBagModalOpen || isImprovementsOpen || showInfoBanner;
  const closeOverlays = useCallback(() => {
    setIsBagModalOpen(false); setIsImprovementsOpen(false); setShowInfoBanner(false);
  }, []);

  useBeachGameControls({
    inTitleScreen, hasModalOpen, isBagModalOpen, isImprovementsOpen, isAnimatingMove, gameOutcome,
    cameraMode, currentTurn, souvenir, souvenirCollected, onCellSelect: handleCellClick,
    onCollectSouvenir: handleTriggerSouvenirEat,
    onPreBufferSouvenirCollect: () => {
      if (gameOutcome !== 'playing' && !souvenirRef.current) pendingSouvenirCollectRef.current = true;
    },
    onNextRound: startNewRound, onToggleMute: handleToggleMute, onToggleFullscreen: toggleFullscreen,
    onCycleTimeOfDay: cycleTimeOfDay, onPetCharacter: handlePetCharacter, onToggleKeyHints: toggleKeyHints,
    onToggleBag: () => setIsBagModalOpen((prev) => !prev), onToggleCameraMode: toggleCameraMode,
    onCloseOverlays: closeOverlays,
  });

  if (inTitleScreen) {
    return (
      <TitleScreen
        onStart={handleStartGame} difficulty={difficulty} onSetDifficulty={setDifficulty}
        isMuted={isMuted} onToggleMute={handleToggleMute} totalSouvenirs={souvenirStats.total}
      />
    );
  }

  const hasThreat = gameOutcome === 'playing' && getBoardThreatState(board).hasThreat;
  const isInteractive =
    cameraMode === 'board' &&
    gameOutcome === 'playing' &&
    currentTurn === 'cat' &&
    !isDogThinking &&
    !isAnimatingMove &&
    !souvenir &&
    !hasModalOpen;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden font-sans select-none bg-sky-300">
      <BeachBoard3D
        board={board} turn={currentTurn} isInteractive={isInteractive}
        isMatchOver={gameOutcome !== 'playing'} showKeyHints={showKeyHints}
        winningLine={winningLine} souvenir={souvenir} souvenirCollected={souvenirCollected}
        timeOfDay={timeOfDay} cameraMode={cameraMode} onToggleCameraMode={toggleCameraMode}
        onCellClick={handleCellClick} onCollectSouvenir={handleTriggerSouvenirEat}
        onNextRound={startNewRound} onPetCharacter={handlePetCharacter} sceneRef={sceneRef}
      />

      <TopHudBar
        bannerNotice={bannerNotice} difficulty={difficulty} onSetDifficulty={setDifficulty}
        timeOfDay={timeOfDay} onCycleTimeOfDay={cycleTimeOfDay} onRestartRound={startNewRound}
        isMuted={isMuted} onToggleMute={handleToggleMute} showKeyHints={showKeyHints}
        onToggleKeyHints={toggleKeyHints} isFullscreen={isFullscreen} onToggleFullscreen={toggleFullscreen}
        onOpenImprovements={() => setIsImprovementsOpen(true)} showInfoBanner={showInfoBanner}
        onToggleInfo={() => setShowInfoBanner((prev) => !prev)} souvenirTotal={souvenirStats.total}
        roundsPlayed={scoreStats.roundsPlayed} ties={scoreStats.ties} onOpenBag={() => setIsBagModalOpen(true)}
      />

      <MoodEmoteOverlay emotes={emotes} />

      <div className="fixed top-14 sm:top-16 inset-x-3 sm:inset-x-6 z-20 pointer-events-none flex flex-col items-center gap-2">
        <div className="pointer-events-auto md:hidden inline-flex items-center gap-1.5 px-3.5 py-1 bg-stone-900/75 rounded-full border border-amber-400/30 text-amber-200 shadow-md text-xs font-bold">
          <span className="text-xs">🌊</span>
          <span>{bannerNotice || 'Carve 3 in a row in the sand!'}</span>
        </div>
        <div className="w-full max-w-2xl pointer-events-none">
          <CharacterAvatars
            currentTurn={currentTurn} isThinking={isDogThinking} gameOutcome={gameOutcome}
            catScore={scoreStats.catWins} dogScore={scoreStats.dogWins} winStreak={winStreak}
            bondCount={bondCount} hasThreat={hasThreat} recentlyPetted={recentlyPetted}
            onPetCharacter={handlePetCharacter}
          />
        </div>
      </div>

      <SouvenirModal isOpen={isBagModalOpen} onClose={() => setIsBagModalOpen(false)} stats={souvenirStats} />
      <VersionedImprovementsModal isOpen={isImprovementsOpen} onClose={() => setIsImprovementsOpen(false)} />
    </div>
  );
}

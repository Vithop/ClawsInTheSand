/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  type BoardState,
  type Player,
  type Difficulty,
  type WinningLine,
  createEmptyBoard,
  checkGameResult,
  getDogMove,
} from './game/ticTacToe';
import {
  type SouvenirType,
  type SouvenirStats,
  type GameScoreStats,
  loadSouvenirs,
  saveSouvenirs,
  loadScoreStats,
  saveScoreStats,
} from './game/souvenirs';
import { soundManager } from './audio/soundEffects';
import { BeachScene3D } from './game/three/beachScene3D';
import { BeachBoard3D } from './components/BeachBoard3D';
import { CharacterAvatars } from './components/CharacterAvatars';
import { TitleScreen } from './components/TitleScreen';
import { SouvenirModal } from './components/SouvenirModal';
import { VersionedImprovementsModal } from './components/VersionedImprovementsModal';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Info,
  ChevronDown,
  Maximize,
  Minimize,
  History,
} from 'lucide-react';

export default function App() {
  // Game lifecycle states
  const [inTitleScreen, setInTitleScreen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') !== '1';
    }
    return true;
  });

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const boardRef = useRef<BoardState>(createEmptyBoard());
  const [board, setBoard] = useState<BoardState>(boardRef.current);
  const [currentTurn, setCurrentTurn] = useState<Player>('cat');
  const [isDogThinking, setIsDogThinking] = useState<boolean>(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState<boolean>(false);
  const [winningLine, setWinningLine] = useState<WinningLine | null>(null);

  // Match outcome states
  const [gameOutcome, setGameOutcome] = useState<'playing' | 'cat_win' | 'dog_win' | 'tie'>('playing');
  const [souvenir, setSouvenir] = useState<SouvenirType | null>(null);
  const [souvenirCollected, setSouvenirCollected] = useState<boolean>(false);

  // Persistent stats & items collected
  const [souvenirStats, setSouvenirStats] = useState<SouvenirStats>(loadSouvenirs);
  const [scoreStats, setScoreStats] = useState<GameScoreStats>(loadScoreStats);

  // UI Modals
  const [isBagModalOpen, setIsBagModalOpen] = useState<boolean>(false);
  const [showInfoBanner, setShowInfoBanner] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundManager.getMuted());
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isImprovementsOpen, setIsImprovementsOpen] = useState<boolean>(false);

  // 3D Beach Scene Ref
  const sceneRef = useRef<BeachScene3D | null>(null);

  // Monitor fullscreen change events
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Mirror game state to document.body.dataset.state for ultra-mode / CSS
  useEffect(() => {
    if (inTitleScreen) {
      document.body.dataset.state = 'title';
    } else if (gameOutcome !== 'playing') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [inTitleScreen, gameOutcome]);

  // Start beach ambiance once user leaves title
  useEffect(() => {
    if (!inTitleScreen) {
      soundManager.startBeachAmbiance();
    }
  }, [inTitleScreen]);

  // Handle Starting the Game from Title Screen
  const handleStartGame = useCallback(() => {
    setInTitleScreen(false);
    startNewRound();
  }, []);

  // Handle Next Round / Reset Board
  const startNewRound = useCallback(() => {
    const empty = createEmptyBoard();
    boardRef.current = empty;
    setBoard(empty);
    setWinningLine(null);
    setGameOutcome('playing');
    setSouvenir(null);
    setSouvenirCollected(false);
    setCurrentTurn('cat');
    setIsDogThinking(false);
    setIsAnimatingMove(false);
    setBannerNotice('Scratch your move in the sand!');

    if (sceneRef.current) {
      sceneRef.current.boardTexture.clear();
      sceneRef.current.boardTexture.drawGrid(1.0);
      sceneRef.current.hideSouvenir();
    }
  }, []);

  // Trigger Ocean Tide sequence when game ends
  const handleMatchEnd = useCallback((outcome: 'cat_win' | 'dog_win' | 'tie', winLine: WinningLine | null) => {
    setGameOutcome(outcome);
    setWinningLine(winLine);

    // Update Scores
    setScoreStats((prev) => {
      const updated = {
        ...prev,
        roundsPlayed: prev.roundsPlayed + 1,
        catWins: outcome === 'cat_win' ? prev.catWins + 1 : prev.catWins,
        dogWins: outcome === 'dog_win' ? prev.dogWins + 1 : prev.dogWins,
        ties: outcome === 'tie' ? prev.ties + 1 : prev.ties,
      };
      saveScoreStats(updated);
      return updated;
    });

    if (outcome === 'cat_win') {
      soundManager.playCatMeow();
      setBannerNotice('Victory! An ocean tide washes in with your snack...');
    } else if (outcome === 'dog_win') {
      soundManager.playDogBark();
      setBannerNotice('Buster won! The tide washes in a treat for the pup...');
    } else {
      setBannerNotice('Tie match! The gentle tide brings a cute souvenir...');
    }

    // Brief pause to admire the result, then trigger ocean wave
    setTimeout(() => {
      if (sceneRef.current) {
        sceneRef.current.triggerTideWash(() => {
          // Tide has washed away the board and receded!
          const droppedSouvenir: SouvenirType =
            outcome === 'cat_win' ? 'fish' : outcome === 'tie' ? 'kitten' : 'bone';

          setSouvenir(droppedSouvenir);
          if (sceneRef.current) {
            sceneRef.current.revealSouvenir(droppedSouvenir);
          }

          if (outcome === 'cat_win') {
            setBannerNotice('🐟 The tide left a fresh fish! Click to snack!');
          } else if (outcome === 'tie') {
            setBannerNotice('🐱 The tide left a souvenir kitten in a shell! Click to rescue!');
          } else {
            setBannerNotice('🦴 The tide left a bone for Buster! Click to give it to him!');
          }
        });
      }
    }, 800);
  }, []);

  // Player (Cat) clicks a cell
  const handleCellClick = useCallback(
    (index: number) => {
      if (
        gameOutcome !== 'playing' ||
        currentTurn !== 'cat' ||
        isDogThinking ||
        isAnimatingMove ||
        boardRef.current[index] !== null
      ) {
        return;
      }

      // Immediately reserve cell in boardRef so it cannot be double-taken
      boardRef.current[index] = 'cat';
      setBoard([...boardRef.current]);

      setIsAnimatingMove(true);
      setBannerNotice('Whiskers is lifting paw to scratch...');

      // Animate 3D cat paw lifting off sand and drawing the X with claws
      if (sceneRef.current) {
        sceneRef.current.triggerCatClawMove(index, () => {
          setIsAnimatingMove(false);

          const result = checkGameResult(boardRef.current);
          if (result.winner === 'cat') {
            handleMatchEnd('cat_win', result.winningLine);
          } else if (result.isTie) {
            handleMatchEnd('tie', null);
          } else {
            // Dog's turn
            setCurrentTurn('dog');
            setBannerNotice('Buster is watching and sniffing out a move...');
          }
        });
      }
    },
    [gameOutcome, currentTurn, isDogThinking, isAnimatingMove, handleMatchEnd]
  );

  // Dog AI turn runner
  useEffect(() => {
    if (gameOutcome !== 'playing' || currentTurn !== 'dog' || isAnimatingMove) return;

    setIsDogThinking(true);
    const thinkingDelay = difficulty === 'hard' ? 750 : 600;

    const timer = setTimeout(() => {
      const currentBoard = boardRef.current;
      const dogMove = getDogMove(currentBoard, difficulty);
      if (dogMove === -1 || currentBoard[dogMove] !== null) {
        setIsDogThinking(false);
        return;
      }

      // Immediately reserve cell in boardRef so it cannot be double-selected
      currentBoard[dogMove] = 'dog';
      setBoard([...currentBoard]);

      setIsDogThinking(false);
      setIsAnimatingMove(true);

      // Buster lifts paw and stamps/scratches move into sand
      if (sceneRef.current) {
        sceneRef.current.triggerDogMove(dogMove, () => {
          setIsAnimatingMove(false);

          const result = checkGameResult(currentBoard);
          if (result.winner === 'dog') {
            handleMatchEnd('dog_win', result.winningLine);
          } else if (result.isTie) {
            handleMatchEnd('tie', null);
          } else {
            // Player's turn
            setCurrentTurn('cat');
            setBannerNotice('Your turn! Click a spot to lift paw and scratch.');
          }
        });
      }
    }, thinkingDelay);

    return () => clearTimeout(timer);
  }, [currentTurn, gameOutcome, isAnimatingMove, difficulty, handleMatchEnd]);

  // Collect washed-up souvenir (fish, kitten, or bone)
  const handleCollectSouvenir = useCallback((type: SouvenirType) => {
    soundManager.playCollectItem(type);
    setSouvenirCollected(true);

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

    if (type === 'fish') {
      setBannerNotice('🐟 Yummy! Whiskers enjoyed the fresh snack. Ready for next match!');
    } else if (type === 'kitten') {
      setBannerNotice('🐱 Rescued! An adorable kitten souvenir added to your beach bag!');
    } else {
      setBannerNotice('🦴 Buster wagged his tail and happily snatched the bone!');
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const muted = soundManager.toggleMute();
    setIsMuted(muted);
  }, []);

  // Keyboard shortcuts (M: Mute, R: Restart round, B: Bag, F: Fullscreen)
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (inTitleScreen) return;
      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        startNewRound();
      } else if (e.key === 'b' || e.key === 'B') {
        setIsBagModalOpen((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [inTitleScreen, handleToggleMute, startNewRound, toggleFullscreen]);

  if (inTitleScreen) {
    return (
      <TitleScreen
        onStart={handleStartGame}
        difficulty={difficulty}
        onSetDifficulty={setDifficulty}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        totalSouvenirs={souvenirStats.total}
      />
    );
  }

  const isInteractive =
    gameOutcome === 'playing' &&
    currentTurn === 'cat' &&
    !isDogThinking &&
    !isAnimatingMove &&
    !souvenir;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden font-sans select-none bg-sky-300">
      {/* FULL-SCREEN 3D Sand Physics Board, First-Person Cat Paws & Buster Dog */}
      <BeachBoard3D
        board={board}
        turn={currentTurn}
        isInteractive={isInteractive}
        winningLine={winningLine}
        souvenir={souvenir}
        souvenirCollected={souvenirCollected}
        onCellClick={handleCellClick}
        onCollectSouvenir={handleCollectSouvenir}
        onNextRound={startNewRound}
        sceneRef={sceneRef}
      />

      {/* FLOATING TOP HUD (Logo, Status Banner & Quick Controls) */}
      <header className="fixed top-3 inset-x-3 sm:inset-x-6 z-30 pointer-events-none flex items-center justify-between gap-2">
        {/* Logo / Beach Title */}
        <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-stone-900/70 border border-white/20 text-white shadow-xl">
          <span className="text-xl">🏖️</span>
          <div>
            <h1 className="text-xs sm:text-sm font-black tracking-wide leading-tight">Claws in the Sand</h1>
            <p className="text-[10px] text-amber-200/90 font-semibold leading-none">3D Beach Tic-Tac-Toe</p>
          </div>
        </div>

        {/* Dynamic Status Banner Notice (Centered in sky on md+ screens) */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2 px-4 py-1.5 bg-stone-900/75 rounded-full border border-amber-400/30 text-amber-200 shadow-xl">
          <span className="text-xs">🌊</span>
          <span className="text-xs font-bold tracking-wide">
            {bannerNotice || 'Carve 3 in a row in the sand!'}
          </span>
        </div>

        {/* Quick HUD Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 p-1.5 rounded-2xl bg-stone-900/70 border border-white/20 text-white shadow-xl">
          {/* Difficulty Selector in Header */}
          <div className="relative hidden sm:flex items-center bg-stone-800/80 rounded-xl px-2.5 py-1 text-xs">
            <span className="text-amber-200 mr-1.5 text-[11px] font-bold">Buster:</span>
            <select
              aria-label="Select AI Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="bg-transparent text-white font-bold text-xs focus:outline-none cursor-pointer"
            >
              <option value="easy" className="text-stone-900">Puppy (Easy)</option>
              <option value="medium" className="text-stone-900">Clever (Med)</option>
              <option value="hard" className="text-stone-900">Master Dog (Hard)</option>
            </select>
            <ChevronDown className="w-3 h-3 text-amber-200 ml-1 pointer-events-none" />
          </div>

          {/* Restart Round Button */}
          <button
            type="button"
            aria-label="Restart round [R]"
            title="Restart round [R]"
            onClick={startNewRound}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Mute Button */}
          <button
            type="button"
            aria-label={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            title={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            onClick={handleToggleMute}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-white transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit Fullscreen [F]' : 'Enter Fullscreen [F]'}
            title={isFullscreen ? 'Exit Fullscreen [F]' : 'Enter Fullscreen [F]'}
            onClick={toggleFullscreen}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Version Improvements Modal Toggle */}
          <button
            type="button"
            aria-label="View Versioned Improvements and Reflections Log"
            title="Versioned Improvements Log"
            onClick={() => setIsImprovementsOpen(true)}
            className="p-1.5 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-white transition-colors cursor-pointer flex items-center gap-1 px-2 text-xs font-bold"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden lg:inline text-[11px]">v1.5</span>
          </button>

          {/* Info toggle */}
          <button
            type="button"
            aria-label="Game rules and souvenir info"
            onClick={() => setShowInfoBanner((prev) => !prev)}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-white transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Floating Info Banner Modal */}
      {showInfoBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 w-full max-w-lg px-4 z-40 pointer-events-auto">
          <div className="bg-white/95 rounded-2xl p-4 border-2 border-amber-300 shadow-2xl text-xs text-amber-950 flex items-start justify-between">
            <div>
              <p className="font-bold text-sm mb-1.5">🐾 Beach Rules & Souvenirs:</p>
              <ul className="space-y-1 text-amber-800 text-xs">
                <li>• <b>Win</b>: Ocean tide washes away the sand and leaves a fresh <b>Fish 🐟</b> for Whiskers to snack on!</li>
                <li>• <b>Tie</b>: The tide leaves an adorable <b>Kitten 🐱</b> in a seashell souvenir to collect!</li>
                <li>• <b>Loss</b>: The tide leaves a tasty <b>Bone 🦴</b> for your dog buddy Buster!</li>
                <li>• Check your <b>Treasure Bag</b> in the corner to see your total items collected.</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setShowInfoBanner(false)}
              className="text-amber-600 hover:text-amber-900 font-bold ml-3 text-sm p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Status Notice on smaller screens */}
      <div className="fixed top-14 inset-x-4 z-20 pointer-events-none md:hidden flex justify-center">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1 bg-stone-900/75 rounded-full border border-amber-400/30 text-amber-200 shadow-md text-xs font-bold">
          <span className="text-xs">🌊</span>
          <span>{bannerNotice || 'Carve 3 in a row in the sand!'}</span>
        </div>
      </div>

      {/* Character Turn & Score Avatars - Floating above in sky */}
      <div className="fixed top-14 sm:top-16 inset-x-3 sm:inset-x-6 z-20 pointer-events-none flex justify-center">
        <div className="w-full max-w-2xl">
          <CharacterAvatars
            currentTurn={currentTurn}
            isThinking={isDogThinking}
            gameOutcome={gameOutcome}
            catScore={scoreStats.catWins}
            dogScore={scoreStats.dogWins}
          />
        </div>
      </div>

      {/* CORNER HUD COUNTER: Small counter to track how many items collected overall */}
      <div
        className="fixed bottom-4 right-4 z-40 pointer-events-auto"
        data-testid="corner-hud-counter"
      >
        <button
          type="button"
          aria-label={`Beach Treasures: ${souvenirStats.total} items collected overall. Click to view bag`}
          onClick={() => setIsBagModalOpen(true)}
          className="group relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-500 hover:to-orange-500 text-white shadow-2xl border-2 border-white/80 active:scale-95 transition-all duration-200 cursor-pointer"
        >
          {/* Animated Treasure Icon */}
          <div className="relative text-xl group-hover:scale-110 transition-transform">
            🎒
            {souvenirStats.total > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-300 rounded-full animate-ping" />
            )}
          </div>

          {/* Item Count Readout */}
          <div className="text-left">
            <span className="block text-[9px] font-black uppercase tracking-wider text-amber-100 leading-none">
              Souvenirs
            </span>
            <span className="block text-sm font-black tracking-tight leading-tight text-white drop-shadow-xs">
              {souvenirStats.total} Collected
            </span>
          </div>

          <Sparkles className="w-3.5 h-3.5 text-amber-200 opacity-80 group-hover:opacity-100 group-hover:rotate-12 transition-all" />
        </button>
      </div>

      {/* Left Corner Mini-Control / Round Info */}
      <div className="fixed bottom-4 left-4 z-40 pointer-events-auto hidden sm:block">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/70 border border-white/20 text-white shadow-xl text-xs font-semibold">
          <span className="text-xs">🐾</span>
          <span>Round {scoreStats.roundsPlayed + 1}</span>
          <span className="text-amber-400">·</span>
          <span>Ties: {scoreStats.ties}</span>
        </div>
      </div>

      {/* Souvenir Beach Bag Modal */}
      <SouvenirModal
        isOpen={isBagModalOpen}
        onClose={() => setIsBagModalOpen(false)}
        stats={souvenirStats}
      />

      {/* Versioned Improvements Modal */}
      <VersionedImprovementsModal
        isOpen={isImprovementsOpen}
        onClose={() => setIsImprovementsOpen(false)}
      />
    </div>
  );
}

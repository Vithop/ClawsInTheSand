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
  isValidCellMove,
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
import { type TimeOfDay } from './game/three/beachEnvironment';
import { BeachBoard3D } from './components/BeachBoard3D';
import { CharacterAvatars } from './components/CharacterAvatars';
import { TopHudBar } from './components/TopHudBar';
import { TitleScreen } from './components/TitleScreen';
import { SouvenirModal } from './components/SouvenirModal';
import { VersionedImprovementsModal } from './components/VersionedImprovementsModal';
import { Sparkles } from 'lucide-react';

const TIME_MODES: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];

export default function App() {
  const [inTitleScreen, setInTitleScreen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') !== '1';
    }
    return true;
  });

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunny');
  const boardRef = useRef<BoardState>(createEmptyBoard());
  const [board, setBoard] = useState<BoardState>(boardRef.current);
  const [currentTurn, setCurrentTurn] = useState<Player>('cat');
  const [isDogThinking, setIsDogThinking] = useState<boolean>(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState<boolean>(false);
  const [winningLine, setWinningLine] = useState<WinningLine | null>(null);

  // Match outcome & souvenir locks
  const [gameOutcome, setGameOutcome] = useState<'playing' | 'cat_win' | 'dog_win' | 'tie'>(
    'playing'
  );
  const [souvenir, setSouvenir] = useState<SouvenirType | null>(null);
  const [souvenirCollected, setSouvenirCollected] = useState<boolean>(false);
  const souvenirCollectedRef = useRef<boolean>(false);
  const tideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persistent stats & interactive companion counters
  const [souvenirStats, setSouvenirStats] = useState<SouvenirStats>(loadSouvenirs);
  const [scoreStats, setScoreStats] = useState<GameScoreStats>(loadScoreStats);
  const [winStreak, setWinStreak] = useState<number>(0);
  const [bondCount, setBondCount] = useState<number>(0);

  // UI Modals
  const [isBagModalOpen, setIsBagModalOpen] = useState<boolean>(false);
  const [showInfoBanner, setShowInfoBanner] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundManager.getMuted());
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isImprovementsOpen, setIsImprovementsOpen] = useState<boolean>(false);

  const sceneRef = useRef<BeachScene3D | null>(null);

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

  const cycleTimeOfDay = useCallback(() => {
    setTimeOfDay((prev) => {
      const next = TIME_MODES[(TIME_MODES.indexOf(prev) + 1) % TIME_MODES.length];
      const names: Record<TimeOfDay, string> = {
        sunny: '☀️ Sunny Tropical Cove!',
        sunset: '🌅 Golden Sunset Glow!',
        starlight: '🌙 Starlight Bibay Cove!',
      };
      setBannerNotice(names[next]);
      return next;
    });
  }, []);

  useEffect(() => {
    if (inTitleScreen) {
      document.body.dataset.state = 'title';
    } else if (gameOutcome !== 'playing') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [inTitleScreen, gameOutcome]);

  useEffect(() => {
    if (!inTitleScreen) {
      soundManager.startBeachAmbiance();
    }
  }, [inTitleScreen]);

  const startNewRound = useCallback(() => {
    if (tideTimeoutRef.current) {
      clearTimeout(tideTimeoutRef.current);
      tideTimeoutRef.current = null;
    }

    const empty = createEmptyBoard();
    boardRef.current = empty;
    setBoard(empty);
    setWinningLine(null);
    setGameOutcome('playing');
    setSouvenir(null);
    setSouvenirCollected(false);
    souvenirCollectedRef.current = false;
    setCurrentTurn('cat');
    setIsDogThinking(false);
    setIsAnimatingMove(false);
    setBannerNotice('Scratch your move in the sand! (Keys 1-9 or Click)');

    if (sceneRef.current) {
      sceneRef.current.resetAnimations();
      sceneRef.current.boardTexture.clear();
      sceneRef.current.boardTexture.drawGrid(1.0);
      sceneRef.current.hideSouvenir();
    }
  }, []);

  const handleStartGame = useCallback(() => {
    setInTitleScreen(false);
    startNewRound();
  }, [startNewRound]);

  const handlePetCharacter = useCallback((who: 'cat' | 'dog') => {
    sceneRef.current?.triggerCharacterPet(who);
    setBondCount((prev) => prev + 1);
    if (who === 'cat') {
      setBannerNotice('😻 Purrrr! Whiskers wiggled pink toe beans happily!');
    } else {
      setBannerNotice('🐶 Woof! Buster did a happy hop and wagged his tail!');
    }
  }, []);

  const handleMatchEnd = useCallback(
    (outcome: 'cat_win' | 'dog_win' | 'tie', winLine: WinningLine | null) => {
      setGameOutcome(outcome);
      setWinningLine(winLine);

      setWinStreak((prev) => (outcome === 'cat_win' ? prev + 1 : 0));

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

      if (winLine && sceneRef.current) {
        sceneRef.current.triggerWinningCelebration(winLine);
      }

      if (outcome === 'cat_win') {
        soundManager.playCatMeow();
        sceneRef.current?.catPaws.triggerHappyWave();
        setBannerNotice('Victory! Golden sand glows as the tide washes in your snack...');
      } else if (outcome === 'dog_win') {
        soundManager.playDogBark();
        sceneRef.current?.dog.triggerPetReaction();
        setBannerNotice('Buster won! The tide washes in a treat for the pup...');
      } else {
        setBannerNotice('Tie match! The gentle tide brings a cute souvenir...');
      }

      if (tideTimeoutRef.current) clearTimeout(tideTimeoutRef.current);
      tideTimeoutRef.current = setTimeout(() => {
        if (sceneRef.current) {
          sceneRef.current.triggerTideWash(() => {
            const droppedSouvenir: SouvenirType =
              outcome === 'cat_win' ? 'fish' : outcome === 'tie' ? 'kitten' : 'bone';

            setSouvenir(droppedSouvenir);
            sceneRef.current?.revealSouvenir(droppedSouvenir);

            if (outcome === 'cat_win') {
              setBannerNotice('🐟 The tide left a fresh fish! Click or press Space to snack!');
            } else if (outcome === 'tie') {
              setBannerNotice(
                '🐱 The tide left a souvenir kitten in a shell! Click or press Space!'
              );
            } else {
              setBannerNotice('🦴 The tide left a bone for Buster! Click or press Space!');
            }
          });
        }
      }, 900);
    },
    []
  );

  const handleCellClick = useCallback(
    (index: number) => {
      if (
        gameOutcome !== 'playing' ||
        currentTurn !== 'cat' ||
        isDogThinking ||
        isAnimatingMove ||
        !isValidCellMove(boardRef.current, index)
      ) {
        return;
      }

      boardRef.current[index] = 'cat';
      setBoard([...boardRef.current]);

      setIsAnimatingMove(true);
      setBannerNotice('Whiskers is lifting paw to scratch...');

      if (sceneRef.current) {
        sceneRef.current.triggerCatClawMove(index, () => {
          setIsAnimatingMove(false);

          const result = checkGameResult(boardRef.current);
          if (result.winner === 'cat') {
            handleMatchEnd('cat_win', result.winningLine);
          } else if (result.isTie) {
            handleMatchEnd('tie', null);
          } else {
            setCurrentTurn('dog');
            setBannerNotice('Buster is watching and sniffing out a move...');
          }
        });
      }
    },
    [gameOutcome, currentTurn, isDogThinking, isAnimatingMove, handleMatchEnd]
  );

  useEffect(() => {
    if (gameOutcome !== 'playing' || currentTurn !== 'dog' || isAnimatingMove) return;

    setIsDogThinking(true);
    const thinkingDelay = difficulty === 'hard' ? 750 : 600;

    const timer = setTimeout(() => {
      const currentBoard = boardRef.current;
      const dogMove = getDogMove(currentBoard, difficulty);
      if (!isValidCellMove(currentBoard, dogMove)) {
        setIsDogThinking(false);
        return;
      }

      currentBoard[dogMove] = 'dog';
      setBoard([...currentBoard]);

      setIsDogThinking(false);
      setIsAnimatingMove(true);

      if (sceneRef.current) {
        sceneRef.current.triggerDogMove(dogMove, () => {
          setIsAnimatingMove(false);

          const result = checkGameResult(currentBoard);
          if (result.winner === 'dog') {
            handleMatchEnd('dog_win', result.winningLine);
          } else if (result.isTie) {
            handleMatchEnd('tie', null);
          } else {
            setCurrentTurn('cat');
            setBannerNotice('Your turn! Click a spot or press [1-9] to scratch.');
          }
        });
      }
    }, thinkingDelay);

    return () => clearTimeout(timer);
  }, [currentTurn, gameOutcome, isAnimatingMove, difficulty, handleMatchEnd]);

  const handleCollectSouvenir = useCallback((type: SouvenirType) => {
    if (souvenirCollectedRef.current) return;
    souvenirCollectedRef.current = true;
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

  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (inTitleScreen) return;
      if (e.key >= '1' && e.key <= '9') {
        handleCellClick( Number(e.key) - 1);
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        startNewRound();
      } else if (e.key === 'b' || e.key === 'B') {
        setIsBagModalOpen((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 't' || e.key === 'T') {
        cycleTimeOfDay();
      } else if (e.key === 'p' || e.key === 'P') {
        handlePetCharacter(currentTurn);
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [
    inTitleScreen,
    handleCellClick,
    handleToggleMute,
    startNewRound,
    toggleFullscreen,
    cycleTimeOfDay,
    handlePetCharacter,
    currentTurn,
  ]);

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
      <BeachBoard3D
        board={board}
        turn={currentTurn}
        isInteractive={isInteractive}
        winningLine={winningLine}
        souvenir={souvenir}
        souvenirCollected={souvenirCollected}
        timeOfDay={timeOfDay}
        onCellClick={handleCellClick}
        onCollectSouvenir={handleCollectSouvenir}
        onNextRound={startNewRound}
        onPetCharacter={handlePetCharacter}
        sceneRef={sceneRef}
      />

      <TopHudBar
        bannerNotice={bannerNotice}
        difficulty={difficulty}
        onSetDifficulty={setDifficulty}
        timeOfDay={timeOfDay}
        onCycleTimeOfDay={cycleTimeOfDay}
        onRestartRound={startNewRound}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenImprovements={() => setIsImprovementsOpen(true)}
        showInfoBanner={showInfoBanner}
        onToggleInfo={() => setShowInfoBanner((prev) => !prev)}
        souvenirTotal={souvenirStats.total}
        roundsPlayed={scoreStats.roundsPlayed}
        ties={scoreStats.ties}
        onOpenBag={() => setIsBagModalOpen(true)}
      />

      <div className="fixed top-14 inset-x-4 z-20 pointer-events-none md:hidden flex justify-center">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1 bg-stone-900/75 rounded-full border border-amber-400/30 text-amber-200 shadow-md text-xs font-bold">
          <span className="text-xs">🌊</span>
          <span>{bannerNotice || 'Carve 3 in a row in the sand!'}</span>
        </div>
      </div>

      <div className="fixed top-14 sm:top-16 inset-x-3 sm:inset-x-6 z-20 pointer-events-none flex justify-center">
        <div className="w-full max-w-2xl">
          <CharacterAvatars
            currentTurn={currentTurn}
            isThinking={isDogThinking}
            gameOutcome={gameOutcome}
            catScore={scoreStats.catWins}
            dogScore={scoreStats.dogWins}
            winStreak={winStreak}
            bondCount={bondCount}
            onPetCharacter={handlePetCharacter}
          />
        </div>
      </div>

      <SouvenirModal
        isOpen={isBagModalOpen}
        onClose={() => setIsBagModalOpen(false)}
        stats={souvenirStats}
      />

      <VersionedImprovementsModal
        isOpen={isImprovementsOpen}
        onClose={() => setIsImprovementsOpen(false)}
      />
    </div>
  );
}

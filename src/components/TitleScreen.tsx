import React, { useEffect, useState } from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { Volume2, VolumeX, Sparkles, History, HelpCircle } from 'lucide-react';
import { LATEST_VERSION_LABEL } from '../game/versionHistory';
import { VersionedImprovementsModal } from './VersionedImprovementsModal';
import { HowToPlayModal } from './HowToPlayModal';

interface TitleScreenProps {
  onStart: () => void;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  totalSouvenirs: number;
  twoPlayerMode?: boolean;
  onToggleTwoPlayerMode?: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  difficulty,
  onSetDifficulty,
  isMuted,
  onToggleMute,
  totalSouvenirs,
  twoPlayerMode = false,
  onToggleTwoPlayerMode,
  onOpenAnimalEditor,
  onOpenDebugDump,
}) => {
  const [isImprovementsOpen, setIsImprovementsOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImprovementsOpen || isHowToPlayOpen) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, isImprovementsOpen, isHowToPlayOpen]);

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-between p-2 sm:p-4 md:p-6 bg-gradient-to-b from-sky-400 via-sky-200 to-amber-200 overflow-hidden select-none">
      {/* Top Utility Bar */}
      <div className="w-full max-w-4xl flex items-center justify-between z-10 gap-2">
        <div className="flex items-center gap-1.5 bg-white/95 px-3 py-1 rounded-full border border-white/60 shadow-xs">
          <span className="text-sm">🏖️</span>
          <span className="text-xs font-black text-amber-950">Sunny Beach Cove</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {__ENABLE_DEVTOOLS__ && onOpenAnimalEditor && (
            <button
              type="button"
              data-testid="open-animal-editor-btn"
              onClick={onOpenAnimalEditor}
              className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/50 px-2.5 py-1 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
            >
              <span>🛠️</span>
              <span>3D Asset Studio</span>
            </button>
          )}

          {/* How to Play Guide Button */}
          <button
            type="button"
            aria-label="View How to Play rules and diagrams"
            onClick={() => setIsHowToPlayOpen(true)}
            className="flex items-center gap-1 bg-white/90 hover:bg-white text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
            <span>How to Play</span>
          </button>

          {/* Versioned Improvements Button */}
          <button
            type="button"
            aria-label={`Version ${LATEST_VERSION_LABEL} — View Improvements and Reflections`}
            onClick={() => setIsImprovementsOpen(true)}
            className="flex items-center gap-1 bg-amber-800 hover:bg-amber-900 text-white border border-amber-300 px-2.5 py-1 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Version</span>
            <span className="bg-amber-950/80 text-amber-100 text-xs px-1.5 py-0.2 rounded-full">
              {LATEST_VERSION_LABEL}
            </span>
          </button>

          {totalSouvenirs > 0 && (
            <div className="flex items-center gap-1 bg-amber-100/90 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-bold text-amber-950 shadow-xs">
              <span>🎒</span>
              <span>{totalSouvenirs}</span>
            </div>
          )}

          <button
            type="button"
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            onClick={onToggleMute}
            className="w-8 h-8 rounded-full bg-white/80 hover:bg-white border border-white/60 text-amber-950 flex items-center justify-center shadow-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {__ENABLE_DEVTOOLS__ && onOpenDebugDump && (
            <button
              type="button"
              data-testid="title-debug-dump-btn"
              aria-label="Capture Playtest Debug Dump [Shift+D]"
              title="Capture Debug Dump + Screenshot [Shift+D / F9]"
              onClick={onOpenDebugDump}
              className="flex items-center gap-1 bg-white/85 hover:bg-white border border-amber-300 px-2.5 py-1 rounded-full text-xs font-bold text-amber-950 shadow-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
            >
              <span aria-hidden="true">🐞</span>
              <span className="hidden sm:inline">Dump</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Title Centerpiece - Scaled to fit within 580px height on mobile */}
      <div className="relative flex flex-col items-center max-w-xl text-center z-10 my-auto py-1">
        {/* Animated Beach Scene Emblem */}
        <div className="relative mb-2 sm:mb-3 flex items-center justify-center">
          <div className="w-16 h-16 sm:w-22 sm:h-22 rounded-2xl sm:rounded-3xl bg-gradient-to-tr from-amber-300 via-amber-200 to-yellow-100 border-3 sm:border-4 border-white shadow-xl flex items-center justify-center relative transform -rotate-3 hover:rotate-0 transition-transform">
            <span className="text-3xl sm:text-4xl">🐾</span>
            <div className="absolute -top-2 -right-2 text-xl sm:text-2xl">🐱</div>
            <div className="absolute -bottom-1 -left-2 text-xl sm:text-2xl">🐶</div>
          </div>
        </div>

        {/* Title Lockup */}
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-amber-950 drop-shadow-sm mb-1 leading-tight">
          Claws in the Sand
        </h1>
        <p className="text-xs sm:text-base font-bold text-amber-900 mb-2 sm:mb-4">
          Beach Tic-Tac-Toe: Cat vs. Dog
        </p>

        {/* Short Lore & Mechanics description */}
        <div className="bg-white/95 p-2.5 sm:p-4 rounded-2xl border border-amber-200/80 shadow-md text-xs sm:text-sm text-amber-950 mb-2 sm:mb-4 max-w-md leading-relaxed">
          <p className="mb-1">
            Carve the board and scratch your moves directly into the sand with your claws.
          </p>
          <p className="text-xs text-amber-900 font-medium">
            After each game, the tide washes the sand clean, leaving fresh{' '}
            <span className="font-bold text-cyan-800">Fish 🐟</span> on wins, a souvenir{' '}
            <span className="font-bold text-rose-800">Kitten 🐱</span> on ties, or Buster&apos;s{' '}
            <span className="font-bold text-amber-800">Bone 🦴</span>!
          </p>
        </div>

        {/* Game Mode Toggle (1P vs AI / 2P Local) */}
        {onToggleTwoPlayerMode && (
          <div className="mb-2 sm:mb-3 flex items-center gap-1.5 p-1 bg-amber-900/10 rounded-xl">
            <button
              type="button"
              data-testid="title-mode-1p"
              onClick={() => twoPlayerMode && onToggleTwoPlayerMode()}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-500 focus-visible:outline-none ${
                !twoPlayerMode
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-amber-950 hover:bg-white/50'
              }`}
            >
              🐱 1P vs Buster AI
            </button>
            <button
              type="button"
              data-testid="title-mode-2p"
              onClick={() => !twoPlayerMode && onToggleTwoPlayerMode()}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-500 focus-visible:outline-none ${
                twoPlayerMode
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-amber-950 hover:bg-white/50'
              }`}
            >
              🐾 2-Player Local
            </button>
          </div>
        )}

        {/* Difficulty Selector */}
        {!twoPlayerMode && (
          <div className="mb-2.5 sm:mb-4 flex flex-col items-center">
            <span className="text-xs font-black uppercase tracking-wider text-amber-950 mb-1 sm:mb-1.5">
              Buster&apos;s Playstyle
            </span>
            <div className="flex items-center gap-1 sm:gap-1.5 p-1 bg-amber-900/10 rounded-xl">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => {
                const labels = {
                  easy: 'Puppy (Easy)',
                  medium: 'Clever (Med)',
                  hard: 'Master (Hard)',
                };
                const active = difficulty === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onSetDifficulty(diff)}
                    className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-500 focus-visible:outline-none ${
                      active
                        ? 'bg-amber-500 text-stone-950 shadow-xs'
                        : 'text-amber-950 hover:bg-white/50'
                    }`}
                  >
                    {labels[diff]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Start Game CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="group relative inline-flex items-center gap-2.5 px-6 py-2.5 sm:px-8 sm:py-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-xl hover:shadow-2xl hover:scale-103 active:scale-98 transition-all duration-200 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
        >
          <Sparkles className="w-5 h-5 text-amber-200 animate-spin" />
          <span>Step onto the Beach</span>
          <span className="text-lg sm:text-xl">🏖️</span>
        </button>

        {/* Key controls hint */}
        <p className="text-xs font-semibold text-amber-900/80 mt-1.5 sm:mt-2">
          Press <span className="font-black text-amber-950">Enter</span> or{' '}
          <span className="font-black text-amber-950">Space</span> to start
        </p>
      </div>

      {/* Beach Bottom Decorative Waves */}
      <div className="w-full max-w-4xl text-center z-10 py-1">
        <p className="text-xs text-amber-950/70 font-semibold">
          Realistic sand physics · Synthesized paws scraping audio · Ocean tide wash-away
        </p>
      </div>

      {/* How to Play Modal */}
      <HowToPlayModal isOpen={isHowToPlayOpen} onClose={() => setIsHowToPlayOpen(false)} />

      {/* Versioned Improvements Modal */}
      <VersionedImprovementsModal
        isOpen={isImprovementsOpen}
        onClose={() => setIsImprovementsOpen(false)}
      />
    </div>
  );
};

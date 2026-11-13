import React, { useEffect, useState } from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { Volume2, VolumeX, Sparkles, History } from 'lucide-react';
import { LATEST_VERSION_LABEL } from '../game/versionHistory';
import { VersionedImprovementsModal } from './VersionedImprovementsModal';

interface TitleScreenProps {
  onStart: () => void;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  totalSouvenirs: number;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  difficulty,
  onSetDifficulty,
  isMuted,
  onToggleMute,
  totalSouvenirs,
}) => {
  const [isImprovementsOpen, setIsImprovementsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImprovementsOpen) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, isImprovementsOpen]);

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-between p-6 bg-gradient-to-b from-sky-400 via-sky-200 to-amber-200 overflow-hidden select-none">
      {/* Top Utility Bar */}
      <div className="w-full max-w-4xl flex items-center justify-between z-10">
        <div className="flex items-center gap-2 bg-white/95 px-3.5 py-1.5 rounded-full border border-white/60 shadow-xs">
          <span className="text-sm">🏖️</span>
          <span className="text-xs font-bold text-amber-950">Sunny Beach Cove</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Versioned Improvements Button */}
          <button
            type="button"
            aria-label="View Versioned Improvements and Reflections"
            onClick={() => setIsImprovementsOpen(true)}
            className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white border border-amber-300 px-3 py-1.5 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>Version Improvements</span>
            <span className="bg-amber-600/60 text-[10px] px-1.5 py-0.2 rounded-full">
              {LATEST_VERSION_LABEL}
            </span>
          </button>

          {totalSouvenirs > 0 && (
            <div className="flex items-center gap-1.5 bg-amber-100/90 border border-amber-300 px-3 py-1.5 rounded-full text-xs font-bold text-amber-950 shadow-xs">
              <span>🎒</span>
              <span>{totalSouvenirs} Souvenirs</span>
            </div>
          )}
          <button
            type="button"
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            onClick={onToggleMute}
            className="w-9 h-9 rounded-full bg-white/80 hover:bg-white border border-white/60 text-amber-900 flex items-center justify-center shadow-xs cursor-pointer transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Title Centerpiece */}
      <div className="relative flex flex-col items-center max-w-xl text-center z-10 my-auto">
        {/* Animated Beach Scene Emblem */}
        <div className="relative mb-4 flex items-center justify-center">
          <div className="w-28 h-28 rounded-3xl bg-gradient-to-tr from-amber-300 via-amber-200 to-yellow-100 border-4 border-white shadow-xl flex items-center justify-center relative transform -rotate-3 hover:rotate-0 transition-transform">
            <span className="text-5xl">🐾</span>
            <div className="absolute -top-3 -right-2 text-2xl">🐱</div>
            <div className="absolute -bottom-2 -left-2 text-2xl">🐶</div>
          </div>
        </div>

        {/* Title Lockup */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-amber-950 drop-shadow-sm mb-2">
          Claws in the Sand
        </h1>
        <p className="text-base sm:text-lg font-bold text-amber-800/90 mb-6">
          Beach Tic-Tac-Toe: Cat vs. Dog
        </p>

        {/* Short Lore & Mechanics description */}
        <div className="bg-white/95 p-4 rounded-2xl border border-amber-200/80 shadow-md text-xs sm:text-sm text-amber-900/90 mb-6 max-w-md leading-relaxed">
          <p className="mb-1.5">
            Carve the board and scratch your moves directly into the sand with your claws.
          </p>
          <p className="text-[12px] text-amber-800/80">
            When a match finishes, an ocean tide sweeps in to smooth the sand, leaving behind fresh <span className="font-bold text-cyan-700">Fish 🐟</span> on wins, a souvenir <span className="font-bold text-pink-700">Kitten 🐱</span> on ties, or a <span className="font-bold text-amber-700">Bone 🦴</span> for Buster!
          </p>
        </div>

        {/* Difficulty Selector */}
        <div className="mb-6 flex flex-col items-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900/80 mb-2">
            Opponent Buster's Playstyle
          </span>
          <div className="flex items-center gap-1.5 p-1 bg-amber-900/10 rounded-xl">
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => {
              const labels = {
                easy: 'Puppy (Easy)',
                medium: 'Clever (Medium)',
                hard: 'Master Dog (Hard)',
              };
              const active = difficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onSetDifficulty(diff)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-amber-950 hover:bg-white/50'
                  }`}
                >
                  {labels[diff]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Start Game CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="group relative inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-black text-lg rounded-2xl shadow-xl hover:shadow-2xl hover:scale-103 active:scale-98 transition-all duration-200 cursor-pointer"
        >
          <Sparkles className="w-5 h-5 text-amber-200 animate-spin" />
          <span>Step onto the Beach</span>
          <span className="text-xl">🏖️</span>
        </button>

        {/* Key controls hint */}
        <p className="text-[11px] font-medium text-amber-900/70 mt-3">
          Press <span className="font-bold">Enter</span> or <span className="font-bold">Space</span> to start
        </p>
      </div>

      {/* Beach Bottom Decorative Waves */}
      <div className="w-full max-w-4xl text-center z-10 py-2">
        <p className="text-[11px] text-amber-800/60 font-medium">
          Realistic sand physics · Synthesized paws scraping audio · Ocean tide wash-away
        </p>
      </div>

      {/* Versioned Improvements Modal */}
      <VersionedImprovementsModal
        isOpen={isImprovementsOpen}
        onClose={() => setIsImprovementsOpen(false)}
      />
    </div>
  );
};

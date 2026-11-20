import React, { useState } from 'react';
import { type Player } from '../game/ticTacToe';
import { Heart, Flame } from 'lucide-react';

interface CharacterAvatarsProps {
  currentTurn: Player;
  isThinking: boolean;
  gameOutcome: 'playing' | 'cat_win' | 'dog_win' | 'tie';
  catScore: number;
  dogScore: number;
  winStreak?: number;
  bondCount?: number;
  hasThreat?: boolean;
  recentlyPetted?: 'cat' | 'dog' | null;
  onPetCharacter?: (who: 'cat' | 'dog') => void;
}

export const CharacterAvatars: React.FC<CharacterAvatarsProps> = ({
  currentTurn,
  isThinking,
  gameOutcome,
  catScore,
  dogScore,
  winStreak = 0,
  bondCount = 0,
  hasThreat = false,
  recentlyPetted = null,
  onPetCharacter,
}) => {
  const [jiggleWho, setJiggleWho] = useState<'cat' | 'dog' | null>(null);

  const handlePetClick = (who: 'cat' | 'dog') => {
    setJiggleWho(who);
    setTimeout(() => setJiggleWho((curr) => (curr === who ? null : curr)), 320);
    onPetCharacter?.(who);
  };

  const isCatActive = currentTurn === 'cat' && gameOutcome === 'playing';
  const isDogActive = (currentTurn === 'dog' || isThinking) && gameOutcome === 'playing';

  const catStatusQuip =
    recentlyPetted === 'cat'
      ? '😻 Purring & wiggling beans!'
      : gameOutcome === 'cat_win'
        ? '🐟 Feast time! Yum!'
        : gameOutcome === 'tie'
          ? '🐱 Snuggling kitten!'
          : winStreak >= 2 && isCatActive
            ? `🔥 ${winStreak}-win streak! Ready!`
            : hasThreat && isCatActive
              ? '👀 Careful! 2-in-a-row!'
              : isCatActive
                ? 'Ready to scratch! (Tap to pet)'
                : 'Watching Buster...';

  const dogStatusQuip =
    recentlyPetted === 'dog'
      ? '🐶 Happy tail wags! *woof*'
      : gameOutcome === 'dog_win'
        ? '🦴 Got my bone! Woof!'
        : gameOutcome === 'tie'
          ? '🐾 Friendly match!'
          : isThinking
            ? 'Digging a move...'
            : hasThreat
              ? '⚡ Ears perked! Tense board!'
              : isDogActive
                ? "Buster's turn!"
                : 'Wagging tail... (Tap to pet)';

  return (
    <div className="w-full max-w-2xl mx-auto flex items-center justify-between px-3 py-2 z-10 pointer-events-auto">
      {/* Player: Cat (Taboon) */}
      <button
        type="button"
        onClick={() => handlePetClick('cat')}
        title="Click to pet Taboon! [P]"
        className={`group flex items-center gap-3 p-2.5 rounded-2xl text-left transition-all duration-300 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none ${
          jiggleWho === 'cat' ? 'animate-pet-jiggle' : ''
        } ${
          isCatActive
            ? 'ring-4 ring-amber-500 scale-105 opacity-100 shadow-2xl border-2 border-amber-400 bg-white/95'
            : 'opacity-90 scale-95 grayscale-[35%] bg-stone-100/90 border border-stone-300/80 shadow-xs'
        }`}
      >
        <div className="relative">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-amber-500 flex items-center justify-center shadow-inner relative overflow-hidden border-2 border-amber-200 group-hover:scale-105 transition-transform">
            {/* Cat Ears */}
            <div className="absolute -top-1 left-1.5 w-3.5 h-3.5 bg-amber-600 rotate-45 transform origin-bottom-left" />
            <div className="absolute -top-1 right-1.5 w-3.5 h-3.5 bg-amber-600 -rotate-45 transform origin-bottom-right" />
            <div className="absolute top-0.5 left-2.5 w-2 h-2 bg-pink-300 rotate-45" />
            <div className="absolute top-0.5 right-2.5 w-2 h-2 bg-pink-300 -rotate-45" />

            <svg viewBox="0 0 40 40" className="w-10 h-10 drop-shadow-sm">
              {/* Tabby forehead M & cheek spots */}
              <path
                d="M 14 11 L 17 8 L 20 11 L 23 8 L 26 11"
                stroke="#9a3412"
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="9" cy="14" r="1.4" fill="#9a3412" opacity="0.7" />
              <circle cx="31" cy="14" r="1.4" fill="#9a3412" opacity="0.7" />
              <ellipse cx="14" cy="18" rx="2.5" ry="3.5" fill="#1e293b" />
              <ellipse cx="26" cy="18" rx="2.5" ry="3.5" fill="#1e293b" />
              <circle cx="15" cy="17" r="1" fill="#ffffff" />
              <circle cx="27" cy="17" r="1" fill="#ffffff" />
              <polygon points="20,23 18,21 22,21" fill="#f43f5e" />
              <path
                d="M 17 24 Q 20 26 23 24"
                stroke="#1e293b"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
              <line x1="7" y1="20" x2="14" y2="21" stroke="#334155" strokeWidth="1" />
              <line x1="7" y1="23" x2="14" y2="23" stroke="#334155" strokeWidth="1" />
              <line x1="33" y1="20" x2="26" y2="21" stroke="#334155" strokeWidth="1" />
              <line x1="33" y1="23" x2="26" y2="23" stroke="#334155" strokeWidth="1" />
            </svg>

            {isCatActive && (
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -right-1 w-7 h-7 bg-amber-500 rounded-full border-2 border-white flex items-center justify-center text-sm shadow-md animate-pulse text-white"
              >
                🐾
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-black text-amber-950 text-sm tracking-wide">You (Cat)</span>
            <span className="text-xs sm:text-sm font-bold px-2 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 rounded-lg">
              Score: {catScore}
            </span>
            <span className="sr-only"> — Click to pet Taboon</span>
            {winStreak >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-xs font-black px-1.5 py-0.5 bg-orange-600 text-white rounded-full">
                <Flame className="w-3 h-3 fill-white" />
                {winStreak}
              </span>
            )}
          </div>
          <p aria-hidden="true" className="text-xs text-amber-950 font-semibold">
            {catStatusQuip}
          </p>
          {isCatActive && (
            <div aria-hidden="true" className="mt-1">
              <span className="inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 bg-amber-400 text-amber-950 rounded-full border border-amber-500 shadow-xs">
                🐾 YOUR TURN TO SCRATCH
              </span>
            </div>
          )}
        </div>
      </button>

      {/* Center VS & Bond Hearts Badge */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs font-black tracking-widest text-amber-950 bg-white/95 px-2.5 py-1 rounded-full border border-amber-300 shadow-md">
          VS
        </span>
        {bondCount > 0 && (
          <span
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-950 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-300 shadow-xs"
            title="Beach Buddy Bond Hearts earned from petting Taboon & Buster"
          >
            <Heart className="w-3 h-3 text-rose-600 fill-rose-600" />
            <span>{bondCount}</span>
          </span>
        )}
      </div>

      {/* Opponent: Dog (Buster) */}
      <button
        type="button"
        onClick={() => handlePetClick('dog')}
        title="Click to pet Buster! [P]"
        className={`group flex items-center gap-3 p-2.5 rounded-2xl text-right transition-all duration-300 cursor-pointer focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none ${
          jiggleWho === 'dog' ? 'animate-pet-jiggle' : ''
        } ${
          isDogActive
            ? 'ring-4 ring-sky-500 scale-105 opacity-100 shadow-2xl border-2 border-sky-400 bg-white/95'
            : 'opacity-90 scale-95 grayscale-[35%] bg-stone-100/90 border border-stone-300/80 shadow-xs'
        }`}
      >
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-xs sm:text-sm font-bold px-2 py-0.5 bg-sky-100 text-sky-950 border border-sky-300 rounded-lg">
              Score: {dogScore}
            </span>
            <span className="font-black text-sky-950 text-sm tracking-wide">Buster (Dog)</span>
            <span className="sr-only"> — Click to pet Buster</span>
          </div>
          <p aria-hidden="true" className="text-xs text-sky-950 font-semibold">
            {dogStatusQuip}
          </p>
          {isDogActive && (
            <div aria-hidden="true" className="mt-1 flex justify-end">
              <span className="inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 bg-sky-400 text-sky-950 rounded-full border border-sky-500 shadow-xs">
                🐶 BUSTER IS SCRATCHING...
              </span>
            </div>
          )}
        </div>

        <div className="relative">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-600 via-yellow-700 to-stone-700 flex items-center justify-center shadow-inner relative overflow-hidden border-2 border-sky-200 group-hover:scale-105 transition-transform">
            <div className="absolute top-1 left-0.5 w-3 h-5 bg-stone-800 rounded-full rotate-25 origin-top" />
            <div className="absolute top-1 right-0.5 w-3 h-5 bg-stone-800 rounded-full -rotate-25 origin-top" />

            <svg viewBox="0 0 40 40" className="w-10 h-10 drop-shadow-sm">
              <ellipse cx="20" cy="24" rx="9" ry="7" fill="#fde68a" />
              <ellipse cx="15" cy="17" rx="2.2" ry="2.8" fill="#1e293b" />
              <ellipse cx="25" cy="17" rx="2.2" ry="2.8" fill="#1e293b" />
              <circle cx="16" cy="16" r="0.8" fill="#ffffff" />
              <circle cx="26" cy="16" r="0.8" fill="#ffffff" />
              <ellipse cx="20" cy="22" rx="3.5" ry="2.5" fill="#0f172a" />
              {isDogActive ? (
                <path d="M 18 24 Q 20 30 22 24" fill="#f43f5e" />
              ) : (
                <path
                  d="M 17 24 Q 20 27 23 24"
                  stroke="#1e293b"
                  strokeWidth="1.2"
                  fill="none"
                  strokeLinecap="round"
                />
              )}
            </svg>

            {isDogActive && (
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -left-1 w-7 h-7 bg-sky-500 rounded-full border-2 border-white flex items-center justify-center text-sm shadow-md animate-bounce text-white"
              >
                🦴
              </span>
            )}
          </div>
        </div>
      </button>
    </div>
  );
};

import React from 'react';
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
      {/* Player: Cat (Whiskers) */}
      <button
        type="button"
        onClick={() => onPetCharacter?.('cat')}
        title="Click to pet Whiskers! [P]"
        aria-label={`Whiskers (You), Score ${catScore}. Click to pet Whiskers`}
        className={`group flex items-center gap-3 p-2.5 rounded-2xl text-left transition-all duration-300 cursor-pointer ${
          isCatActive
            ? 'bg-white/95 shadow-xl ring-2 ring-amber-500 border border-amber-300 scale-102'
            : 'bg-white/85 hover:bg-white/95 shadow-md border border-white/60 opacity-90'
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
              <span className="absolute bottom-0 right-0 w-4 h-4 bg-amber-500 rounded-full border border-white flex items-center justify-center text-[10px] animate-pulse text-white">
                🐾
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-amber-950 text-sm tracking-wide">You (Cat)</span>
            <span className="text-[11px] font-semibold px-1.5 py-0.5 bg-amber-200/80 text-amber-800 rounded-md">
              Score: {catScore}
            </span>
            {winStreak >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 bg-orange-500 text-white rounded-full">
                <Flame className="w-2.5 h-2.5 fill-white" />
                {winStreak}
              </span>
            )}
          </div>
          <p className="text-xs text-amber-700/90 font-medium">{catStatusQuip}</p>
        </div>
      </button>

      {/* Center VS & Bond Hearts Badge */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs font-black tracking-widest text-amber-950 bg-white/90 px-2.5 py-1 rounded-full border border-amber-300 shadow-md">
          VS
        </span>
        {bondCount > 0 && (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100/95 px-2 py-0.5 rounded-full border border-rose-300 shadow-xs"
            title="Beach Buddy Bond Hearts earned from petting Whiskers & Buster"
          >
            <Heart className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
            <span>{bondCount}</span>
          </span>
        )}
      </div>

      {/* Opponent: Dog (Buster) */}
      <button
        type="button"
        onClick={() => onPetCharacter?.('dog')}
        title="Click to pet Buster! [P]"
        aria-label={`Buster (Dog), Score ${dogScore}. Click to pet Buster`}
        className={`group flex items-center gap-3 p-2.5 rounded-2xl text-right transition-all duration-300 cursor-pointer ${
          isDogActive
            ? 'bg-white/95 shadow-xl ring-2 ring-sky-500 border border-sky-300 scale-102'
            : 'bg-white/85 hover:bg-white/95 shadow-md border border-white/60 opacity-90'
        }`}
      >
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-[11px] font-semibold px-1.5 py-0.5 bg-sky-200/80 text-sky-800 rounded-md">
              Score: {dogScore}
            </span>
            <span className="font-bold text-sky-950 text-sm tracking-wide">Buster (Dog)</span>
          </div>
          <p className="text-xs text-sky-700/90 font-medium">{dogStatusQuip}</p>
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
              <span className="absolute bottom-0 left-0 w-4 h-4 bg-sky-500 rounded-full border border-white flex items-center justify-center text-[10px] animate-bounce text-white">
                🦴
              </span>
            )}
          </div>
        </div>
      </button>
    </div>
  );
};

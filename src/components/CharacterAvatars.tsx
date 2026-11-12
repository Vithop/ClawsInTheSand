import React from 'react';
import { type Player } from '../game/ticTacToe';

interface CharacterAvatarsProps {
  currentTurn: Player;
  isThinking: boolean;
  gameOutcome: 'playing' | 'cat_win' | 'dog_win' | 'tie';
  catScore: number;
  dogScore: number;
}

export const CharacterAvatars: React.FC<CharacterAvatarsProps> = ({
  currentTurn,
  isThinking,
  gameOutcome,
  catScore,
  dogScore,
}) => {
  const isCatActive = currentTurn === 'cat' && gameOutcome === 'playing';
  const isDogActive = (currentTurn === 'dog' || isThinking) && gameOutcome === 'playing';

  return (
    <div className="w-full max-w-2xl mx-auto flex items-center justify-between px-3 py-2 z-10 pointer-events-auto">
      {/* Player: Cat (Whiskers) */}
      <div
        className={`flex items-center gap-3 p-2.5 rounded-2xl transition-all duration-300 ${
          isCatActive
            ? 'bg-white/95 shadow-xl ring-2 ring-amber-500 border border-amber-300 scale-102'
            : 'bg-white/85 shadow-md border border-white/60 opacity-90'
        }`}
      >
        <div className="relative">
          {/* Animated Cat Avatar */}
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-amber-500 flex items-center justify-center shadow-inner relative overflow-hidden border-2 border-amber-200">
            {/* Cat Ears */}
            <div className="absolute -top-1 left-1.5 w-3.5 h-3.5 bg-amber-600 rotate-45 transform origin-bottom-left" />
            <div className="absolute -top-1 right-1.5 w-3.5 h-3.5 bg-amber-600 -rotate-45 transform origin-bottom-right" />
            {/* Inner Ears */}
            <div className="absolute top-0.5 left-2.5 w-2 h-2 bg-pink-300 rotate-45" />
            <div className="absolute top-0.5 right-2.5 w-2 h-2 bg-pink-300 -rotate-45" />

            {/* Cat Face SVG */}
            <svg viewBox="0 0 40 40" className="w-10 h-10 drop-shadow-sm">
              {/* Eyes */}
              <ellipse cx="14" cy="18" rx="2.5" ry="3.5" fill="#1e293b" />
              <ellipse cx="26" cy="18" rx="2.5" ry="3.5" fill="#1e293b" />
              {/* Eye sparkle */}
              <circle cx="15" cy="17" r="1" fill="#ffffff" />
              <circle cx="27" cy="17" r="1" fill="#ffffff" />
              {/* Nose */}
              <polygon points="20,23 18,21 22,21" fill="#f43f5e" />
              {/* Mouth */}
              <path
                d="M 17 24 Q 20 26 23 24"
                stroke="#1e293b"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
              {/* Whiskers */}
              <line x1="7" y1="20" x2="14" y2="21" stroke="#334155" strokeWidth="1" />
              <line x1="7" y1="23" x2="14" y2="23" stroke="#334155" strokeWidth="1" />
              <line x1="33" y1="20" x2="26" y2="21" stroke="#334155" strokeWidth="1" />
              <line x1="33" y1="23" x2="26" y2="23" stroke="#334155" strokeWidth="1" />
            </svg>

            {/* Active turn claw badge */}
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
          </div>
          <p className="text-xs text-amber-700/90 font-medium">
            {gameOutcome === 'cat_win'
              ? '🐟 Feast time! Yum!'
              : gameOutcome === 'tie'
              ? '🐱 Snuggling kitten!'
              : isCatActive
              ? 'Ready to scratch!'
              : 'Watching Buster...'}
          </p>
        </div>
      </div>

      {/* VS Badge with beach vibe */}
      <div className="flex flex-col items-center">
        <span className="text-xs font-black tracking-widest text-amber-950 bg-white/90 px-2.5 py-1 rounded-full border border-amber-300 shadow-md">
          VS
        </span>
      </div>

      {/* Opponent: Dog (Buster) */}
      <div
        className={`flex items-center gap-3 p-2.5 rounded-2xl transition-all duration-300 ${
          isDogActive
            ? 'bg-white/95 shadow-xl ring-2 ring-sky-500 border border-sky-300 scale-102'
            : 'bg-white/85 shadow-md border border-white/60 opacity-90'
        }`}
      >
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-[11px] font-semibold px-1.5 py-0.5 bg-sky-200/80 text-sky-800 rounded-md">
              Score: {dogScore}
            </span>
            <span className="font-bold text-sky-950 text-sm tracking-wide">Buster (Dog)</span>
          </div>
          <p className="text-xs text-sky-700/90 font-medium">
            {gameOutcome === 'dog_win'
              ? '🦴 Got my bone! Woof!'
              : gameOutcome === 'tie'
              ? '🐾 Friendly match!'
              : isThinking
              ? 'Digging a move...'
              : isDogActive
              ? "Buster's turn!"
              : 'Wagging tail...'}
          </p>
        </div>

        <div className="relative">
          {/* Animated Dog Avatar */}
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-amber-600 via-yellow-700 to-stone-700 flex items-center justify-center shadow-inner relative overflow-hidden border-2 border-sky-200">
            {/* Floppy Dog Ears */}
            <div className="absolute top-1 left-0.5 w-3 h-5 bg-stone-800 rounded-full rotate-25 origin-top" />
            <div className="absolute top-1 right-0.5 w-3 h-5 bg-stone-800 rounded-full -rotate-25 origin-top" />

            {/* Dog Face SVG */}
            <svg viewBox="0 0 40 40" className="w-10 h-10 drop-shadow-sm">
              {/* Snout patch */}
              <ellipse cx="20" cy="24" rx="9" ry="7" fill="#fde68a" />
              {/* Eyes */}
              <ellipse cx="15" cy="17" rx="2.2" ry="2.8" fill="#1e293b" />
              <ellipse cx="25" cy="17" rx="2.2" ry="2.8" fill="#1e293b" />
              <circle cx="16" cy="16" r="0.8" fill="#ffffff" />
              <circle cx="26" cy="16" r="0.8" fill="#ffffff" />
              {/* Big Black Nose */}
              <ellipse cx="20" cy="22" rx="3.5" ry="2.5" fill="#0f172a" />
              {/* Panting tongue or mouth */}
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

            {/* Thinking indicator / bone badge */}
            {isDogActive && (
              <span className="absolute bottom-0 left-0 w-4 h-4 bg-sky-500 rounded-full border border-white flex items-center justify-center text-[10px] animate-bounce text-white">
                🦴
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { X, HelpCircle, Trophy, Sparkles, Heart } from 'lucide-react';
import { useModalFocusTrap } from './useModalFocusTrap';

interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ isOpen, onClose }) => {
  const modalRef = useModalFocusTrap(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 select-none animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-lg bg-gradient-to-b from-amber-50 to-orange-50 rounded-3xl border-3 border-amber-300 shadow-2xl p-5 sm:p-6 text-amber-950 max-h-[92vh] overflow-y-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-amber-200/80 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center font-bold">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="how-to-play-title"
                className="text-base sm:text-lg font-black tracking-wide text-amber-950"
              >
                How to Play Claws in the Sand
              </h2>
              <p className="text-xs text-amber-900 font-semibold">
                Rules, sand mechanics & beach souvenirs
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close rules guide"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-200/70 hover:bg-amber-300 text-amber-950 flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Core Objective & Visual Diagram */}
        <div className="mb-4 p-3.5 rounded-2xl bg-white/90 border border-amber-200 shadow-xs">
          <div className="flex items-center gap-1.5 mb-2 text-amber-950 font-black text-xs sm:text-sm">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>1. Scratch 3 In A Row</span>
          </div>
          <p className="text-base text-amber-950 mb-3 leading-relaxed">
            You play as <b>Taboon the Cat (🐾)</b> taking turns against <b>Buster the Dog (🐶)</b>.
            Carve 3 marks in a line — horizontal, vertical, or diagonal — to claim victory!
          </p>

          {/* Diagram */}
          <div className="w-36 mx-auto grid grid-cols-3 gap-1 p-2 bg-amber-100 rounded-xl border border-amber-300">
            <div className="h-9 rounded-lg bg-amber-400 flex items-center justify-center text-sm font-black shadow-xs">
              🐾
            </div>
            <div className="h-9 rounded-lg bg-white/80 flex items-center justify-center text-xs"></div>
            <div className="h-9 rounded-lg bg-sky-200 flex items-center justify-center text-sm font-black">
              🐶
            </div>
            <div className="h-9 rounded-lg bg-white/80 flex items-center justify-center text-xs"></div>
            <div className="h-9 rounded-lg bg-amber-400 flex items-center justify-center text-sm font-black shadow-xs">
              🐾
            </div>
            <div className="h-9 rounded-lg bg-sky-200 flex items-center justify-center text-sm font-black">
              🐶
            </div>
            <div className="h-9 rounded-lg bg-white/80 flex items-center justify-center text-xs"></div>
            <div className="h-9 rounded-lg bg-white/80 flex items-center justify-center text-xs"></div>
            <div className="h-9 rounded-lg bg-amber-400 flex items-center justify-center text-sm font-black shadow-xs">
              🐾
            </div>
          </div>
          <span className="block text-center text-[11px] text-amber-900 font-bold mt-1.5">
            ✨ Example: Diagonal Cat 3-in-a-row Win!
          </span>
        </div>

        {/* Section 2: Ocean Tide Wash & Souvenirs */}
        <div className="mb-4 p-3.5 rounded-2xl bg-white/90 border border-amber-200 shadow-xs">
          <div className="flex items-center gap-1.5 mb-2 text-amber-950 font-black text-xs sm:text-sm">
            <Sparkles className="w-4 h-4 text-cyan-600" />
            <span>2. Ocean Tide Wash-Away & Souvenirs</span>
          </div>
          <p className="text-base text-amber-950 mb-2 leading-relaxed">
            After every round, a wave sweeps up the shore to smooth the sand for the next game,
            leaving behind a beach treasure:
          </p>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200">
              <span className="text-xl block mb-0.5">🐟</span>
              <b className="text-cyan-950 block">Win</b>
              <span className="text-[11px] text-cyan-900 font-semibold">Fish Snack</span>
            </div>
            <div className="p-2 rounded-xl bg-pink-50 border border-pink-200">
              <span className="text-xl block mb-0.5">🐱</span>
              <b className="text-pink-950 block">Tie</b>
              <span className="text-[11px] text-pink-900 font-semibold">Tide Kitten</span>
            </div>
            <div className="p-2 rounded-xl bg-amber-100 border border-amber-200">
              <span className="text-xl block mb-0.5">🦴</span>
              <b className="text-amber-950 block">Dog Win</b>
              <span className="text-[11px] text-amber-900 font-semibold">Buster Bone</span>
            </div>
          </div>
        </div>

        {/* Section 3: Petting & Controls */}
        <div className="mb-4 p-3.5 rounded-2xl bg-white/90 border border-amber-200 shadow-xs">
          <div className="flex items-center gap-1.5 mb-1.5 text-amber-950 font-black text-xs sm:text-sm">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
            <span>3. Petting & Keyboard Shortcuts</span>
          </div>
          <ul className="space-y-1 text-base text-amber-950 font-medium">
            <li>
              • Click Buster, Taboon, crab, or beach ball anytime to pet and earn{' '}
              <b>Buddy Bond Hearts</b>.
            </li>
            <li>
              • <b>[1-9]</b> or <b>[Arrow Keys + Enter]</b> Scratch cell · <b>[P]</b> Pet companion
            </li>
            <li>
              • <b>[H]</b> Toggle grid numbers · <b>[T]</b> Cycle sunny / sunset / starlight
            </li>
            <li>
              • <b>[Space/Enter]</b> Collect souvenir · <b>[R]</b> Restart round · <b>[Esc]</b>{' '}
              Close modals
            </li>
          </ul>
        </div>

        {/* Footer CTA */}
        <div className="pt-2 border-t border-amber-200/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            Ready to Play! 🏖️
          </button>
        </div>
      </div>
    </div>
  );
};

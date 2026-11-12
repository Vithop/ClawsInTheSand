import React from 'react';
import { type SouvenirStats } from '../game/souvenirs';
import { X, Award, Sparkles, Heart } from 'lucide-react';

interface SouvenirModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: SouvenirStats;
}

export const SouvenirModal: React.FC<SouvenirModalProps> = ({
  isOpen,
  onClose,
  stats,
}) => {
  if (!isOpen) return null;

  const milestones = [
    { target: 1, title: 'Beach Scout', desc: 'Collected your very first tide souvenir', icon: '🐚' },
    { target: 3, title: 'Seashell Forager', desc: 'A growing hoard of beach treasures', icon: '⭐' },
    { target: 7, title: 'Tide Master', desc: 'Mastered the ebb and flow of the sand board', icon: '🌊' },
    { target: 12, title: 'Cat & Dog Besties', desc: 'Plenty of fish snacks, kittens & bones shared', icon: '🐾' },
    { target: 20, title: 'Beach Sanctuary', desc: 'An undeniable legend of the sandy shores', icon: '👑' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="souvenir-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-amber-950/60 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-gradient-to-b from-amber-50 to-orange-50 rounded-3xl border-3 border-amber-300 shadow-2xl p-6 overflow-hidden text-amber-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Close Button */}
        <div className="flex items-center justify-between pb-4 border-b border-amber-200/80">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🎒</span>
            <div>
              <h2 id="souvenir-modal-title" className="text-lg font-black tracking-wide text-amber-950">
                Beach Treasure Bag
              </h2>
              <p className="text-xs text-amber-800/80 font-medium">Souvenirs left by the receding tides</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close treasure bag"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-200/70 hover:bg-amber-300 text-amber-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Total Collected Hero Display */}
        <div className="my-5 p-4 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 text-white flex items-center justify-between shadow-lg">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-100 block">
              Total Souvenirs Collected
            </span>
            <span className="text-3xl font-black tracking-tight drop-shadow-xs">
              {stats.total} Items
            </span>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-2xl">
            ✨
          </div>
        </div>

        {/* 3 Categories Grid */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {/* Fish */}
          <div className="bg-white/80 rounded-2xl p-3 border border-cyan-200 shadow-xs text-center flex flex-col items-center">
            <span className="text-3xl mb-1">🐟</span>
            <span className="text-xs font-bold text-cyan-900">Fish Snacks</span>
            <span className="text-xl font-black text-cyan-700">{stats.fish}</span>
            <span className="text-[10px] text-cyan-800/70 font-medium">Won matches</span>
          </div>

          {/* Kittens */}
          <div className="bg-white/80 rounded-2xl p-3 border border-pink-200 shadow-xs text-center flex flex-col items-center">
            <div className="relative text-3xl mb-1">
              <span>🐱</span>
              <Heart className="w-3 h-3 text-rose-500 fill-rose-500 absolute -top-1 -right-1" />
            </div>
            <span className="text-xs font-bold text-pink-900">Kittens</span>
            <span className="text-xl font-black text-pink-700">{stats.kittens}</span>
            <span className="text-[10px] text-pink-800/70 font-medium">Tie matches</span>
          </div>

          {/* Bones */}
          <div className="bg-white/80 rounded-2xl p-3 border border-amber-200 shadow-xs text-center flex flex-col items-center">
            <span className="text-3xl mb-1">🦴</span>
            <span className="text-xs font-bold text-amber-900">Buster Bones</span>
            <span className="text-xl font-black text-amber-700">{stats.bones}</span>
            <span className="text-[10px] text-amber-800/70 font-medium">Dog treats</span>
          </div>
        </div>

        {/* Milestones / Multiple Rounds Encouragement */}
        <div>
          <div className="flex items-center gap-1.5 mb-2.5">
            <Award className="w-4 h-4 text-amber-700" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Collector Milestones
            </h3>
          </div>

          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {milestones.map((m, idx) => {
              const unlocked = stats.total >= m.target;
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs transition-all ${
                    unlocked
                      ? 'bg-amber-200/60 border border-amber-300'
                      : 'bg-white/40 border border-amber-100 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{m.icon}</span>
                    <div>
                      <div className="font-bold text-amber-950 flex items-center gap-1">
                        <span>{m.title}</span>
                        {unlocked && (
                          <span className="text-[10px] bg-emerald-500 text-white px-1.5 py-0.2 rounded-full font-bold">
                            Unlocked
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-amber-800/75">{m.desc}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 ml-2">
                    {stats.total}/{m.target}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="mt-5 pt-3 border-t border-amber-200/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-colors"
          >
            Back to Beach
          </button>
        </div>
      </div>
    </div>
  );
};

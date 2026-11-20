import React, { useState } from 'react';
import { type SouvenirStats, type SouvenirType } from '../game/souvenirs';
import { X, Award, Heart, BookOpen } from 'lucide-react';
import { useModalFocusTrap } from './useModalFocusTrap';

const SOUVENIR_LORE: Record<
  SouvenirType,
  { title: string; badge: string; story: string; tip: string }
> = {
  fish: {
    title: 'Silver Shore Anchovy',
    badge: 'Victory Catch',
    story:
      'Swept in by the warm afternoon tide whenever Taboon outsmarts Buster with three crisp scratches in the sand.',
    tip: 'Taboon bats each fish playfully twice before nibbling.',
  },
  kitten: {
    title: 'Seashell Tide Kitten',
    badge: 'Tie Keepsake',
    story:
      'Found napping inside a pearlescent cove shell whenever Taboon and Buster play to a polite stalemate.',
    tip: 'Even Master Dog Buster pauses his digging to admire a nap.',
  },
  bone: {
    title: 'Sun-Bleached Drift Bone',
    badge: 'Buster Reward',
    story:
      'Buster insists every clever block earns a golden sand-tossed treat dug up right near the shoreline boardwalk.',
    tip: 'Pet Buster directly after giving him a bone for double tail wags.',
  },
};

interface SouvenirModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: SouvenirStats;
}

export const SouvenirModal: React.FC<SouvenirModalProps> = ({ isOpen, onClose, stats }) => {
  const [selectedLore, setSelectedLore] = useState<SouvenirType | null>('fish');
  const modalRef = useModalFocusTrap(isOpen, onClose);

  if (!isOpen) return null;

  const milestones = [
    {
      target: 1,
      title: 'Beach Scout',
      desc: 'Collected your very first tide souvenir',
      icon: '🐚',
    },
    {
      target: 3,
      title: 'Seashell Forager',
      desc: 'A growing hoard of beach treasures',
      icon: '⭐',
    },
    {
      target: 7,
      title: 'Tide Master',
      desc: 'Mastered the ebb and flow of the sand board',
      icon: '🌊',
    },
    {
      target: 12,
      title: 'Cat & Dog Besties',
      desc: 'Plenty of fish snacks, kittens & bones shared',
      icon: '🐾',
    },
    {
      target: 20,
      title: 'Beach Sanctuary',
      desc: 'An undeniable legend of the sandy shores',
      icon: '👑',
    },
  ];
  const activeLore = selectedLore ? SOUVENIR_LORE[selectedLore] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="souvenir-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-md bg-gradient-to-b from-amber-50 to-orange-50 rounded-3xl border-3 border-amber-300 shadow-2xl p-6 overflow-hidden text-amber-950 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Close Button */}
        <div className="flex items-center justify-between pb-4 border-b border-amber-200/80">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🎒</span>
            <div>
              <h2
                id="souvenir-modal-title"
                className="text-lg font-black tracking-wide text-amber-950"
              >
                Beach Treasure Bag
              </h2>
              <p className="text-xs text-amber-900 font-semibold">
                Souvenirs left by the receding tides
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close treasure bag"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-200/70 hover:bg-amber-300 text-amber-950 flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Total Collected Hero Display */}
        <div className="my-5 p-4 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 text-amber-950 flex items-center justify-between shadow-lg">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-amber-950 block">
              Total Souvenirs Collected
            </span>
            <span className="text-3xl font-black tracking-tight drop-shadow-xs text-amber-950">
              {stats.total} Items
            </span>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/30 flex items-center justify-center text-2xl">
            ✨
          </div>
        </div>

        {/* 3 Interactive Souvenir Cards (Click to read Field Guide lore) */}
        <div
          role="tablist"
          aria-label="Souvenir Field Guide categories"
          className="grid grid-cols-3 gap-3 mb-3"
        >
          {/* Fish */}
          <button
            type="button"
            role="tab"
            id="tab-fish"
            aria-selected={selectedLore === 'fish'}
            aria-controls="panel-souvenir-lore"
            tabIndex={selectedLore === 'fish' ? 0 : -1}
            onClick={() => setSelectedLore('fish')}
            className={`rounded-2xl p-3 border text-center flex flex-col items-center cursor-pointer transition-all focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:outline-none ${
              selectedLore === 'fish'
                ? 'bg-cyan-50 border-cyan-400 ring-2 ring-cyan-300 shadow-sm'
                : 'bg-white/85 border-cyan-200 hover:bg-white'
            }`}
          >
            <span className="text-3xl mb-1">🐟</span>
            <span className="text-xs font-bold text-cyan-950">Fish Snacks</span>
            <span className="text-xl font-black text-cyan-800">{stats.fish}</span>
            <span className="text-xs text-cyan-900 font-semibold">Won matches</span>
          </button>

          {/* Kittens */}
          <button
            type="button"
            role="tab"
            id="tab-kitten"
            aria-selected={selectedLore === 'kitten'}
            aria-controls="panel-souvenir-lore"
            tabIndex={selectedLore === 'kitten' ? 0 : -1}
            onClick={() => setSelectedLore('kitten')}
            className={`rounded-2xl p-3 border text-center flex flex-col items-center cursor-pointer transition-all focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
              selectedLore === 'kitten'
                ? 'bg-pink-50 border-pink-400 ring-2 ring-pink-300 shadow-sm'
                : 'bg-white/85 border-pink-200 hover:bg-white'
            }`}
          >
            <div className="relative text-3xl mb-1">
              <span>🐱</span>
              <Heart className="w-3 h-3 text-rose-500 fill-rose-500 absolute -top-1 -right-1" />
            </div>
            <span className="text-xs font-bold text-pink-950">Kittens</span>
            <span className="text-xl font-black text-pink-800">{stats.kittens}</span>
            <span className="text-xs text-pink-900 font-semibold">Tie matches</span>
          </button>

          {/* Bones */}
          <button
            type="button"
            role="tab"
            id="tab-bone"
            aria-selected={selectedLore === 'bone'}
            aria-controls="panel-souvenir-lore"
            tabIndex={selectedLore === 'bone' ? 0 : -1}
            onClick={() => setSelectedLore('bone')}
            className={`rounded-2xl p-3 border text-center flex flex-col items-center cursor-pointer transition-all focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none ${
              selectedLore === 'bone'
                ? 'bg-amber-100/90 border-amber-400 ring-2 ring-amber-300 shadow-sm'
                : 'bg-white/85 border-amber-200 hover:bg-white'
            }`}
          >
            <span className="text-3xl mb-1">🦴</span>
            <span className="text-xs font-bold text-amber-950">Buster Bones</span>
            <span className="text-xl font-black text-amber-800">{stats.bones}</span>
            <span className="text-xs text-amber-900 font-semibold">Dog treats</span>
          </button>
        </div>

        {/* Interactive Beach Field Guide Lore Panel */}
        {activeLore && (
          <div
            role="tabpanel"
            id="panel-souvenir-lore"
            aria-labelledby={`tab-${selectedLore}`}
            className="mb-4 p-3 rounded-2xl bg-white/95 border border-amber-200 shadow-xs text-left"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-amber-950 font-black text-xs">
                <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                <span>{activeLore.title}</span>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                {activeLore.badge}
              </span>
            </div>
            <p className="text-xs text-amber-950 leading-snug font-medium">{activeLore.story}</p>
            <p className="text-xs text-amber-900 font-bold mt-1">
              ✨ Companion Note: {activeLore.tip}
            </p>
          </div>
        )}

        {/* Milestones / Multiple Rounds Encouragement */}
        <div>
          <div className="flex items-center gap-1.5 mb-2.5">
            <Award className="w-4 h-4 text-amber-700" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-950">
              Collector Milestones
            </h3>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Collector milestones"
            className="space-y-2 max-h-40 overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-amber-500 focus:outline-none"
          >
            {milestones.map((m, idx) => {
              const unlocked = stats.total >= m.target;
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs transition-all ${
                    unlocked
                      ? 'bg-amber-200/60 border border-amber-300'
                      : 'bg-white/65 border border-amber-200 opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{m.icon}</span>
                    <div>
                      <div className="font-bold text-amber-950 flex items-center gap-1">
                        <span>{m.title}</span>
                        {unlocked && (
                          <span className="text-xs bg-emerald-700 text-white px-1.5 py-0.2 rounded-full font-bold">
                            Unlocked
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-amber-900 font-medium">{m.desc}</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-amber-950 ml-2">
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
            className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          >
            Back to Beach
          </button>
        </div>
      </div>
    </div>
  );
};

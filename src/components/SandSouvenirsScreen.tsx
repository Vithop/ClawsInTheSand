import { useRef } from 'react';
import type { GameStats, SouvenirCollection } from '../game/souvenirs';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { SandMenuButton } from './SandMenuShell';

export interface SandSouvenirsScreenProps {
  souvenirs: SouvenirCollection;
  stats: GameStats;
  onBack: () => void;
  onHoverTap: () => void;
}

export function SandSouvenirsScreen({
  souvenirs,
  stats,
  onBack,
  onHoverTap,
}: SandSouvenirsScreenProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  const cards = [
    {
      icon: '🐟',
      name: 'Iridescent Fish',
      count: souvenirs.fish,
      rareLabel:
        souvenirs.rareFish > 0
          ? `${souvenirs.rareFish} Golden Koi`
          : 'Win on Hard / 3-Streak for Golden Koi',
      earnedBy: 'Cat Wins',
    },
    {
      icon: '🐱',
      name: 'Scallop Kittens',
      count: souvenirs.kittens,
      rareLabel:
        souvenirs.rareKittens > 0
          ? `${souvenirs.rareKittens} Calico`
          : 'Every 3rd Tie spawns a Calico',
      earnedBy: 'Friendly Ties',
    },
    {
      icon: '🦴',
      name: 'Beach Bones',
      count: souvenirs.bones,
      rareLabel:
        souvenirs.rareBones > 0
          ? `${souvenirs.rareBones} Driftwood`
          : 'Hard / Rival matches yield Driftwood Bone',
      earnedBy: 'Dog Wins',
    },
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Beach Souvenirs"
      className="sand-carved-pill flex max-h-[84vh] w-full max-w-lg flex-col items-center gap-4 overflow-y-auto rounded-3xl px-6 py-6"
    >
      <h2 className="font-sand-title sand-carved-title text-3xl font-bold">Beach Souvenirs</h2>
      <p className="font-sand-hand text-base opacity-90">
        Total Treasures Collected: <strong>{souvenirs.total}</strong> · Rounds Played:{' '}
        <strong>{stats.roundsPlayed}</strong>
      </p>

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <div
            key={c.name}
            className="flex flex-col items-center rounded-2xl border border-amber-900/25 bg-amber-50/45 px-3 py-3 text-center"
          >
            <span className="text-3xl" aria-hidden="true">
              {c.icon}
            </span>
            <span className="font-sand-title mt-1 text-base font-bold">{c.name}</span>
            <span className="font-sand-title text-2xl font-bold">{c.count}</span>
            <span className="font-sand-hand text-xs opacity-85">{c.earnedBy}</span>
            <span className="font-sand-hand mt-1 text-xs opacity-80">{c.rareLabel}</span>
          </div>
        ))}
      </div>

      <div className="font-sand-hand flex flex-wrap justify-center gap-4 text-base">
        <span>🐱 Cat Wins: {stats.catWins}</span>
        <span>🐶 Dog Wins: {stats.dogWins}</span>
        <span>🤝 Ties: {stats.ties}</span>
        <span>🔥 Best Streak: {stats.bestWinStreak}</span>
      </div>

      <SandMenuButton label="Back" onClick={onBack} onHoverTap={onHoverTap} />
    </div>
  );
}

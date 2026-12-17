import { useRef } from 'react';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { SandMenuButton } from './SandMenuShell';

export interface SandControlsScreenProps {
  onBack: () => void;
  onHoverTap: () => void;
}

const CONTROL_ROWS: ReadonlyArray<readonly [string, string]> = [
  ['Click / Tap Cell or 1–9', 'Carve your mark into the sand square'],
  ['Arrow Keys + Enter', 'Move focus across the 3×3 board grid'],
  ['Drag Board', 'Gently orbit & admire the sunlit cove'],
  ['Click Buster / Paws or P', 'Pet companions for bond hearts & buddy combos'],
  ['Space / Enter', 'Collect souvenir (or pre-buffer during tide wash)'],
  ['H', 'Request an optimal strategy hint (1P Cat turn)'],
  ['R', 'Carve a fresh board for a new round'],
  ['T', 'Cycle sky between Sunny, Sunset, and Starlight'],
  ['M', 'Mute / unmute procedural beach audio'],
  ['Esc', 'Pause menu / close open dialogs'],
];

export function SandControlsScreen({ onBack, onHoverTap }: SandControlsScreenProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Controls"
      className="sand-carved-pill flex max-h-[84vh] w-full max-w-lg flex-col items-center gap-3 overflow-y-auto rounded-3xl px-6 py-6 text-left"
    >
      <h2 className="font-sand-title sand-carved-title text-3xl font-bold">Controls</h2>

      <dl className="font-sand-hand grid w-full grid-cols-1 gap-2 text-base sm:grid-cols-2">
        {CONTROL_ROWS.map(([keys, desc]) => (
          <div
            key={keys}
            className="flex flex-col rounded-xl border border-amber-900/20 bg-amber-50/40 px-3 py-2"
          >
            <dt className="font-sand-title text-sm font-bold">{keys}</dt>
            <dd className="text-sm opacity-90">{desc}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-2">
        <SandMenuButton label="Back" onClick={onBack} onHoverTap={onHoverTap} />
      </div>
    </div>
  );
}

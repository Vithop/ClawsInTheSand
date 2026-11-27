import React, { useEffect, useState } from 'react';
import { isEditableEventTarget } from '../game/keyboardActions';
import { type SouvenirStats, type SouvenirType } from '../game/souvenirs';
import {
  ALL_KITTENS,
  ALL_REALMS,
  REALM_METADATA,
  type WorldProgressState,
} from '../game/worldProgress';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { soundManager } from '../audio/soundEffects';
import { DevClearStateButton } from './DevClearStateButton';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

const SOUVENIR_NOTES: Record<SouvenirType, { label: string; emoji: string; lore: string }> = {
  fish: {
    label: 'Fish Snacks',
    emoji: '🐟',
    lore: 'Silver shore anchovies swept in whenever Whiskers carves 3 in a row.',
  },
  kitten: {
    label: 'Tide Kittens',
    emoji: '🐱',
    lore: 'Tiny shell-cradled kittens napping in the surf after a friendly tie.',
  },
  bone: {
    label: 'Buster Bones',
    emoji: '🦴',
    lore: 'Sun-bleached beach treats Buster digs up whenever he claims a round.',
  },
};

interface SandSouvenirsScreenProps {
  stats: SouvenirStats;
  worldProgress?: WorldProgressState;
  timeOfDay?: TimeOfDay;
  reducedMotion?: boolean;
  onBack: () => void;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

/**
 * Diegetic sand-drawn Souvenirs & Beach Keepsakes screen integrated into the live 3D Sand Menu.
 */
export const SandSouvenirsScreen: React.FC<SandSouvenirsScreenProps> = ({
  stats,
  worldProgress,
  timeOfDay = 'sunny',
  reducedMotion = false,
  onBack,
  onPointerMoveNormalized,
  onMenuPawTap,
  onOpenAnimalEditor,
  onOpenDebugDump,
  onClearLocalState,
}) => {
  const [activeType, setActiveType] = useState<SouvenirType>('fish');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        soundManager.playButtonClick();
        onMenuPawTap?.();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, onMenuPawTap]);

  const showRealmRunes =
    Boolean(worldProgress) &&
    (worldProgress!.discoveredFreeRoam || worldProgress!.runesCollected.length > 0);

  const devButtons =
    __ENABLE_DEVTOOLS__ && (onOpenAnimalEditor || onOpenDebugDump || onClearLocalState) ? (
      <div className="flex items-center gap-2">
        {onClearLocalState && (
          <DevClearStateButton
            onClearLocalState={onClearLocalState}
            testId="souvenirs-clear-state-btn"
          />
        )}
        {onOpenAnimalEditor && (
          <button
            type="button"
            data-testid="souvenirs-animal-editor-btn"
            onClick={onOpenAnimalEditor}
            className="flex items-center gap-1 rounded-full bg-slate-900/90 hover:bg-slate-800 text-amber-300 border border-amber-400/50 px-3 py-1 text-xs font-bold shadow-md cursor-pointer backdrop-blur-xs"
          >
            <span aria-hidden="true">🛠️</span>
            <span>3D Asset Studio</span>
          </button>
        )}
        {onOpenDebugDump && (
          <button
            type="button"
            data-testid="souvenirs-debug-dump-btn"
            aria-label="Capture Playtest Debug Dump [Shift+D]"
            title="Capture Debug Dump + Screenshot [Shift+D / F9]"
            onClick={onOpenDebugDump}
            className="flex items-center gap-1 rounded-full bg-amber-50/90 hover:bg-white text-amber-950 border border-amber-400/70 px-3 py-1 text-xs font-bold shadow-md cursor-pointer backdrop-blur-xs"
          >
            <span aria-hidden="true">🐞</span>
            <span>Dump</span>
          </button>
        )}
      </div>
    ) : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Beach Souvenirs"
      data-testid="sand-souvenirs-screen"
      className="fixed inset-0 z-50"
    >
      <SandMenuShell
        timeOfDay={timeOfDay}
        reducedMotion={reducedMotion}
        onPointerMoveNormalized={onPointerMoveNormalized}
        topRightBadge={devButtons}
      >
        <h2 className="font-sand-title text-4xl sm:text-5xl font-bold sand-carved-title mb-1">
          SOUVENIRS
        </h2>
        <p className="font-sand-hand text-base sm:text-lg font-bold sand-carved-item opacity-85 mb-4 pointer-events-none">
          Total Treasures Collected: {stats.total}
        </p>

        <div className="flex flex-wrap justify-center gap-3 sm:gap-5 mb-3">
          {(['fish', 'kitten', 'bone'] as SouvenirType[]).map((type) => {
            const count =
              type === 'fish' ? stats.fish : type === 'kitten' ? stats.kittens : stats.bones;
            const info = SOUVENIR_NOTES[type];
            return (
              <SandMenuOption
                key={type}
                testId={`souvenir-tab-${type}`}
                label={`${info.emoji} ${count}`}
                sublabel={info.label}
                selected={activeType === type}
                onFocusOrHover={() => {
                  if (activeType !== type) {
                    setActiveType(type);
                    onMenuPawTap?.();
                  }
                }}
                onClick={() => {
                  soundManager.playButtonClick();
                  setActiveType(type);
                  onMenuPawTap?.();
                }}
              />
            );
          })}
        </div>

        <p className="max-w-md font-sand-hand text-lg sm:text-xl font-bold sand-carved-item opacity-90 mb-3 pointer-events-none">
          {SOUVENIR_NOTES[activeType].lore}
        </p>

        {showRealmRunes && worldProgress && (
          <div className="w-full max-w-lg pt-2 border-t border-amber-900/25 font-sand-hand text-base sm:text-lg font-bold sand-carved-item pointer-events-none">
            <div>
              Shell Runes: {worldProgress.runesCollected.length}/{ALL_REALMS.length} Collected ·{' '}
              {worldProgress.runesSocketed.length}/{ALL_REALMS.length} Socketed · Kittens:{' '}
              {worldProgress.kittensFound.length}/{ALL_KITTENS.length}
            </div>
            <div className="flex flex-wrap justify-center gap-2 mt-1 text-sm opacity-90">
              {ALL_REALMS.map((r) => (
                <span key={r}>
                  {worldProgress.runesCollected.includes(r) ? '✨' : '○'} {REALM_METADATA[r].name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          <SandMenuOption
            testId="souvenirs-back-btn"
            label="Back"
            selected
            onFocusOrHover={onMenuPawTap}
            onClick={() => {
              soundManager.playButtonClick();
              onMenuPawTap?.();
              onBack();
            }}
          />
        </div>
      </SandMenuShell>
    </div>
  );
};

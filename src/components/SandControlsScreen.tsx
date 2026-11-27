import React, { useEffect } from 'react';
import { isEditableEventTarget } from '../game/keyboardActions';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { soundManager } from '../audio/soundEffects';
import { DevClearStateButton } from './DevClearStateButton';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

interface SandControlsScreenProps {
  onBack: () => void;
  timeOfDay?: TimeOfDay;
  reducedMotion?: boolean;
  showFreeRoamControls?: boolean;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

/**
 * Diegetic sand-drawn Controls & Rules sub-screen integrated seamlessly
 * into the live 3D Sand Menu (zero jarring DOM card popups).
 */
export const SandControlsScreen: React.FC<SandControlsScreenProps> = ({
  onBack,
  timeOfDay = 'sunny',
  reducedMotion = false,
  showFreeRoamControls = false,
  onPointerMoveNormalized,
  onMenuPawTap,
  onOpenAnimalEditor,
  onOpenDebugDump,
  onClearLocalState,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'Enter') {
        e.preventDefault();
        soundManager.playButtonClick();
        onMenuPawTap?.();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, onMenuPawTap]);

  const devButtons =
    __ENABLE_DEVTOOLS__ && (onOpenAnimalEditor || onOpenDebugDump || onClearLocalState) ? (
      <div className="flex items-center gap-2">
        {onClearLocalState && (
          <DevClearStateButton
            onClearLocalState={onClearLocalState}
            testId="controls-clear-state-btn"
          />
        )}
        {onOpenAnimalEditor && (
          <button
            type="button"
            data-testid="controls-animal-editor-btn"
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
            data-testid="controls-debug-dump-btn"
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
      aria-label="Controls and Rules"
      data-testid="sand-controls-screen"
      className="fixed inset-0 z-50"
    >
      <SandMenuShell
        timeOfDay={timeOfDay}
        reducedMotion={reducedMotion}
        onPointerMoveNormalized={onPointerMoveNormalized}
        topRightBadge={devButtons}
      >
        <h2 className="font-sand-title text-3xl sm:text-4xl font-bold sand-carved-title mb-1.5">
          CONTROLS
        </h2>
        <p className="font-sand-hand text-sm sm:text-base font-bold sand-carved-item opacity-85 mb-3 pointer-events-none">
          Carve 3 claws in a row · Tide washes the sand after every round
        </p>

        <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-left font-sand-hand text-base sm:text-lg font-bold sand-carved-item pointer-events-none px-3">
          <div className="space-y-0.5">
            <div className="text-xs uppercase tracking-wider opacity-75">Sand Board</div>
            <div>Click / [1–9] — Scratch Mark</div>
            <div>[Space] / [Enter] — Collect &amp; Next</div>
            <div>[R] — Carve Fresh Board</div>
            <div>[P] — Pet Cat or Buster</div>
          </div>

          <div className="space-y-0.5">
            <div className="text-xs uppercase tracking-wider opacity-75">Beach &amp; Menu</div>
            <div>[Esc] — Sand Pause Menu</div>
            <div>[T] — Sky (Sunny / Sunset / Starlight)</div>
            <div>[H] — Grid Hints · [M] — Audio</div>
            <div>[B] — Souvenirs · [F] — Fullscreen</div>
          </div>

          {showFreeRoamControls && (
            <div className="sm:col-span-2 pt-1.5 border-t border-amber-900/25 flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-sm sm:text-base">
              <span>[V] Stand Up / Board</span>
              <span>[WASD] Walk</span>
              <span>[Space] Jump / Pounce</span>
              <span>[C] Stalk</span>
              <span>[Click] Scratch</span>
              <span>[E] Interact</span>
            </div>
          )}

          <div className="sm:col-span-2 pt-1.5 border-t border-amber-900/25 flex flex-wrap justify-center gap-x-5 gap-y-0.5 text-sm sm:text-base">
            <span>🐟 Win = Fish Snack</span>
            <span>🐱 Tie = Tide Kitten</span>
            <span>🦴 Dog Win = Buster Bone</span>
          </div>
        </div>

        <div className="mt-3">
          <SandMenuOption
            compact
            testId="controls-back-btn"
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

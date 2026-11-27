import React, { useEffect, useState } from 'react';
import { isEditableEventTarget } from '../game/keyboardActions';
import { type Difficulty } from '../game/ticTacToe';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { soundManager } from '../audio/soundEffects';
import { DevClearStateButton } from './DevClearStateButton';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Puppy',
  medium: 'Clever',
  hard: 'Master',
};

const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'medium', 'hard'];

interface SandTitleScreenProps {
  onStart: () => void;
  hasSavedProgress?: boolean;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  timeOfDay?: TimeOfDay;
  isMuted: boolean;
  onToggleMute: () => void;
  twoPlayerMode: boolean;
  onToggleTwoPlayerMode: () => void;
  reducedMotion?: boolean;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
  onOpenControls: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

/**
 * Deadpan, spoiler-free diegetic sand-drawn Title Screen rendered directly
 * over the live 3D Three.js beach shoreline, sand props, and Whiskers' 3D paws.
 */
export const SandTitleScreen: React.FC<SandTitleScreenProps> = ({
  onStart,
  hasSavedProgress = false,
  difficulty,
  onSetDifficulty,
  timeOfDay = 'sunny',
  isMuted,
  onToggleMute,
  twoPlayerMode,
  onToggleTwoPlayerMode,
  reducedMotion = false,
  onPointerMoveNormalized,
  onMenuPawTap,
  onOpenControls,
  onOpenAnimalEditor,
  onOpenDebugDump,
  onClearLocalState,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [tideWipeKey, setTideWipeKey] = useState(0);

  const cycleDifficulty = () => {
    const next =
      DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(difficulty) + 1) % DIFFICULTY_ORDER.length];
    onSetDifficulty(next);
    soundManager.playButtonClick();
    onMenuPawTap?.();
  };

  const handleTriggerStart = () => {
    soundManager.playButtonClick();
    onMenuPawTap?.();
    if (reducedMotion) {
      onStart();
      return;
    }
    setTideWipeKey((k) => k + 1);
    window.setTimeout(() => {
      onStart();
    }, 220);
  };

  const items = [
    {
      id: 'play',
      testId: 'sand-title-play',
      label: hasSavedProgress ? 'Continue' : 'Play',
      action: handleTriggerStart,
    },
    {
      id: 'mode',
      testId: 'title-mode-2p',
      label: `Mode: ${twoPlayerMode ? '2P Local' : '1P vs Buster'}`,
      action: () => {
        soundManager.playButtonClick();
        onMenuPawTap?.();
        onToggleTwoPlayerMode();
      },
    },
    {
      id: 'difficulty',
      testId: 'sand-title-difficulty',
      label: `Difficulty: ${DIFFICULTY_LABELS[difficulty]}`,
      action: cycleDifficulty,
    },
    {
      id: 'controls',
      testId: 'sand-title-controls',
      label: 'Controls',
      action: () => {
        soundManager.playButtonClick();
        onMenuPawTap?.();
        onOpenControls();
      },
    },
    {
      id: 'audio',
      testId: 'sand-title-audio',
      label: `Audio: ${isMuted ? 'Off' : 'On'}`,
      action: () => {
        onMenuPawTap?.();
        onToggleMute();
      },
    },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % items.length);
        onMenuPawTap?.();
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + items.length) % items.length);
        onMenuPawTap?.();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        items[selectedIdx]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const devButtons =
    __ENABLE_DEVTOOLS__ && (onOpenAnimalEditor || onOpenDebugDump || onClearLocalState) ? (
      <div className="flex items-center gap-2">
        {onClearLocalState && (
          <DevClearStateButton
            onClearLocalState={onClearLocalState}
            testId="title-clear-state-btn"
          />
        )}
        {onOpenAnimalEditor && (
          <button
            type="button"
            data-testid="open-animal-editor-btn"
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
            data-testid="title-debug-dump-btn"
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
    <SandMenuShell
      timeOfDay={timeOfDay}
      reducedMotion={reducedMotion}
      tideWipeKey={tideWipeKey}
      onPointerMoveNormalized={onPointerMoveNormalized}
      topRightBadge={devButtons}
    >
      <h1 className="font-sand-title text-4xl sm:text-5xl md:text-6xl sm:whitespace-nowrap font-bold sand-carved-title tracking-wide mb-2">
        CLAWS IN THE SAND
      </h1>
      <p className="font-sand-hand text-base sm:text-lg font-bold sand-carved-item opacity-85 mb-5 sm:mb-7 pointer-events-none">
        Beach Tic-Tac-Toe · Cat vs. Dog
      </p>

      <nav aria-label="Main Menu" className="flex flex-col items-center gap-1.5 sm:gap-2">
        {items.map((item, idx) => (
          <SandMenuOption
            key={item.id}
            testId={item.testId}
            label={item.label}
            selected={selectedIdx === idx}
            onFocusOrHover={() => {
              if (selectedIdx !== idx) {
                setSelectedIdx(idx);
                onMenuPawTap?.();
              }
            }}
            onClick={item.action}
          />
        ))}
      </nav>
    </SandMenuShell>
  );
};

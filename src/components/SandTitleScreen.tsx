import React, { useEffect, useState } from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { soundManager } from '../audio/soundEffects';
import { HowToPlayModal } from './HowToPlayModal';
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
  isMuted: boolean;
  onToggleMute: () => void;
  twoPlayerMode: boolean;
  onToggleTwoPlayerMode: () => void;
  reducedMotion?: boolean;
  onOpenAnimalEditor?: () => void;
}

/**
 * Deadpan, spoiler-free diegetic sand-drawn Title Screen.
 * Looks 100% like a cozy Cat-vs-Dog Beach Tic-Tac-Toe game.
 */
export const SandTitleScreen: React.FC<SandTitleScreenProps> = ({
  onStart,
  hasSavedProgress = false,
  difficulty,
  onSetDifficulty,
  isMuted,
  onToggleMute,
  twoPlayerMode,
  onToggleTwoPlayerMode,
  reducedMotion = false,
  onOpenAnimalEditor,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [tideWipeKey, setTideWipeKey] = useState(0);

  const cycleDifficulty = () => {
    const next =
      DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(difficulty) + 1) % DIFFICULTY_ORDER.length];
    onSetDifficulty(next);
    soundManager.playButtonClick();
  };

  const handleTriggerStart = () => {
    soundManager.playButtonClick();
    if (reducedMotion) {
      onStart();
      return;
    }
    setTideWipeKey((k) => k + 1);
    window.setTimeout(() => {
      onStart();
    }, 220);
  };

  const showEditorButton =
    __ENABLE_DEVTOOLS__ &&
    Boolean(onOpenAnimalEditor) &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('editor') === '1';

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
        setIsControlsOpen(true);
      },
    },
    {
      id: 'audio',
      testId: 'sand-title-audio',
      label: `Audio: ${isMuted ? 'Off' : 'On'}`,
      action: () => {
        onToggleMute();
      },
    },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isControlsOpen) return;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % items.length);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        items[selectedIdx]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <SandMenuShell
      reducedMotion={reducedMotion}
      tideWipeKey={tideWipeKey}
      topRightBadge={
        showEditorButton && onOpenAnimalEditor ? (
          <button
            type="button"
            data-testid="open-animal-editor-btn"
            onClick={onOpenAnimalEditor}
            className="rounded-full bg-amber-950/85 text-amber-100 px-3 py-1 text-xs font-bold shadow cursor-pointer"
          >
            🛠️ 3D Asset Studio
          </button>
        ) : undefined
      }
    >
      <h1 className="font-sand-title text-4xl sm:text-6xl font-bold sand-carved-title tracking-wide mb-2">
        CLAWS IN THE SAND
      </h1>
      <p className="font-sand-hand text-base sm:text-lg text-amber-950/80 mb-5 sm:mb-7">
        Beach Tic-Tac-Toe · Cat vs. Dog
      </p>

      <nav aria-label="Main Menu" className="flex flex-col items-center gap-1.5 sm:gap-2">
        {items.map((item, idx) => (
          <SandMenuOption
            key={item.id}
            testId={item.testId}
            label={item.label}
            selected={selectedIdx === idx}
            onFocusOrHover={() => setSelectedIdx(idx)}
            onClick={item.action}
          />
        ))}
      </nav>

      <HowToPlayModal isOpen={isControlsOpen} onClose={() => setIsControlsOpen(false)} />
    </SandMenuShell>
  );
};

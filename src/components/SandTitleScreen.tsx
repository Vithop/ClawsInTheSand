import React, { useEffect, useState } from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { HowToPlayModal } from './HowToPlayModal';
import { SandCarvedButton, SandMenuShell } from './SandMenuShell';

interface SandTitleScreenProps {
  onStart: () => void;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  totalSouvenirs: number;
  roundsPlayed: number;
  twoPlayerMode: boolean;
  onToggleTwoPlayerMode: () => void;
  reducedMotion?: boolean;
  onOpenAnimalEditor?: () => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Puppy (Easy)',
  medium: 'Clever (Med)',
  hard: 'Master (Hard)',
};

export const SandTitleScreen: React.FC<SandTitleScreenProps> = ({
  onStart,
  difficulty,
  onSetDifficulty,
  isMuted,
  onToggleMute,
  totalSouvenirs,
  roundsPlayed,
  twoPlayerMode,
  onToggleTwoPlayerMode,
  reducedMotion = false,
  onOpenAnimalEditor,
}) => {
  const [activeItem, setActiveItem] = useState<string>('play');
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);

  const showEditorButton =
    Boolean(onOpenAnimalEditor) &&
    (import.meta.env.DEV ||
      (typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('editor') === '1'));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isHowToPlayOpen) return;
      if (e.key === 'Enter' || e.key === ' ') {
        const activeEl = document.activeElement;
        if (activeEl && activeEl.tagName === 'BUTTON') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, isHowToPlayOpen]);

  const cycleDifficulty = () => {
    const next = DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length];
    onSetDifficulty(next);
  };

  const playLabel = roundsPlayed > 0 || totalSouvenirs > 0 ? 'Continue' : 'Play';

  return (
    <>
      <SandMenuShell
        title="CLAWS IN THE SAND"
        subtitle="Beach Tic-Tac-Toe"
        reducedMotion={reducedMotion}
      >
        <p className="sand-carved-muted text-sm sm:text-base max-w-md mb-5 leading-snug">
          Carve X&apos;s in the warm sand against Buster the golden pup. Watch the ocean tide wash
          the board clean and leave tide souvenirs behind.
        </p>

        <nav aria-label="Main menu" className="flex flex-col items-center gap-2 sm:gap-2.5 w-full">
          <SandCarvedButton
            testId="title-play-btn"
            dataStart={true}
            label={playLabel}
            active={activeItem === 'play'}
            onActivate={() => setActiveItem('play')}
            onClick={onStart}
          />

          <SandCarvedButton
            testId="title-mode-btn"
            label={`Mode: ${twoPlayerMode ? '2P Local' : '1P vs Buster'}`}
            active={activeItem === 'mode'}
            onActivate={() => setActiveItem('mode')}
            onClick={onToggleTwoPlayerMode}
            size="md"
          />

          {!twoPlayerMode && (
            <SandCarvedButton
              testId="title-difficulty-btn"
              label={`Buster AI: ${DIFFICULTY_LABELS[difficulty]}`}
              active={activeItem === 'difficulty'}
              onActivate={() => setActiveItem('difficulty')}
              onClick={cycleDifficulty}
              size="md"
            />
          )}

          <SandCarvedButton
            testId="title-howto-btn"
            label="How to Play"
            active={activeItem === 'howto'}
            onActivate={() => setActiveItem('howto')}
            onClick={() => setIsHowToPlayOpen(true)}
            size="md"
          />

          <SandCarvedButton
            testId="title-sound-btn"
            label={`Sound: ${isMuted ? 'Off' : 'On'}`}
            active={activeItem === 'sound'}
            onActivate={() => setActiveItem('sound')}
            onClick={onToggleMute}
            size="md"
          />

          {showEditorButton && onOpenAnimalEditor && (
            <SandCarvedButton
              testId="open-animal-editor-btn"
              label="3D Asset Studio"
              active={activeItem === 'editor'}
              onActivate={() => setActiveItem('editor')}
              onClick={onOpenAnimalEditor}
              size="sm"
              className="mt-1"
            />
          )}
        </nav>

        <p className="sand-carved-muted text-xs sm:text-sm mt-5 opacity-90">
          Press Enter or click Play to scratch your first move
        </p>
      </SandMenuShell>

      <HowToPlayModal isOpen={isHowToPlayOpen} onClose={() => setIsHowToPlayOpen(false)} />
    </>
  );
};

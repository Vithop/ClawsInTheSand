import React, { useState } from 'react';
import { type Difficulty, type Player } from '../game/ticTacToe';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { soundManager } from '../audio/soundEffects';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

const TIME_ORDER: TimeOfDay[] = ['sunny', 'sunset', 'starlight'];
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'medium', 'hard'];
const DIFF_NAMES: Record<Difficulty, string> = {
  easy: 'Puppy',
  medium: 'Clever',
  hard: 'Master',
};
const TIME_NAMES: Record<TimeOfDay, string> = {
  sunny: 'Sunny',
  sunset: 'Sunset',
  starlight: 'Starlight',
};

interface SandSettingsMenuProps {
  timeOfDay: TimeOfDay;
  onSetTimeOfDay: (mode: TimeOfDay) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  firstMover: Player;
  onToggleFirstMover: () => void;
  twoPlayerMode: boolean;
  onToggleTwoPlayerMode: () => void;
  showKeyHints: boolean;
  onToggleKeyHints: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  turboMode: boolean;
  onToggleTurboMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onResetAdventure: () => void;
  onBack: () => void;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
}

/**
 * Diegetic sand-drawn Settings sub-screen.
 */
export const SandSettingsMenu: React.FC<SandSettingsMenuProps> = ({
  timeOfDay,
  onSetTimeOfDay,
  isMuted,
  onToggleMute,
  difficulty,
  onSetDifficulty,
  firstMover,
  onToggleFirstMover,
  twoPlayerMode,
  onToggleTwoPlayerMode,
  showKeyHints,
  onToggleKeyHints,
  reducedMotion,
  onToggleReducedMotion,
  turboMode,
  onToggleTurboMode,
  isFullscreen,
  onToggleFullscreen,
  onResetAdventure,
  onBack,
  onPointerMoveNormalized,
  onMenuPawTap,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const cycleTime = () => {
    const next = TIME_ORDER[(TIME_ORDER.indexOf(timeOfDay) + 1) % TIME_ORDER.length];
    onSetTimeOfDay(next);
  };

  const cycleDifficulty = () => {
    const next =
      DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(difficulty) + 1) % DIFFICULTY_ORDER.length];
    onSetDifficulty(next);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Settings Menu" className="fixed inset-0 z-50">
      <SandMenuShell
        timeOfDay={timeOfDay}
        reducedMotion={reducedMotion}
        onPointerMoveNormalized={onPointerMoveNormalized}
      >
        <h2 className="font-sand-title text-3xl sm:text-4xl font-bold sand-carved-title mb-2">
          SETTINGS
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 items-center justify-items-center max-w-lg w-full">
          <SandMenuOption
            compact
            testId="settings-atmosphere-btn"
            label={`Sky: ${TIME_NAMES[timeOfDay]}`}
            onFocusOrHover={onMenuPawTap}
            onClick={() => {
              soundManager.playButtonClick();
              onMenuPawTap?.();
              cycleTime();
            }}
          />
          <SandMenuOption
            compact
            testId="settings-audio-btn"
            label={`Audio: ${isMuted ? 'Off' : 'On'}`}
            onClick={onToggleMute}
          />
          <SandMenuOption
            compact
            testId="settings-difficulty-btn"
            label={`Buster AI: ${DIFF_NAMES[difficulty]}`}
            onClick={() => {
              soundManager.playButtonClick();
              cycleDifficulty();
            }}
          />
          <SandMenuOption
            compact
            testId="first-mover-toggle"
            label={`First: ${firstMover === 'cat' ? 'Cat' : 'Dog'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleFirstMover();
            }}
          />
          <SandMenuOption
            compact
            testId="two-player-toggle"
            label={`2P Local: ${twoPlayerMode ? 'On' : 'Off'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleTwoPlayerMode();
            }}
          />
          <SandMenuOption
            compact
            testId="settings-hints-btn"
            label={`Grid Hints: ${showKeyHints ? 'On' : 'Off'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleKeyHints();
            }}
          />
          <SandMenuOption
            compact
            testId="reduced-motion-toggle"
            label={`Reduced Motion: ${reducedMotion ? 'On' : 'Off'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleReducedMotion();
            }}
          />
          <SandMenuOption
            compact
            testId="turbo-mode-toggle"
            label={`Turbo Mode: ${turboMode ? 'On' : 'Off'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleTurboMode();
            }}
          />
          <SandMenuOption
            compact
            testId="settings-fullscreen-btn"
            label={`Fullscreen: ${isFullscreen ? 'On' : 'Off'}`}
            onClick={() => {
              soundManager.playButtonClick();
              onToggleFullscreen();
            }}
          />
          <SandMenuOption
            compact
            testId="reset-score-btn"
            label={confirmReset ? 'Confirm Reset?' : 'Reset Adventure'}
            onClick={() => {
              soundManager.playButtonClick();
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              setConfirmReset(false);
              onResetAdventure();
            }}
          />
        </div>

        <div className="mt-2.5">
          <SandMenuOption
            compact
            testId="settings-back-btn"
            label="Back"
            selected
            onClick={() => {
              soundManager.playButtonClick();
              onBack();
            }}
          />
        </div>
      </SandMenuShell>
    </div>
  );
};

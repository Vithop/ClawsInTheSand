import React, { useEffect, useState } from 'react';
import { FEEDBACK_URL } from '../game/worldProgress';
import { soundManager } from '../audio/soundEffects';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

interface SandPauseMenuProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenSouvenirs: () => void;
  onOpenControls: () => void;
  onTogglePhotoMode: () => void;
  photoMode: boolean;
  onReturnTitle: () => void;
  reducedMotion?: boolean;
}

/**
 * Full-screen diegetic sand-drawn Pause Menu opened via ESC or the seashell badge.
 */
export const SandPauseMenu: React.FC<SandPauseMenuProps> = ({
  onResume,
  onOpenSettings,
  onOpenSouvenirs,
  onOpenControls,
  onTogglePhotoMode,
  photoMode,
  onReturnTitle,
  reducedMotion = false,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const items = [
    { id: 'resume', testId: 'pause-resume-btn', label: 'Resume', action: onResume },
    { id: 'settings', testId: 'pause-settings-btn', label: 'Settings', action: onOpenSettings },
    { id: 'souvenirs', testId: 'pause-souvenirs-btn', label: 'Souvenirs', action: onOpenSouvenirs },
    { id: 'controls', testId: 'pause-controls-btn', label: 'Controls', action: onOpenControls },
    {
      id: 'photo',
      testId: 'pause-photo-btn',
      label: photoMode ? 'Photo Mode: On' : 'Photo Mode',
      action: onTogglePhotoMode,
    },
    {
      id: 'feedback',
      testId: 'pause-feedback-btn',
      label: 'Leave Feedback',
      action: () => {
        window.open(FEEDBACK_URL, '_blank', 'noopener,noreferrer');
      },
    },
    { id: 'title', testId: 'home-btn', label: 'Title Screen', action: onReturnTitle },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % items.length);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        soundManager.playButtonClick();
        items[selectedIdx]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Pause Menu" className="fixed inset-0 z-50">
      <SandMenuShell reducedMotion={reducedMotion}>
        <h2 className="font-sand-title text-4xl sm:text-5xl font-bold sand-carved-title mb-4">
          CLAWS IN THE SAND
        </h2>
        <nav aria-label="Pause Menu" className="flex flex-col items-center gap-1 sm:gap-1.5">
          {items.map((item, idx) => (
            <SandMenuOption
              key={item.id}
              testId={item.testId}
              label={item.label}
              selected={selectedIdx === idx}
              onFocusOrHover={() => setSelectedIdx(idx)}
              onClick={() => {
                soundManager.playButtonClick();
                item.action();
              }}
            />
          ))}
        </nav>
      </SandMenuShell>
    </div>
  );
};

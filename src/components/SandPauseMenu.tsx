import React, { useEffect, useState } from 'react';
import { isEditableEventTarget } from '../game/keyboardActions';
import { FEEDBACK_URL } from '../game/worldProgress';
import { type CameraMode } from '../game/scene/beachScene3D';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { soundManager } from '../audio/soundEffects';
import { DevClearStateButton } from './DevClearStateButton';
import { SandMenuOption, SandMenuShell } from './SandMenuShell';

interface SandPauseMenuProps {
  onResume: () => void;
  canExplore?: boolean;
  cameraMode?: CameraMode;
  onToggleExplore?: () => void;
  onOpenSettings: () => void;
  onOpenSouvenirs: () => void;
  onOpenControls: () => void;
  onTogglePhotoMode: () => void;
  photoMode: boolean;
  onReturnTitle: () => void;
  timeOfDay?: TimeOfDay;
  reducedMotion?: boolean;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

/**
 * Full-screen diegetic 3D sand-drawn Pause Menu opened via ESC or the seashell badge.
 */
export const SandPauseMenu: React.FC<SandPauseMenuProps> = ({
  onResume,
  canExplore = false,
  cameraMode = 'board',
  onToggleExplore,
  onOpenSettings,
  onOpenSouvenirs,
  onOpenControls,
  onTogglePhotoMode,
  photoMode,
  onReturnTitle,
  timeOfDay = 'sunny',
  reducedMotion = false,
  onPointerMoveNormalized,
  onMenuPawTap,
  onOpenAnimalEditor,
  onOpenDebugDump,
  onClearLocalState,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const items = [
    { id: 'resume', testId: 'pause-resume-btn', label: 'Resume', action: onResume },
    ...(canExplore && onToggleExplore
      ? [
          {
            id: 'explore',
            testId: 'pause-explore-btn',
            label: cameraMode === 'firstPersonCat' ? 'Return to Board' : 'Stand Up & Explore',
            action: onToggleExplore,
          },
        ]
      : []),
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
      if (isEditableEventTarget(e.target)) return;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % items.length);
        onMenuPawTap?.();
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + items.length) % items.length);
        onMenuPawTap?.();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        soundManager.playButtonClick();
        onMenuPawTap?.();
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
            testId="pause-clear-state-btn"
          />
        )}
        {onOpenAnimalEditor && (
          <button
            type="button"
            data-testid="pause-animal-editor-btn"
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
            data-testid="pause-debug-dump-btn"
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
    <div role="dialog" aria-modal="true" aria-label="Pause Menu" className="fixed inset-0 z-50">
      <SandMenuShell
        timeOfDay={timeOfDay}
        reducedMotion={reducedMotion}
        onPointerMoveNormalized={onPointerMoveNormalized}
        topRightBadge={devButtons}
      >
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
              onFocusOrHover={() => {
                if (selectedIdx !== idx) {
                  setSelectedIdx(idx);
                  onMenuPawTap?.();
                }
              }}
              onClick={() => {
                soundManager.playButtonClick();
                onMenuPawTap?.();
                item.action();
              }}
            />
          ))}
        </nav>
      </SandMenuShell>
    </div>
  );
};

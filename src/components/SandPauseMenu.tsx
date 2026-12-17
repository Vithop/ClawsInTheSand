import { useRef } from 'react';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { SandMenuButton } from './SandMenuShell';

export interface SandPauseMenuProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenSouvenirs: () => void;
  onOpenControls: () => void;
  onReturnTitle: () => void;
  onHoverTap: () => void;
}

export function SandPauseMenu({
  onResume,
  onOpenSettings,
  onOpenSouvenirs,
  onOpenControls,
  onReturnTitle,
  onHoverTap,
}: SandPauseMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="sand-carved-pill flex w-full max-w-md flex-col items-center gap-2 rounded-3xl px-6 py-6"
    >
      <h2 className="font-sand-title sand-carved-title text-3xl font-bold sm:text-4xl">
        CLAWS IN THE SAND
      </h2>
      <p className="font-sand-hand sand-carved-text text-base opacity-90">Beach Break · Paused</p>

      <nav aria-label="Pause actions" className="mt-2 flex flex-col items-center gap-1">
        <SandMenuButton
          label="Resume"
          testId="sand-menu-resume"
          selected
          onClick={onResume}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Settings"
          testId="sand-menu-settings"
          onClick={onOpenSettings}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Souvenirs"
          testId="sand-menu-souvenirs"
          onClick={onOpenSouvenirs}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Controls"
          testId="sand-menu-controls"
          onClick={onOpenControls}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton label="Title Screen" onClick={onReturnTitle} onHoverTap={onHoverTap} />
      </nav>
    </div>
  );
}

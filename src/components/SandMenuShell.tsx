import React, { useEffect } from 'react';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';

interface SandMenuShellProps {
  children: React.ReactNode;
  topRightBadge?: React.ReactNode;
  timeOfDay?: TimeOfDay;
  reducedMotion?: boolean;
  tideWipeKey?: number;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
}

/**
 * Transparent diegetic sand-drawn menu layer floating directly over the live
 * Three.js 3D shoreline, sunlit sand plane, 3D beach props, and Whiskers' 3D paws.
 */
export const SandMenuShell: React.FC<SandMenuShellProps> = ({
  children,
  topRightBadge,
  timeOfDay = 'sunny',
  reducedMotion = false,
  tideWipeKey = 0,
  onPointerMoveNormalized,
}) => {
  useEffect(() => {
    if (!onPointerMoveNormalized) return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      onPointerMoveNormalized(nx, ny);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [onPointerMoveNormalized]);

  return (
    <div
      data-sky={timeOfDay}
      className="fixed inset-0 z-30 min-h-screen w-full overflow-x-hidden overflow-y-auto bg-transparent select-none flex flex-col items-center justify-between"
    >
      {/* Subtle top-right utility/dev bar */}
      <div className="relative z-30 w-full max-w-6xl flex justify-end px-4 pt-3 sm:pt-4 min-h-10">
        {topRightBadge}
      </div>

      {/* Main Carved Sand Content centered cleanly in the sunlit sand clearing */}
      <main className="relative z-20 w-full max-w-xl px-4 pt-6 sm:pt-8 pb-12 sm:pb-16 my-auto flex flex-col items-center text-center">
        {children}
      </main>

      <div className="h-4" aria-hidden="true" />

      {/* Frothy Ocean Tide-Wash Transition */}
      {tideWipeKey > 0 && !reducedMotion && (
        <div
          key={tideWipeKey}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 animate-tide-wipe"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,165,233,0.92) 0%, rgba(45,212,191,0.9) 72%, rgba(255,255,255,0.95) 95%, transparent 100%)',
          }}
        />
      )}
    </div>
  );
};

interface SandMenuOptionProps {
  label: string;
  selected?: boolean;
  compact?: boolean;
  onClick: () => void;
  onFocusOrHover?: () => void;
  testId?: string;
  sublabel?: string;
}

/**
 * Single stick-carved menu item with sketchy 3D-embossed sand oval & glowing orange paw marker.
 */
export const SandMenuOption: React.FC<SandMenuOptionProps> = ({
  label,
  selected = false,
  compact = false,
  onClick,
  onFocusOrHover,
  testId,
  sublabel,
}) => {
  return (
    <button
      type="button"
      data-testid={testId}
      data-selected={selected ? 'true' : 'false'}
      onClick={onClick}
      onMouseEnter={onFocusOrHover}
      onFocus={onFocusOrHover}
      className={`group relative inline-flex items-center justify-center font-sand-hand font-bold sand-carved-item cursor-pointer focus:outline-none ${
        compact
          ? 'px-5 py-0.5 sm:py-1 text-xl sm:text-2xl'
          : 'px-9 py-1.5 sm:py-2 text-3xl sm:text-4xl'
      }`}
    >
      {/* Glowing orange paw marker */}
      <span
        aria-hidden="true"
        className={`absolute transition-opacity duration-150 ${
          compact ? '-left-4 text-sm sm:text-base' : '-left-5 sm:-left-7 text-lg sm:text-xl'
        } ${
          selected
            ? 'opacity-100 drop-shadow-[0_0_10px_rgba(249,115,22,0.9)]'
            : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        🐾
      </span>

      {/* Sketchy beveled sand-carved oval groove */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 64"
        preserveAspectRatio="none"
        className={`pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-150 ${
          selected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-85 group-focus-visible:opacity-100'
        }`}
      >
        <ellipse
          cx="129"
          cy="31"
          rx="124"
          ry="25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeDasharray="10 3 22 4"
          opacity="0.72"
        />
        <ellipse
          cx="131"
          cy="33"
          rx="123"
          ry="24.5"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="1.6"
          opacity="0.6"
        />
      </svg>

      <span className="relative z-10 flex flex-col items-center leading-tight">
        <span>{label}</span>
        {sublabel && (
          <span className="text-xs sm:text-sm font-normal opacity-85 -mt-0.5">{sublabel}</span>
        )}
      </span>
    </button>
  );
};

import { useState, type ReactNode } from 'react';
import { soundEffects } from '../audio/soundEffects';

export interface SandMenuButtonProps {
  label: string;
  onClick: () => void;
  onHoverTap?: () => void;
  testId?: string;
  selected?: boolean;
  subtitle?: string;
}

/**
 * Hand-carved sand menu item matching `sand_drawn_diegetic_1795410336607.jpg`:
 * hovered/focused/selected items render a sketchy hand-drawn dual-ellipse SVG oval groove
 * and a glowing warm orange paw print (`🐾`) to the left.
 */
export function SandMenuButton({
  label,
  onClick,
  onHoverTap,
  testId,
  selected = false,
  subtitle,
}: SandMenuButtonProps) {
  const [hovered, setHovered] = useState(false);
  const isActive = selected || hovered;

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => {
        soundEffects.unlock();
        soundEffects.playUiClick();
        onClick();
      }}
      onMouseEnter={() => {
        setHovered(true);
        onHoverTap?.();
      }}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="group relative flex min-h-11 items-center justify-center px-7 py-1.5 text-center transition-transform duration-150 hover:scale-[1.03] focus-visible:scale-[1.03]"
    >
      {/* Glowing orange paw indicator to the left of active item */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -left-2 text-xl transition-opacity duration-150 ${
          isActive ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ textShadow: '0 0 12px rgba(251, 146, 60, 0.95)' }}
      >
        🐾
      </span>

      {/* Sketchy dual-ellipse SVG carved oval groove */}
      {isActive && (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 64"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <ellipse
            cx="120"
            cy="32"
            rx="112"
            ry="25"
            fill="none"
            stroke="var(--sand-bevel-light)"
            strokeWidth="3.5"
            transform="translate(1.5, 2)"
          />
          <ellipse
            cx="120"
            cy="32"
            rx="112"
            ry="25"
            fill="none"
            stroke="var(--sand-groove-core)"
            strokeWidth="2.8"
          />
          <ellipse
            cx="120"
            cy="33"
            rx="108"
            ry="22"
            fill="none"
            stroke="var(--sand-groove-dark)"
            strokeWidth="1.4"
            strokeDasharray="160 18"
          />
        </svg>
      )}

      <span className="font-sand-title sand-carved-text relative z-10 text-2xl font-bold sm:text-3xl">
        {label}
      </span>
      {subtitle && (
        <span className="font-sand-hand sand-carved-text relative z-10 ml-2 text-base opacity-85">
          {subtitle}
        </span>
      )}
    </button>
  );
}

export interface SandMenuShellProps {
  transitionKey: string;
  reducedMotion: boolean;
  children: ReactNode;
}

/**
 * Diegetic Sand Menu Shell wrapping menu screens over the live 3D SandMenuStage3D shoreline:
 * - Frothy 0.56s turquoise ocean tide-wipe on screen transitions (skipped under Reduced Motion)
 * - Subtle pointer parallax
 */
export function SandMenuShell({ transitionKey, reducedMotion, children }: SandMenuShellProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center overflow-y-auto px-4 py-8">
      <div className="pointer-events-auto relative flex w-full max-w-xl flex-col items-center text-center">
        {children}
      </div>

      {/* Frothy 0.56s turquoise tide-wipe overlay re-triggered declaratively on screen change */}
      {!reducedMotion && (
        <div
          key={transitionKey}
          aria-hidden="true"
          className="animate-tide-wipe pointer-events-none fixed inset-0 z-40"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,165,233,0.88) 0%, rgba(34,211,238,0.82) 70%, rgba(255,255,255,0.96) 94%, rgba(255,255,255,0) 100%)',
          }}
        />
      )}
    </div>
  );
}

import React from 'react';
import { soundManager } from '../audio/soundEffects';

export interface SandCarvedButtonProps {
  label: string;
  sublabel?: string;
  active?: boolean;
  onActivate?: () => void;
  onClick: () => void;
  testId?: string;
  dataStart?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'lg' | 'md' | 'sm';
  className?: string;
}

export const SandCarvedButton: React.FC<SandCarvedButtonProps> = ({
  label,
  sublabel,
  active = false,
  onActivate,
  onClick,
  testId,
  dataStart,
  ariaLabel,
  disabled = false,
  size = 'lg',
  className = '',
}) => {
  const sizeClass =
    size === 'lg'
      ? 'px-7 py-2 sm:px-9 sm:py-2.5 text-xl sm:text-2xl'
      : size === 'md'
        ? 'px-5 py-1.5 sm:px-7 sm:py-2 text-lg sm:text-xl'
        : 'px-4 py-1 text-base sm:text-lg';

  return (
    <button
      type="button"
      data-testid={testId}
      data-start={dataStart ? 'true' : undefined}
      aria-label={ariaLabel}
      disabled={disabled}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      onClick={() => {
        if (disabled) return;
        soundManager.playPawScrape(true);
        onClick();
      }}
      className={`group relative inline-flex items-center justify-center gap-2.5 rounded-full transition-transform duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:ring-4 focus-visible:ring-amber-900/60 focus-visible:outline-none ${sizeClass} ${
        active ? 'scale-[1.03]' : 'hover:scale-[1.02]'
      } ${className}`}
    >
      {/* Hand-sketched carved sand oval around the active option */}
      {active && (
        <svg
          aria-hidden="true"
          viewBox="0 0 280 76"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -inset-x-3 -inset-y-1.5 w-[calc(100%+24px)] h-[calc(100%+12px)]"
        >
          <ellipse
            cx="140"
            cy="39"
            rx="132"
            ry="32"
            fill="rgba(140, 90, 30, 0.08)"
            stroke="rgba(255, 250, 224, 0.85)"
            strokeWidth="4.5"
            strokeDasharray="12 5 44 6 68 4"
            strokeLinecap="round"
          />
          <ellipse
            cx="138.5"
            cy="37.5"
            rx="132"
            ry="32"
            fill="none"
            stroke="#784212"
            strokeWidth="3.2"
            strokeDasharray="48 6 18 5 72 6"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Glowing orange paw print indicator on active option */}
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center transition-opacity duration-150 ${
          active ? 'opacity-100 animate-paw-glow' : 'opacity-0 w-0 overflow-hidden'
        }`}
      >
        <svg viewBox="0 0 32 32" className="w-6 h-6 shrink-0">
          <ellipse cx="16" cy="21" rx="7" ry="5.5" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" />
          <ellipse cx="7.5" cy="13" rx="2.6" ry="3.4" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
          <ellipse cx="13" cy="9.5" rx="2.5" ry="3.5" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
          <ellipse cx="19" cy="9.5" rx="2.5" ry="3.5" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
          <ellipse cx="24.5" cy="13" rx="2.6" ry="3.4" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
        </svg>
      </span>

      <span
        className={`relative z-10 font-bold tracking-wide ${
          active ? 'sand-carved-item sand-carved-item-active' : 'sand-carved-item'
        }`}
      >
        {label}
      </span>

      {sublabel && (
        <span className="relative z-10 text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-full bg-amber-950/15 text-amber-950 border border-amber-900/25">
          {sublabel}
        </span>
      )}
    </button>
  );
};

interface SandMenuShellProps {
  title: string;
  subtitle?: string;
  reducedMotion?: boolean;
  isWashing?: boolean;
  topRightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const SandMenuShell: React.FC<SandMenuShellProps> = ({
  title,
  subtitle,
  reducedMotion = false,
  isWashing = false,
  topRightSlot,
  children,
}) => {
  return (
    <div className="relative min-h-screen w-full sand-surface overflow-x-hidden overflow-y-auto select-none flex flex-col justify-between">
      {/* Subtle coarse sand grain overlay */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 sand-grain-overlay opacity-75" />

      {/* Top ~18% Animated Turquoise Surf & Seafoam SVG Lapping the Sand */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 h-[17vh] min-h-[82px] max-h-[155px] overflow-hidden z-0"
      >
        <svg
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          className={`w-[106%] -ml-[3%] h-full ${reducedMotion ? '' : 'animate-shore-lap'}`}
        >
          <defs>
            <linearGradient id="sandShellSurfGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#06b6d4" />
              <stop offset="88%" stopColor="#67e8f9" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#a5f3fc" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Wet sand shadow rim */}
          <path
            d="M0,0 L1440,0 L1440,148 Q1260,185 1080,154 T720,162 T360,152 T0,164 Z"
            fill="rgba(146, 94, 34, 0.24)"
          />
          {/* Turquoise surf */}
          <path
            d="M0,0 L1440,0 L1440,124 Q1240,164 1040,132 T680,138 T320,126 T0,142 Z"
            fill="url(#sandShellSurfGrad)"
          />
          {/* Frothy white seafoam crest */}
          <path
            d="M0,136 Q160,118 320,134 T680,136 T1040,130 T1440,126"
            fill="none"
            stroke="rgba(255, 255, 255, 0.88)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M24,148 Q190,132 340,146 T700,147 T1060,141 T1410,138"
            fill="none"
            stroke="rgba(240, 253, 255, 0.55)"
            strokeWidth="4"
            strokeDasharray="18 14 42 12"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Left Decorative Starfish & Spiral Shells */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-3 sm:left-8 top-1/3 z-0 opacity-90 hidden sm:flex flex-col gap-8"
      >
        {/* Starfish */}
        <svg viewBox="0 0 80 80" className="w-14 h-14 drop-shadow">
          <polygon
            points="40,6 49,28 73,30 54,45 60,69 40,56 20,69 26,45 7,30 31,28"
            fill="#f472b6"
            stroke="#be185d"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="40" r="4" fill="#fbcfe8" />
        </svg>
        {/* Spiral conch shell */}
        <svg viewBox="0 0 80 80" className="w-12 h-12 ml-4 drop-shadow -rotate-12">
          <ellipse cx="38" cy="42" rx="24" ry="17" fill="#fde68a" stroke="#92400e" strokeWidth="2.4" />
          <path d="M22,42 Q38,26 54,42 Q38,54 26,44" fill="none" stroke="#b45309" strokeWidth="2.2" />
          <polygon points="56,34 74,42 56,50" fill="#fed7aa" stroke="#92400e" strokeWidth="2" />
        </svg>
      </div>

      {/* Right Decorative Shell & Driftwood Writing Stick */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-3 sm:right-8 top-[30%] z-0 opacity-90 hidden sm:flex flex-col items-end gap-6"
      >
        {/* Scallop shell */}
        <svg viewBox="0 0 80 80" className="w-13 h-13 drop-shadow rotate-12">
          <path
            d="M12,48 Q40,10 68,48 L52,64 L28,64 Z"
            fill="#fecdd3"
            stroke="#9f1239"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line x1="40" y1="62" x2="26" y2="30" stroke="#e11d48" strokeWidth="1.8" />
          <line x1="40" y1="62" x2="40" y2="24" stroke="#e11d48" strokeWidth="1.8" />
          <line x1="40" y1="62" x2="54" y2="30" stroke="#e11d48" strokeWidth="1.8" />
        </svg>
        {/* Driftwood writing stick */}
        <svg viewBox="0 0 120 120" className="w-20 h-20 drop-shadow rotate-12">
          <path
            d="M18,104 Q48,68 96,16"
            stroke="#78350f"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M20,102 Q50,66 96,16"
            stroke="#a16207"
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M48,66 L64,46" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </svg>
      </div>

      {/* Whiskers' Orange Paws Peeking at Bottom Edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 inset-x-0 flex justify-center gap-16 sm:gap-32 z-0 opacity-95"
      >
        {[0, 1].map((side) => (
          <svg key={side} viewBox="0 0 90 54" className="w-16 sm:w-20 h-10 sm:h-12 drop-shadow-md">
            <ellipse cx="45" cy="44" rx="28" ry="20" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.5" />
            <ellipse cx="45" cy="46" rx="18" ry="11" fill="#fffbeb" />
            <circle cx="25" cy="24" r="7" fill="#fffbeb" stroke="#7c2d12" strokeWidth="2" />
            <circle cx="38" cy="18" r="7" fill="#fffbeb" stroke="#7c2d12" strokeWidth="2" />
            <circle cx="52" cy="18" r="7" fill="#fffbeb" stroke="#7c2d12" strokeWidth="2" />
            <circle cx="65" cy="24" r="7" fill="#fffbeb" stroke="#7c2d12" strokeWidth="2" />
          </svg>
        ))}
      </div>

      {/* Top Bar Slot (optional Sound / Utility pills cleanly below surf edge) */}
      {topRightSlot && (
        <div className="relative z-20 w-full max-w-4xl mx-auto px-4 pt-4 flex justify-end">
          {topRightSlot}
        </div>
      )}

      {/* Main Centered Stick-Carved Content */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-4 pt-16 sm:pt-20 pb-14 flex-1 flex flex-col items-center justify-center text-center">
        <header className="w-full max-w-4xl mb-4 sm:mb-6">
          <h1
            className="sand-carved-title font-black tracking-wider leading-tight sm:whitespace-nowrap"
            style={{ fontSize: 'clamp(1.75rem, 4.7vw, 3.45rem)' }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="sand-carved-muted text-base sm:text-xl font-bold mt-1 tracking-wide">
              {subtitle}
            </p>
          )}
        </header>

        <div className="w-full max-w-xl flex flex-col items-center">{children}</div>
      </main>

      {/* Frothy Turquoise Ocean Tide-Wash Transition Overlay */}
      {isWashing && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 animate-tide-wipe bg-gradient-to-b from-cyan-500/95 via-sky-300/95 to-white/95 flex items-end justify-center pb-8"
        >
          <div className="w-full h-12 bg-white/85 rounded-t-full blur-xs" />
        </div>
      )}
    </div>
  );
};

import React from 'react';

interface SandMenuShellProps {
  children: React.ReactNode;
  topRightBadge?: React.ReactNode;
  reducedMotion?: boolean;
  tideWipeKey?: number;
}

/**
 * Full-screen diegetic sunlit sand canvas matching the stick-in-sand menu aesthetic:
 * animated turquoise shoreline waves along the top, sculpted starfish/shells/driftwood
 * framing the edges, and Whiskers' orange paws resting at the bottom.
 */
export const SandMenuShell: React.FC<SandMenuShellProps> = ({
  children,
  topRightBadge,
  reducedMotion = false,
  tideWipeKey = 0,
}) => {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden overflow-y-auto sand-backdrop select-none flex flex-col items-center justify-between">
      {/* Subtle procedural sand grain overlay */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full opacity-[0.14] mix-blend-multiply"
      >
        <filter id="sand-grain-noise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#sand-grain-noise)" />
      </svg>

      {/* Top Turquoise Shoreline Foam Wave */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 right-0 h-20 sm:h-28 z-10 overflow-hidden ${
          reducedMotion ? '' : 'animate-shoreline'
        }`}
      >
        <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="w-[106%] -ml-[3%] h-full">
          <defs>
            <linearGradient id="sand-surf-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14b8d4" />
              <stop offset="68%" stopColor="#5eead4" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#99f6e4" stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,86 C1260,122 1080,54 880,96 C690,136 520,62 340,98 C190,126 70,74 0,92 Z"
            fill="url(#sand-surf-grad)"
          />
          <path
            d="M0,92 C70,74 190,126 340,98 C520,62 690,136 880,96 C1080,54 1260,122 1440,86"
            fill="none"
            stroke="#ffffff"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M0,74 C120,56 260,104 420,80 C610,50 780,108 980,76 C1160,48 1310,94 1440,68"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
      </div>

      {/* Optional top-right utility badge (e.g. dev studio / audio) */}
      {topRightBadge && (
        <div className="relative z-30 w-full max-w-5xl flex justify-end px-4 pt-4 sm:pt-6">
          {topRightBadge}
        </div>
      )}

      {/* Main Carved Sand Content */}
      <main className="relative z-20 w-full max-w-2xl px-4 pt-16 sm:pt-20 pb-20 sm:pb-24 my-auto flex flex-col items-center text-center">
        {children}
      </main>

      {/* Decorative Beach Props: Starfish, Shells & Driftwood */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none fixed left-3 bottom-16 sm:left-10 sm:bottom-24 w-12 h-12 sm:w-16 sm:h-16 opacity-85 drop-shadow-md z-10"
      >
        <path
          d="M60,10 L73,42 L108,45 L81,68 L89,102 L60,84 L31,102 L39,68 L12,45 L47,42 Z"
          fill="#d97736"
          stroke="#9a4b1a"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="60" cy="58" r="4" fill="#f59e0b" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 160 60"
        className="pointer-events-none fixed right-3 bottom-14 sm:right-12 sm:bottom-20 w-20 sm:w-28 h-auto opacity-85 drop-shadow-md z-10 -rotate-12"
      >
        <path
          d="M12,34 Q48,18 96,26 Q132,32 150,20 Q154,32 142,40 Q94,48 48,44 Q18,44 12,34 Z"
          fill="#8c6239"
          stroke="#5c3c1e"
          strokeWidth="2.5"
        />
        <path d="M36,30 Q68,26 106,33" stroke="#b08456" strokeWidth="2" fill="none" />
      </svg>

      {/* Whiskers' Bottom Orange Paws */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 right-0 flex justify-between px-10 sm:px-32 md:px-56 z-20"
      >
        {[0, 1].map((idx) => (
          <svg
            key={idx}
            viewBox="0 0 120 84"
            className="w-20 sm:w-28 h-auto drop-shadow-[0_-4px_8px_rgba(92,52,18,0.28)]"
          >
            <path
              d="M20,84 C16,52 24,26 42,20 C48,10 60,10 66,20 C78,12 90,18 92,32 C106,38 106,62 98,84 Z"
              fill="#f59e0b"
              stroke="#b45309"
              strokeWidth="3"
            />
            <ellipse cx="44" cy="28" rx="6" ry="9" fill="#fbbf24" />
            <ellipse cx="62" cy="24" rx="6.5" ry="10" fill="#fbbf24" />
            <ellipse cx="80" cy="30" rx="6" ry="8.5" fill="#fbbf24" />
          </svg>
        ))}
      </div>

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
  onClick: () => void;
  onFocusOrHover?: () => void;
  testId?: string;
  sublabel?: string;
}

/**
 * Single stick-carved menu item with sketchy sand oval & glowing orange paw marker when active.
 */
export const SandMenuOption: React.FC<SandMenuOptionProps> = ({
  label,
  selected = false,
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
      className="group relative inline-flex items-center justify-center px-7 py-1.5 sm:py-2 font-sand-hand text-2xl sm:text-3xl font-bold sand-carved-item cursor-pointer focus:outline-none"
    >
      {/* Glowing orange paw marker */}
      <span
        aria-hidden="true"
        className={`absolute -left-5 sm:-left-7 text-lg sm:text-xl transition-opacity duration-150 ${
          selected
            ? 'opacity-100 drop-shadow-[0_0_8px_rgba(249,115,22,0.85)]'
            : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        🐾
      </span>

      {/* Sketchy sand-carved oval */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 64"
        preserveAspectRatio="none"
        className={`pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-150 ${
          selected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-80 group-focus-visible:opacity-100'
        }`}
      >
        <ellipse
          cx="130"
          cy="32"
          rx="124"
          ry="26"
          fill="none"
          stroke="#6b4018"
          strokeWidth="3"
          strokeDasharray="6 3"
          opacity="0.8"
        />
        <ellipse
          cx="131"
          cy="33.5"
          rx="122"
          ry="24.5"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="1.5"
          opacity="0.65"
        />
      </svg>

      <span className="relative z-10 flex flex-col items-center leading-tight">
        <span>{label}</span>
        {sublabel && (
          <span className="text-xs sm:text-sm font-normal opacity-80 -mt-0.5">{sublabel}</span>
        )}
      </span>
    </button>
  );
};

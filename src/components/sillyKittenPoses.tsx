import type { KittenId } from '../game/worldProgress';

interface PoseProps {
  className?: string;
}

/**
 * Five distinct animated SVG silly lounging kitten poses for LoungingKittensCorner:
 * 0: Dune Napper (curled snoozing with Zzz)
 * 1: Turret Climber (peeking playfully over sand rim)
 * 2: Pier Pouncer (big kitty stretch)
 * 3: Wave Watcher (cool coastal shades)
 * 4: Pool Paddler (batting floating bubbles)
 */
export function SillyKittenPoseSvg({
  kittenId,
  className = 'h-9 w-9',
}: { kittenId: KittenId } & PoseProps) {
  switch (kittenId) {
    case 'kitten_dunes':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="33" rx="16" ry="9" fill="#f6c27a" stroke="#5f3612" strokeWidth="2" />
          <circle cx="16" cy="27" r="8" fill="#f6c27a" stroke="#5f3612" strokeWidth="2" />
          <polygon points="10,21 12,13 17,19" fill="#f6c27a" stroke="#5f3612" strokeWidth="1.8" />
          <polygon points="18,19 22,13 24,21" fill="#f6c27a" stroke="#5f3612" strokeWidth="1.8" />
          <path
            d="M12 27 Q14 29 16 27 M17 27 Q19 29 21 27"
            stroke="#3e1e08"
            strokeWidth="1.8"
            fill="none"
          />
          <path
            d="M35 30 Q43 24 39 18"
            stroke="#f6c27a"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <text x="29" y="16" fontSize="9" fontWeight="bold" fill="#5f3612">
            zZ
          </text>
        </svg>
      );
    case 'kitten_castle':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect
            x="6"
            y="32"
            width="36"
            height="10"
            rx="4"
            fill="#e6c283"
            stroke="#5f3612"
            strokeWidth="2"
          />
          <circle cx="24" cy="24" r="10" fill="#fb923c" stroke="#5f3612" strokeWidth="2" />
          <polygon points="14,18 15,8 22,15" fill="#fb923c" stroke="#5f3612" strokeWidth="1.8" />
          <polygon points="26,15 33,8 34,18" fill="#fb923c" stroke="#5f3612" strokeWidth="1.8" />
          <circle cx="20" cy="23" r="2.2" fill="#1e293b" />
          <circle cx="28" cy="23" r="2.2" fill="#1e293b" />
          <circle cx="15" cy="32" r="4" fill="#fff7ed" stroke="#5f3612" strokeWidth="1.6" />
          <circle cx="33" cy="32" r="4" fill="#fff7ed" stroke="#5f3612" strokeWidth="1.6" />
        </svg>
      );
    case 'kitten_pier':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M12 34 Q24 22 36 30"
            stroke="#fde68a"
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="34" cy="26" r="8" fill="#fde68a" stroke="#5f3612" strokeWidth="2" />
          <polygon points="29,19 31,11 35,18" fill="#fde68a" stroke="#5f3612" strokeWidth="1.8" />
          <polygon points="36,18 41,12 41,20" fill="#fde68a" stroke="#5f3612" strokeWidth="1.8" />
          <circle cx="32" cy="25" r="1.8" fill="#1e293b" />
          <circle cx="37" cy="25" r="1.8" fill="#1e293b" />
          <path
            d="M12 30 Q6 20 12 13"
            stroke="#d97706"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case 'kitten_surf':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="34" rx="15" ry="8" fill="#fed7aa" stroke="#5f3612" strokeWidth="2" />
          <circle cx="24" cy="22" r="9.5" fill="#fed7aa" stroke="#5f3612" strokeWidth="2" />
          <polygon points="15,17 16,8 22,14" fill="#fed7aa" stroke="#5f3612" strokeWidth="1.8" />
          <polygon points="26,14 32,8 33,17" fill="#fed7aa" stroke="#5f3612" strokeWidth="1.8" />
          <rect x="15" y="19" width="8" height="5" rx="2" fill="#0f172a" />
          <rect x="25" y="19" width="8" height="5" rx="2" fill="#0f172a" />
          <line x1="23" y1="21" x2="25" y2="21" stroke="#0f172a" strokeWidth="2" />
        </svg>
      );
    case 'kitten_tidepool':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="22" cy="28" r="10" fill="#fca5a5" stroke="#5f3612" strokeWidth="2" />
          <polygon points="13,22 14,13 20,19" fill="#fca5a5" stroke="#5f3612" strokeWidth="1.8" />
          <polygon points="24,19 30,13 31,22" fill="#fca5a5" stroke="#5f3612" strokeWidth="1.8" />
          <circle cx="19" cy="27" r="2" fill="#1e293b" />
          <circle cx="26" cy="27" r="2" fill="#1e293b" />
          <circle
            cx="38"
            cy="18"
            r="4"
            fill="#67e8f9"
            fillOpacity="0.7"
            stroke="#0284c7"
            strokeWidth="1.4"
          />
          <circle cx="34" cy="11" r="2.5" fill="#bae6fd" fillOpacity="0.8" />
        </svg>
      );
  }
}

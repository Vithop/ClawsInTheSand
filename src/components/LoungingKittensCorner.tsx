import React from 'react';
import { ALL_KITTENS } from '../game/worldProgress';

interface LoungingKittensCornerProps {
  count: number;
  reducedMotion?: boolean;
}

const LOUNGE_POSES: ReadonlyArray<{
  pose: 'curl' | 'loaf' | 'stretch';
  fur: string;
  ear: string;
  stripe: string;
}> = [
  { pose: 'curl', fur: '#fde047', ear: '#fb923c', stripe: '#f59e0b' },
  { pose: 'loaf', fur: '#fef08a', ear: '#f97316', stripe: '#eab308' },
  { pose: 'stretch', fur: '#fcd34d', ear: '#fb923c', stripe: '#d97706' },
  { pose: 'curl', fur: '#fde68a', ear: '#f97316', stripe: '#f59e0b' },
  { pose: 'loaf', fur: '#fef08a', ear: '#fb923c', stripe: '#d97706' },
];

const LoungingKittenSvg: React.FC<{
  pose: 'curl' | 'loaf' | 'stretch';
  fur: string;
  ear: string;
  stripe: string;
}> = ({ pose, fur, ear, stripe }) => {
  if (pose === 'curl') {
    return (
      <svg viewBox="0 0 42 30" className="w-9 h-6.5 overflow-visible" aria-hidden="true">
        {/* Soft sand shadow */}
        <ellipse cx="21" cy="26" rx="15" ry="3.2" fill="rgba(120,53,15,0.18)" />
        {/* Curled sleeping kitten body */}
        <ellipse cx="22" cy="19" rx="12" ry="7.5" fill={fur} stroke="#92400e" strokeWidth="1.2" />
        {/* Cozy tabby stripes */}
        <path
          d="M20 12.2 Q22 15 20.5 17"
          stroke={stripe}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M25 12.6 Q26.5 15.2 25 17.4"
          stroke={stripe}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        {/* Wrapped tail with cream tip */}
        <path
          d="M32 19 Q37 22 30 25 Q23 26.5 17 24.5"
          stroke={fur}
          strokeWidth="3.6"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="17" cy="24.5" r="1.9" fill="#fffbeb" />
        {/* Resting head */}
        <circle cx="13" cy="17.5" r="6.4" fill={fur} stroke="#92400e" strokeWidth="1.2" />
        <polygon points="8.2,13.2 7.4,7.8 12.2,11.4" fill={ear} stroke="#92400e" strokeWidth="1" />
        <polygon
          points="14.2,11.2 17.6,7.8 18.2,13.4"
          fill={ear}
          stroke="#92400e"
          strokeWidth="1"
        />
        {/* Happy closed napping eyes & tiny pink nose */}
        <path
          d="M9.6 17.6 Q11 16.4 12.3 17.6"
          stroke="#78350f"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M13.8 17.6 Q15.2 16.4 16.4 17.6"
          stroke="#78350f"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="13" cy="19.6" r="1.1" fill="#fb7185" />
      </svg>
    );
  }

  if (pose === 'stretch') {
    return (
      <svg viewBox="0 0 46 30" className="w-10 h-6.5 overflow-visible" aria-hidden="true">
        <ellipse cx="23" cy="26" rx="17" ry="3" fill="rgba(120,53,15,0.18)" />
        {/* Relaxed lounging stretch body */}
        <ellipse cx="24" cy="20" rx="13.5" ry="6.2" fill={fur} stroke="#92400e" strokeWidth="1.2" />
        {/* Extended front paws */}
        <ellipse
          cx="8.5"
          cy="23.5"
          rx="4.2"
          ry="2.2"
          fill="#fffbeb"
          stroke="#92400e"
          strokeWidth="1"
        />
        <ellipse
          cx="13.5"
          cy="24.5"
          rx="3.8"
          ry="2"
          fill="#fffbeb"
          stroke="#92400e"
          strokeWidth="1"
        />
        {/* Curved lazy tail */}
        <path
          d="M36 18.5 Q42 13 38.5 9.5"
          stroke={fur}
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="38.5" cy="9.5" r="1.7" fill="#fffbeb" />
        {/* Stripes */}
        <path d="M23 14.3 L24.5 18.2" stroke={stripe} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M28 14.6 L29.2 18.4" stroke={stripe} strokeWidth="1.5" strokeLinecap="round" />
        {/* Head propped up calmly */}
        <circle cx="13.5" cy="15.5" r="6" fill={fur} stroke="#92400e" strokeWidth="1.2" />
        <polygon points="8.8,11.6 8.5,6.4 13,9.8" fill={ear} stroke="#92400e" strokeWidth="1" />
        <polygon points="14.5,9.6 18.2,6.4 18.5,11.8" fill={ear} stroke="#92400e" strokeWidth="1" />
        <circle cx="11.4" cy="15.4" r="1.15" fill="#451a03" />
        <circle cx="15.4" cy="15.4" r="1.15" fill="#451a03" />
        <circle cx="13.4" cy="17.3" r="1" fill="#fb7185" />
      </svg>
    );
  }

  // 'loaf' pose
  return (
    <svg viewBox="0 0 42 30" className="w-9 h-6.5 overflow-visible" aria-hidden="true">
      <ellipse cx="21" cy="26" rx="14" ry="3.2" fill="rgba(120,53,15,0.18)" />
      {/* Loafed body */}
      <rect
        x="11"
        y="13"
        width="22"
        height="12.5"
        rx="6.2"
        fill={fur}
        stroke="#92400e"
        strokeWidth="1.2"
      />
      <path d="M21 13.6 L21 17.5" stroke={stripe} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M26 13.6 L26 17.5" stroke={stripe} strokeWidth="1.5" strokeLinecap="round" />
      {/* Tail tucked gently up */}
      <path
        d="M32.5 21 Q38 19 36.5 13.5"
        stroke={fur}
        strokeWidth="3.2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="36.5" cy="13.5" r="1.7" fill="#fffbeb" />
      {/* Cozy tucked paws */}
      <ellipse
        cx="14.5"
        cy="24.5"
        rx="3"
        ry="1.8"
        fill="#fffbeb"
        stroke="#92400e"
        strokeWidth="0.9"
      />
      <ellipse
        cx="20.5"
        cy="24.5"
        rx="3"
        ry="1.8"
        fill="#fffbeb"
        stroke="#92400e"
        strokeWidth="0.9"
      />
      {/* Round kitten head */}
      <circle cx="14" cy="14" r="6.2" fill={fur} stroke="#92400e" strokeWidth="1.2" />
      <polygon points="9.2,10.2 8.6,4.8 13.2,8.4" fill={ear} stroke="#92400e" strokeWidth="1" />
      <polygon points="15,8.4 18.8,4.8 19.2,10.4" fill={ear} stroke="#92400e" strokeWidth="1" />
      <circle cx="11.8" cy="13.8" r="1.15" fill="#451a03" />
      <circle cx="16" cy="13.8" r="1.15" fill="#451a03" />
      <path
        d="M13 16.2 Q14 17.1 15 16.2"
        stroke="#92400e"
        strokeWidth="1"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Cozy corner indicator showing rescued beach kittens lounging on a tiny sand cushion
 * in First-Person Cat mode, replacing obstructive 3D camera-mounted piggyback meshes.
 */
export const LoungingKittensCorner: React.FC<LoungingKittensCornerProps> = ({
  count,
  reducedMotion = false,
}) => {
  const clamped = Math.max(0, Math.min(ALL_KITTENS.length, count));
  if (clamped === 0) return null;

  return (
    <div
      data-testid="lounging-kittens-corner"
      aria-label={`Rescued kittens lounging: ${clamped} of ${ALL_KITTENS.length}`}
      title={`${clamped}/${ALL_KITTENS.length} rescued kittens lounging nearby`}
      className="pointer-events-none flex items-center gap-2 rounded-2xl bg-amber-50/92 backdrop-blur-xs border border-amber-400/75 px-3 py-1.5 shadow-md text-amber-950"
    >
      <div className="flex items-end -space-x-2">
        {Array.from({ length: clamped }).map((_, idx) => {
          const spec = LOUNGE_POSES[idx % LOUNGE_POSES.length];
          return (
            <span
              key={idx}
              className={reducedMotion ? 'inline-block' : 'inline-block animate-pulse'}
              style={
                reducedMotion
                  ? undefined
                  : {
                      animationDuration: `${3.2 + (idx % 3) * 0.6}s`,
                      animationDelay: `${idx * 0.25}s`,
                    }
              }
            >
              <LoungingKittenSvg
                pose={spec.pose}
                fur={spec.fur}
                ear={spec.ear}
                stripe={spec.stripe}
              />
            </span>
          );
        })}
      </div>
      <div className="flex flex-col leading-tight pl-0.5">
        <span className="text-[11px] font-extrabold text-amber-950">
          {clamped}/{ALL_KITTENS.length} Kittens
        </span>
        <span className="text-[10px] font-semibold text-amber-800/85">Lounging</span>
      </div>
    </div>
  );
};

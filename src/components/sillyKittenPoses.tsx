import React from 'react';

export type SillyKittenPose =
  'big-stretch' | 'belly-sleep' | 'reaching' | 'cleaning' | 'shrimp-roll';

export interface KittenPoseSpec {
  pose: SillyKittenPose;
  caption: string;
  fur: string;
  ear: string;
  stripe: string;
  belly: string;
  animName: string;
  durationSec: number;
}

export const SILLY_KITTEN_POSES: ReadonlyArray<KittenPoseSpec> = [
  {
    pose: 'big-stretch',
    caption: 'Biiig stretch',
    fur: '#fde047',
    ear: '#fb923c',
    stripe: '#d97706',
    belly: '#fffbeb',
    animName: 'kittenStretchBob',
    durationSec: 2.9,
  },
  {
    pose: 'belly-sleep',
    caption: 'Belly-up snooze',
    fur: '#fef08a',
    ear: '#f97316',
    stripe: '#eab308',
    belly: '#ffffff',
    animName: 'kittenSleepBreathe',
    durationSec: 3.4,
  },
  {
    pose: 'reaching',
    caption: 'Grabby paws',
    fur: '#fcd34d',
    ear: '#fb923c',
    stripe: '#c2410c',
    belly: '#fffbeb',
    animName: 'kittenReachBat',
    durationSec: 1.85,
  },
  {
    pose: 'cleaning',
    caption: 'Leg-up grooming',
    fur: '#fdba74',
    ear: '#ea580c',
    stripe: '#9a3412',
    belly: '#fff7ed',
    animName: 'kittenCleanRock',
    durationSec: 2.1,
  },
  {
    pose: 'shrimp-roll',
    caption: 'Chaotic shrimp curl',
    fur: '#fde68a',
    ear: '#f97316',
    stripe: '#d97706',
    belly: '#fffbeb',
    animName: 'kittenShrimpWiggle',
    durationSec: 2.5,
  },
];

const STROKE = '#92400e';
const EYE = '#451a03';
const CLOSED = '#78350f';
const PINK = '#fb7185';
const SHADOW = 'rgba(120,53,15,0.16)';

const BigStretchSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => (
  <svg viewBox="0 0 48 36" className="w-10 h-8 overflow-visible" aria-hidden="true">
    <ellipse cx="24" cy="32.5" rx="18" ry="2.8" fill={SHADOW} />
    <path
      d="M36 16 Q42 8 38 4 Q35 2 34 5.5"
      stroke={spec.fur}
      strokeWidth="3.5"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="34" cy="5.5" r="1.6" fill={spec.belly} />
    <path
      d="M14 27 Q23 26 28 16 Q33 10 38 17 L37 30 L31 30 L31 23 Q23 28 14 29 Z"
      fill={spec.fur}
      stroke={STROKE}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path d="M27 16 L29.5 19.5" stroke={spec.stripe} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M31.5 13 L33.5 16.5" stroke={spec.stripe} strokeWidth="1.5" strokeLinecap="round" />
    <ellipse
      cx="6.5"
      cy="30.2"
      rx="5.2"
      ry="2.1"
      fill={spec.belly}
      stroke={STROKE}
      strokeWidth="1"
    />
    <circle cx="3.2" cy="29.8" r="0.85" fill={PINK} />
    <circle cx="5.1" cy="29.1" r="0.85" fill={PINK} />
    <circle cx="15" cy="25" r="6" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <polygon points="10.4,21.2 9.6,16.2 14,19.4" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <polygon points="15.8,19.4 19.6,16.2 20,21.2" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <path d="M11.6 24.4 L13.4 25.3 L11.6 26.2" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <path d="M18.2 24.4 L16.4 25.3 L18.2 26.2" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <ellipse cx="14.9" cy="27.3" rx="1.2" ry="1.4" fill={PINK} />
  </svg>
);

const BellySleepSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => (
  <svg viewBox="0 0 48 36" className="w-10 h-8 overflow-visible" aria-hidden="true">
    <ellipse cx="24" cy="32.5" rx="17" ry="2.8" fill={SHADOW} />
    <text x="3" y="10" fontSize="6.5" fontWeight="800" fill={STROKE}>
      z
    </text>
    <text x="8.5" y="7" fontSize="8" fontWeight="800" fill="#b45309">
      Z
    </text>
    <path
      d="M36 27 Q43 26 44 21"
      stroke={spec.fur}
      strokeWidth="3.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="44" cy="21" r="1.6" fill={spec.belly} />
    <ellipse cx="26" cy="26.5" rx="12" ry="6.2" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <ellipse cx="26.5" cy="24.5" rx="8.2" ry="3.8" fill={spec.belly} />
    {[
      { x: 19, y: 18.5, r: -14 },
      { x: 24, y: 18, r: 10 },
      { x: 31.5, y: 18.2, r: -8 },
      { x: 36, y: 19.5, r: 22 },
    ].map((p, i) => (
      <ellipse
        key={i}
        cx={p.x}
        cy={p.y}
        rx="2.1"
        ry="3.8"
        transform={`rotate(${p.r} ${p.x} ${p.y})`}
        fill={spec.belly}
        stroke={STROKE}
        strokeWidth="1"
      />
    ))}
    <circle cx="12.5" cy="25.5" r="5.8" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <polygon points="7.5,27.2 5.4,31.4 10.6,29.8" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <polygon points="13.6,29.8 16.5,32 17.5,27.5" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <path d="M9.4 25.5 Q10.8 26.6 12 25.5" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <path d="M13.2 25.2 Q14.6 26.3 15.8 25.2" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <ellipse cx="12.6" cy="22.8" rx="1.4" ry="1.8" fill={PINK} />
  </svg>
);

const ReachingKittenSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => (
  <svg viewBox="0 0 46 36" className="w-10 h-8 overflow-visible" aria-hidden="true">
    <ellipse cx="22" cy="33" rx="12" ry="2.6" fill={SHADOW} />
    <path d="M23 2.5 L24 5 L26.5 6 L24 7 L23 9.5 L22 7 L19.5 6 L22 5 Z" fill="#f59e0b" />
    <path
      d="M29 29 Q39 27 38 19"
      stroke={spec.fur}
      strokeWidth="3.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="38" cy="19" r="1.6" fill={spec.belly} />
    <ellipse cx="22" cy="25.5" rx="9" ry="7.4" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <ellipse cx="22" cy="26.5" rx="5.2" ry="4.8" fill={spec.belly} />
    <path
      d="M15.5 21 Q12 14 14.5 9.5"
      stroke={spec.fur}
      strokeWidth="4.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="14.5" cy="9.2" r="2.5" fill={spec.belly} stroke={STROKE} strokeWidth="1" />
    <path
      d="M28.5 21 Q32 14 29.5 9.5"
      stroke={spec.fur}
      strokeWidth="4.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="29.5" cy="9.2" r="2.5" fill={spec.belly} stroke={STROKE} strokeWidth="1" />
    <circle cx="22" cy="15.5" r="6" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <polygon points="17.2,11.6 16.4,6.6 20.8,10" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <polygon points="23.2,10 27.6,6.6 26.8,11.6" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <circle cx="19.6" cy="14.2" r="1.7" fill={EYE} />
    <circle cx="19.1" cy="13.6" r="0.55" fill="#ffffff" />
    <circle cx="24.4" cy="14.2" r="1.7" fill={EYE} />
    <circle cx="23.9" cy="13.6" r="0.55" fill="#ffffff" />
    <circle cx="22" cy="16.4" r="1" fill={PINK} />
    <path d="M20.4 17.6 Q22 19 23.6 17.6" stroke={STROKE} strokeWidth="1" fill="none" />
  </svg>
);

const CleaningKittenSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => (
  <svg viewBox="0 0 46 36" className="w-10 h-8 overflow-visible" aria-hidden="true">
    <ellipse cx="22" cy="33" rx="13" ry="2.6" fill={SHADOW} />
    <path d="M27 25 L35 8.5" stroke={spec.fur} strokeWidth="5.2" strokeLinecap="round" />
    <ellipse
      cx="35.5"
      cy="7.5"
      rx="3.4"
      ry="2.4"
      transform="rotate(-24 35.5 7.5)"
      fill={spec.belly}
      stroke={STROKE}
      strokeWidth="1"
    />
    <circle cx="34.5" cy="7.2" r="0.7" fill={PINK} />
    <circle cx="36.2" cy="6.8" r="0.7" fill={PINK} />
    <path
      d="M28 30 Q38 31 39 25"
      stroke={spec.fur}
      strokeWidth="3.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="39" cy="25" r="1.6" fill={spec.belly} />
    <ellipse
      cx="21"
      cy="25.5"
      rx="9.5"
      ry="7.2"
      fill={spec.fur}
      stroke={STROKE}
      strokeWidth="1.2"
    />
    <path d="M17 20 L19.5 23.5" stroke={spec.stripe} strokeWidth="1.4" strokeLinecap="round" />
    <path d="M22 19.5 L24 23" stroke={spec.stripe} strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="17.5" cy="15.5" r="6" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <polygon
      points="12.6,11.8 11.8,6.8 16.2,10.2"
      fill={spec.ear}
      stroke={STROKE}
      strokeWidth="1"
    />
    <polygon
      points="18.6,10.2 22.8,6.8 22.2,11.8"
      fill={spec.ear}
      stroke={STROKE}
      strokeWidth="1"
    />
    <path d="M14.4 15.3 Q15.6 14.3 16.8 15.3" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <path d="M18.4 15.3 Q19.6 14.3 20.8 15.3" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <ellipse cx="19.6" cy="18.8" rx="1.6" ry="2" transform="rotate(25 19.6 18.8)" fill={PINK} />
    <ellipse
      cx="22.8"
      cy="20.4"
      rx="3.4"
      ry="2.2"
      transform="rotate(-15 22.8 20.4)"
      fill={spec.belly}
      stroke={STROKE}
      strokeWidth="1"
    />
  </svg>
);

const ShrimpRollSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => (
  <svg viewBox="0 0 46 36" className="w-10 h-8 overflow-visible" aria-hidden="true">
    <ellipse cx="23" cy="32.5" rx="15" ry="2.8" fill={SHADOW} />
    <path
      d="M11 24 C10 12, 33 10, 35 23 C36 30, 22 33, 15 29 C19 26, 26 26, 26 22 C26 19, 17 20, 11 24 Z"
      fill={spec.fur}
      stroke={STROKE}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path d="M20 13.5 L21.2 17.5" stroke={spec.stripe} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M26 13.8 L26.5 17.8" stroke={spec.stripe} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M31 16.5 L29.5 20.2" stroke={spec.stripe} strokeWidth="1.5" strokeLinecap="round" />
    <path
      d="M16 29 Q7 30 6 24"
      stroke={spec.fur}
      strokeWidth="3.2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="6" cy="24" r="1.6" fill={spec.belly} />
    <circle cx="15.5" cy="20.5" r="5.8" fill={spec.fur} stroke={STROKE} strokeWidth="1.2" />
    <polygon points="10.8,16.8 9.2,12.2 14.2,15" fill={spec.ear} stroke={STROKE} strokeWidth="1" />
    <polygon
      points="16.4,14.8 20.4,11.8 20.4,16.8"
      fill={spec.ear}
      stroke={STROKE}
      strokeWidth="1"
    />
    <circle cx="13.5" cy="19.5" r="1.5" fill={EYE} />
    <circle cx="13.1" cy="19" r="0.5" fill="#ffffff" />
    <path d="M16.5 19.6 Q17.8 18.6 19 19.6" stroke={CLOSED} strokeWidth="1.2" fill="none" />
    <ellipse
      cx="18.2"
      cy="23.4"
      rx="4.2"
      ry="2.2"
      transform="rotate(-12 18.2 23.4)"
      fill={spec.belly}
      stroke={STROKE}
      strokeWidth="1"
    />
    <circle cx="15.5" cy="23.4" r="0.8" fill={PINK} />
  </svg>
);

export const SillyKittenSvg: React.FC<{ spec: KittenPoseSpec }> = ({ spec }) => {
  switch (spec.pose) {
    case 'big-stretch':
      return <BigStretchSvg spec={spec} />;
    case 'belly-sleep':
      return <BellySleepSvg spec={spec} />;
    case 'reaching':
      return <ReachingKittenSvg spec={spec} />;
    case 'cleaning':
      return <CleaningKittenSvg spec={spec} />;
    case 'shrimp-roll':
      return <ShrimpRollSvg spec={spec} />;
  }
};

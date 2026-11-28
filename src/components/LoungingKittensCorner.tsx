import React from 'react';
import { ALL_KITTENS } from '../game/worldProgress';
import { SILLY_KITTEN_POSES, SillyKittenSvg } from './sillyKittenPoses';

interface LoungingKittensCornerProps {
  count: number;
  reducedMotion?: boolean;
}

const KITTEN_KEYFRAMES = `
@keyframes kittenStretchBob {
  0%, 100% { transform: translateY(0) scaleX(1) scaleY(1); }
  45% { transform: translateY(1px) scaleX(1.07) scaleY(0.94); }
}
@keyframes kittenSleepBreathe {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-1.2px) scale(1.03, 1.05); }
}
@keyframes kittenReachBat {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  35% { transform: translateY(-2.4px) rotate(-4deg); }
  70% { transform: translateY(-1.2px) rotate(4deg); }
}
@keyframes kittenCleanRock {
  0%, 100% { transform: rotate(0deg); }
  35% { transform: rotate(-6deg) translateY(-0.5px); }
  65% { transform: rotate(4deg); }
}
@keyframes kittenShrimpWiggle {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  40% { transform: rotate(6deg) translateY(-1px); }
  75% { transform: rotate(-5deg) translateY(0.5px); }
}
`;

/**
 * Cozy corner indicator showing each rescued beach kitten in its own silly lounging pose
 * (big stretch, belly-up blep nap, grabby reaching paws, leg-up grooming, shrimp curl)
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
      {!reducedMotion && <style>{KITTEN_KEYFRAMES}</style>}
      <div className="flex items-end gap-0.5">
        {Array.from({ length: clamped }).map((_, idx) => {
          const spec = SILLY_KITTEN_POSES[idx % SILLY_KITTEN_POSES.length];
          return (
            <span
              key={spec.pose}
              data-testid={`lounging-kitten-${spec.pose}`}
              title={spec.caption}
              className="inline-block origin-bottom"
              style={
                reducedMotion
                  ? undefined
                  : {
                      animation: `${spec.animName} ${spec.durationSec}s ease-in-out ${idx * 0.22}s infinite`,
                    }
              }
            >
              <SillyKittenSvg spec={spec} />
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

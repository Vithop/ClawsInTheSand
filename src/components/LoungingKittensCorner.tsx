import React from 'react';
import { ALL_KITTENS } from '../game/worldProgress';
import { SILLY_KITTEN_POSES, SillyKittenSvg } from './sillyKittenPoses';

interface LoungingKittensCornerProps {
  count: number;
  reducedMotion?: boolean;
}

/**
 * Cozy corner indicator showing each rescued beach kitten in its own silly lounging pose
 * (big stretch, belly-up blep nap, grabby reaching paws, leg-up grooming, shrimp curl)
 * in First-Person Cat mode, replacing obstructive 3D camera-mounted piggyback meshes.
 */
export const LoungingKittensCorner: React.FC<LoungingKittensCornerProps> = React.memo(
  ({ count, reducedMotion = false }) => {
    const clamped = Math.max(0, Math.min(ALL_KITTENS.length, count));
    if (clamped === 0) return null;

    return (
      <div
        data-testid="lounging-kittens-corner"
        aria-label={`Rescued kittens lounging: ${clamped} of ${ALL_KITTENS.length}`}
        title={`${clamped}/${ALL_KITTENS.length} rescued kittens lounging nearby`}
        className="pointer-events-none flex items-center gap-2 rounded-2xl bg-amber-50/95 border border-amber-400/75 px-3 py-1.5 shadow-md text-amber-950"
      >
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
  }
);

import { KITTEN_DEFINITIONS, type KittenId } from '../game/worldProgress';
import { SillyKittenPoseSvg } from './sillyKittenPoses';

export interface LoungingKittensCornerProps {
  kittensFound: readonly KittenId[];
}

/**
 * Cozy corner perch showing each rescued Escaped Kitten in its own silly animated SVG pose.
 */
export function LoungingKittensCorner({ kittensFound }: LoungingKittensCornerProps) {
  if (kittensFound.length === 0) return null;

  return (
    <div
      data-testid="lounging-kittens-corner"
      aria-label={`${kittensFound.length} of 5 rescued kittens lounging`}
      className="pointer-events-none flex items-center gap-1 rounded-full bg-amber-50/80 px-2 py-1 shadow-sm ring-1 ring-amber-900/20"
    >
      {kittensFound.map((id, idx) => (
        <span
          key={id}
          title={KITTEN_DEFINITIONS[id].label}
          className="inline-flex animate-bounce"
          style={{
            animationDuration: `${2.2 + idx * 0.35}s`,
            animationDelay: `${idx * 0.18}s`,
          }}
        >
          <SillyKittenPoseSvg kittenId={id} className="h-7 w-7 sm:h-8 sm:w-8" />
        </span>
      ))}
    </div>
  );
}

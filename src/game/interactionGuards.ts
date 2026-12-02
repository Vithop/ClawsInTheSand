export const DEFAULT_PET_COOLDOWN_MS = 350;

/**
 * Clamps frame delta time strictly to [0, maxDt] so tab throttling or NaN
 * values never cause animation jumps or coordinate overshoots.
 */
export function clampDeltaTime(dt: number, maxDt = 0.05): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, maxDt);
}

/**
 * Throttles rapid interactive pet clicks so spamming does not clip audio or inflate hearts.
 */
export function canTriggerPetReaction(
  lastPetTimeMs: number,
  nowMs: number,
  cooldownMs = DEFAULT_PET_COOLDOWN_MS
): boolean {
  if (!Number.isFinite(nowMs) || !Number.isFinite(lastPetTimeMs)) return true;
  if (lastPetTimeMs <= 0) return true;
  return nowMs - lastPetTimeMs >= cooldownMs;
}

/**
 * Returns true when petting alternates between Whiskers and Buster or hits a every-3rd bond heart.
 */
export function shouldTriggerBuddyCombo(
  prevPetted: 'cat' | 'dog' | null,
  currentPetted: 'cat' | 'dog',
  nextBondCount: number
): boolean {
  if (nextBondCount <= 0) return false;
  if (nextBondCount % 3 === 0) return true;
  return prevPetted !== null && prevPetted !== currentPetted;
}

/**
 * Smooth quadratic ease-in-out curve in [0, 1].
 */
export function easeInOutQuad(t: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

/**
 * Computes eased tide wave Z-coordinate between shoreline (-6.0) and beach crest (1.8).
 */
export function computeTideWaveZ(phase: 'surging' | 'retreating', progress: number): number {
  const eased = easeInOutQuad(progress);
  if (phase === 'surging') {
    return -6.0 + eased * 7.8;
  }
  return 1.8 - eased * 7.8;
}

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
}

/**
 * Resolves 2D XZ circle-vs-circle collisions so characters never pass through props or each other.
 */
export function resolveCircleObstacles(
  pos: { x: number; z: number },
  entityRadius: number,
  obstacles: readonly CircleObstacle[]
): void {
  for (const obs of obstacles) {
    const dx = pos.x - obs.x;
    const dz = pos.z - obs.z;
    const minDist = entityRadius + obs.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) / dist;
        pos.x += dx * push;
        pos.z += dz * push;
      } else {
        pos.x += minDist;
      }
    }
  }
}

/**
 * Computes a playful drop-and-bounce offset and overshoot scale when a 3D souvenir appears.
 */
export function computeSouvenirSpawnBounce(
  elapsedSec: number,
  durationSec = 0.75
): { yOffset: number; scale: number } {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) {
    return { yOffset: 0.45, scale: 0.2 };
  }
  if (elapsedSec >= durationSec) {
    return { yOffset: 0, scale: 1 };
  }

  const t = elapsedSec / durationSec;
  const decay = Math.pow(1 - t, 1.8);
  const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * decay;
  const yOffset = bounce * 0.28 + Math.max(0, 1 - t * 2.4) * 0.22;
  const scale = 1 - Math.cos(t * Math.PI * 2.5) * decay * 0.25;
  return {
    yOffset,
    scale: Math.max(0.2, scale),
  };
}

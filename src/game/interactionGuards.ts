export type PettableCharacter = 'cat' | 'dog';

export type TidePhase = 'surge' | 'retreat';

export interface SouvenirBouncePose {
  yOffset: number;
  scale: number;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Returns true if the event target is an editable form control or contentEditable region.
 * Required guard for every global window/document keydown listener in src/.
 */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') {
    return false;
  }

  const candidate = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
    parentElement?: unknown;
  };

  if (typeof candidate.tagName === 'string' && EDITABLE_TAGS.has(candidate.tagName.toUpperCase())) {
    return true;
  }

  if (candidate.isContentEditable === true) {
    return true;
  }

  if (typeof candidate.getAttribute === 'function') {
    const attr = candidate.getAttribute('contenteditable');
    if (attr !== null && attr !== 'false') {
      return true;
    }
  }

  if (candidate.parentElement && typeof candidate.parentElement === 'object') {
    return isEditableEventTarget(candidate.parentElement as EventTarget);
  }

  return false;
}

/**
 * Clamps frame delta time to [0, maxDt] while guarding NaN, Infinity, and negative values.
 */
export function clampDeltaTime(dt: number, maxDt = 0.05): number {
  if (!Number.isFinite(dt) || dt <= 0) {
    return 0;
  }
  const safeMax = Number.isFinite(maxDt) && maxDt > 0 ? maxDt : 0.05;
  return dt > safeMax ? safeMax : dt;
}

/**
 * Enforces the 350ms per-character petting cooldown.
 */
export function canTriggerPetReaction(lastPetMs: number, nowMs: number, cooldownMs = 350): boolean {
  if (!Number.isFinite(nowMs)) {
    return false;
  }
  if (!Number.isFinite(lastPetMs) || lastPetMs < 0) {
    return true;
  }
  return nowMs - lastPetMs >= cooldownMs;
}

/**
 * Triggers the Best Beach Buddies dual celebration whenever nextBondCount is a multiple of 3
 * or the player alternates between petting Cat and Dog.
 */
export function shouldTriggerBuddyCombo(
  prevPetted: PettableCharacter | null,
  currentPetted: PettableCharacter,
  nextBondCount: number,
): boolean {
  if (!Number.isInteger(nextBondCount) || nextBondCount <= 0) {
    return false;
  }
  if (nextBondCount % 3 === 0) {
    return true;
  }
  return prevPetted !== null && prevPetted !== currentPetted;
}

/**
 * Quadratic ease-in-out helper over [0, 1].
 */
function easeInOutQuad(t: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

const TIDE_FAR_Z = -6.0;
const TIDE_NEAR_Z = 1.8;

/**
 * Computes tide wave world Z across surge (-6.0 -> 1.8) and retreat (1.8 -> -6.0)
 * using quadratic ease-in-out.
 */
export function computeTideWaveZ(phase: TidePhase, progress: number): number {
  const eased = easeInOutQuad(progress);
  if (phase === 'surge') {
    return TIDE_FAR_Z + (TIDE_NEAR_Z - TIDE_FAR_Z) * eased;
  }
  return TIDE_NEAR_Z + (TIDE_FAR_Z - TIDE_NEAR_Z) * eased;
}

/**
 * Elastic landing bounce curve for newly spawned board souvenirs.
 */
export function computeSouvenirSpawnBounce(t: number): SouvenirBouncePose {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const decay = Math.pow(1 - clamped, 1.8);
  const yOffset =
    Math.abs(Math.sin(2.5 * Math.PI * clamped)) * decay * 0.28 +
    Math.max(0, 1 - 2.4 * clamped) * 0.22;
  const scale = Math.max(0.2, 1 - Math.cos(2.5 * Math.PI * clamped) * decay * 0.25);
  return { yOffset, scale };
}

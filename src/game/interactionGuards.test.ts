import { describe, expect, it } from 'vitest';
import {
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
  isEditableEventTarget,
  shouldTriggerBuddyCombo,
} from './interactionGuards';

describe('interactionGuards', () => {
  it('detects editable elements and ancestors safely', () => {
    expect(isEditableEventTarget(null)).toBe(false);
    expect(isEditableEventTarget({} as EventTarget)).toBe(false);

    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const div = document.createElement('div');
    const editableDiv = document.createElement('div');
    editableDiv.setAttribute('contenteditable', 'true');
    const childSpan = document.createElement('span');
    editableDiv.appendChild(childSpan);

    expect(isEditableEventTarget(input)).toBe(true);
    expect(isEditableEventTarget(textarea)).toBe(true);
    expect(isEditableEventTarget(select)).toBe(true);
    expect(isEditableEventTarget(div)).toBe(false);
    expect(isEditableEventTarget(editableDiv)).toBe(true);
    expect(isEditableEventTarget(childSpan)).toBe(true);
    expect(isEditableEventTarget({ isContentEditable: true } as unknown as EventTarget)).toBe(true);
  });

  it('clamps delta time safely against invalid or large steps', () => {
    expect(clampDeltaTime(0.016)).toBeCloseTo(0.016);
    expect(clampDeltaTime(0.5)).toBe(0.05);
    expect(clampDeltaTime(0.2, 0.1)).toBe(0.1);
    expect(clampDeltaTime(-0.1)).toBe(0);
    expect(clampDeltaTime(Number.NaN)).toBe(0);
    expect(clampDeltaTime(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampDeltaTime(0.03, -1)).toBe(0.03);
  });

  it('enforces pet reaction cooldown', () => {
    expect(canTriggerPetReaction(-1, 100)).toBe(true);
    expect(canTriggerPetReaction(1000, 1200, 350)).toBe(false);
    expect(canTriggerPetReaction(1000, 1350, 350)).toBe(true);
    expect(canTriggerPetReaction(1000, Number.NaN)).toBe(false);
  });

  it('triggers Best Beach Buddies combo on multiples of 3 or alternating companions', () => {
    expect(shouldTriggerBuddyCombo(null, 'cat', 0)).toBe(false);
    expect(shouldTriggerBuddyCombo(null, 'cat', 1)).toBe(false);
    expect(shouldTriggerBuddyCombo('cat', 'cat', 2)).toBe(false);
    expect(shouldTriggerBuddyCombo('cat', 'cat', 3)).toBe(true);
    expect(shouldTriggerBuddyCombo('cat', 'dog', 2)).toBe(true);
    expect(shouldTriggerBuddyCombo('dog', 'cat', 4)).toBe(true);
  });

  it('computes tide wave Z smoothly across surge and retreat', () => {
    expect(computeTideWaveZ('surge', 0)).toBeCloseTo(-6.0);
    expect(computeTideWaveZ('surge', 0.5)).toBeCloseTo(-2.1);
    expect(computeTideWaveZ('surge', 1)).toBeCloseTo(1.8);
    expect(computeTideWaveZ('retreat', 0)).toBeCloseTo(1.8);
    expect(computeTideWaveZ('retreat', 1)).toBeCloseTo(-6.0);
    expect(computeTideWaveZ('surge', -5)).toBeCloseTo(-6.0);
    expect(computeTideWaveZ('surge', 5)).toBeCloseTo(1.8);
    expect(computeTideWaveZ('surge', Number.NaN)).toBeCloseTo(-6.0);
  });

  it('computes elastic souvenir spawn bounce within valid bounds', () => {
    const start = computeSouvenirSpawnBounce(0);
    const mid = computeSouvenirSpawnBounce(0.35);
    const end = computeSouvenirSpawnBounce(1);

    expect(start.yOffset).toBeCloseTo(0.22);
    expect(start.scale).toBeCloseTo(0.75);
    expect(mid.yOffset).toBeGreaterThan(0);
    expect(mid.scale).toBeGreaterThanOrEqual(0.2);
    expect(end.yOffset).toBeCloseTo(0);
    expect(end.scale).toBeCloseTo(1);
  });
});

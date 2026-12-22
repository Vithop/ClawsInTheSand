import { useSyncExternalStore } from 'react';
import { isSameFpPosture, type FpPostureState } from './fpMovementPhysics';

type Listener = () => void;

let currentPosture: FpPostureState | null = null;
const listeners = new Set<Listener>();

/**
 * Publishes Taboon's latest First-Person posture snapshot without re-rendering App or 3D scene wrappers.
 */
export function publishFpPosture(next: FpPostureState | null): void {
  if (isSameFpPosture(currentPosture, next)) return;
  currentPosture = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): FpPostureState | null {
  return currentPosture;
}

/**
 * Subscribes a leaf HUD component to First-Person posture transitions.
 * If an explicit `override` prop is provided (e.g. in unit tests), returns it directly.
 */
export function useFpPosture(override?: FpPostureState | null): FpPostureState | null {
  const storeValue = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return override !== undefined ? override : storeValue;
}

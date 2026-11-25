// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_KITTENS,
  ALL_REALMS,
  collectRune,
  createInitialWorldProgress,
  findKitten,
  loadWorldProgress,
  markFreeRoamDiscovered,
  markRound1Completed,
  recordNpcMemory,
  resetWorldProgress,
  saveWorldProgress,
  socketNextRunes,
} from './worldProgress';

describe('worldProgress deterministic store', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and reloads discovery, runes, kittens, and coronation state', () => {
    let state = createInitialWorldProgress();
    state = markRound1Completed(state);
    state = markFreeRoamDiscovered(state);
    for (const realm of ALL_REALMS) {
      state = collectRune(state, realm);
    }
    for (const kitten of ALL_KITTENS) {
      state = findKitten(state, kitten);
    }
    state = recordNpcMemory(state, 'pinchy', 'Won Shell Shuffle');

    const { nextState, newlySocketed, triggeredCoronation } = socketNextRunes(state);
    expect(newlySocketed).toHaveLength(5);
    expect(triggeredCoronation).toBe(true);
    expect(nextState.isKingOfTheBeach).toBe(true);

    saveWorldProgress(nextState);
    const reloaded = loadWorldProgress();
    expect(reloaded).toEqual(nextState);

    const reset = resetWorldProgress();
    expect(reset.isKingOfTheBeach).toBe(false);
    expect(reset.runesCollected).toHaveLength(0);
  });
});

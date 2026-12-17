// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_KITTENS,
  ALL_REALMS,
  collectRune,
  createInitialWorldProgress,
  findKitten,
  getIslandQuestGuide,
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

  it('handles malformed storage, idempotent updates, and partial socketing safely', () => {
    localStorage.setItem('claws_world_progress_v1', '{invalid json');
    expect(loadWorldProgress().round1Completed).toBe(false);

    let state = createInitialWorldProgress();
    state = markRound1Completed(state);
    expect(markRound1Completed(state)).toBe(state);
    state = markFreeRoamDiscovered(state);
    expect(markFreeRoamDiscovered(state)).toBe(state);

    state = collectRune(state, 'sand');
    expect(collectRune(state, 'sand')).toBe(state);
    state = findKitten(state, 'kitten_pier');
    expect(findKitten(state, 'kitten_pier')).toBe(state);

    const partial = socketNextRunes(state);
    expect(partial.newlySocketed).toEqual(['sand']);
    expect(partial.triggeredCoronation).toBe(false);
    expect(socketNextRunes(partial.nextState).newlySocketed).toHaveLength(0);

    // Empty memory ignored; memory list caps at recent entries
    expect(recordNpcMemory(state, 'buster', '   ')).toBe(state);
  });

  it('computes accurate next-step quest guidance across progression stages', () => {
    let state = createInitialWorldProgress();
    expect(getIslandQuestGuide(state).nextLabel).toContain('Buster');

    state = collectRune(state, 'sand');
    expect(getIslandQuestGuide(state).nextLabel).toContain('Pinchy');

    for (const realm of ['castle', 'surf', 'sky', 'deep'] as const) {
      state = collectRune(state, realm);
    }
    const readyToSocket = getIslandQuestGuide(state);
    expect(readyToSocket.unsocketedCount).toBe(5);
    expect(readyToSocket.nextLabel).toContain('Shrine');

    const crowned = socketNextRunes(state).nextState;
    expect(getIslandQuestGuide(crowned).nextLabel).toBe('King of the Beach!');
  });
});

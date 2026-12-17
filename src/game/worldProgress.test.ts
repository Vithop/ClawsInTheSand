import { describe, expect, it } from 'vitest';
import type { StorageLike } from './souvenirs';
import {
  ALL_KITTEN_IDS,
  ALL_REALM_IDS,
  appendNpcMemory,
  collectRealmRune,
  createDefaultWorldProgress,
  getNextQuestGuide,
  loadWorldProgress,
  markFreeRoamDiscovered,
  markRound1Completed,
  MAX_NPC_MEMORIES,
  rescueKitten,
  saveWorldProgress,
  socketAllCollectedRunes,
  WORLD_PROGRESS_STORAGE_KEY,
} from './worldProgress';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('worldProgress (5 Realms, 5 Kittens, Shrine & Quest Guide)', () => {
  it('progresses cleanly from Round 1 to 5 Realms, Shrine Coronation, and 5 Rescued Kittens', () => {
    let progress = createDefaultWorldProgress();
    expect(getNextQuestGuide(progress).kind).toBe('play_round1');

    // Sand Rune is never awarded in 2P mode
    const blocked2p = collectRealmRune(progress, 'sand', { isTwoPlayerMode: true });
    expect(blocked2p.newlyCollected).toBe(false);

    progress = markRound1Completed(progress);
    progress = markFreeRoamDiscovered(progress);
    expect(getNextQuestGuide(progress).kind).toBe('collect_rune');
    expect(getNextQuestGuide(progress).targetRealm).toBe('sand');

    for (const realm of ALL_REALM_IDS) {
      const res = collectRealmRune(progress, realm);
      expect(res.newlyCollected).toBe(true);
      progress = res.progress;
    }
    // Duplicate collection is a no-op
    expect(collectRealmRune(progress, 'sand').newlyCollected).toBe(false);

    expect(getNextQuestGuide(progress).kind).toBe('socket_shrine');

    const socketed = socketAllCollectedRunes(progress);
    expect(socketed.newlySocketed).toEqual(ALL_REALM_IDS);
    expect(socketed.triggeredCoronation).toBe(true);
    progress = socketed.progress;
    expect(progress.isKingOfTheBeach).toBe(true);

    // Re-socketing when nothing unsocketed is a no-op
    expect(socketAllCollectedRunes(progress).newlySocketed).toEqual([]);

    // Now guide points to unrescued kittens
    expect(getNextQuestGuide(progress).kind).toBe('rescue_kitten');
    for (const kitten of ALL_KITTEN_IDS) {
      const res = rescueKitten(progress, kitten);
      expect(res.newlyRescued).toBe(true);
      progress = res.progress;
    }
    expect(rescueKitten(progress, 'kitten_dunes').newlyRescued).toBe(false);
    expect(getNextQuestGuide(progress).kind).toBe('crowned_sandbox');
  });

  it('caps NPC memories at 6 and safely persists / sanitizes localStorage', () => {
    let progress = createDefaultWorldProgress();
    progress = appendNpcMemory(progress, 'buster', '   ');
    expect(progress.npcMemories.buster).toHaveLength(0);

    for (let i = 1; i <= 9; i++) {
      progress = appendNpcMemory(progress, 'buster', `Memory ${i}`);
    }
    expect(progress.npcMemories.buster).toHaveLength(MAX_NPC_MEMORIES);
    expect(progress.npcMemories.buster[0]).toBe('Memory 4');

    const store = createMemoryStorage();
    progress = collectRealmRune(progress, 'castle').progress;
    saveWorldProgress(progress, store);
    expect(loadWorldProgress(store)).toEqual(progress);

    // Sanitizes invalid IDs and unsocketed mismatches
    store.setItem(
      WORLD_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        runesCollected: ['sand', 'invalid_realm'],
        runesSocketed: ['sand', 'deep'],
        kittensFound: ['kitten_dunes', 'bogus'],
      }),
    );
    const loaded = loadWorldProgress(store);
    expect(loaded.runesCollected).toEqual(['sand']);
    expect(loaded.runesSocketed).toEqual(['sand']);
    expect(loaded.kittensFound).toEqual(['kitten_dunes']);

    store.setItem(WORLD_PROGRESS_STORAGE_KEY, '{corrupt');
    expect(loadWorldProgress(store)).toEqual(createDefaultWorldProgress());
  });
});

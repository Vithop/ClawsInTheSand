import { describe, expect, it } from 'vitest';
import {
  createPlaythroughCheckpointLedger,
  publishCheckpointsToWindow,
} from './coronationCheckpoints';
import {
  ALL_KITTEN_IDS,
  ALL_REALM_IDS,
  collectRealmRune,
  createDefaultWorldProgress,
  rescueKitten,
  socketAllCollectedRunes,
} from './worldProgress';

describe('coronationCheckpoints anti-cheat ledger', () => {
  it('verifies a complete legitimate playthrough across all 5 realms and publishes frozen snapshot', () => {
    const ledger = createPlaythroughCheckpointLedger(1000, 'test_nonce_1');
    let progress = createDefaultWorldProgress();

    for (const realm of ALL_REALM_IDS) {
      progress = collectRealmRune(progress, realm).progress;
      ledger.recordRealmWin(realm, realm === 'sand' ? 'buster_board' : 'minigame_3d', 2000);
    }
    for (const kitten of ALL_KITTEN_IDS) {
      progress = rescueKitten(progress, kitten).progress;
      ledger.recordKittenRescue(kitten, 3000);
    }
    progress = socketAllCollectedRunes(progress).progress;

    const snap = ledger.recordCoronation(progress, 4000);
    expect(snap.tamperDetected).toBe(false);
    expect(snap.isVerifiedCompleteRun).toBe(true);
    expect(snap.coronationReachedAtMs).toBe(4000);
    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.realmWins)).toBe(true);

    const fakeWindow: Record<string, unknown> = {};
    publishCheckpointsToWindow(() => ledger.getSnapshot(progress), fakeWindow);
    const desc = Object.getOwnPropertyDescriptor(fakeWindow, '__CLAWS_CHECKPOINTS__');
    expect(desc?.configurable).toBe(false);
    expect((fakeWindow.__CLAWS_CHECKPOINTS__ as typeof snap).isVerifiedCompleteRun).toBe(true);

    // Calling publish again on non-configurable target is a safe no-op
    expect(() => publishCheckpointsToWindow(() => snap, fakeWindow)).not.toThrow();
  });

  it('flags tampered localStorage progress that was not earned in-session', () => {
    const ledger = createPlaythroughCheckpointLedger(1000, 'test_nonce_2');
    let forged = createDefaultWorldProgress();
    forged = collectRealmRune(forged, 'sand').progress;
    forged = collectRealmRune(forged, 'deep').progress;
    forged = rescueKitten(forged, 'kitten_pier').progress;

    // Record wrong proofSource for 'sand'
    ledger.recordRealmWin('sand', 'minigame_3d', 1500);

    const evaluation = ledger.evaluateAgainst(forged);
    expect(evaluation.tamperDetected).toBe(true);
    expect(evaluation.unverifiedClaimedRealms).toEqual(['sand', 'deep']);
    expect(evaluation.unverifiedClaimedKittens).toEqual(['kitten_pier']);
    expect(evaluation.isVerifiedCompleteRun).toBe(false);

    const snap = ledger.getSnapshot(forged);
    expect(snap.tamperDetected).toBe(true);
    expect(snap.isVerifiedCompleteRun).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  createCheckpointLedger,
  evaluateCheckpointIntegrity,
  recordCoronationCheckpoint,
  recordKittenCheckpoint,
  recordRealmWinCheckpoint,
} from './coronationCheckpoints';
import {
  ALL_KITTENS,
  ALL_REALMS,
  createInitialWorldProgress,
  type WorldProgressState,
} from './worldProgress';

describe('coronationCheckpoints anti-cheat verification ledger', () => {
  it('marks a run verified complete only when all 5 realms, 5 kittens, and coronation occur in-session', () => {
    let ledger = createCheckpointLedger(1000);
    const progress: WorldProgressState = {
      ...createInitialWorldProgress(),
      runesCollected: [...ALL_REALMS],
      runesSocketed: [...ALL_REALMS],
      kittensFound: [...ALL_KITTENS],
      isKingOfTheBeach: true,
    };

    ledger = recordRealmWinCheckpoint(ledger, 'sand', 'buster_board', 2000);
    for (const realm of ['castle', 'surf', 'sky', 'deep'] as const) {
      ledger = recordRealmWinCheckpoint(ledger, realm, 'minigame_3d', 3000);
    }
    for (const kitten of ALL_KITTENS) {
      ledger = recordKittenCheckpoint(ledger, kitten, 4000);
    }
    ledger = recordCoronationCheckpoint(ledger, 5000);
    ledger = evaluateCheckpointIntegrity(ledger, progress);

    expect(ledger.allRealmsVerifiedInSession).toBe(true);
    expect(ledger.allKittensVerifiedInSession).toBe(true);
    expect(ledger.tamperDetected).toBe(false);
    expect(ledger.isVerifiedCompleteRun).toBe(true);
    expect(ledger.verifiedRealmCount).toBe(5);
    expect(ledger.verifiedKittenCount).toBe(5);
  });

  it('flags tamperDetected when localStorage claims runes or King status without runtime wins', () => {
    const ledger = createCheckpointLedger(1000);
    const spoofedProgress: WorldProgressState = {
      ...createInitialWorldProgress(),
      runesCollected: [...ALL_REALMS],
      runesSocketed: [...ALL_REALMS],
      kittensFound: [...ALL_KITTENS],
      isKingOfTheBeach: true,
    };

    const evaluated = evaluateCheckpointIntegrity(ledger, spoofedProgress);
    expect(evaluated.allRealmsVerifiedInSession).toBe(false);
    expect(evaluated.tamperDetected).toBe(true);
    expect(evaluated.isVerifiedCompleteRun).toBe(false);
  });

  it('rotates sessionNonce when creating a fresh checkpoint ledger', () => {
    const a = createCheckpointLedger(1000);
    const b = createCheckpointLedger(2000);
    expect(a.sessionNonce).not.toBe(b.sessionNonce);
  });
});

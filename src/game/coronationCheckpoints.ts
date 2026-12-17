import { ALL_REALM_IDS, type KittenId, type RealmId, type WorldProgress } from './worldProgress';

export type ProofSource = 'buster_board' | 'minigame_3d';

export interface RealmWinProof {
  realm: RealmId;
  earnedAtMs: number;
  proofSource: ProofSource;
}

export interface CheckpointSnapshot {
  readonly sessionNonce: string;
  readonly startedAtMs: number;
  readonly realmWins: Readonly<Partial<Record<RealmId, Readonly<RealmWinProof>>>>;
  readonly kittensRescuedAtMs: Readonly<Partial<Record<KittenId, number>>>;
  readonly coronationReachedAtMs: number | null;
  readonly tamperDetected: boolean;
  readonly isVerifiedCompleteRun: boolean;
}

export interface IntegrityEvaluation {
  tamperDetected: boolean;
  missingRealms: RealmId[];
  unverifiedClaimedRealms: RealmId[];
  unverifiedClaimedKittens: KittenId[];
  isVerifiedCompleteRun: boolean;
}

export interface PlaythroughCheckpointLedger {
  readonly sessionNonce: string;
  readonly startedAtMs: number;
  recordRealmWin(realm: RealmId, proofSource: ProofSource, nowMs?: number): void;
  recordKittenRescue(kittenId: KittenId, nowMs?: number): void;
  recordCoronation(progress: WorldProgress, nowMs?: number): CheckpointSnapshot;
  evaluateAgainst(progress: WorldProgress): IntegrityEvaluation;
  getSnapshot(progress?: WorldProgress): CheckpointSnapshot;
}

function generateSessionNonce(): string {
  const randA = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const randB = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `claws_${Date.now().toString(36)}_${randA}${randB}`;
}

export function evaluateCheckpointIntegrity(
  ledgerState: {
    realmWins: Partial<Record<RealmId, RealmWinProof>>;
    kittensRescuedAtMs: Partial<Record<KittenId, number>>;
    coronationReachedAtMs: number | null;
  },
  progress: WorldProgress,
): IntegrityEvaluation {
  const unverifiedClaimedRealms: RealmId[] = [];
  for (const claimedRealm of progress.runesCollected) {
    const proof = ledgerState.realmWins[claimedRealm];
    if (!proof) {
      unverifiedClaimedRealms.push(claimedRealm);
      continue;
    }
    const expectedSource: ProofSource = claimedRealm === 'sand' ? 'buster_board' : 'minigame_3d';
    if (proof.proofSource !== expectedSource) {
      unverifiedClaimedRealms.push(claimedRealm);
    }
  }

  const unverifiedClaimedKittens: KittenId[] = [];
  for (const claimedKitten of progress.kittensFound) {
    if (ledgerState.kittensRescuedAtMs[claimedKitten] === undefined) {
      unverifiedClaimedKittens.push(claimedKitten);
    }
  }

  const missingRealms = ALL_REALM_IDS.filter((r) => !ledgerState.realmWins[r]);
  const claimedCoronationWithoutLedger =
    progress.isKingOfTheBeach && ledgerState.coronationReachedAtMs === null;

  const tamperDetected =
    unverifiedClaimedRealms.length > 0 ||
    unverifiedClaimedKittens.length > 0 ||
    claimedCoronationWithoutLedger;

  const isVerifiedCompleteRun =
    !tamperDetected &&
    missingRealms.length === 0 &&
    ledgerState.coronationReachedAtMs !== null &&
    progress.isKingOfTheBeach;

  return {
    tamperDetected,
    missingRealms,
    unverifiedClaimedRealms,
    unverifiedClaimedKittens,
    isVerifiedCompleteRun,
  };
}

export function createPlaythroughCheckpointLedger(
  startedAtMs: number = Date.now(),
  sessionNonce: string = generateSessionNonce(),
): PlaythroughCheckpointLedger {
  const realmWins: Partial<Record<RealmId, RealmWinProof>> = {};
  const kittensRescuedAtMs: Partial<Record<KittenId, number>> = {};
  let coronationReachedAtMs: number | null = null;
  let lastTamperDetected = false;
  let lastVerifiedCompleteRun = false;

  const buildSnapshot = (progress?: WorldProgress): CheckpointSnapshot => {
    if (progress) {
      const evaluation = evaluateCheckpointIntegrity(
        { realmWins, kittensRescuedAtMs, coronationReachedAtMs },
        progress,
      );
      lastTamperDetected = evaluation.tamperDetected;
      lastVerifiedCompleteRun = evaluation.isVerifiedCompleteRun;
    }

    const frozenRealmWins: Partial<Record<RealmId, Readonly<RealmWinProof>>> = {};
    for (const key of ALL_REALM_IDS) {
      const proof = realmWins[key];
      if (proof) {
        frozenRealmWins[key] = Object.freeze({ ...proof });
      }
    }

    return Object.freeze({
      sessionNonce,
      startedAtMs,
      realmWins: Object.freeze(frozenRealmWins),
      kittensRescuedAtMs: Object.freeze({ ...kittensRescuedAtMs }),
      coronationReachedAtMs,
      tamperDetected: lastTamperDetected,
      isVerifiedCompleteRun: lastVerifiedCompleteRun,
    });
  };

  return {
    sessionNonce,
    startedAtMs,

    recordRealmWin(realm: RealmId, proofSource: ProofSource, nowMs: number = Date.now()): void {
      if (!realmWins[realm]) {
        realmWins[realm] = {
          realm,
          earnedAtMs: nowMs,
          proofSource,
        };
      }
    },

    recordKittenRescue(kittenId: KittenId, nowMs: number = Date.now()): void {
      if (kittensRescuedAtMs[kittenId] === undefined) {
        kittensRescuedAtMs[kittenId] = nowMs;
      }
    },

    recordCoronation(progress: WorldProgress, nowMs: number = Date.now()): CheckpointSnapshot {
      if (coronationReachedAtMs === null) {
        coronationReachedAtMs = nowMs;
      }
      return buildSnapshot(progress);
    },

    evaluateAgainst(progress: WorldProgress): IntegrityEvaluation {
      return evaluateCheckpointIntegrity(
        { realmWins, kittensRescuedAtMs, coronationReachedAtMs },
        progress,
      );
    },

    getSnapshot(progress?: WorldProgress): CheckpointSnapshot {
      return buildSnapshot(progress);
    },
  };
}

interface ClawsCheckpointWindow {
  __CLAWS_CHECKPOINTS__?: CheckpointSnapshot;
}

/**
 * Publishes an immutable, non-writable, non-configurable getter on window.__CLAWS_CHECKPOINTS__
 * that returns the latest frozen snapshot from the in-memory ledger.
 */
export function publishCheckpointsToWindow(
  getSnapshot: () => CheckpointSnapshot,
  target: object = globalThis,
): void {
  const existingDesc = Object.getOwnPropertyDescriptor(target, '__CLAWS_CHECKPOINTS__');
  if (existingDesc && !existingDesc.configurable) {
    return;
  }

  Object.defineProperty(target as ClawsCheckpointWindow, '__CLAWS_CHECKPOINTS__', {
    enumerable: true,
    configurable: false,
    get() {
      return getSnapshot();
    },
  });
}

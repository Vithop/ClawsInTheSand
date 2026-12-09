import {
  ALL_KITTENS,
  ALL_REALMS,
  type KittenId,
  type RealmId,
  type WorldProgressState,
} from './worldProgress';

export type CheckpointProofSource = 'buster_board' | 'minigame_3d';

export interface RealmCheckpoint {
  wonAtMs: number;
  verifiedInSession: boolean;
  proofSource: CheckpointProofSource;
}

export interface PlaythroughCheckpointLedger {
  sessionNonce: string;
  startedAtMs: number;
  realmWins: Partial<Record<RealmId, RealmCheckpoint>>;
  kittensRescuedAtMs: Partial<Record<KittenId, number>>;
  coronationReachedAtMs: number | null;
  verifiedRealmCount: number;
  verifiedKittenCount: number;
  allRealmsVerifiedInSession: boolean;
  allKittensVerifiedInSession: boolean;
  tamperDetected: boolean;
  isVerifiedCompleteRun: boolean;
}

function createSessionNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function computeDerived(
  base: Omit<
    PlaythroughCheckpointLedger,
    | 'verifiedRealmCount'
    | 'verifiedKittenCount'
    | 'allRealmsVerifiedInSession'
    | 'allKittensVerifiedInSession'
    | 'isVerifiedCompleteRun'
  >
): PlaythroughCheckpointLedger {
  const verifiedRealmCount = ALL_REALMS.filter(
    (realm) => base.realmWins[realm]?.verifiedInSession === true
  ).length;
  const verifiedKittenCount = ALL_KITTENS.filter(
    (kitten) => typeof base.kittensRescuedAtMs[kitten] === 'number'
  ).length;
  const allRealmsVerifiedInSession = verifiedRealmCount === ALL_REALMS.length;
  const allKittensVerifiedInSession = verifiedKittenCount === ALL_KITTENS.length;
  const isVerifiedCompleteRun =
    allRealmsVerifiedInSession &&
    allKittensVerifiedInSession &&
    base.coronationReachedAtMs !== null &&
    !base.tamperDetected;

  return {
    ...base,
    verifiedRealmCount,
    verifiedKittenCount,
    allRealmsVerifiedInSession,
    allKittensVerifiedInSession,
    isVerifiedCompleteRun,
  };
}

export function createCheckpointLedger(nowMs = Date.now()): PlaythroughCheckpointLedger {
  return computeDerived({
    sessionNonce: createSessionNonce(),
    startedAtMs: nowMs,
    realmWins: {},
    kittensRescuedAtMs: {},
    coronationReachedAtMs: null,
    tamperDetected: false,
  });
}

export function recordRealmWinCheckpoint(
  ledger: PlaythroughCheckpointLedger,
  realm: RealmId,
  proofSource: CheckpointProofSource,
  nowMs = Date.now()
): PlaythroughCheckpointLedger {
  if (ledger.realmWins[realm]?.verifiedInSession) return ledger;
  return computeDerived({
    sessionNonce: ledger.sessionNonce,
    startedAtMs: ledger.startedAtMs,
    realmWins: {
      ...ledger.realmWins,
      [realm]: { wonAtMs: nowMs, verifiedInSession: true, proofSource },
    },
    kittensRescuedAtMs: ledger.kittensRescuedAtMs,
    coronationReachedAtMs: ledger.coronationReachedAtMs,
    tamperDetected: ledger.tamperDetected,
  });
}

export function recordKittenCheckpoint(
  ledger: PlaythroughCheckpointLedger,
  kittenId: KittenId,
  nowMs = Date.now()
): PlaythroughCheckpointLedger {
  if (typeof ledger.kittensRescuedAtMs[kittenId] === 'number') return ledger;
  return computeDerived({
    sessionNonce: ledger.sessionNonce,
    startedAtMs: ledger.startedAtMs,
    realmWins: ledger.realmWins,
    kittensRescuedAtMs: { ...ledger.kittensRescuedAtMs, [kittenId]: nowMs },
    coronationReachedAtMs: ledger.coronationReachedAtMs,
    tamperDetected: ledger.tamperDetected,
  });
}

export function recordCoronationCheckpoint(
  ledger: PlaythroughCheckpointLedger,
  nowMs = Date.now()
): PlaythroughCheckpointLedger {
  if (ledger.coronationReachedAtMs !== null) return ledger;
  return computeDerived({
    sessionNonce: ledger.sessionNonce,
    startedAtMs: ledger.startedAtMs,
    realmWins: ledger.realmWins,
    kittensRescuedAtMs: ledger.kittensRescuedAtMs,
    coronationReachedAtMs: nowMs,
    tamperDetected: ledger.tamperDetected,
  });
}

/**
 * Cross-checks persisted WorldProgressState against the live in-memory session ledger.
 * If localStorage claims runes, kittens, or Royal Coronation without matching runtime wins,
 * tamperDetected flips true so automated agents cannot spoof completion via localStorage.
 */
export function evaluateCheckpointIntegrity(
  ledger: PlaythroughCheckpointLedger,
  worldProgress: WorldProgressState
): PlaythroughCheckpointLedger {
  const claimedRealms = new Set<RealmId>([
    ...worldProgress.runesCollected,
    ...worldProgress.runesSocketed,
  ]);
  const hasUnverifiedRealm = Array.from(claimedRealms).some(
    (realm) => ledger.realmWins[realm]?.verifiedInSession !== true
  );
  const hasUnverifiedKitten = worldProgress.kittensFound.some(
    (kitten) => typeof ledger.kittensRescuedAtMs[kitten] !== 'number'
  );
  const hasUnverifiedCrown =
    worldProgress.isKingOfTheBeach &&
    (!ledger.allRealmsVerifiedInSession || ledger.coronationReachedAtMs === null);

  const tamperDetected = hasUnverifiedRealm || hasUnverifiedKitten || hasUnverifiedCrown;
  if (tamperDetected === ledger.tamperDetected) return ledger;

  return computeDerived({
    sessionNonce: ledger.sessionNonce,
    startedAtMs: ledger.startedAtMs,
    realmWins: ledger.realmWins,
    kittensRescuedAtMs: ledger.kittensRescuedAtMs,
    coronationReachedAtMs: ledger.coronationReachedAtMs,
    tamperDetected,
  });
}

declare global {
  interface Window {
    __CLAWS_CHECKPOINTS__?: PlaythroughCheckpointLedger;
  }
}

export function publishReadonlyCheckpoints(ledger: PlaythroughCheckpointLedger): void {
  if (typeof window === 'undefined') return;
  const frozenSnapshot: PlaythroughCheckpointLedger = Object.freeze({
    ...ledger,
    realmWins: Object.freeze({ ...ledger.realmWins }),
    kittensRescuedAtMs: Object.freeze({ ...ledger.kittensRescuedAtMs }),
  });
  Object.defineProperty(window, '__CLAWS_CHECKPOINTS__', {
    value: frozenSnapshot,
    writable: false,
    configurable: true,
    enumerable: true,
  });
}

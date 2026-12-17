import type { StorageLike } from './souvenirs';

export const WORLD_PROGRESS_STORAGE_KEY = 'claws_world_progress_v1';

export type RealmId = 'sand' | 'castle' | 'surf' | 'sky' | 'deep';
export type NpcId = 'buster' | 'pinchy' | 'sammy_pip' | 'squawk' | 'barnacle';
export type KittenId =
  'kitten_dunes' | 'kitten_castle' | 'kitten_pier' | 'kitten_surf' | 'kitten_tidepool';

export interface RealmDefinition {
  id: RealmId;
  name: string;
  runeName: string;
  hex: string;
  npcId: NpcId;
  npcName: string;
  minigameName: string;
  anchor: readonly [number, number, number];
}

export interface KittenDefinition {
  id: KittenId;
  label: string;
  poseIndex: number;
  position: readonly [number, number, number];
  interactRadius: number;
}

export interface WorldProgress {
  version: 1;
  round1Completed: boolean;
  discoveredFreeRoam: boolean;
  runesCollected: RealmId[];
  runesSocketed: RealmId[];
  kittensFound: KittenId[];
  isKingOfTheBeach: boolean;
  npcMemories: Record<NpcId, string[]>;
}

export interface QuestGuideStep {
  kind: 'play_round1' | 'collect_rune' | 'socket_shrine' | 'rescue_kitten' | 'crowned_sandbox';
  label: string;
  targetAnchor: readonly [number, number, number];
  targetRealm?: RealmId;
  targetKitten?: KittenId;
}

export const ALL_REALM_IDS: readonly RealmId[] = ['sand', 'castle', 'surf', 'sky', 'deep'];
export const ALL_NPC_IDS: readonly NpcId[] = [
  'buster',
  'pinchy',
  'sammy_pip',
  'squawk',
  'barnacle',
];
export const ALL_KITTEN_IDS: readonly KittenId[] = [
  'kitten_dunes',
  'kitten_castle',
  'kitten_pier',
  'kitten_surf',
  'kitten_tidepool',
];

export const BEACH_SHRINE_ANCHOR: readonly [number, number, number] = [15.0, 0, 12.0];
export const BEACH_SHRINE_INTERACT_RADIUS = 2.2;
export const MAX_NPC_MEMORIES = 6;

export const REALM_DEFINITIONS: Record<RealmId, RealmDefinition> = {
  sand: {
    id: 'sand',
    name: 'Sand Realm',
    runeName: 'Amber Sand Rune',
    hex: '#f59e0b',
    npcId: 'buster',
    npcName: 'Buster',
    minigameName: 'Sand Tic-Tac-Toe',
    anchor: [0, 0.4, -1.25],
  },
  castle: {
    id: 'castle',
    name: 'Castle Realm',
    runeName: 'Coral Castle Rune',
    hex: '#fb7185',
    npcId: 'pinchy',
    npcName: 'Pinchy',
    minigameName: '3D Shell Shuffle',
    anchor: [7.1, 0, 1.8],
  },
  surf: {
    id: 'surf',
    name: 'Surf Realm',
    runeName: 'Azure Surf Rune',
    hex: '#38bdf8',
    npcId: 'sammy_pip',
    npcName: 'Sammy & Pip',
    minigameName: 'Beach Volleyball Pong',
    anchor: [-11.5, 0, -0.6],
  },
  sky: {
    id: 'sky',
    name: 'Sky Realm',
    runeName: 'Pearl Sky Rune',
    hex: '#fde047',
    npcId: 'squawk',
    npcName: 'Captain Squawk',
    minigameName: 'Conch Shell Melody',
    anchor: [-14.0, 0, 5.5],
  },
  deep: {
    id: 'deep',
    name: 'Deep Realm',
    runeName: 'Emerald Deep Rune',
    hex: '#34d399',
    npcId: 'barnacle',
    npcName: 'Barnacle',
    minigameName: '3D Sand Connect-4',
    anchor: [17.5, 0, 2.0],
  },
};

export const KITTEN_DEFINITIONS: Record<KittenId, KittenDefinition> = {
  kitten_dunes: {
    id: 'kitten_dunes',
    label: 'Dune Napper',
    poseIndex: 0,
    position: [-5.5, 0.04, 11.5],
    interactRadius: 1.65,
  },
  kitten_castle: {
    id: 'kitten_castle',
    label: 'Turret Climber',
    poseIndex: 1,
    position: [14.2, 0.04, 6.8],
    interactRadius: 1.65,
  },
  kitten_pier: {
    id: 'kitten_pier',
    label: 'Pier Pouncer',
    poseIndex: 2,
    position: [-15.8, 0.04, 4.4],
    interactRadius: 1.65,
  },
  kitten_surf: {
    id: 'kitten_surf',
    label: 'Wave Watcher',
    poseIndex: 3,
    position: [-9.2, 0.04, 2.2],
    interactRadius: 1.65,
  },
  kitten_tidepool: {
    id: 'kitten_tidepool',
    label: 'Pool Paddler',
    poseIndex: 4,
    position: [19.8, 0.04, 5.8],
    interactRadius: 1.65,
  },
};

export function createEmptyNpcMemories(): Record<NpcId, string[]> {
  return {
    buster: [],
    pinchy: [],
    sammy_pip: [],
    squawk: [],
    barnacle: [],
  };
}

export function createDefaultWorldProgress(): WorldProgress {
  return {
    version: 1,
    round1Completed: false,
    discoveredFreeRoam: false,
    runesCollected: [],
    runesSocketed: [],
    kittensFound: [],
    isKingOfTheBeach: false,
    npcMemories: createEmptyNpcMemories(),
  };
}

export function markRound1Completed(progress: WorldProgress): WorldProgress {
  if (progress.round1Completed) return progress;
  return { ...progress, round1Completed: true };
}

export function markFreeRoamDiscovered(progress: WorldProgress): WorldProgress {
  if (progress.discoveredFreeRoam) return progress;
  return { ...progress, discoveredFreeRoam: true };
}

export function collectRealmRune(
  progress: WorldProgress,
  realm: RealmId,
  options: { isTwoPlayerMode?: boolean } = {},
): { progress: WorldProgress; newlyCollected: boolean } {
  if (realm === 'sand' && options.isTwoPlayerMode) {
    return { progress, newlyCollected: false };
  }
  if (progress.runesCollected.includes(realm)) {
    return { progress, newlyCollected: false };
  }
  return {
    progress: {
      ...progress,
      runesCollected: [...progress.runesCollected, realm],
    },
    newlyCollected: true,
  };
}

export function getUnsocketedRunes(progress: WorldProgress): RealmId[] {
  return progress.runesCollected.filter((r) => !progress.runesSocketed.includes(r));
}

export function socketAllCollectedRunes(progress: WorldProgress): {
  progress: WorldProgress;
  newlySocketed: RealmId[];
  triggeredCoronation: boolean;
} {
  const newlySocketed = getUnsocketedRunes(progress);
  if (newlySocketed.length === 0) {
    return { progress, newlySocketed: [], triggeredCoronation: false };
  }

  const nextSocketed = [...progress.runesSocketed, ...newlySocketed];
  const allFiveSocketed = ALL_REALM_IDS.every((id) => nextSocketed.includes(id));
  const triggeredCoronation = allFiveSocketed && !progress.isKingOfTheBeach;

  return {
    progress: {
      ...progress,
      runesSocketed: nextSocketed,
      isKingOfTheBeach: progress.isKingOfTheBeach || allFiveSocketed,
    },
    newlySocketed,
    triggeredCoronation,
  };
}

export function rescueKitten(
  progress: WorldProgress,
  kittenId: KittenId,
): { progress: WorldProgress; newlyRescued: boolean } {
  if (progress.kittensFound.includes(kittenId)) {
    return { progress, newlyRescued: false };
  }
  return {
    progress: {
      ...progress,
      kittensFound: [...progress.kittensFound, kittenId],
    },
    newlyRescued: true,
  };
}

export function appendNpcMemory(
  progress: WorldProgress,
  npcId: NpcId,
  memory: string,
): WorldProgress {
  const trimmed = memory.trim();
  if (!trimmed) return progress;

  const existing = progress.npcMemories[npcId] ?? [];
  const nextList = [...existing, trimmed].slice(-MAX_NPC_MEMORIES);
  return {
    ...progress,
    npcMemories: {
      ...progress.npcMemories,
      [npcId]: nextList,
    },
  };
}

/**
 * Deterministic quest guide driving the compass needle & FP objective pill.
 */
export function getNextQuestGuide(progress: WorldProgress): QuestGuideStep {
  if (!progress.round1Completed && progress.runesCollected.length === 0) {
    return {
      kind: 'play_round1',
      label: 'Play Sand Tic-Tac-Toe with Buster',
      targetAnchor: REALM_DEFINITIONS.sand.anchor,
      targetRealm: 'sand',
    };
  }

  const unsocketed = getUnsocketedRunes(progress);
  if (
    unsocketed.length > 0 &&
    (progress.runesCollected.length === ALL_REALM_IDS.length ||
      progress.runesSocketed.length + unsocketed.length >= ALL_REALM_IDS.length)
  ) {
    return {
      kind: 'socket_shrine',
      label: 'Socket all 5 Shell Runes at the Beach Shrine',
      targetAnchor: BEACH_SHRINE_ANCHOR,
    };
  }

  for (const realmId of ALL_REALM_IDS) {
    if (!progress.runesCollected.includes(realmId)) {
      const def = REALM_DEFINITIONS[realmId];
      return {
        kind: 'collect_rune',
        label: `Claim ${def.runeName} (${def.npcName})`,
        targetAnchor: def.anchor,
        targetRealm: realmId,
      };
    }
  }

  if (!progress.isKingOfTheBeach) {
    return {
      kind: 'socket_shrine',
      label: 'Socket Runes at the Beach Shrine',
      targetAnchor: BEACH_SHRINE_ANCHOR,
    };
  }

  for (const kittenId of ALL_KITTEN_IDS) {
    if (!progress.kittensFound.includes(kittenId)) {
      const kDef = KITTEN_DEFINITIONS[kittenId];
      return {
        kind: 'rescue_kitten',
        label: `Find Escaped Kitten: ${kDef.label}`,
        targetAnchor: kDef.position,
        targetKitten: kittenId,
      };
    }
  }

  return {
    kind: 'crowned_sandbox',
    label: 'King of the Beach · Explore Cove Secrets',
    targetAnchor: BEACH_SHRINE_ANCHOR,
  };
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

function filterValidIds<T extends string>(raw: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(raw)) return [];
  const allowedSet = new Set<string>(allowed);
  const seen = new Set<T>();
  for (const item of raw) {
    if (typeof item === 'string' && allowedSet.has(item)) {
      seen.add(item as T);
    }
  }
  return Array.from(seen);
}

export function loadWorldProgress(storage?: StorageLike): WorldProgress {
  const store = resolveStorage(storage);
  if (!store) return createDefaultWorldProgress();

  try {
    const raw = store.getItem(WORLD_PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultWorldProgress();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return createDefaultWorldProgress();

    const runesCollected = filterValidIds(parsed.runesCollected, ALL_REALM_IDS);
    const runesSocketed = filterValidIds(parsed.runesSocketed, ALL_REALM_IDS).filter((r) =>
      runesCollected.includes(r),
    );
    const kittensFound = filterValidIds(parsed.kittensFound, ALL_KITTEN_IDS);
    const rawMem =
      parsed.npcMemories && typeof parsed.npcMemories === 'object'
        ? (parsed.npcMemories as Record<string, unknown>)
        : {};
    const npcMemories = createEmptyNpcMemories();
    for (const npcId of ALL_NPC_IDS) {
      const entries = rawMem[npcId];
      if (Array.isArray(entries)) {
        npcMemories[npcId] = entries
          .filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
          .slice(-MAX_NPC_MEMORIES);
      }
    }

    return {
      version: 1,
      round1Completed: Boolean(parsed.round1Completed),
      discoveredFreeRoam: Boolean(parsed.discoveredFreeRoam),
      runesCollected,
      runesSocketed,
      kittensFound,
      isKingOfTheBeach: Boolean(parsed.isKingOfTheBeach),
      npcMemories,
    };
  } catch {
    return createDefaultWorldProgress();
  }
}

export function saveWorldProgress(progress: WorldProgress, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(WORLD_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors cleanly
  }
}

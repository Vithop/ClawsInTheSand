/**
 * Deterministic world progression store for Claws in the Sand.
 * Owns discovery state, 5 Realm Shell Runes, Beach Shrine sockets,
 * 5 escaped kittens, Royal Coronation status, and NPC conversation memories.
 */

export const FEEDBACK_URL = 'https://vithop.itch.io/clawsinthesand';
export const WORLD_PROGRESS_STORAGE_KEY = 'claws_world_progress_v1';

export type RealmId = 'sand' | 'castle' | 'surf' | 'sky' | 'deep';
export type NpcId = 'buster' | 'pinchy' | 'chompers' | 'squawk' | 'barnacle';
export type KittenId =
  'kitten_dunes' | 'kitten_castle' | 'kitten_pier' | 'kitten_surf' | 'kitten_tidepool';

export const ALL_REALMS: readonly RealmId[] = ['sand', 'castle', 'surf', 'sky', 'deep'];
export const ALL_KITTENS: readonly KittenId[] = [
  'kitten_dunes',
  'kitten_castle',
  'kitten_pier',
  'kitten_surf',
  'kitten_tidepool',
];

export interface RealmMetadata {
  id: RealmId;
  name: string;
  runeName: string;
  npcId: NpcId;
  npcName: string;
  minigameTitle: string;
  colorHex: string;
}

export const REALM_METADATA: Record<RealmId, RealmMetadata> = {
  sand: {
    id: 'sand',
    name: 'Sand Realm',
    runeName: 'Amber Sand Rune',
    npcId: 'buster',
    npcName: 'Buster',
    minigameTitle: 'Sand Tic-Tac-Toe',
    colorHex: '#f59e0b',
  },
  castle: {
    id: 'castle',
    name: 'Castle Realm',
    runeName: 'Coral Castle Rune',
    npcId: 'pinchy',
    npcName: 'Pinchy',
    minigameTitle: '3D Shell Shuffle',
    colorHex: '#fb7185',
  },
  surf: {
    id: 'surf',
    name: 'Surf Realm',
    runeName: 'Azure Surf Rune',
    npcId: 'chompers',
    npcName: 'Sammy & Pip',
    minigameTitle: 'Beach Volleyball Pong',
    colorHex: '#38bdf8',
  },
  sky: {
    id: 'sky',
    name: 'Sky Realm',
    runeName: 'Pearl Sky Rune',
    npcId: 'squawk',
    npcName: 'Captain Squawk',
    minigameTitle: 'Conch Shell Melody',
    colorHex: '#fde047',
  },
  deep: {
    id: 'deep',
    name: 'Deep Realm',
    runeName: 'Emerald Deep Rune',
    npcId: 'barnacle',
    npcName: 'Barnacle',
    minigameTitle: '3D Sand Connect-4',
    colorHex: '#34d399',
  },
};

export interface WorldProgressState {
  round1Completed: boolean;
  discoveredFreeRoam: boolean;
  runesCollected: RealmId[];
  runesSocketed: RealmId[];
  kittensFound: KittenId[];
  isKingOfTheBeach: boolean;
  npcMemories: Record<NpcId, string[]>;
}

const DEFAULT_NPC_MEMORIES: Record<NpcId, string[]> = {
  buster: [],
  pinchy: [],
  chompers: [],
  squawk: [],
  barnacle: [],
};

export function createInitialWorldProgress(): WorldProgressState {
  return {
    round1Completed: false,
    discoveredFreeRoam: false,
    runesCollected: [],
    runesSocketed: [],
    kittensFound: [],
    isKingOfTheBeach: false,
    npcMemories: {
      buster: [],
      pinchy: [],
      chompers: [],
      squawk: [],
      barnacle: [],
    },
  };
}

function isValidRealmId(val: unknown): val is RealmId {
  return typeof val === 'string' && (ALL_REALMS as readonly string[]).includes(val);
}

function isValidKittenId(val: unknown): val is KittenId {
  return typeof val === 'string' && (ALL_KITTENS as readonly string[]).includes(val);
}

export function loadWorldProgress(): WorldProgressState {
  const fallback = createInitialWorldProgress();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(WORLD_PROGRESS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorldProgressState>;
    const runesCollected = Array.isArray(parsed.runesCollected)
      ? Array.from(new Set(parsed.runesCollected.filter(isValidRealmId)))
      : [];
    const runesSocketed = Array.isArray(parsed.runesSocketed)
      ? Array.from(new Set(parsed.runesSocketed.filter(isValidRealmId)))
      : [];
    const kittensFound = Array.isArray(parsed.kittensFound)
      ? Array.from(new Set(parsed.kittensFound.filter(isValidKittenId)))
      : [];
    const npcMemories: Record<NpcId, string[]> = { ...DEFAULT_NPC_MEMORIES };
    if (parsed.npcMemories && typeof parsed.npcMemories === 'object') {
      for (const npc of Object.keys(DEFAULT_NPC_MEMORIES) as NpcId[]) {
        const mem = parsed.npcMemories[npc];
        if (Array.isArray(mem)) {
          npcMemories[npc] = mem.filter((m): m is string => typeof m === 'string').slice(-6);
        }
      }
    }
    return {
      round1Completed: Boolean(parsed.round1Completed),
      discoveredFreeRoam: Boolean(parsed.discoveredFreeRoam),
      runesCollected,
      runesSocketed,
      kittensFound,
      isKingOfTheBeach: Boolean(parsed.isKingOfTheBeach),
      npcMemories,
    };
  } catch {
    return fallback;
  }
}

export function saveWorldProgress(state: WorldProgressState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(WORLD_PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private/restricted browsers
  }
}

export function resetWorldProgress(): WorldProgressState {
  const fresh = createInitialWorldProgress();
  saveWorldProgress(fresh);
  return fresh;
}

export function markRound1Completed(state: WorldProgressState): WorldProgressState {
  if (state.round1Completed) return state;
  return { ...state, round1Completed: true };
}

export function markFreeRoamDiscovered(state: WorldProgressState): WorldProgressState {
  if (state.discoveredFreeRoam) return state;
  return { ...state, discoveredFreeRoam: true };
}

export function collectRune(state: WorldProgressState, realm: RealmId): WorldProgressState {
  if (state.runesCollected.includes(realm)) return state;
  return { ...state, runesCollected: [...state.runesCollected, realm] };
}

export function getUnsocketedRunes(state: WorldProgressState): RealmId[] {
  return state.runesCollected.filter((r) => !state.runesSocketed.includes(r));
}

export function socketNextRunes(state: WorldProgressState): {
  nextState: WorldProgressState;
  newlySocketed: RealmId[];
  triggeredCoronation: boolean;
} {
  const unsocketed = getUnsocketedRunes(state);
  if (unsocketed.length === 0) {
    return { nextState: state, newlySocketed: [], triggeredCoronation: false };
  }
  const runesSocketed = [...state.runesSocketed, ...unsocketed];
  const allSocketed = runesSocketed.length === ALL_REALMS.length;
  const triggeredCoronation = allSocketed && !state.isKingOfTheBeach;
  return {
    nextState: {
      ...state,
      runesSocketed,
      isKingOfTheBeach: state.isKingOfTheBeach || allSocketed,
    },
    newlySocketed: unsocketed,
    triggeredCoronation,
  };
}

export function findKitten(state: WorldProgressState, kitten: KittenId): WorldProgressState {
  if (state.kittensFound.includes(kitten)) return state;
  return { ...state, kittensFound: [...state.kittensFound, kitten] };
}

export function recordNpcMemory(
  state: WorldProgressState,
  npc: NpcId,
  summary: string
): WorldProgressState {
  const trimmed = summary.trim();
  if (!trimmed) return state;
  const prev = state.npcMemories[npc] ?? [];
  const next = [...prev, trimmed].slice(-6);
  return {
    ...state,
    npcMemories: {
      ...state.npcMemories,
      [npc]: next,
    },
  };
}

export interface IslandQuestGuide {
  runesCollected: number;
  runesSocketed: number;
  runesTotal: number;
  kittensFound: number;
  kittensTotal: number;
  unsocketedCount: number;
  nextRealm: RealmId | null;
  nextLabel: string;
}

const REALM_LOCATION_HINT: Record<RealmId, string> = {
  sand: 'Buster · Cove Board',
  castle: 'Pinchy · East Pavilion',
  surf: 'Sammy & Pip · West Surf',
  sky: 'Squawk · West Pier',
  deep: 'Barnacle · Tide Pools',
};

/**
 * Returns deterministic next-step island progression guidance for the exploration HUD and NPCs.
 */
export function getIslandQuestGuide(state: WorldProgressState): IslandQuestGuide {
  const unsocketed = getUnsocketedRunes(state);
  const remainingRealms = ALL_REALMS.filter((r) => !state.runesCollected.includes(r));
  const nextRealm = remainingRealms[0] ?? null;
  const remainingKittens = ALL_KITTENS.length - state.kittensFound.length;

  let nextLabel = 'King of the Beach!';
  if (!state.isKingOfTheBeach) {
    if (unsocketed.length > 0 && remainingRealms.length === 0) {
      nextLabel = `Socket ${unsocketed.length} Rune(s) · Shrine (SE)`;
    } else if (nextRealm) {
      nextLabel = REALM_LOCATION_HINT[nextRealm];
    } else if (remainingKittens > 0) {
      nextLabel = `Find ${remainingKittens} Kitten(s)`;
    }
  }

  return {
    runesCollected: state.runesCollected.length,
    runesSocketed: state.runesSocketed.length,
    runesTotal: ALL_REALMS.length,
    kittensFound: state.kittensFound.length,
    kittensTotal: ALL_KITTENS.length,
    unsocketedCount: unsocketed.length,
    nextRealm,
    nextLabel,
  };
}

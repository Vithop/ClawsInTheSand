export type RealmId = 'sand' | 'castle' | 'surf' | 'sky' | 'deep';
export type KittenId = 'dune' | 'pier' | 'castle' | 'lagoon' | 'headland';
export type NpcId = 'buster' | 'pinchy' | 'chompers_inky' | 'squawk' | 'barnacle';

export const WORLD_PROGRESS_STORAGE_KEY = 'claws_in_the_sand_rpg_v1';
export const FEEDBACK_URL =
  'https://github.com/Vithop/ClawsInTheSand/issues/new?title=Claws+in+the+Sand+v1.9.1+Playtest+Feedback';

export const REALM_IDS: RealmId[] = ['sand', 'castle', 'surf', 'sky', 'deep'];
export const KITTEN_IDS: KittenId[] = ['dune', 'pier', 'castle', 'lagoon', 'headland'];
export const NPC_IDS: NpcId[] = ['buster', 'pinchy', 'chompers_inky', 'squawk', 'barnacle'];

export interface RealmMeta {
  id: RealmId;
  label: string;
  runeName: string;
  npcId: NpcId;
  npcName: string;
  minigameName: string;
  emoji: string;
  colorHex: string;
  runeColorHex: number;
  socketIndex: number;
}

export const REALM_METADATA: Record<RealmId, RealmMeta> = {
  sand: {
    id: 'sand',
    label: 'Sand Realm',
    runeName: 'Amber Sand Rune',
    npcId: 'buster',
    npcName: 'Buster',
    minigameName: 'Sand Tic-Tac-Toe',
    emoji: '🟠',
    colorHex: '#f59e0b',
    runeColorHex: 0xf59e0b,
    socketIndex: 0,
  },
  castle: {
    id: 'castle',
    label: 'Castle Realm',
    runeName: 'Coral Castle Rune',
    npcId: 'pinchy',
    npcName: 'Pinchy',
    minigameName: 'Shell Shuffle',
    emoji: '🔴',
    colorHex: '#f43f5e',
    runeColorHex: 0xf43f5e,
    socketIndex: 1,
  },
  surf: {
    id: 'surf',
    label: 'Surf Realm',
    runeName: 'Azure Surf Rune',
    npcId: 'chompers_inky',
    npcName: 'Chompers & Inky',
    minigameName: 'Beach Volleyball',
    emoji: '🔵',
    colorHex: '#0ea5e9',
    runeColorHex: 0x0ea5e9,
    socketIndex: 2,
  },
  sky: {
    id: 'sky',
    label: 'Sky Realm',
    runeName: 'Pearl Sky Rune',
    npcId: 'squawk',
    npcName: 'Captain Squawk',
    minigameName: 'Conch Melody',
    emoji: '⚪',
    colorHex: '#e2e8f0',
    runeColorHex: 0xf8fafc,
    socketIndex: 3,
  },
  deep: {
    id: 'deep',
    label: 'Deep Realm',
    runeName: 'Emerald Deep Rune',
    npcId: 'barnacle',
    npcName: 'Barnacle',
    minigameName: 'Shell Connect-4',
    emoji: '🟢',
    colorHex: '#10b981',
    runeColorHex: 0x10b981,
    socketIndex: 4,
  },
};

export interface KittenMeta {
  id: KittenId;
  name: string;
  landmarkLabel: string;
  position: [number, number, number];
}

export const HIDDEN_KITTEN_LOCATIONS: Record<KittenId, KittenMeta> = {
  dune: {
    id: 'dune',
    name: 'Sandy Paws',
    landmarkLabel: 'South Dune Palm',
    position: [-4.6, 0, 6.4],
  },
  pier: {
    id: 'pier',
    name: 'Driftwood Pip',
    landmarkLabel: 'Driftwood Pier',
    position: [-12.4, 0, 4.6],
  },
  castle: {
    id: 'castle',
    name: 'Moat Whisker',
    landmarkLabel: 'Sandcastle Wall',
    position: [11.8, 0, 4.1],
  },
  lagoon: {
    id: 'lagoon',
    name: 'Kelp Bean',
    landmarkLabel: 'Tide-Pool Lagoon',
    position: [9.4, 0, 9.6],
  },
  headland: {
    id: 'headland',
    name: 'Starlight Purr',
    landmarkLabel: 'Eastern Headland',
    position: [16.2, 0, 3.8],
  },
};

export interface WorldProgressState {
  version: 1;
  hasDiscoveredExploration: boolean;
  hasSeenDiscoveryNudge: boolean;
  roundsCompleted: number;
  realmsWon: Record<RealmId, boolean>;
  runesCollected: Record<RealmId, boolean>;
  runesPlaced: Record<RealmId, boolean>;
  kittensFound: Record<KittenId, boolean>;
  isKingOfTheBeach: boolean;
  npcMemories: Record<NpcId, string[]>;
}

function emptyRealmFlags(): Record<RealmId, boolean> {
  return { sand: false, castle: false, surf: false, sky: false, deep: false };
}

function emptyKittenFlags(): Record<KittenId, boolean> {
  return { dune: false, pier: false, castle: false, lagoon: false, headland: false };
}

function emptyNpcMemories(): Record<NpcId, string[]> {
  return { buster: [], pinchy: [], chompers_inky: [], squawk: [], barnacle: [] };
}

export function createDefaultWorldProgress(): WorldProgressState {
  return {
    version: 1,
    hasDiscoveredExploration: false,
    hasSeenDiscoveryNudge: false,
    roundsCompleted: 0,
    realmsWon: emptyRealmFlags(),
    runesCollected: emptyRealmFlags(),
    runesPlaced: emptyRealmFlags(),
    kittensFound: emptyKittenFlags(),
    isKingOfTheBeach: false,
    npcMemories: emptyNpcMemories(),
  };
}

function sanitizeRealmFlags(raw: unknown): Record<RealmId, boolean> {
  const base = emptyRealmFlags();
  if (!raw || typeof raw !== 'object') return base;
  const record = raw as Record<string, unknown>;
  for (const id of REALM_IDS) {
    base[id] = Boolean(record[id]);
  }
  return base;
}

function sanitizeKittenFlags(raw: unknown): Record<KittenId, boolean> {
  const base = emptyKittenFlags();
  if (!raw || typeof raw !== 'object') return base;
  const record = raw as Record<string, unknown>;
  for (const id of KITTEN_IDS) {
    base[id] = Boolean(record[id]);
  }
  return base;
}

function sanitizeNpcMemories(raw: unknown): Record<NpcId, string[]> {
  const base = emptyNpcMemories();
  if (!raw || typeof raw !== 'object') return base;
  const record = raw as Record<string, unknown>;
  for (const id of NPC_IDS) {
    const arr = record[id];
    if (Array.isArray(arr)) {
      base[id] = arr.filter((v): v is string => typeof v === 'string').slice(-6);
    }
  }
  return base;
}

export function loadWorldProgress(): WorldProgressState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(WORLD_PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorldProgressState>;
        const realmsWon = sanitizeRealmFlags(parsed.realmsWon);
        const runesCollected = sanitizeRealmFlags(parsed.runesCollected);
        const runesPlaced = sanitizeRealmFlags(parsed.runesPlaced);
        for (const id of REALM_IDS) {
          if (runesPlaced[id]) {
            runesCollected[id] = true;
            realmsWon[id] = true;
          }
          if (realmsWon[id]) {
            runesCollected[id] = true;
          }
        }
        const allPlaced = REALM_IDS.every((id) => runesPlaced[id]);
        return {
          version: 1,
          hasDiscoveredExploration: Boolean(parsed.hasDiscoveredExploration),
          hasSeenDiscoveryNudge: Boolean(parsed.hasSeenDiscoveryNudge),
          roundsCompleted: Math.max(0, Math.trunc(Number(parsed.roundsCompleted) || 0)),
          realmsWon,
          runesCollected,
          runesPlaced,
          kittensFound: sanitizeKittenFlags(parsed.kittensFound),
          isKingOfTheBeach: Boolean(parsed.isKingOfTheBeach) || allPlaced,
          npcMemories: sanitizeNpcMemories(parsed.npcMemories),
        };
      }
    }
  } catch {
    // Fallback cleanly on storage or JSON errors
  }
  return createDefaultWorldProgress();
}

export function saveWorldProgress(state: WorldProgressState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WORLD_PROGRESS_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function resetWorldProgress(): WorldProgressState {
  const fresh = createDefaultWorldProgress();
  saveWorldProgress(fresh);
  return fresh;
}

export function markExplorationDiscovered(state: WorldProgressState): WorldProgressState {
  if (state.hasDiscoveredExploration && state.hasSeenDiscoveryNudge) return state;
  return {
    ...state,
    hasDiscoveredExploration: true,
    hasSeenDiscoveryNudge: true,
  };
}

export function markDiscoveryNudgeSeen(state: WorldProgressState): WorldProgressState {
  if (state.hasSeenDiscoveryNudge) return state;
  return { ...state, hasSeenDiscoveryNudge: true };
}

export function recordBoardRoundCompleted(
  state: WorldProgressState,
  catWon: boolean
): WorldProgressState {
  const nextRounds = state.roundsCompleted + 1;
  if (!catWon) {
    return { ...state, roundsCompleted: nextRounds };
  }
  return {
    ...state,
    roundsCompleted: nextRounds,
    realmsWon: { ...state.realmsWon, sand: true },
    runesCollected: { ...state.runesCollected, sand: true },
  };
}

export function awardRealmVictory(state: WorldProgressState, realm: RealmId): WorldProgressState {
  return {
    ...state,
    hasDiscoveredExploration: true,
    hasSeenDiscoveryNudge: true,
    realmsWon: { ...state.realmsWon, [realm]: true },
    runesCollected: { ...state.runesCollected, [realm]: true },
  };
}

export interface PlaceRunesResult {
  nextState: WorldProgressState;
  newlyPlaced: RealmId[];
  totalPlaced: number;
  allFivePlaced: boolean;
  justCrowned: boolean;
}

export function placeCarriedRunesAtShrine(state: WorldProgressState): PlaceRunesResult {
  const newlyPlaced = REALM_IDS.filter(
    (id) => state.runesCollected[id] && !state.runesPlaced[id]
  );
  if (newlyPlaced.length === 0) {
    const totalPlaced = REALM_IDS.filter((id) => state.runesPlaced[id]).length;
    return {
      nextState: state,
      newlyPlaced: [],
      totalPlaced,
      allFivePlaced: totalPlaced === REALM_IDS.length,
      justCrowned: false,
    };
  }

  const nextPlaced = { ...state.runesPlaced };
  for (const id of newlyPlaced) {
    nextPlaced[id] = true;
  }
  const totalPlaced = REALM_IDS.filter((id) => nextPlaced[id]).length;
  const allFivePlaced = totalPlaced === REALM_IDS.length;
  const justCrowned = allFivePlaced && !state.isKingOfTheBeach;

  const nextState: WorldProgressState = {
    ...state,
    hasDiscoveredExploration: true,
    runesPlaced: nextPlaced,
    isKingOfTheBeach: state.isKingOfTheBeach || allFivePlaced,
  };

  return {
    nextState,
    newlyPlaced,
    totalPlaced,
    allFivePlaced,
    justCrowned,
  };
}

export function markKittenFound(
  state: WorldProgressState,
  kittenId: KittenId
): { nextState: WorldProgressState; newlyFound: boolean; totalFound: number } {
  const already = state.kittensFound[kittenId];
  const nextKittens = already ? state.kittensFound : { ...state.kittensFound, [kittenId]: true };
  const totalFound = KITTEN_IDS.filter((id) => nextKittens[id]).length;
  if (already) {
    return { nextState: state, newlyFound: false, totalFound };
  }
  return {
    nextState: {
      ...state,
      hasDiscoveredExploration: true,
      kittensFound: nextKittens,
    },
    newlyFound: true,
    totalFound,
  };
}

export function appendNpcMemory(
  state: WorldProgressState,
  npcId: NpcId,
  note: string,
  maxNotes = 6
): WorldProgressState {
  const cleaned = note.trim().slice(0, 140);
  if (!cleaned) return state;
  const existing = state.npcMemories[npcId] ?? [];
  if (existing[existing.length - 1] === cleaned) return state;
  const nextList = [...existing, cleaned].slice(-maxNotes);
  return {
    ...state,
    npcMemories: {
      ...state.npcMemories,
      [npcId]: nextList,
    },
  };
}

export function getWorldProgressSummary(state: WorldProgressState) {
  const carriedRunes = REALM_IDS.filter((id) => state.runesCollected[id] && !state.runesPlaced[id]);
  const collectedRunes = REALM_IDS.filter((id) => state.runesCollected[id]);
  const placedRunes = REALM_IDS.filter((id) => state.runesPlaced[id]);
  const foundKittens = KITTEN_IDS.filter((id) => state.kittensFound[id]);
  return {
    carriedRunes,
    collectedCount: collectedRunes.length,
    placedCount: placedRunes.length,
    kittensFoundCount: foundKittens.length,
    totalRealms: REALM_IDS.length,
    totalKittens: KITTEN_IDS.length,
  };
}

import type { StorageLike } from '../souvenirs';

export const RPG_SANDBOX_STORAGE_KEY = 'claws_rpg_sandbox_v1';
export const MAX_SHELL_CHARMS = 5;
export const LOW_TIDE_CHARM_REQUIRED_WINS = 5;
export const LOW_TIDE_CHARM_DURATION_MS = 45_000;
export const LOW_TIDE_CHARM_COOLDOWN_MS = 60_000;

export type MasteryTrack = 'claw' | 'agility' | 'bond' | 'nose';
export type MasteryLevel = 1 | 2 | 3;
export type CraftingMaterial = 'seaGlass' | 'driftwood' | 'shells';

export interface ActiveBottleQuest {
  id: string;
  progress: number;
  target: number;
}

export interface RpgSandboxState {
  version: 1;
  xp: Record<MasteryTrack, number>;
  activeTotemPerks: string[];
  shellCharms: number;
  materials: Record<CraftingMaterial, number>;
  craftedItems: string[];
  dugMounds: string[];
  keepsakesFound: string[];
  riddlesSolved: string[];
  activeBottleQuest: ActiveBottleQuest | null;
  completedBottleQuests: string[];
  completedPhotoQuests: string[];
  stickersUnlocked: string[];
  reefFishDiscovered: string[];
  constellationsFound: string[];
  sandcastleLevel: 0 | 1 | 2 | 3;
  placedLanterns: number[];
  dailyPromptCompletedDate: string | null;
  campStyle: {
    umbrella: number;
    towel: number;
  };
}

export function createDefaultRpgSandboxState(): RpgSandboxState {
  return {
    version: 1,
    xp: { claw: 0, agility: 0, bond: 0, nose: 0 },
    activeTotemPerks: [],
    shellCharms: 0,
    materials: { seaGlass: 0, driftwood: 0, shells: 0 },
    craftedItems: [],
    dugMounds: [],
    keepsakesFound: [],
    riddlesSolved: [],
    activeBottleQuest: null,
    completedBottleQuests: [],
    completedPhotoQuests: [],
    stickersUnlocked: [],
    reefFishDiscovered: [],
    constellationsFound: [],
    sandcastleLevel: 0,
    placedLanterns: [],
    dailyPromptCompletedDate: null,
    campStyle: { umbrella: 0, towel: 0 },
  };
}

/**
 * Mastery XP Tiers (Section 7.2): L1 = 0..4, L2 = 5..14, L3 = 15+
 */
export function getMasteryLevel(xp: number): MasteryLevel {
  if (!Number.isFinite(xp) || xp < 5) return 1;
  if (xp < 15) return 2;
  return 3;
}

export function getClawDigSwipesRequired(clawXp: number): 3 | 2 | 1 {
  const level = getMasteryLevel(clawXp);
  if (level === 3) return 1;
  if (level === 2) return 2;
  return 3;
}

export function getCatSenseRadius(noseXp: number): 14 | 24 | 40 {
  const level = getMasteryLevel(noseXp);
  if (level === 3) return 40;
  if (level === 2) return 24;
  return 14;
}

export function getBondPerks(bondXp: number): {
  busterRollover: boolean;
  doubleHearts: boolean;
  pinchyDance: boolean;
  rareGiftReactions: boolean;
} {
  const level = getMasteryLevel(bondXp);
  return {
    busterRollover: level >= 2,
    doubleHearts: level >= 2,
    pinchyDance: level >= 3,
    rareGiftReactions: level >= 3,
  };
}

export function canActivateLowTideCharm(
  catWins: number,
  lastActivatedAtMs: number | null,
  nowMs: number,
): boolean {
  if (catWins < LOW_TIDE_CHARM_REQUIRED_WINS) {
    return false;
  }
  if (lastActivatedAtMs === null) {
    return true;
  }
  return nowMs - lastActivatedAtMs >= LOW_TIDE_CHARM_COOLDOWN_MS;
}

export function isLowTideCharmActive(lastActivatedAtMs: number | null, nowMs: number): boolean {
  if (lastActivatedAtMs === null) return false;
  const elapsed = nowMs - lastActivatedAtMs;
  return elapsed >= 0 && elapsed < LOW_TIDE_CHARM_DURATION_MS;
}

export function addMasteryXp(
  state: RpgSandboxState,
  track: MasteryTrack,
  amount: number,
): RpgSandboxState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  return {
    ...state,
    xp: {
      ...state.xp,
      [track]: state.xp[track] + Math.floor(amount),
    },
  };
}

export function addShellCharm(state: RpgSandboxState, count = 1): RpgSandboxState {
  if (!Number.isFinite(count) || count <= 0) return state;
  return {
    ...state,
    shellCharms: Math.min(MAX_SHELL_CHARMS, state.shellCharms + Math.floor(count)),
  };
}

export function spendShellCharm(state: RpgSandboxState): {
  state: RpgSandboxState;
  spent: boolean;
} {
  if (state.shellCharms <= 0) {
    return { state, spent: false };
  }
  return {
    state: { ...state, shellCharms: state.shellCharms - 1 },
    spent: true,
  };
}

export function addCraftingMaterials(
  state: RpgSandboxState,
  delta: Partial<Record<CraftingMaterial, number>>,
): RpgSandboxState {
  return {
    ...state,
    materials: {
      seaGlass: Math.max(0, state.materials.seaGlass + Math.floor(delta.seaGlass ?? 0)),
      driftwood: Math.max(0, state.materials.driftwood + Math.floor(delta.driftwood ?? 0)),
      shells: Math.max(0, state.materials.shells + Math.floor(delta.shells ?? 0)),
    },
  };
}

export function toggleTotemPerk(state: RpgSandboxState, perkId: string): RpgSandboxState {
  const exists = state.activeTotemPerks.includes(perkId);
  return {
    ...state,
    activeTotemPerks: exists
      ? state.activeTotemPerks.filter((id) => id !== perkId)
      : [...state.activeTotemPerks, perkId],
  };
}

export function recordDugMound(
  state: RpgSandboxState,
  moundId: string,
): {
  state: RpgSandboxState;
  newlyDug: boolean;
} {
  if (state.dugMounds.includes(moundId)) {
    return { state, newlyDug: false };
  }
  const withXp = addMasteryXp(addShellCharm(state, 1), 'claw', 2);
  return {
    state: {
      ...withXp,
      dugMounds: [...withXp.dugMounds, moundId],
    },
    newlyDug: true,
  };
}

export function upgradeSandcastle(state: RpgSandboxState): RpgSandboxState {
  if (state.sandcastleLevel >= 3) return state;
  return {
    ...state,
    sandcastleLevel: (state.sandcastleLevel + 1) as 0 | 1 | 2 | 3,
  };
}

export function toggleLanternSlot(state: RpgSandboxState, slotIndex: number): RpgSandboxState {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 2) return state;
  const exists = state.placedLanterns.includes(slotIndex);
  return {
    ...state,
    placedLanterns: exists
      ? state.placedLanterns.filter((s) => s !== slotIndex)
      : [...state.placedLanterns, slotIndex].sort((a, b) => a - b),
  };
}

export function discoverReefFish(state: RpgSandboxState, fishId: string): RpgSandboxState {
  if (state.reefFishDiscovered.includes(fishId)) return state;
  return {
    ...state,
    reefFishDiscovered: [...state.reefFishDiscovered, fishId],
  };
}

export function discoverConstellation(
  state: RpgSandboxState,
  constellationId: string,
): RpgSandboxState {
  if (state.constellationsFound.includes(constellationId)) return state;
  return {
    ...state,
    constellationsFound: [...state.constellationsFound, constellationId],
  };
}

export function setCampStyle(
  state: RpgSandboxState,
  style: Partial<{ umbrella: number; towel: number }>,
): RpgSandboxState {
  return {
    ...state,
    campStyle: {
      umbrella: style.umbrella ?? state.campStyle.umbrella,
      towel: style.towel ?? state.campStyle.towel,
    },
  };
}

function toNonNegInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}

function toStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return Array.from(new Set(v.filter((item): item is string => typeof item === 'string')));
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

export function loadRpgSandboxState(storage?: StorageLike): RpgSandboxState {
  const store = resolveStorage(storage);
  if (!store) return createDefaultRpgSandboxState();

  try {
    const raw = store.getItem(RPG_SANDBOX_STORAGE_KEY);
    if (!raw) return createDefaultRpgSandboxState();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return createDefaultRpgSandboxState();

    const rawXp = (parsed.xp && typeof parsed.xp === 'object' ? parsed.xp : {}) as Record<
      string,
      unknown
    >;
    const rawMat = (
      parsed.materials && typeof parsed.materials === 'object' ? parsed.materials : {}
    ) as Record<string, unknown>;
    const rawCamp = (
      parsed.campStyle && typeof parsed.campStyle === 'object' ? parsed.campStyle : {}
    ) as Record<string, unknown>;

    let activeBottleQuest: ActiveBottleQuest | null = null;
    if (parsed.activeBottleQuest && typeof parsed.activeBottleQuest === 'object') {
      const q = parsed.activeBottleQuest as Record<string, unknown>;
      if (typeof q.id === 'string' && typeof q.target === 'number' && q.target > 0) {
        activeBottleQuest = {
          id: q.id,
          progress: Math.min(Math.floor(q.target), toNonNegInt(q.progress)),
          target: Math.floor(q.target),
        };
      }
    }

    const rawCastle = toNonNegInt(parsed.sandcastleLevel);
    const sandcastleLevel = Math.min(3, rawCastle) as 0 | 1 | 2 | 3;
    const placedLanterns = Array.isArray(parsed.placedLanterns)
      ? Array.from(
          new Set(
            parsed.placedLanterns.filter(
              (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 2,
            ),
          ),
        ).sort((a, b) => a - b)
      : [];

    return {
      version: 1,
      xp: {
        claw: toNonNegInt(rawXp.claw),
        agility: toNonNegInt(rawXp.agility),
        bond: toNonNegInt(rawXp.bond),
        nose: toNonNegInt(rawXp.nose),
      },
      activeTotemPerks: toStringArray(parsed.activeTotemPerks),
      shellCharms: Math.min(MAX_SHELL_CHARMS, toNonNegInt(parsed.shellCharms)),
      materials: {
        seaGlass: toNonNegInt(rawMat.seaGlass),
        driftwood: toNonNegInt(rawMat.driftwood),
        shells: toNonNegInt(rawMat.shells),
      },
      craftedItems: toStringArray(parsed.craftedItems),
      dugMounds: toStringArray(parsed.dugMounds),
      keepsakesFound: toStringArray(parsed.keepsakesFound),
      riddlesSolved: toStringArray(parsed.riddlesSolved),
      activeBottleQuest,
      completedBottleQuests: toStringArray(parsed.completedBottleQuests),
      completedPhotoQuests: toStringArray(parsed.completedPhotoQuests),
      stickersUnlocked: toStringArray(parsed.stickersUnlocked),
      reefFishDiscovered: toStringArray(parsed.reefFishDiscovered),
      constellationsFound: toStringArray(parsed.constellationsFound),
      sandcastleLevel,
      placedLanterns,
      dailyPromptCompletedDate:
        typeof parsed.dailyPromptCompletedDate === 'string'
          ? parsed.dailyPromptCompletedDate
          : null,
      campStyle: {
        umbrella: toNonNegInt(rawCamp.umbrella),
        towel: toNonNegInt(rawCamp.towel),
      },
    };
  } catch {
    return createDefaultRpgSandboxState();
  }
}

export function saveRpgSandboxState(state: RpgSandboxState, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(RPG_SANDBOX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors cleanly
  }
}

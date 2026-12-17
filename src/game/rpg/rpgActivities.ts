import { addMasteryXp, type CraftingMaterial, type RpgSandboxState } from './rpgSandboxStore';

export type TimeOfDay = 'sunny' | 'sunset' | 'starlight';

export interface CraftingRecipe {
  id: 'wind_chime' | 'castle_flag' | 'jar_lantern';
  name: string;
  cost: Partial<Record<CraftingMaterial, number>>;
  description: string;
}

export interface BottleQuestDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardTrack: 'claw' | 'agility' | 'bond' | 'nose';
  rewardXp: number;
}

export interface PhotoQuestDefinition {
  id: string;
  title: string;
  subjectLabel: string;
  hint: string;
  requiredSky?: TimeOfDay;
}

export interface PhotoFrustumSample {
  ndcX: number;
  ndcY: number;
  ndcZ: number;
  distanceMeters: number;
  predicateMet: boolean;
}

export type CoveRiddleId =
  'riddle_starlight_tidepool' | 'riddle_shrine_bow' | 'riddle_sunset_fetch';

export interface CoveRiddleDefinition {
  id: CoveRiddleId;
  clue: string;
  rewardSticker: string;
}

export interface CoveRiddleContext {
  pettedPinchyRecently: boolean;
  inTidePool: boolean;
  timeOfDay: TimeOfDay;
  crouching: boolean;
  facingShrine: boolean;
  runesCollectedCount: number;
  busterFetchedBallAtSunset: boolean;
}

export interface KeepsakeDefinition {
  id: 'brass_bell' | 'postcard' | 'driftwood_key' | 'sea_glass_charm' | 'sailor_button';
  name: string;
  lore: string;
  position: readonly [number, number, number];
}

export interface DailyCozyPrompt {
  dateKey: string;
  id: string;
  title: string;
  description: string;
}

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'wind_chime',
    name: 'Shell Wind Chime',
    cost: { shells: 2, driftwood: 1 },
    description: 'Hangs in the Beach Camp palm canopy with soft pentatonic chimes.',
  },
  {
    id: 'castle_flag',
    name: 'Sea-Glass Castle Flag',
    cost: { seaGlass: 2, driftwood: 1 },
    description: 'Crowning pennant for the repaired cove sandcastle.',
  },
  {
    id: 'jar_lantern',
    name: 'Tide Jar Lantern',
    cost: { seaGlass: 2, shells: 1 },
    description: 'Warm amber beach lantern that glows brightly under Starlight.',
  },
];

export const BOTTLE_QUESTS: readonly BottleQuestDefinition[] = [
  {
    id: 'bounce_ball_5',
    title: 'Beach Ball Booper',
    description: 'Boop the striped beach ball 5 times.',
    target: 5,
    rewardTrack: 'agility',
    rewardXp: 3,
  },
  {
    id: 'pet_buster_sunset',
    title: 'Golden Hour Scritches',
    description: 'Pet Buster during Sunset.',
    target: 1,
    rewardTrack: 'bond',
    rewardXp: 4,
  },
  {
    id: 'dig_2_mounds',
    title: 'Sand Sleuth',
    description: 'Dig up 2 buried treasure sand mounds.',
    target: 2,
    rewardTrack: 'claw',
    rewardXp: 4,
  },
  {
    id: 'gift_buster_prop',
    title: 'Beachcomber Gift',
    description: 'Carry a shell or bone to Buster and gift it with [E].',
    target: 1,
    rewardTrack: 'bond',
    rewardXp: 5,
  },
];

export const PHOTO_QUESTS: readonly PhotoQuestDefinition[] = [
  {
    id: 'photo_sunset_shark',
    title: 'Sunset Fin Silhouette',
    subjectLabel: 'Captain Shark at Sunset',
    hint: 'Frame the offshore Shark while the sky is set to Sunset.',
    requiredSky: 'sunset',
  },
  {
    id: 'photo_buster_hop',
    title: 'Happy Beach Pup',
    subjectLabel: 'Buster Hopping',
    hint: 'Snap a joyful close-up of Buster near the sand board or camp.',
  },
  {
    id: 'photo_grand_sandcastle',
    title: 'Turrets by the Tide',
    subjectLabel: 'Grand Sandcastle',
    hint: 'Capture Pinchy’s grand sandcastle from the sunlit beach.',
  },
  {
    id: 'photo_starlight_shrine',
    title: 'Moonlit Shrine',
    subjectLabel: 'Cat-Ear Beach Shrine under Starlight',
    hint: 'Photograph the headland Shrine while the sky is Starlight.',
    requiredSky: 'starlight',
  },
];

export const COVE_RIDDLES: readonly CoveRiddleDefinition[] = [
  {
    id: 'riddle_starlight_tidepool',
    clue: 'Greet Pinchy with a friendly tap, then visit the rocky tide pool beneath the stars.',
    rewardSticker: 'sticker_moon_crab',
  },
  {
    id: 'riddle_shrine_bow',
    clue: 'Crouch humbly before the Cat-Ear Shrine once a single Realm Shell Rune is yours.',
    rewardSticker: 'sticker_shrine_bow',
  },
  {
    id: 'riddle_sunset_fetch',
    clue: 'Send the striped beach ball rolling to Buster for a game of fetch at Sunset.',
    rewardSticker: 'sticker_sunset_fetch',
  },
];

export const LOST_KEEPSAKES: readonly KeepsakeDefinition[] = [
  {
    id: 'brass_bell',
    name: 'Tarnished Brass Bell',
    lore: 'Dropped by Captain Squawk near the weathered driftwood pier.',
    position: [-13.2, 0.43, 2.2],
  },
  {
    id: 'postcard',
    name: 'Salt-Curled Postcard',
    lore: 'Stamped "Wish You Were Purring Here" beside the Castle dunes.',
    position: [11.4, 0.04, 2.6],
  },
  {
    id: 'driftwood_key',
    name: 'Carved Driftwood Key',
    lore: 'Balanced atop the scouting log overlooking the palm cove.',
    position: [5.7, 0.6, 9.35],
  },
  {
    id: 'sea_glass_charm',
    name: 'Turquoise Sea-Glass Charm',
    lore: 'Polished smooth by a hundred tides inside the rocky tide pool.',
    position: [16.2, 0.02, -0.8],
  },
  {
    id: 'sailor_button',
    name: 'Golden Sailor Button',
    lore: 'Tucked into warm sand behind the Beach Camp driftwood arch.',
    position: [-1.8, 0.04, 12.6],
  },
];

export const COVE_STICKERS: readonly { id: string; label: string }[] = [
  { id: 'sticker_first_fish', label: 'Sunlit Sardine' },
  { id: 'sticker_buddy_combo', label: 'Best Beach Buddies' },
  { id: 'sticker_moon_crab', label: 'Starlight Crab' },
  { id: 'sticker_shrine_bow', label: 'Shrine Reverence' },
  { id: 'sticker_sunset_fetch', label: 'Golden Fetch' },
  { id: 'sticker_all_keepsakes', label: 'Cove Archivist' },
];

const DAILY_PROMPT_POOL: readonly { id: string; title: string; description: string }[] = [
  {
    id: 'daily_win_buster',
    title: 'Friendly Sand Duel',
    description: 'Carve a victory against Buster in Sand Tic-Tac-Toe.',
  },
  {
    id: 'daily_snap_postcard',
    title: 'Cove Photographer',
    description: 'Open Photo Mode [K] and frame any island landmark.',
  },
  {
    id: 'daily_sketch_sand',
    title: 'Paw-Print Doodle',
    description: 'Enter Free Sand Sketching [F] and doodle along the shoreline.',
  },
  {
    id: 'daily_pet_buddies',
    title: 'Purrs & Tail Wags',
    description: 'Trigger a Best Beach Buddies combo with Buster.',
  },
  {
    id: 'daily_cat_sense',
    title: 'Follow the Scent',
    description: 'Use Cat-Sense [Q] to locate a hidden mound or bottle.',
  },
];

export function canCraftRecipe(state: RpgSandboxState, recipeId: CraftingRecipe['id']): boolean {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  return (
    state.materials.seaGlass >= (recipe.cost.seaGlass ?? 0) &&
    state.materials.driftwood >= (recipe.cost.driftwood ?? 0) &&
    state.materials.shells >= (recipe.cost.shells ?? 0)
  );
}

export function craftRecipe(
  state: RpgSandboxState,
  recipeId: CraftingRecipe['id'],
): { state: RpgSandboxState; crafted: boolean } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canCraftRecipe(state, recipeId)) {
    return { state, crafted: false };
  }

  const nextCrafted = state.craftedItems.includes(recipeId)
    ? state.craftedItems
    : [...state.craftedItems, recipeId];

  return {
    state: {
      ...state,
      materials: {
        seaGlass: state.materials.seaGlass - (recipe.cost.seaGlass ?? 0),
        driftwood: state.materials.driftwood - (recipe.cost.driftwood ?? 0),
        shells: state.materials.shells - (recipe.cost.shells ?? 0),
      },
      craftedItems: nextCrafted,
    },
    crafted: true,
  };
}

export function startBottleQuest(state: RpgSandboxState, questId: string): RpgSandboxState {
  const def = BOTTLE_QUESTS.find((q) => q.id === questId);
  if (!def) return state;
  return {
    ...state,
    activeBottleQuest: { id: def.id, progress: 0, target: def.target },
  };
}

export function advanceBottleQuest(
  state: RpgSandboxState,
  questId: string,
  amount = 1,
): { state: RpgSandboxState; completed: boolean } {
  const active = state.activeBottleQuest;
  if (!active || active.id !== questId || amount <= 0) {
    return { state, completed: false };
  }

  const nextProgress = Math.min(active.target, active.progress + Math.floor(amount));
  if (nextProgress < active.target) {
    return {
      state: {
        ...state,
        activeBottleQuest: { ...active, progress: nextProgress },
      },
      completed: false,
    };
  }

  const def = BOTTLE_QUESTS.find((q) => q.id === questId);
  let nextState: RpgSandboxState = {
    ...state,
    activeBottleQuest: null,
    completedBottleQuests: state.completedBottleQuests.includes(questId)
      ? state.completedBottleQuests
      : [...state.completedBottleQuests, questId],
  };
  if (def) {
    nextState = addMasteryXp(nextState, def.rewardTrack, def.rewardXp);
  }
  return { state: nextState, completed: true };
}

/**
 * Photo Quest Frustum Validator (Section 7.2 #52):
 * NDC |x| <= 0.72, |y| <= 0.72, 0 < z < 1, distance in [1.5m, 26m], plus state predicate.
 */
export function validatePhotoQuestShot(sample: PhotoFrustumSample): boolean {
  if (!sample.predicateMet) return false;
  if (
    !Number.isFinite(sample.ndcX) ||
    !Number.isFinite(sample.ndcY) ||
    !Number.isFinite(sample.ndcZ) ||
    !Number.isFinite(sample.distanceMeters)
  ) {
    return false;
  }
  return (
    Math.abs(sample.ndcX) <= 0.72 &&
    Math.abs(sample.ndcY) <= 0.72 &&
    sample.ndcZ > 0 &&
    sample.ndcZ < 1 &&
    sample.distanceMeters >= 1.5 &&
    sample.distanceMeters <= 26.0
  );
}

export function completePhotoQuest(
  state: RpgSandboxState,
  photoQuestId: string,
): { state: RpgSandboxState; newlyCompleted: boolean } {
  if (state.completedPhotoQuests.includes(photoQuestId)) {
    return { state, newlyCompleted: false };
  }
  const withXp = addMasteryXp(state, 'nose', 3);
  return {
    state: {
      ...withXp,
      completedPhotoQuests: [...withXp.completedPhotoQuests, photoQuestId],
    },
    newlyCompleted: true,
  };
}

export function evaluateCoveRiddle(riddleId: CoveRiddleId, ctx: CoveRiddleContext): boolean {
  if (riddleId === 'riddle_starlight_tidepool') {
    return ctx.pettedPinchyRecently && ctx.inTidePool && ctx.timeOfDay === 'starlight';
  }
  if (riddleId === 'riddle_shrine_bow') {
    return ctx.crouching && ctx.facingShrine && ctx.runesCollectedCount >= 1;
  }
  return ctx.busterFetchedBallAtSunset && ctx.timeOfDay === 'sunset';
}

export function unlockSticker(state: RpgSandboxState, stickerId: string): RpgSandboxState {
  if (state.stickersUnlocked.includes(stickerId)) return state;
  return {
    ...state,
    stickersUnlocked: [...state.stickersUnlocked, stickerId],
  };
}

export function solveCoveRiddle(
  state: RpgSandboxState,
  riddleId: CoveRiddleId,
): { state: RpgSandboxState; newlySolved: boolean } {
  if (state.riddlesSolved.includes(riddleId)) {
    return { state, newlySolved: false };
  }
  const def = COVE_RIDDLES.find((r) => r.id === riddleId);
  let next: RpgSandboxState = {
    ...addMasteryXp(state, 'nose', 4),
    riddlesSolved: [...state.riddlesSolved, riddleId],
  };
  if (def) {
    next = unlockSticker(next, def.rewardSticker);
  }
  return { state: next, newlySolved: true };
}

export function collectKeepsake(
  state: RpgSandboxState,
  keepsakeId: KeepsakeDefinition['id'],
): { state: RpgSandboxState; newlyCollected: boolean } {
  if (state.keepsakesFound.includes(keepsakeId)) {
    return { state, newlyCollected: false };
  }
  let next: RpgSandboxState = {
    ...state,
    keepsakesFound: [...state.keepsakesFound, keepsakeId],
  };
  if (next.keepsakesFound.length >= LOST_KEEPSAKES.length) {
    next = unlockSticker(next, 'sticker_all_keepsakes');
  }
  return { state: next, newlyCollected: true };
}

export function getDailyCozyPrompt(isoDate: string): DailyCozyPrompt {
  const dateKey = isoDate.slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = Math.abs(hash) % DAILY_PROMPT_POOL.length;
  const prompt = DAILY_PROMPT_POOL[idx];
  return {
    dateKey,
    ...prompt,
  };
}

export function completeDailyPrompt(
  state: RpgSandboxState,
  isoDate: string,
): { state: RpgSandboxState; newlyCompleted: boolean } {
  const dateKey = isoDate.slice(0, 10);
  if (state.dailyPromptCompletedDate === dateKey) {
    return { state, newlyCompleted: false };
  }
  return {
    state: {
      ...addMasteryXp(state, 'bond', 2),
      dailyPromptCompletedDate: dateKey,
    },
    newlyCompleted: true,
  };
}

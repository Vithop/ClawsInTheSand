import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../souvenirs';
import {
  advanceBottleQuest,
  canCraftRecipe,
  collectKeepsake,
  completeDailyPrompt,
  completePhotoQuest,
  craftRecipe,
  evaluateCoveRiddle,
  getDailyCozyPrompt,
  LOST_KEEPSAKES,
  solveCoveRiddle,
  startBottleQuest,
  validatePhotoQuestShot,
} from './rpgActivities';
import {
  addCraftingMaterials,
  addMasteryXp,
  addShellCharm,
  canActivateLowTideCharm,
  createDefaultRpgSandboxState,
  discoverConstellation,
  discoverReefFish,
  getBondPerks,
  getCatSenseRadius,
  getClawDigSwipesRequired,
  getMasteryLevel,
  isLowTideCharmActive,
  loadRpgSandboxState,
  LOW_TIDE_CHARM_COOLDOWN_MS,
  LOW_TIDE_CHARM_DURATION_MS,
  MAX_SHELL_CHARMS,
  recordDugMound,
  RPG_SANDBOX_STORAGE_KEY,
  saveRpgSandboxState,
  setCampStyle,
  spendShellCharm,
  toggleLanternSlot,
  toggleTotemPerk,
  upgradeSandcastle,
} from './rpgSandboxStore';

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

describe('rpgSandboxStore (mastery XP, low-tide charm, camp & persistence)', () => {
  it('computes L1/L2/L3 mastery curves for claw, nose, and bond accurately', () => {
    expect(getMasteryLevel(0)).toBe(1);
    expect(getMasteryLevel(5)).toBe(2);
    expect(getMasteryLevel(15)).toBe(3);

    expect(getClawDigSwipesRequired(0)).toBe(3);
    expect(getClawDigSwipesRequired(5)).toBe(2);
    expect(getClawDigSwipesRequired(15)).toBe(1);

    expect(getCatSenseRadius(0)).toBe(14);
    expect(getCatSenseRadius(5)).toBe(24);
    expect(getCatSenseRadius(15)).toBe(40);

    expect(getBondPerks(0).busterRollover).toBe(false);
    expect(getBondPerks(5).doubleHearts).toBe(true);
    expect(getBondPerks(5).pinchyDance).toBe(false);
    expect(getBondPerks(15).pinchyDance).toBe(true);
  });

  it('enforces Low-Tide Shell Charm win requirement, active window, and cooldown', () => {
    expect(canActivateLowTideCharm(4, null, 1000)).toBe(false);
    expect(canActivateLowTideCharm(5, null, 1000)).toBe(true);
    expect(canActivateLowTideCharm(5, 1000, 1000 + LOW_TIDE_CHARM_COOLDOWN_MS - 1)).toBe(false);
    expect(canActivateLowTideCharm(5, 1000, 1000 + LOW_TIDE_CHARM_COOLDOWN_MS)).toBe(true);

    expect(isLowTideCharmActive(null, 1000)).toBe(false);
    expect(isLowTideCharmActive(1000, 1000 + LOW_TIDE_CHARM_DURATION_MS - 1)).toBe(true);
    expect(isLowTideCharmActive(1000, 1000 + LOW_TIDE_CHARM_DURATION_MS)).toBe(false);
  });

  it('mutates charms, mounds, camp, lanterns, totem perks, and persists safely', () => {
    let state = createDefaultRpgSandboxState();
    state = addShellCharm(state, 10);
    expect(state.shellCharms).toBe(MAX_SHELL_CHARMS);
    const spent = spendShellCharm(state);
    expect(spent.spent).toBe(true);
    expect(spent.state.shellCharms).toBe(MAX_SHELL_CHARMS - 1);

    const dug = recordDugMound(spent.state, 'mound_1');
    expect(dug.newlyDug).toBe(true);
    expect(dug.state.xp.claw).toBe(2);
    expect(recordDugMound(dug.state, 'mound_1').newlyDug).toBe(false);

    state = toggleTotemPerk(dug.state, 'perk_golden_claws');
    state = upgradeSandcastle(state);
    state = toggleLanternSlot(state, 1);
    state = discoverReefFish(state, 'clown_tang');
    state = discoverConstellation(state, 'great_tabby');
    state = setCampStyle(state, { umbrella: 2, towel: 1 });
    state = addMasteryXp(state, 'agility', 7);

    const store = createMemoryStorage();
    saveRpgSandboxState(state, store);
    expect(loadRpgSandboxState(store)).toEqual(state);

    store.setItem(RPG_SANDBOX_STORAGE_KEY, '{bad');
    expect(loadRpgSandboxState(store)).toEqual(createDefaultRpgSandboxState());
  });
});

describe('rpgActivities (crafting, bottle quests, photo frustum, riddles, keepsakes & daily)', () => {
  it('crafts recipes when materials suffice and deducts exact cost', () => {
    let state = createDefaultRpgSandboxState();
    expect(canCraftRecipe(state, 'wind_chime')).toBe(false);
    expect(craftRecipe(state, 'wind_chime').crafted).toBe(false);

    state = addCraftingMaterials(state, { shells: 2, driftwood: 1, seaGlass: 2 });
    const res = craftRecipe(state, 'wind_chime');
    expect(res.crafted).toBe(true);
    expect(res.state.craftedItems).toContain('wind_chime');
    expect(res.state.materials).toEqual({ seaGlass: 2, driftwood: 0, shells: 0 });
  });

  it('tracks Message-in-a-Bottle quests from start through completion with XP rewards', () => {
    let state = createDefaultRpgSandboxState();
    state = startBottleQuest(state, 'dig_2_mounds');
    expect(state.activeBottleQuest).toEqual({ id: 'dig_2_mounds', progress: 0, target: 2 });

    const step1 = advanceBottleQuest(state, 'dig_2_mounds', 1);
    expect(step1.completed).toBe(false);
    expect(step1.state.activeBottleQuest?.progress).toBe(1);

    const step2 = advanceBottleQuest(step1.state, 'dig_2_mounds', 1);
    expect(step2.completed).toBe(true);
    expect(step2.state.activeBottleQuest).toBeNull();
    expect(step2.state.completedBottleQuests).toContain('dig_2_mounds');
    expect(step2.state.xp.claw).toBe(4);
  });

  it('validates Photo Quest frustum bounds and completes quests cleanly', () => {
    expect(
      validatePhotoQuestShot({
        ndcX: 0.4,
        ndcY: -0.5,
        ndcZ: 0.5,
        distanceMeters: 12,
        predicateMet: true,
      }),
    ).toBe(true);
    expect(
      validatePhotoQuestShot({
        ndcX: 0.8,
        ndcY: 0,
        ndcZ: 0.5,
        distanceMeters: 10,
        predicateMet: true,
      }),
    ).toBe(false);
    expect(
      validatePhotoQuestShot({
        ndcX: 0,
        ndcY: 0,
        ndcZ: 1.05,
        distanceMeters: 10,
        predicateMet: true,
      }),
    ).toBe(false);
    expect(
      validatePhotoQuestShot({
        ndcX: 0,
        ndcY: 0,
        ndcZ: 0.5,
        distanceMeters: 30,
        predicateMet: true,
      }),
    ).toBe(false);

    const completed = completePhotoQuest(createDefaultRpgSandboxState(), 'photo_sunset_shark');
    expect(completed.newlyCompleted).toBe(true);
    expect(completed.state.xp.nose).toBe(3);
  });

  it('evaluates all 3 Cove Riddles, collects 5 keepsakes for sticker, and serves deterministic daily prompts', () => {
    expect(
      evaluateCoveRiddle('riddle_starlight_tidepool', {
        pettedPinchyRecently: true,
        inTidePool: true,
        timeOfDay: 'starlight',
        crouching: false,
        facingShrine: false,
        runesCollectedCount: 0,
        busterFetchedBallAtSunset: false,
      }),
    ).toBe(true);
    expect(
      evaluateCoveRiddle('riddle_shrine_bow', {
        pettedPinchyRecently: false,
        inTidePool: false,
        timeOfDay: 'sunny',
        crouching: true,
        facingShrine: true,
        runesCollectedCount: 1,
        busterFetchedBallAtSunset: false,
      }),
    ).toBe(true);
    expect(
      evaluateCoveRiddle('riddle_sunset_fetch', {
        pettedPinchyRecently: false,
        inTidePool: false,
        timeOfDay: 'sunset',
        crouching: false,
        facingShrine: false,
        runesCollectedCount: 0,
        busterFetchedBallAtSunset: true,
      }),
    ).toBe(true);

    let state = createDefaultRpgSandboxState();
    const solved = solveCoveRiddle(state, 'riddle_shrine_bow');
    expect(solved.newlySolved).toBe(true);
    expect(solved.state.stickersUnlocked).toContain('sticker_shrine_bow');
    state = solved.state;

    for (const k of LOST_KEEPSAKES) {
      state = collectKeepsake(state, k.id).state;
    }
    expect(state.stickersUnlocked).toContain('sticker_all_keepsakes');

    const p1 = getDailyCozyPrompt('2026-12-17');
    const p2 = getDailyCozyPrompt('2026-12-17T23:59:00Z');
    expect(p1).toEqual(p2);

    const daily = completeDailyPrompt(state, '2026-12-17');
    expect(daily.newlyCompleted).toBe(true);
    expect(completeDailyPrompt(daily.state, '2026-12-17').newlyCompleted).toBe(false);
  });
});

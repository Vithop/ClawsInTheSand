import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PET_COOLDOWN_MS,
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
  easeInOutQuad,
  resolveCircleObstacles,
  shouldTriggerBuddyCombo,
} from './interactionGuards';
import { resolveKeyboardAction, type KeyboardGuardInput } from './keyboardActions';
import {
  loadScoreStats,
  loadSouvenirs,
  resetScoreStats,
  saveScoreStats,
  saveSouvenirs,
} from './souvenirs';
import {
  DEFAULT_BEACH_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadBeachSettings,
  saveBeachSettings,
} from '../hooks/useBeachSettings';
import { SceneTelemetryTracker } from './scene/sceneTelemetry';
import { createMockStorage } from './testHelpers';

function baseKeyInput(overrides: Partial<KeyboardGuardInput> = {}): KeyboardGuardInput {
  return {
    key: '1',
    isRepeat: false,
    isFormTarget: false,
    inTitleScreen: false,
    hasModalOpen: false,
    isBagModalOpen: false,
    isImprovementsOpen: false,
    isAnimatingMove: false,
    gameOutcome: 'playing',
    cameraMode: 'board',
    currentTurn: 'cat',
    souvenir: null,
    souvenirCollected: false,
    ...overrides,
  };
}

describe('interactionGuards property tests', () => {
  it('clampDeltaTime always returns finite values within [0, maxDt]', () => {
    fc.assert(
      fc.property(
        fc.double({ noDefaultInfinity: false, noNaN: false }),
        fc.double({ min: 0.001, max: 1, noNaN: true }),
        (dt, maxDt) => {
          const clamped = clampDeltaTime(dt, maxDt);
          expect(Number.isFinite(clamped)).toBe(true);
          expect(clamped).toBeGreaterThanOrEqual(0);
          expect(clamped).toBeLessThanOrEqual(maxDt);
        }
      ),
      { numRuns: 300 }
    );
  });

  it('easeInOutQuad and computeTideWaveZ stay strictly bounded for arbitrary t', () => {
    fc.assert(
      fc.property(
        fc.double({ noDefaultInfinity: false, noNaN: false }),
        fc.constantFrom<'surging' | 'retreating'>('surging', 'retreating'),
        (progress, phase) => {
          const eased = easeInOutQuad(progress);
          expect(eased).toBeGreaterThanOrEqual(0);
          expect(eased).toBeLessThanOrEqual(1);

          const z = computeTideWaveZ(phase, progress);
          expect(z).toBeGreaterThanOrEqual(-6.0 - 1e-9);
          expect(z).toBeLessThanOrEqual(1.8 + 1e-9);
        }
      ),
      { numRuns: 300 }
    );

    expect(computeTideWaveZ('surging', 0)).toBe(-6);
    expect(Math.abs(computeTideWaveZ('surging', 1) - 1.8)).toBeLessThan(1e-6);
    expect(Math.abs(computeTideWaveZ('retreating', 1) - -6)).toBeLessThan(1e-6);
  });

  it('computeSouvenirSpawnBounce keeps scale >= 0.2 and settles to rest after duration', () => {
    fc.assert(
      fc.property(fc.double({ min: -5, max: 5, noNaN: false }), (elapsed) => {
        const res = computeSouvenirSpawnBounce(elapsed, 0.75);
        expect(res.scale).toBeGreaterThanOrEqual(0.2);
        expect(res.yOffset).toBeGreaterThanOrEqual(0);
        if (Number.isFinite(elapsed) && elapsed >= 0.75) {
          expect(res).toEqual({ yOffset: 0, scale: 1 });
        }
      }),
      { numRuns: 300 }
    );
  });

  it('canTriggerPetReaction enforces cooldown deterministically', () => {
    expect(canTriggerPetReaction(0, 100, DEFAULT_PET_COOLDOWN_MS)).toBe(true);
    expect(canTriggerPetReaction(1000, 1200, 350)).toBe(false);
    expect(canTriggerPetReaction(1000, 1350, 350)).toBe(true);
  });

  it('shouldTriggerBuddyCombo fires on alternating companion pets or every 3rd bond heart', () => {
    expect(shouldTriggerBuddyCombo(null, 'cat', 0)).toBe(false);
    expect(shouldTriggerBuddyCombo(null, 'cat', 1)).toBe(false);
    expect(shouldTriggerBuddyCombo('cat', 'cat', 2)).toBe(false);
    expect(shouldTriggerBuddyCombo('cat', 'dog', 2)).toBe(true);
    expect(shouldTriggerBuddyCombo('dog', 'dog', 3)).toBe(true);
    expect(shouldTriggerBuddyCombo('dog', 'cat', 4)).toBe(true);
  });
});

describe('keyboardActions precedence decision table', () => {
  it('suppresses input on title screen, key repeat, and form controls', () => {
    expect(resolveKeyboardAction(baseKeyInput({ inTitleScreen: true }))).toBeNull();
    expect(resolveKeyboardAction(baseKeyInput({ isRepeat: true }))).toBeNull();
    expect(resolveKeyboardAction(baseKeyInput({ isFormTarget: true }))).toBeNull();
  });

  it('handles Escape and modal stacking guards (Improvements blocks [B])', () => {
    expect(resolveKeyboardAction(baseKeyInput({ key: 'Escape', hasModalOpen: true }))).toEqual({
      type: 'CLOSE_OVERLAYS',
    });
    expect(
      resolveKeyboardAction(
        baseKeyInput({ key: 'b', hasModalOpen: true, isImprovementsOpen: true })
      )
    ).toBeNull();
    expect(
      resolveKeyboardAction(baseKeyInput({ key: 'B', hasModalOpen: true, isBagModalOpen: true }))
    ).toEqual({ type: 'TOGGLE_BAG' });
    expect(resolveKeyboardAction(baseKeyInput({ key: '1', hasModalOpen: true }))).toBeNull();
  });

  it('reserves Space and digits during First-Person Cat POV while keeping M/T/F/V', () => {
    expect(
      resolveKeyboardAction(baseKeyInput({ key: ' ', cameraMode: 'firstPersonCat' }))
    ).toBeNull();
    expect(
      resolveKeyboardAction(baseKeyInput({ key: '1', cameraMode: 'firstPersonCat' }))
    ).toBeNull();
    expect(resolveKeyboardAction(baseKeyInput({ key: 'v', cameraMode: 'firstPersonCat' }))).toEqual(
      { type: 'TOGGLE_CAMERA_MODE' }
    );
    expect(resolveKeyboardAction(baseKeyInput({ key: 'm', cameraMode: 'firstPersonCat' }))).toEqual(
      { type: 'TOGGLE_MUTE' }
    );
    expect(resolveKeyboardAction(baseKeyInput({ key: 't', cameraMode: 'firstPersonCat' }))).toEqual(
      { type: 'CYCLE_TIME_OF_DAY' }
    );
    expect(resolveKeyboardAction(baseKeyInput({ key: 'f', cameraMode: 'firstPersonCat' }))).toEqual(
      { type: 'TOGGLE_FULLSCREEN' }
    );
  });

  it('handles Space/Enter souvenir pre-buffer, eat, and next round', () => {
    expect(resolveKeyboardAction(baseKeyInput({ key: ' ', gameOutcome: 'cat_win' }))).toEqual({
      type: 'PRE_BUFFER_SOUVENIR_COLLECT',
      preventDefault: true,
    });
    expect(
      resolveKeyboardAction(
        baseKeyInput({ key: 'Enter', gameOutcome: 'cat_win', souvenir: 'fish' })
      )
    ).toEqual({
      type: 'COLLECT_SOUVENIR',
      souvenir: 'fish',
      preventDefault: true,
    });
    expect(
      resolveKeyboardAction(
        baseKeyInput({
          key: ' ',
          gameOutcome: 'cat_win',
          souvenir: 'fish',
          souvenirCollected: true,
        })
      )
    ).toEqual({ type: 'NEXT_ROUND', preventDefault: true });
  });

  it('guards [R] reset during move animations and uncollected post-game tide', () => {
    expect(resolveKeyboardAction(baseKeyInput({ key: 'r', isAnimatingMove: true }))).toBeNull();
    expect(
      resolveKeyboardAction(
        baseKeyInput({ key: 'R', gameOutcome: 'dog_win', souvenirCollected: false })
      )
    ).toBeNull();
    expect(
      resolveKeyboardAction(
        baseKeyInput({ key: 'r', gameOutcome: 'dog_win', souvenirCollected: true })
      )
    ).toEqual({ type: 'NEXT_ROUND', preventDefault: false });
    expect(resolveKeyboardAction(baseKeyInput({ key: '5' }))).toEqual({
      type: 'SELECT_CELL',
      index: 4,
    });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'm' }))).toEqual({ type: 'TOGGLE_MUTE' });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'b' }))).toEqual({ type: 'TOGGLE_BAG' });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'h' }))).toEqual({ type: 'TOGGLE_KEY_HINTS' });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'f' }))).toEqual({
      type: 'TOGGLE_FULLSCREEN',
    });
    expect(resolveKeyboardAction(baseKeyInput({ key: 't' }))).toEqual({
      type: 'CYCLE_TIME_OF_DAY',
    });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'p', currentTurn: 'dog' }))).toEqual({
      type: 'PET_CHARACTER',
      who: 'dog',
    });
    expect(resolveKeyboardAction(baseKeyInput({ key: 'z' }))).toBeNull();
  });
});

describe('persistence and telemetry helpers', () => {
  function withMockStorage(fn: (mockStorage: Storage) => void) {
    const mockStorage = createMockStorage();
    const originalWindow = globalThis.window;
    const originalLocalStorage = globalThis.localStorage;
    try {
      // @ts-expect-error test mock
      globalThis.window = { localStorage: mockStorage };
      globalThis.localStorage = mockStorage;
      fn(mockStorage);
    } finally {
      globalThis.window = originalWindow;
      globalThis.localStorage = originalLocalStorage;
    }
  }

  it('settings persistence restores defaults and handles malformed JSON safely', () => {
    withMockStorage((mockStorage) => {
      expect(loadBeachSettings()).toEqual(DEFAULT_BEACH_SETTINGS);
      saveBeachSettings({
        difficulty: 'hard',
        timeOfDay: 'starlight',
        isMuted: true,
        showKeyHints: false,
      });
      const loaded = loadBeachSettings();
      expect(loaded.difficulty).toBe('hard');
      expect(loaded.timeOfDay).toBe('starlight');
      expect(loaded.isMuted).toBe(true);
      expect(loaded.showKeyHints).toBe(false);

      mockStorage.setItem(SETTINGS_STORAGE_KEY, '{corrupted-json:');
      expect(loadBeachSettings()).toEqual(DEFAULT_BEACH_SETTINGS);
    });
  });

  it('scoreStats and souvenir persistence save, load, recover, and reset cleanly', () => {
    withMockStorage((mockStorage) => {
      saveScoreStats({ catWins: 3, dogWins: 1, ties: 2, roundsPlayed: 6, winStreak: 2 });
      expect(loadScoreStats()).toEqual({
        catWins: 3,
        dogWins: 1,
        ties: 2,
        roundsPlayed: 6,
        winStreak: 2,
      });
      expect(resetScoreStats()).toEqual({
        catWins: 0,
        dogWins: 0,
        ties: 0,
        roundsPlayed: 0,
        winStreak: 0,
      });

      saveSouvenirs({ fish: 2, kittens: 1, bones: 3, total: 6 });
      expect(loadSouvenirs()).toEqual({ fish: 2, kittens: 1, bones: 3, total: 6 });

      mockStorage.setItem('beach_tictactoe_souvenirs_v1', 'bad-json');
      expect(loadSouvenirs()).toEqual({ fish: 0, kittens: 0, bones: 0, total: 0 });
      mockStorage.setItem('beach_tictactoe_souvenirs_v1', '{}');
      expect(loadSouvenirs()).toEqual({ fish: 0, kittens: 0, bones: 0, total: 0 });

      mockStorage.setItem('beach_tictactoe_game_stats_v1', 'bad-json');
      expect(loadScoreStats()).toEqual({
        catWins: 0,
        dogWins: 0,
        ties: 0,
        roundsPlayed: 0,
        winStreak: 0,
      });
      mockStorage.setItem('beach_tictactoe_game_stats_v1', '{}');
      expect(loadScoreStats()).toEqual({
        catWins: 0,
        dogWins: 0,
        ties: 0,
        roundsPlayed: 0,
        winStreak: 0,
      });

      // Storage write failures are swallowed cleanly
      const throwingStorage = {
        ...mockStorage,
        setItem: () => {
          throw new Error('QuotaExceeded');
        },
      } as unknown as Storage;
      // @ts-expect-error test mock
      globalThis.window = { localStorage: throwingStorage };
      globalThis.localStorage = throwingStorage;
      expect(() => saveSouvenirs({ fish: 1, kittens: 0, bones: 0, total: 1 })).not.toThrow();
      expect(() =>
        saveScoreStats({ catWins: 1, dogWins: 0, ties: 0, roundsPlayed: 1, winStreak: 1 })
      ).not.toThrow();
      expect(() => saveBeachSettings({ difficulty: 'easy' })).not.toThrow();
    });
  });

  it('SceneTelemetryTracker computes frame percentiles across ring-buffer wraps and resets cleanly', () => {
    const tracker = new SceneTelemetryTracker(true);
    const fakeRenderer = {
      info: {
        render: { calls: 42, triangles: 12000, lines: 0, points: 0 },
        memory: { geometries: 18, textures: 9 },
      },
    } as unknown as THREE.WebGLRenderer;

    for (let i = 1; i <= 150; i++) {
      tracker.recordFrame((i % 20) + 10, fakeRenderer, i % 2 === 0 ? 'board' : 'firstPersonCat');
    }

    const snap = tracker.getSnapshot();
    expect(snap.frameCount).toBe(150);
    expect(snap.sampleCount).toBe(120);
    expect(snap.isSoftwareGl).toBe(true);
    expect(snap.render.calls).toBe(42);
    expect(snap.memory).toEqual({ geometries: 18, textures: 9 });
    expect(snap.frameTimeMs.p50).toBeLessThanOrEqual(snap.frameTimeMs.p95);
    expect(snap.frameTimeMs.p95).toBeLessThanOrEqual(snap.frameTimeMs.p99);
    expect(snap.fps).toBeGreaterThan(0);

    tracker.resetSamples();
    expect(tracker.getSnapshot().sampleCount).toBe(0);
    expect(tracker.getSnapshot().frameCount).toBe(150);
  });

  it('resolveCircleObstacles pushes characters cleanly out of obstacles', () => {
    const pos = { x: 1.3, z: -1.1 };
    const obstacles = [{ x: 1.24, z: -1.18, radius: 0.52 }];
    resolveCircleObstacles(pos, 0.24, obstacles);
    const dist = Math.hypot(pos.x - 1.24, pos.z + 1.18);
    expect(dist).toBeGreaterThanOrEqual(0.759);
  });
});

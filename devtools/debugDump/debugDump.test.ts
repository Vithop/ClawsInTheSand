import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearDebugLogsForTests,
  collectPlaytestDump,
  formatBoardAscii,
  formatDumpShareMessage,
  readBrowserStorageSnapshot,
  sendPlaytestDumpToServer,
} from './debugDump';
import { createInitialRoundState } from '../../src/game/roundStateMachine';

function makeRoundState(inTitleScreen = false) {
  return createInitialRoundState({
    firstMover: 'cat',
    twoPlayerMode: false,
    inTitleScreen,
    scoreStats: { catWins: 0, dogWins: 0, ties: 0, roundsPlayed: 0, winStreak: 0 },
    souvenirStats: { fish: 0, kittens: 0, bones: 0, total: 0 },
  });
}

function createMockStorage(initial: Record<string, string>): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('debugDump utilities', () => {
  afterEach(() => {
    clearDebugLogsForTests();
    vi.restoreAllMocks();
  });

  it('formats a 3x3 board with occupied marks and 1-9 open indices', () => {
    const ascii = formatBoardAscii(['cat', null, 'dog', null, 'cat', null, null, null, null]);
    expect(ascii).toBe(
      ['Row 1: [CAT] [ 2 ] [DOG]', 'Row 2: [ 4 ] [CAT] [ 6 ]', 'Row 3: [ 7 ] [ 8 ] [ 9 ]'].join(
        '\n'
      )
    );
  });

  it('parses structured localStorage entries and records malformed JSON without throwing', () => {
    const storage = createMockStorage({
      beach_tictactoe_settings_v1: JSON.stringify({ difficulty: 'hard', isMuted: true }),
      corrupt_key: '{bad json',
      plain_text_key: 'sunny',
    });

    const snapshot = readBrowserStorageSnapshot(storage);
    expect(snapshot.available).toBe(true);
    expect(snapshot.keyCount).toBe(3);
    expect(snapshot.keys).toEqual(['beach_tictactoe_settings_v1', 'corrupt_key', 'plain_text_key']);
    expect(snapshot.entries.beach_tictactoe_settings_v1.parsed).toEqual({
      difficulty: 'hard',
      isMuted: true,
    });
    expect(snapshot.entries.corrupt_key.parseError).toBeTruthy();
    expect(snapshot.entries.plain_text_key.raw).toBe('sunny');
  });

  it('handles storage access errors safely', () => {
    const throwingStorage = {
      get length(): number {
        throw new Error('SecurityError');
      },
    } as unknown as Storage;

    const snapshot = readBrowserStorageSnapshot(throwingStorage);
    expect(snapshot.available).toBe(false);
    expect(snapshot.accessError).toContain('SecurityError');
  });

  it('collects complete playtest dump metadata and formats shareable summary', () => {
    const roundState = makeRoundState(false);
    roundState.board = ['cat', 'dog', null, null, 'cat', null, null, null, null];
    roundState.currentTurn = 'dog';

    const dump = collectPlaytestDump({
      roundState,
      settings: {
        difficulty: 'medium',
        timeOfDay: 'sunset',
        isMuted: false,
        firstMover: 'cat',
        reducedMotion: false,
        turboMode: false,
        twoPlayerMode: false,
        cameraMode: 'firstPersonCat',
        showKeyHints: true,
      },
      ui: {
        inTitleScreen: false,
        isAnimalEditorOpen: false,
        photoMode: false,
        showInfoBanner: false,
        isBagModalOpen: false,
        isImprovementsOpen: false,
        bannerNotice: 'Your turn!',
        bondCount: 2,
        recentlyPetted: 'cat',
      },
      scene3d: null,
      telemetry: null,
      screenshotMeta: {
        captured: true,
        method: 'webgl+dom-svg',
        width: 1280,
        height: 720,
      },
      playtesterNote: 'Testing shark moustache in first person',
    });

    expect(dump.schemaVersion).toBe('1.0.0');
    expect(dump.view.activeScreen).toBe('gameplay');
    expect(dump.settings.cameraMode).toBe('firstPersonCat');
    expect(dump.gameplay.currentTurn).toBe('dog');
    expect(dump.playtesterNote).toBe('Testing shark moustache in first person');

    const msg = formatDumpShareMessage(dump, {
      ok: true,
      dumpId: dump.dumpId,
      savedAt: '2026-11-24T06:00:00.000Z',
      jsonPath: `playtest-dumps/${dump.dumpId}-dump.json`,
      pngPath: `playtest-dumps/${dump.dumpId}-dump.png`,
      latestJsonPath: 'playtest-dumps/latest.json',
      latestPngPath: 'playtest-dumps/latest.png',
      bytesWritten: { json: 512, png: 1024 },
    });

    expect(msg).toContain('playtest-dumps/latest.json');
    expect(msg).toContain('Note: Testing shark moustache in first person');
    expect(msg).toContain('[CAT] [DOG] [ 3 ]');
  });

  it('handles unavailable upload endpoint cleanly in sendPlaytestDumpToServer', async () => {
    const roundState = makeRoundState(true);
    const dump = collectPlaytestDump({
      roundState,
      settings: {
        difficulty: 'easy',
        timeOfDay: 'sunny',
        isMuted: false,
        firstMover: 'cat',
        reducedMotion: false,
        turboMode: false,
        twoPlayerMode: false,
        cameraMode: 'board',
        showKeyHints: false,
      },
      ui: {
        inTitleScreen: true,
        isAnimalEditorOpen: false,
        photoMode: false,
        showInfoBanner: false,
        isBagModalOpen: false,
        isImprovementsOpen: false,
        bannerNotice: '',
        bondCount: 0,
        recentlyPetted: null,
      },
      scene3d: null,
      telemetry: null,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Not Found' }),
      })
    );

    const result = await sendPlaytestDumpToServer(dump, null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Not Found');
    }
  });
});

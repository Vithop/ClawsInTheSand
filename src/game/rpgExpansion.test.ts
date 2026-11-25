import { beforeEach, describe, expect, it } from 'vitest';
import { generateFallbackNpcReply } from './ai/npcFallbackBrain';
import { NPC_PERSONAS, buildNpcSystemPrompt, getNpcGreeting } from './ai/npcPersonas';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  checkConnect4Result,
  createConnect4Board,
  dropConnect4Disc,
  getTurtleConnect4Move,
  isValidConnect4Column,
} from './minigames/connect4Logic';
import {
  HIDDEN_KITTEN_LOCATIONS,
  KITTEN_IDS,
  NPC_IDS,
  REALM_IDS,
  WORLD_PROGRESS_STORAGE_KEY,
  appendNpcMemory,
  awardRealmVictory,
  createDefaultWorldProgress,
  getWorldProgressSummary,
  loadWorldProgress,
  markExplorationDiscovered,
  markKittenFound,
  placeCarriedRunesAtShrine,
  recordBoardRoundCompleted,
  resetWorldProgress,
  saveWorldProgress,
} from './worldProgress';

function makeLocalStorageMock(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('v1.9.1 First-Person Beach RPG Expansion', () => {
  beforeEach(() => {
    const storage = makeLocalStorageMock();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storage },
      configurable: true,
      writable: true,
    });
  });

  it('tracks discovery, board round completion, and all 5 Realm victories deterministically', () => {
    let state = createDefaultWorldProgress();
    expect(state.hasDiscoveredExploration).toBe(false);
    expect(state.roundsCompleted).toBe(0);
    expect(state.isKingOfTheBeach).toBe(false);

    // Loss/tie on board records round completion without unlocking free-roam or Sand Rune
    state = recordBoardRoundCompleted(state, false);
    expect(state.roundsCompleted).toBe(1);
    expect(state.realmsWon.sand).toBe(false);
    expect(state.hasDiscoveredExploration).toBe(false);

    // Winning against Buster awards Amber Sand Rune
    state = recordBoardRoundCompleted(state, true);
    expect(state.roundsCompleted).toBe(2);
    expect(state.realmsWon.sand).toBe(true);
    expect(state.runesCollected.sand).toBe(true);

    // Discovering exploration + beating the 4 island mini-games unlocks all 5 runes
    state = markExplorationDiscovered(state);
    state = awardRealmVictory(state, 'castle');
    state = awardRealmVictory(state, 'surf');
    state = awardRealmVictory(state, 'sky');
    state = awardRealmVictory(state, 'deep');

    expect(state.hasDiscoveredExploration).toBe(true);
    for (const id of REALM_IDS) {
      expect(state.realmsWon[id]).toBe(true);
      expect(state.runesCollected[id]).toBe(true);
      expect(state.runesPlaced[id]).toBe(false);
    }

    saveWorldProgress(state);
    expect(window.localStorage.getItem(WORLD_PROGRESS_STORAGE_KEY)).toBeTruthy();
    const reloaded = loadWorldProgress();
    expect(reloaded).toEqual(state);
  });

  it('sockets carried Shell Runes in arbitrary order and crowns King Whiskers at 5/5', () => {
    let state = createDefaultWorldProgress();
    state = awardRealmVictory(state, 'deep');
    state = awardRealmVictory(state, 'castle');

    const firstVisit = placeCarriedRunesAtShrine(state);
    expect(firstVisit.newlyPlaced).toEqual(['castle', 'deep']);
    expect(firstVisit.totalPlaced).toBe(2);
    expect(firstVisit.allFivePlaced).toBe(false);
    expect(firstVisit.justCrowned).toBe(false);

    state = awardRealmVictory(firstVisit.nextState, 'sand');
    const secondVisit = placeCarriedRunesAtShrine(state);
    expect(secondVisit.newlyPlaced).toEqual(['sand']);
    expect(secondVisit.totalPlaced).toBe(3);
    expect(secondVisit.justCrowned).toBe(false);

    state = awardRealmVictory(secondVisit.nextState, 'surf');
    state = awardRealmVictory(state, 'sky');
    const coronation = placeCarriedRunesAtShrine(state);
    expect(coronation.newlyPlaced).toEqual(['surf', 'sky']);
    expect(coronation.totalPlaced).toBe(5);
    expect(coronation.allFivePlaced).toBe(true);
    expect(coronation.justCrowned).toBe(true);
    expect(coronation.nextState.isKingOfTheBeach).toBe(true);

    // Re-inspecting after coronation is idempotent
    const afterVisit = placeCarriedRunesAtShrine(coronation.nextState);
    expect(afterVisit.newlyPlaced).toEqual([]);
    expect(afterVisit.allFivePlaced).toBe(true);
    expect(afterVisit.justCrowned).toBe(false);
  });

  it('tracks all 5 hidden kittens, caps rolling NPC memories, and resets adventure cleanly', () => {
    let state = createDefaultWorldProgress();

    // Ensure Castle Wall kitten stays clear of Pinchy station (8.8, 0, 0.2)
    const castleKittenPos = HIDDEN_KITTEN_LOCATIONS.castle.position;
    const pinchyDist = Math.hypot(castleKittenPos[0] - 8.8, castleKittenPos[2] - 0.8);
    expect(pinchyDist).toBeGreaterThan(3.0);

    for (const kId of KITTEN_IDS) {
      const res = markKittenFound(state, kId);
      expect(res.newlyFound).toBe(true);
      state = res.nextState;
    }
    const repeatRes = markKittenFound(state, 'dune');
    expect(repeatRes.newlyFound).toBe(false);
    expect(repeatRes.totalFound).toBe(5);

    for (let i = 1; i <= 9; i++) {
      state = appendNpcMemory(state, 'pinchy', `Memory note ${i}`);
    }
    expect(state.npcMemories.pinchy).toHaveLength(6);
    expect(state.npcMemories.pinchy[0]).toBe('Memory note 4');
    expect(state.npcMemories.pinchy[5]).toBe('Memory note 9');

    const summary = getWorldProgressSummary(state);
    expect(summary.kittensFoundCount).toBe(5);

    const reset = resetWorldProgress();
    expect(reset).toEqual(createDefaultWorldProgress());
    expect(loadWorldProgress()).toEqual(createDefaultWorldProgress());
  });

  it('connect4Logic handles gravity stacking, 4-in-a-row detection, and full-board draws', () => {
    let board = createConnect4Board();
    expect(board).toHaveLength(CONNECT4_ROWS);
    expect(board[0]).toHaveLength(CONNECT4_COLS);

    // Vertical win in col 3
    for (let i = 0; i < 4; i++) {
      const drop = dropConnect4Disc(board, 3, 'cat');
      expect(drop?.row).toBe(i);
      board = drop!.nextBoard;
    }
    const vertWin = checkConnect4Result(board);
    expect(vertWin.winner).toBe('cat');
    expect(vertWin.winningCells).toHaveLength(4);

    // Diagonal up-right win
    let diagBoard = createConnect4Board();
    const diagMoves: Array<[number, 'cat' | 'turtle']> = [
      [0, 'cat'],
      [1, 'turtle'],
      [1, 'cat'],
      [2, 'turtle'],
      [2, 'turtle'],
      [2, 'cat'],
      [3, 'turtle'],
      [3, 'turtle'],
      [3, 'turtle'],
      [3, 'cat'],
    ];
    for (const [col, who] of diagMoves) {
      diagBoard = dropConnect4Disc(diagBoard, col, who)!.nextBoard;
    }
    expect(checkConnect4Result(diagBoard).winner).toBe('cat');

    // Overflowing column guard
    let fullColBoard = createConnect4Board();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      fullColBoard = dropConnect4Disc(fullColBoard, 0, r % 2 === 0 ? 'cat' : 'turtle')!.nextBoard;
    }
    expect(isValidConnect4Column(fullColBoard, 0)).toBe(false);
    expect(dropConnect4Disc(fullColBoard, 0, 'cat')).toBeNull();

    // Constructed win-free full 7x6 board draw check (max run length <= 2 in all directions)
    const drawBoard = createConnect4Board();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      for (let c = 0; c < CONNECT4_COLS; c++) {
        drawBoard[r][c] = (Math.floor(r / 2) + c) % 2 === 0 ? 'cat' : 'turtle';
      }
    }
    const drawRes = checkConnect4Result(drawBoard);
    expect(drawRes.winner).toBeNull();
    expect(drawRes.isDraw).toBe(true);
  });

  it('getTurtleConnect4Move takes immediate wins and blocks immediate cat threats', () => {
    // Immediate win for turtle across row 0 cols 0,1,2 -> must play 3
    let winBoard = createConnect4Board();
    winBoard = dropConnect4Disc(winBoard, 0, 'turtle')!.nextBoard;
    winBoard = dropConnect4Disc(winBoard, 1, 'turtle')!.nextBoard;
    winBoard = dropConnect4Disc(winBoard, 2, 'turtle')!.nextBoard;
    winBoard = dropConnect4Disc(winBoard, 5, 'cat')!.nextBoard;
    winBoard = dropConnect4Disc(winBoard, 6, 'cat')!.nextBoard;
    expect(getTurtleConnect4Move(winBoard)).toBe(3);

    // Block immediate cat win on col 4
    let blockBoard = createConnect4Board();
    blockBoard = dropConnect4Disc(blockBoard, 4, 'cat')!.nextBoard;
    blockBoard = dropConnect4Disc(blockBoard, 4, 'cat')!.nextBoard;
    blockBoard = dropConnect4Disc(blockBoard, 4, 'cat')!.nextBoard;
    blockBoard = dropConnect4Disc(blockBoard, 0, 'turtle')!.nextBoard;
    expect(getTurtleConnect4Move(blockBoard)).toBe(4);

    // Center preference on fresh board
    expect(getTurtleConnect4Move(createConnect4Board())).toBe(3);
  });

  it('builds compact state-injected AI prompts and deterministic NPC fallback replies', () => {
    let state = createDefaultWorldProgress();
    for (const npcId of NPC_IDS) {
      expect(NPC_PERSONAS[npcId].name.length).toBeGreaterThan(2);
      const preGreeting = getNpcGreeting(npcId, state);
      expect(preGreeting.length).toBeGreaterThan(10);

      const prompt = buildNpcSystemPrompt(npcId, state);
      // Compact <220 token budget check (~760 chars max)
      expect(prompt.length).toBeLessThanOrEqual(760);
      expect(prompt).toContain('0/5 runes');
    }

    state = awardRealmVictory(state, 'castle');
    expect(getNpcGreeting('pinchy', state)).toContain('Coral Castle Rune');

    state = appendNpcMemory(state, 'squawk', 'Asked about lost kittens');
    const memPrompt = buildNpcSystemPrompt('squawk', state);
    expect(memPrompt).toContain('Asked about lost kittens');

    const shrineReply = generateFallbackNpcReply('pinchy', 'Where is the secret shrine?', state);
    expect(shrineReply.toLowerCase()).toContain('rune');

    const memoryReply = generateFallbackNpcReply('squawk', 'Do you remember me?', state);
    expect(memoryReply).toContain('Asked about lost kittens');

    // Crowned royal state reflects King Whiskers across greetings and replies
    for (const rId of REALM_IDS) {
      state = awardRealmVictory(state, rId);
    }
    state = placeCarriedRunesAtShrine(state).nextState;
    expect(state.isKingOfTheBeach).toBe(true);
    expect(getNpcGreeting('barnacle', state)).toContain('King Whiskers');
    expect(generateFallbackNpcReply('buster', 'Hail the king!', state)).toContain('King Whiskers');
  });
});

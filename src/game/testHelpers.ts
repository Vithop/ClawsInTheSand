import { checkGameResult, createEmptyBoard, getAvailableMoves, type BoardState } from './ticTacToe';

let cachedReachableBoards: BoardState[] | null = null;

/**
 * Enumerates every reachable Tic-Tac-Toe board from an empty board (both Cat-first and Dog-first).
 */
export function enumerateReachableBoards(): BoardState[] {
  if (cachedReachableBoards) return cachedReachableBoards;

  const seen = new Set<string>();
  const boards: BoardState[] = [];
  const queue: Array<{ board: BoardState; turn: 'cat' | 'dog' }> = [];

  const enqueue = (board: BoardState, turn: 'cat' | 'dog') => {
    const key = `${turn}:${board.map((c) => (c === 'cat' ? 'C' : c === 'dog' ? 'D' : '_')).join('')}`;
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({ board, turn });
  };

  enqueue(createEmptyBoard(), 'cat');
  enqueue(createEmptyBoard(), 'dog');

  const boardOnlySeen = new Set<string>();

  for (let head = 0; head < queue.length; head++) {
    const { board, turn } = queue[head];
    const boardKey = board.map((c) => (c === 'cat' ? 'C' : c === 'dog' ? 'D' : '_')).join('');
    if (!boardOnlySeen.has(boardKey)) {
      boardOnlySeen.add(boardKey);
      boards.push(board);
    }

    const res = checkGameResult(board);
    if (res.winner !== null || res.isTie) continue;

    const nextTurn = turn === 'cat' ? 'dog' : 'cat';
    for (const move of getAvailableMoves(board)) {
      const next = [...board];
      next[move] = turn;
      enqueue(next, nextTurn);
    }
  }

  cachedReachableBoards = boards;
  return boards;
}

/**
 * Creates a clean in-memory Storage implementation for persistence tests.
 */
export function createMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

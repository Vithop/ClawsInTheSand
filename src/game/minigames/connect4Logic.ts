/**
 * Pure 7x6 Sand Connect-4 logic and tactical Sea Turtle AI for the Deep Realm.
 */

export const CONNECT4_COLS = 7;
export const CONNECT4_ROWS = 6;

export type Connect4Cell = 'cat' | 'turtle' | null;
export type Connect4Board = Connect4Cell[][]; // [row][col], row 0 is bottom

export function createConnect4Board(): Connect4Board {
  return Array.from({ length: CONNECT4_ROWS }, () =>
    Array.from({ length: CONNECT4_COLS }, () => null)
  );
}

export function cloneConnect4Board(board: Connect4Board): Connect4Board {
  return board.map((row) => [...row]);
}

export function getAvailableDropRow(board: Connect4Board, col: number): number {
  if (col < 0 || col >= CONNECT4_COLS) return -1;
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    if (board[r][col] === null) return r;
  }
  return -1;
}

export function dropConnect4Piece(
  board: Connect4Board,
  col: number,
  player: 'cat' | 'turtle'
): { board: Connect4Board; row: number } | null {
  const row = getAvailableDropRow(board, col);
  if (row === -1) return null;
  const next = cloneConnect4Board(board);
  next[row][col] = player;
  return { board: next, row };
}

export function isConnect4BoardFull(board: Connect4Board): boolean {
  for (let c = 0; c < CONNECT4_COLS; c++) {
    if (board[CONNECT4_ROWS - 1][c] === null) return false;
  }
  return true;
}

export function getConnect4WinningCells(board: Connect4Board): Array<[number, number]> {
  const dirs: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    for (let c = 0; c < CONNECT4_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        const line: Array<[number, number]> = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= CONNECT4_ROWS || nc < 0 || nc >= CONNECT4_COLS) break;
          if (board[nr][nc] !== p) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) return line;
      }
    }
  }
  return [];
}

export function checkConnect4Winner(board: Connect4Board): 'cat' | 'turtle' | null {
  const winLine = getConnect4WinningCells(board);
  return winLine.length === 4 ? board[winLine[0][0]][winLine[0][1]] : null;
}

/**
 * Tactical Turtle AI:
 * 1. Take immediate winning column.
 * 2. Block player's immediate winning column.
 * 3. Prefer center-most legal column that doesn't gift an immediate win above it.
 */
export function pickTurtleConnect4Move(board: Connect4Board): number {
  const legalCols: number[] = [];
  for (let c = 0; c < CONNECT4_COLS; c++) {
    if (getAvailableDropRow(board, c) !== -1) legalCols.push(c);
  }
  if (legalCols.length === 0) return -1;

  // 1. Immediate win
  for (const c of legalCols) {
    const res = dropConnect4Piece(board, c, 'turtle');
    if (res && checkConnect4Winner(res.board) === 'turtle') return c;
  }

  // 2. Immediate block
  for (const c of legalCols) {
    const res = dropConnect4Piece(board, c, 'cat');
    if (res && checkConnect4Winner(res.board) === 'cat') return c;
  }

  // 3. Center-weighted preference avoiding gifting an immediate cat win
  const centerOrder = [3, 2, 4, 1, 5, 0, 6].filter((c) => legalCols.includes(c));
  for (const c of centerOrder) {
    const res = dropConnect4Piece(board, c, 'turtle');
    if (!res) continue;
    const catFollow = dropConnect4Piece(res.board, c, 'cat');
    if (catFollow && checkConnect4Winner(catFollow.board) === 'cat') continue;
    return c;
  }

  return centerOrder[0] ?? legalCols[0];
}

export const CONNECT4_COLS = 7;
export const CONNECT4_ROWS = 6;

export type Connect4Player = 'cat' | 'turtle';
export type Connect4Cell = Connect4Player | null;
/**
 * Row-major grid where row 0 is the BOTTOM row and row 5 is the TOP row.
 * grid[row][col] holds 'cat' | 'turtle' | null.
 */
export type Connect4Board = Connect4Cell[][];

export interface Connect4Coord {
  row: number;
  col: number;
}

export interface Connect4Result {
  status: 'playing' | 'cat_win' | 'turtle_win' | 'draw';
  winner: Connect4Player | null;
  winningCells: Connect4Coord[] | null;
}

const CENTER_COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6] as const;

export function createEmptyConnect4Board(): Connect4Board {
  return Array.from({ length: CONNECT4_ROWS }, () => Array<Connect4Cell>(CONNECT4_COLS).fill(null));
}

export function cloneConnect4Board(board: Connect4Board): Connect4Board {
  return board.map((row) => [...row]);
}

export function getDropRow(board: Connect4Board, col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= CONNECT4_COLS) {
    return -1;
  }
  for (let row = 0; row < CONNECT4_ROWS; row++) {
    if (board[row][col] === null) {
      return row;
    }
  }
  return -1;
}

export function getValidConnect4Columns(board: Connect4Board): number[] {
  const cols: number[] = [];
  for (let col = 0; col < CONNECT4_COLS; col++) {
    if (getDropRow(board, col) !== -1) {
      cols.push(col);
    }
  }
  return cols;
}

export function dropConnect4Token(
  board: Connect4Board,
  col: number,
  player: Connect4Player,
): { board: Connect4Board; row: number } | null {
  const row = getDropRow(board, col);
  if (row === -1) {
    return null;
  }
  const next = cloneConnect4Board(board);
  next[row][col] = player;
  return { board: next, row };
}

export function checkConnect4Result(board: Connect4Board): Connect4Result {
  const directions: readonly (readonly [number, number])[] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let row = 0; row < CONNECT4_ROWS; row++) {
    for (let col = 0; col < CONNECT4_COLS; col++) {
      const token = board[row][col];
      if (!token) continue;

      for (const [dr, dc] of directions) {
        const endRow = row + dr * 3;
        const endCol = col + dc * 3;
        if (endRow < 0 || endRow >= CONNECT4_ROWS || endCol < 0 || endCol >= CONNECT4_COLS) {
          continue;
        }

        if (
          board[row + dr][col + dc] === token &&
          board[row + dr * 2][col + dc * 2] === token &&
          board[endRow][endCol] === token
        ) {
          return {
            status: token === 'cat' ? 'cat_win' : 'turtle_win',
            winner: token,
            winningCells: [
              { row, col },
              { row: row + dr, col: col + dc },
              { row: row + dr * 2, col: col + dc * 2 },
              { row: endRow, col: endCol },
            ],
          };
        }
      }
    }
  }

  const hasMove = getValidConnect4Columns(board).length > 0;
  if (!hasMove) {
    return { status: 'draw', winner: null, winningCells: null };
  }
  return { status: 'playing', winner: null, winningCells: null };
}

function scoreWindow(cells: readonly Connect4Cell[]): number {
  let turtleCount = 0;
  let catCount = 0;
  for (const c of cells) {
    if (c === 'turtle') turtleCount++;
    else if (c === 'cat') catCount++;
  }
  if (turtleCount > 0 && catCount > 0) {
    return 0;
  }
  if (turtleCount === 2) return 45;
  if (turtleCount === 1) return 10;
  if (catCount === 2) return -32;
  if (catCount === 1) return -4;
  return 0;
}

function evaluateBoardForTurtle(board: Connect4Board, chosenCol: number): number {
  let score = 6 - Math.abs(3 - chosenCol) * 2;

  // Horizontal windows
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    for (let c = 0; c <= CONNECT4_COLS - 4; c++) {
      score += scoreWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]]);
    }
  }

  // Vertical windows
  for (let c = 0; c < CONNECT4_COLS; c++) {
    for (let r = 0; r <= CONNECT4_ROWS - 4; r++) {
      score += scoreWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]]);
    }
  }

  // Diagonal up-right windows
  for (let r = 0; r <= CONNECT4_ROWS - 4; r++) {
    for (let c = 0; c <= CONNECT4_COLS - 4; c++) {
      score += scoreWindow([
        board[r][c],
        board[r + 1][c + 1],
        board[r + 2][c + 2],
        board[r + 3][c + 3],
      ]);
    }
  }

  // Diagonal up-left windows
  for (let r = 0; r <= CONNECT4_ROWS - 4; r++) {
    for (let c = 3; c < CONNECT4_COLS; c++) {
      score += scoreWindow([
        board[r][c],
        board[r + 1][c - 1],
        board[r + 2][c - 2],
        board[r + 3][c - 3],
      ]);
    }
  }

  return score;
}

/**
 * Tactical Barnacle Turtle AI:
 * 1. Immediate win
 * 2. Immediate block
 * 3. Filter "poison" columns that gift Cat an immediate winning move directly above
 * 4. Center-ordered [3,2,4,1,5,0,6] window scoring
 */
export function getTurtleConnect4Move(board: Connect4Board): number {
  const validCols = CENTER_COLUMN_ORDER.filter((col) => getDropRow(board, col) !== -1);
  if (validCols.length === 0) {
    return -1;
  }

  // 1. Immediate win
  for (const col of validCols) {
    const next = dropConnect4Token(board, col, 'turtle');
    if (next && checkConnect4Result(next.board).winner === 'turtle') {
      return col;
    }
  }

  // 2. Immediate block
  for (const col of validCols) {
    const next = dropConnect4Token(board, col, 'cat');
    if (next && checkConnect4Result(next.board).winner === 'cat') {
      return col;
    }
  }

  // 3. Filter poison columns
  const safeCols = validCols.filter((col) => {
    const afterTurtle = dropConnect4Token(board, col, 'turtle');
    if (!afterTurtle) return false;
    const catAbove = dropConnect4Token(afterTurtle.board, col, 'cat');
    if (!catAbove) return true;
    return checkConnect4Result(catAbove.board).winner !== 'cat';
  });

  const candidates = safeCols.length > 0 ? safeCols : validCols;

  // 4. Center-ordered window scoring
  let bestCol = candidates[0];
  let bestScore = -Infinity;
  for (const col of candidates) {
    const next = dropConnect4Token(board, col, 'turtle');
    if (!next) continue;
    const score = evaluateBoardForTurtle(next.board, col);
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }

  return bestCol;
}

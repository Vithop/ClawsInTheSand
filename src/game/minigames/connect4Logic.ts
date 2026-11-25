export const CONNECT4_COLS = 7;
export const CONNECT4_ROWS = 6;

export type Connect4Player = 'cat' | 'turtle';
export type Connect4Cell = Connect4Player | null;
/**
 * Board indexed as board[row][col], where row 0 is the bottom row
 * and row 5 is the top row.
 */
export type Connect4Board = Connect4Cell[][];

export interface Connect4Result {
  winner: Connect4Player | null;
  isDraw: boolean;
  winningCells: Array<[number, number]> | null;
}

export function createConnect4Board(): Connect4Board {
  return Array.from({ length: CONNECT4_ROWS }, () => Array<Connect4Cell>(CONNECT4_COLS).fill(null));
}

export function cloneConnect4Board(board: Connect4Board): Connect4Board {
  return board.map((row) => [...row]);
}

export function getNextOpenRow(board: Connect4Board, col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= CONNECT4_COLS) return -1;
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    if (board[r]?.[col] === null) return r;
  }
  return -1;
}

export function isValidConnect4Column(board: Connect4Board, col: unknown): col is number {
  if (typeof col !== 'number' || !Number.isInteger(col)) return false;
  return getNextOpenRow(board, col) !== -1;
}

export function getAvailableConnect4Columns(board: Connect4Board): number[] {
  const cols: number[] = [];
  for (let c = 0; c < CONNECT4_COLS; c++) {
    if (getNextOpenRow(board, c) !== -1) cols.push(c);
  }
  return cols;
}

export function dropConnect4Disc(
  board: Connect4Board,
  col: number,
  player: Connect4Player
): { nextBoard: Connect4Board; row: number } | null {
  const row = getNextOpenRow(board, col);
  if (row === -1) return null;
  const nextBoard = cloneConnect4Board(board);
  nextBoard[row][col] = player;
  return { nextBoard, row };
}

export function checkConnect4Result(board: Connect4Board): Connect4Result {
  const directions: Array<[number, number]> = [
    [0, 1], // horizontal
    [1, 0], // vertical
    [1, 1], // diagonal up-right
    [1, -1], // diagonal up-left
  ];

  for (let r = 0; r < CONNECT4_ROWS; r++) {
    for (let c = 0; c < CONNECT4_COLS; c++) {
      const token = board[r]?.[c];
      if (!token) continue;

      for (const [dr, dc] of directions) {
        const line: Array<[number, number]> = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= CONNECT4_ROWS || nc < 0 || nc >= CONNECT4_COLS) break;
          if (board[nr]?.[nc] !== token) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) {
          return { winner: token, isDraw: false, winningCells: line };
        }
      }
    }
  }

  const isDraw = getAvailableConnect4Columns(board).length === 0;
  return { winner: null, isDraw, winningCells: null };
}

function scoreWindow(cells: Connect4Cell[], ai: Connect4Player, opp: Connect4Player): number {
  let aiCount = 0;
  let oppCount = 0;
  let emptyCount = 0;
  for (const c of cells) {
    if (c === ai) aiCount++;
    else if (c === opp) oppCount++;
    else emptyCount++;
  }
  if (aiCount === 4) return 1000;
  if (oppCount === 4) return -1000;
  if (aiCount === 3 && emptyCount === 1) return 14;
  if (aiCount === 2 && emptyCount === 2) return 4;
  if (oppCount === 3 && emptyCount === 1) return -18;
  if (oppCount === 2 && emptyCount === 2) return -3;
  return 0;
}

function evaluateBoard(board: Connect4Board): number {
  let score = 0;
  const centerCol = Math.floor(CONNECT4_COLS / 2);
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    if (board[r][centerCol] === 'turtle') score += 5;
    else if (board[r][centerCol] === 'cat') score -= 5;
  }

  // Horizontal
  for (let r = 0; r < CONNECT4_ROWS; r++) {
    for (let c = 0; c <= CONNECT4_COLS - 4; c++) {
      score += scoreWindow(
        [board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]],
        'turtle',
        'cat'
      );
    }
  }
  // Vertical
  for (let c = 0; c < CONNECT4_COLS; c++) {
    for (let r = 0; r <= CONNECT4_ROWS - 4; r++) {
      score += scoreWindow(
        [board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]],
        'turtle',
        'cat'
      );
    }
  }
  // Diagonals
  for (let r = 0; r <= CONNECT4_ROWS - 4; r++) {
    for (let c = 0; c <= CONNECT4_COLS - 4; c++) {
      score += scoreWindow(
        [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]],
        'turtle',
        'cat'
      );
      score += scoreWindow(
        [board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]],
        'turtle',
        'cat'
      );
    }
  }
  return score;
}

/**
 * Tactical Connect-4 AI for Barnacle the Old Sea Turtle:
 * takes immediate wins, blocks immediate threats, avoids gifting setup squares,
 * and evaluates center control & 4-cell windows.
 */
export function getTurtleConnect4Move(board: Connect4Board): number {
  const available = getAvailableConnect4Columns(board);
  if (available.length === 0) return -1;

  // 1. Take immediate Turtle win
  for (const col of available) {
    const res = dropConnect4Disc(board, col, 'turtle');
    if (res && checkConnect4Result(res.nextBoard).winner === 'turtle') {
      return col;
    }
  }

  // 2. Block immediate Cat win
  for (const col of available) {
    const res = dropConnect4Disc(board, col, 'cat');
    if (res && checkConnect4Result(res.nextBoard).winner === 'cat') {
      return col;
    }
  }

  // 3. Score candidate columns with 1-ply lookahead against giving Cat a winning reply
  const centerOrder = [3, 2, 4, 1, 5, 0, 6].filter((c) => available.includes(c));
  let bestCol = centerOrder[0];
  let bestScore = -Infinity;

  for (const col of centerOrder) {
    const drop = dropConnect4Disc(board, col, 'turtle');
    if (!drop) continue;

    let candidateScore = evaluateBoard(drop.nextBoard) - Math.abs(col - 3) * 1.5;

    // Penalize moves that allow Cat an immediate win on the next turn
    const replyCols = getAvailableConnect4Columns(drop.nextBoard);
    for (const rCol of replyCols) {
      const oppDrop = dropConnect4Disc(drop.nextBoard, rCol, 'cat');
      if (oppDrop && checkConnect4Result(oppDrop.nextBoard).winner === 'cat') {
        candidateScore -= 500;
      }
    }

    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestCol = col;
    }
  }

  return bestCol;
}

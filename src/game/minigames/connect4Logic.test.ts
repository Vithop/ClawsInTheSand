import { describe, expect, it } from 'vitest';
import {
  checkConnect4Result,
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createEmptyConnect4Board,
  dropConnect4Token,
  getDropRow,
  getTurtleConnect4Move,
} from './connect4Logic';

describe('connect4Logic (7x6 board & tactical Turtle AI)', () => {
  it('drops tokens bottom-up and detects horizontal, vertical, diagonal wins and draws', () => {
    let board = createEmptyConnect4Board();
    expect(getDropRow(board, -1)).toBe(-1);
    expect(getDropRow(board, 7)).toBe(-1);

    // Horizontal win for cat
    for (const c of [1, 2, 3, 4]) {
      board = dropConnect4Token(board, c, 'cat')!.board;
    }
    const horiz = checkConnect4Result(board);
    expect(horiz.status).toBe('cat_win');
    expect(horiz.winningCells).toHaveLength(4);

    // Vertical win for turtle
    let vertBoard = createEmptyConnect4Board();
    for (let i = 0; i < 4; i++) {
      vertBoard = dropConnect4Token(vertBoard, 3, 'turtle')!.board;
    }
    expect(checkConnect4Result(vertBoard).status).toBe('turtle_win');

    // Diagonal up-right win
    let diagBoard = createEmptyConnect4Board();
    // Build stairs: (0,0) cat; (1,1) cat over turtle; (2,2) cat over 2 turtles; (3,3) cat over 3 turtles
    diagBoard = dropConnect4Token(diagBoard, 0, 'cat')!.board;
    diagBoard = dropConnect4Token(diagBoard, 1, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 1, 'cat')!.board;
    diagBoard = dropConnect4Token(diagBoard, 2, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 2, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 2, 'cat')!.board;
    diagBoard = dropConnect4Token(diagBoard, 3, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 3, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 3, 'turtle')!.board;
    diagBoard = dropConnect4Token(diagBoard, 3, 'cat')!.board;
    expect(checkConnect4Result(diagBoard).status).toBe('cat_win');

    // Full draw board (no 4-in-a-row)
    const drawBoard = createEmptyConnect4Board();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      for (let c = 0; c < CONNECT4_COLS; c++) {
        // Pair-alternating rows shift every 2 rows to prevent 4-in-a-row
        const flip = Math.floor(r / 2) % 2;
        drawBoard[r][c] = (c + flip) % 2 === 0 ? 'cat' : 'turtle';
      }
    }
    expect(checkConnect4Result(drawBoard).status).toBe('draw');
    expect(getTurtleConnect4Move(drawBoard)).toBe(-1);
  });

  it('tactical Turtle AI prefers center, takes immediate win, blocks immediate threat, and avoids poison columns', () => {
    // Empty board -> center column 3
    expect(getTurtleConnect4Move(createEmptyConnect4Board())).toBe(3);

    // Immediate win
    let winBoard = createEmptyConnect4Board();
    winBoard = dropConnect4Token(winBoard, 0, 'turtle')!.board;
    winBoard = dropConnect4Token(winBoard, 1, 'turtle')!.board;
    winBoard = dropConnect4Token(winBoard, 2, 'turtle')!.board;
    expect(getTurtleConnect4Move(winBoard)).toBe(3);

    // Immediate block
    let blockBoard = createEmptyConnect4Board();
    blockBoard = dropConnect4Token(blockBoard, 2, 'cat')!.board;
    blockBoard = dropConnect4Token(blockBoard, 3, 'cat')!.board;
    blockBoard = dropConnect4Token(blockBoard, 4, 'cat')!.board;
    expect([1, 5]).toContain(getTurtleConnect4Move(blockBoard));

    // Poison column avoidance: row 0 alternates (no turtle win at col 3), row 1 has 3 cats at cols 0,1,2
    let poisonBoard = createEmptyConnect4Board();
    poisonBoard = dropConnect4Token(poisonBoard, 0, 'cat')!.board;
    poisonBoard = dropConnect4Token(poisonBoard, 1, 'turtle')!.board;
    poisonBoard = dropConnect4Token(poisonBoard, 2, 'cat')!.board;
    for (const c of [0, 1, 2]) {
      poisonBoard = dropConnect4Token(poisonBoard, c, 'cat')!.board;
    }
    // Col 3 is empty at row 0; if turtle drops at col 3 (row 0), cat drops col 3 (row 1) -> cat wins row 1!
    const move = getTurtleConnect4Move(poisonBoard);
    expect(move).not.toBe(3);
  });
});

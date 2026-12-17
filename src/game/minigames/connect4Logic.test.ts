import { describe, expect, it } from 'vitest';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  checkConnect4Winner,
  createConnect4Board,
  dropConnect4Piece,
  getAvailableDropRow,
  getConnect4WinningCells,
  isConnect4BoardFull,
  pickTurtleConnect4Move,
} from './connect4Logic';

describe('connect4Logic', () => {
  it('detects horizontal, vertical, and diagonal 4-in-a-row', () => {
    let board = createConnect4Board();
    expect(getConnect4WinningCells(board)).toEqual([]);
    for (const c of [0, 1, 2, 3]) {
      board = dropConnect4Piece(board, c, 'cat')!.board;
    }
    expect(checkConnect4Winner(board)).toBe('cat');
    expect(getConnect4WinningCells(board)).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]);

    let vBoard = createConnect4Board();
    for (let i = 0; i < 4; i++) {
      vBoard = dropConnect4Piece(vBoard, 4, 'turtle')!.board;
    }
    expect(checkConnect4Winner(vBoard)).toBe('turtle');

    // Diagonal ascending win for cat: (0,0), (1,1), (2,2), (3,3)
    const dBoard = createConnect4Board();
    dBoard[0][0] = 'cat';
    dBoard[1][1] = 'cat';
    dBoard[2][2] = 'cat';
    dBoard[3][3] = 'cat';
    expect(checkConnect4Winner(dBoard)).toBe('cat');
  });

  it('handles out-of-bounds drops, full columns, full boards, and Turtle AI heuristics', () => {
    const empty = createConnect4Board();
    expect(getAvailableDropRow(empty, -1)).toBe(-1);
    expect(getAvailableDropRow(empty, CONNECT4_COLS)).toBe(-1);
    expect(dropConnect4Piece(empty, -1, 'cat')).toBeNull();
    expect(isConnect4BoardFull(empty)).toBe(false);
    // On an empty board, Turtle prefers center column 3
    expect(pickTurtleConnect4Move(empty)).toBe(3);

    // Fill column 0 completely
    let colFull = createConnect4Board();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      colFull = dropConnect4Piece(colFull, 0, r % 2 === 0 ? 'cat' : 'turtle')!.board;
    }
    expect(getAvailableDropRow(colFull, 0)).toBe(-1);
    expect(dropConnect4Piece(colFull, 0, 'cat')).toBeNull();

    // Avoid gifting Cat an immediate winning drop directly above center col 3
    const trap = createConnect4Board();
    trap[0][0] = 'cat';
    trap[0][1] = 'turtle';
    trap[0][2] = 'turtle';
    trap[1][0] = 'cat';
    trap[1][1] = 'cat';
    trap[1][2] = 'cat';
    expect(pickTurtleConnect4Move(trap)).not.toBe(3);

    // Completely full board returns isConnect4BoardFull=true and AI move=-1
    const full = createConnect4Board();
    for (let r = 0; r < CONNECT4_ROWS; r++) {
      for (let c = 0; c < CONNECT4_COLS; c++) {
        full[r][c] = (r + c) % 2 === 0 ? 'cat' : 'turtle';
      }
    }
    expect(isConnect4BoardFull(full)).toBe(true);
    expect(pickTurtleConnect4Move(full)).toBe(-1);
  });

  it('Turtle AI blocks immediate player win and takes immediate win', () => {
    let board = createConnect4Board();
    for (const c of [0, 1, 2]) {
      board = dropConnect4Piece(board, c, 'cat')!.board;
    }
    expect(pickTurtleConnect4Move(board)).toBe(3);

    let winBoard = createConnect4Board();
    for (const c of [1, 2, 3]) {
      winBoard = dropConnect4Piece(winBoard, c, 'turtle')!.board;
    }
    expect([0, 4]).toContain(pickTurtleConnect4Move(winBoard));

    // Blocks Cat's dangerous open 2-in-a-row fork setup (columns 2 & 3 occupied with open flanks 1 & 4)
    let forkBoard = createConnect4Board();
    forkBoard = dropConnect4Piece(forkBoard, 2, 'cat')!.board;
    forkBoard = dropConnect4Piece(forkBoard, 3, 'cat')!.board;
    expect([1, 4]).toContain(pickTurtleConnect4Move(forkBoard));
  });
});

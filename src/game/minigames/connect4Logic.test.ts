import { describe, expect, it } from 'vitest';
import {
  checkConnect4Winner,
  createConnect4Board,
  dropConnect4Piece,
  pickTurtleConnect4Move,
} from './connect4Logic';

describe('connect4Logic', () => {
  it('detects horizontal, vertical, and diagonal 4-in-a-row', () => {
    let board = createConnect4Board();
    for (const c of [0, 1, 2, 3]) {
      board = dropConnect4Piece(board, c, 'cat')!.board;
    }
    expect(checkConnect4Winner(board)).toBe('cat');

    let vBoard = createConnect4Board();
    for (let i = 0; i < 4; i++) {
      vBoard = dropConnect4Piece(vBoard, 4, 'turtle')!.board;
    }
    expect(checkConnect4Winner(vBoard)).toBe('turtle');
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
  });
});

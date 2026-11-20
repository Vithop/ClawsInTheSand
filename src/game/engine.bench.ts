import { describe, it } from 'vitest';
import {
  checkGameResult,
  createEmptyBoard,
  getBoardThreatState,
  getDogMove,
  type BoardState,
} from './ticTacToe';

const EMPTY_BOARD = createEmptyBoard();
const MID_GAME_BOARD: BoardState = ['cat', null, 'dog', null, 'cat', null, null, null, null];
const TENSE_BOARD: BoardState = ['cat', 'cat', null, 'dog', 'dog', null, null, null, null];

describe('Tic-Tac-Toe Engine Benchmarks', () => {
  it('measures AI and board evaluation throughput', async ({ bench }) => {
    await bench.compare(
      bench('getDogMove(emptyBoard, hard)', () => {
        getDogMove(EMPTY_BOARD, 'hard');
      }),
      bench('getDogMove(midGameBoard, hard)', () => {
        getDogMove(MID_GAME_BOARD, 'hard');
      }),
      bench('getDogMove(midGameBoard, medium)', () => {
        getDogMove(MID_GAME_BOARD, 'medium');
      }),
      bench('checkGameResult(midGameBoard)', () => {
        checkGameResult(MID_GAME_BOARD);
      }),
      bench('getBoardThreatState(tenseBoard)', () => {
        getBoardThreatState(TENSE_BOARD);
      })
    );
  });
});

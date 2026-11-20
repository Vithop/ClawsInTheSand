import {
  createEmptyBoard,
  checkGameResult,
  getDogMove,
  type BoardState,
  type Difficulty,
} from '../src/game/ticTacToe';

interface PlaythroughResult {
  round: number;
  difficulty: Difficulty;
  winner: 'cat' | 'dog' | 'tie';
  turns: number;
  moves: number[];
  souvenir: 'fish' | 'bone' | 'kitten';
}

function simulateGame(
  difficulty: Difficulty,
  roundNumber: number,
  catStrategy: (board: BoardState) => number
): PlaythroughResult {
  const board = createEmptyBoard();
  let currentTurn: 'cat' | 'dog' = 'cat';
  const moveHistory: number[] = [];

  while (true) {
    const result = checkGameResult(board);
    if (result.winner || result.isTie) {
      const winner = result.winner || 'tie';
      const souvenir = winner === 'cat' ? 'fish' : winner === 'dog' ? 'bone' : 'kitten';
      return {
        round: roundNumber,
        difficulty,
        winner,
        turns: moveHistory.length,
        moves: moveHistory,
        souvenir,
      };
    }

    if (currentTurn === 'cat') {
      const move = catStrategy(board);
      board[move] = 'cat';
      moveHistory.push(move);
      currentTurn = 'dog';
    } else {
      const dogMove = getDogMove(board, difficulty);
      board[dogMove] = 'dog';
      moveHistory.push(dogMove);
      currentTurn = 'cat';
    }
  }
}

// Cat AI strategies representing varied player behaviors across 21 matches
function createCatPlayerStrategy(seed: number): (board: BoardState) => number {
  return (board: BoardState) => {
    // 1. Check if cat can win immediately
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'cat';
        if (checkGameResult(board).winner === 'cat') {
          board[i] = null;
          return i;
        }
        board[i] = null;
      }
    }
    // 2. Check if need to block dog
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'dog';
        if (checkGameResult(board).winner === 'dog') {
          board[i] = null;
          return i;
        }
        board[i] = null;
      }
    }
    // 3. Center preference if open
    if (board[4] === null && seed % 3 !== 0) return 4;

    // 4. Corners or sides
    const preferredOrder = [0, 2, 6, 8, 4, 1, 3, 5, 7];
    for (const pos of preferredOrder) {
      if (board[pos] === null) return pos;
    }
    return 0;
  };
}

export function runFullPlaythroughs() {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const resultsByDifficulty: Record<Difficulty, PlaythroughResult[]> = {
    easy: [],
    medium: [],
    hard: [],
  };

  console.log(
    '🐾 Commencing 63 Total Matches (21 per difficulty) with 3-match Reflection Cycles...\n'
  );

  for (const diff of difficulties) {
    console.log(`========================================`);
    console.log(`  Testing Difficulty: ${diff.toUpperCase()} (21 Matches)`);
    console.log(`========================================`);

    for (let i = 1; i <= 21; i++) {
      const strategy = createCatPlayerStrategy(
        i + (diff === 'easy' ? 0 : diff === 'medium' ? 10 : 20)
      );
      const res = simulateGame(diff, i, strategy);
      resultsByDifficulty[diff].push(res);

      // Reflection every 3 matches
      if (i % 3 === 0) {
        const batch = resultsByDifficulty[diff].slice(i - 3, i);
        const wins = batch.filter((b) => b.winner === 'cat').length;
        const losses = batch.filter((b) => b.winner === 'dog').length;
        const ties = batch.filter((b) => b.winner === 'tie').length;
        console.log(
          `[Cycle reflection @ match ${i}/21] Last 3: Cat Wins: ${wins}, Buster Wins: ${losses}, Ties: ${ties}`
        );
      }
    }

    const allWins = resultsByDifficulty[diff].filter((b) => b.winner === 'cat').length;
    const allLosses = resultsByDifficulty[diff].filter((b) => b.winner === 'dog').length;
    const allTies = resultsByDifficulty[diff].filter((b) => b.winner === 'tie').length;
    console.log(
      `🏁 ${diff.toUpperCase()} Final Summary: Cat: ${allWins} (${Math.round((allWins / 21) * 100)}%), Buster: ${allLosses}, Ties: ${allTies}\n`
    );
  }

  return resultsByDifficulty;
}

if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('playtest_harness')) {
  runFullPlaythroughs();
}

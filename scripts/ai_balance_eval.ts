import {
  checkGameResult,
  createEmptyBoard,
  getAvailableMoves,
  getBestMoveForPlayer,
  getDogMove,
  type Difficulty,
  type Player,
} from '../src/game/ticTacToe';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

interface BucketStats {
  games: number;
  catWins: number;
  dogWins: number;
  ties: number;
}

function simulateGame(
  difficulty: Difficulty,
  catStrategy: 'random' | 'optimal',
  firstMover: Player,
  rng: () => number,
): 'cat_win' | 'dog_win' | 'tie' {
  const board = createEmptyBoard();
  let turn: Player = firstMover;

  while (true) {
    const move =
      turn === 'dog'
        ? getDogMove(board, difficulty, rng)
        : catStrategy === 'optimal'
          ? getBestMoveForPlayer(board, 'cat')
          : (() => {
              const moves = getAvailableMoves(board);
              return moves[Math.floor(rng() * moves.length)];
            })();

    board[move] = turn;
    const result = checkGameResult(board);
    if (result.status !== 'playing') {
      return result.status;
    }
    turn = turn === 'cat' ? 'dog' : 'cat';
  }
}

function runBucket(
  difficulty: Difficulty,
  catStrategy: 'random' | 'optimal',
  gameCount: number,
  seed: number,
): BucketStats {
  const rng = createSeededRng(seed);
  const stats: BucketStats = { games: gameCount, catWins: 0, dogWins: 0, ties: 0 };

  for (let i = 0; i < gameCount; i++) {
    const firstMover: Player = i % 2 === 0 ? 'cat' : 'dog';
    const outcome = simulateGame(difficulty, catStrategy, firstMover, rng);
    if (outcome === 'cat_win') stats.catWins++;
    else if (outcome === 'dog_win') stats.dogWins++;
    else stats.ties++;
  }

  return stats;
}

function main(): void {
  const GAMES_PER_BUCKET = 600;
  const easyVsRandom = runBucket('easy', 'random', GAMES_PER_BUCKET, 101);
  const mediumVsRandom = runBucket('medium', 'random', GAMES_PER_BUCKET, 202);
  const hardVsRandom = runBucket('hard', 'random', GAMES_PER_BUCKET, 303);

  const easyVsOptimal = runBucket('easy', 'optimal', GAMES_PER_BUCKET, 404);
  const mediumVsOptimal = runBucket('medium', 'optimal', GAMES_PER_BUCKET, 505);
  const hardVsOptimal = runBucket('hard', 'optimal', GAMES_PER_BUCKET, 606);

  const totalGames =
    easyVsRandom.games +
    mediumVsRandom.games +
    hardVsRandom.games +
    easyVsOptimal.games +
    mediumVsOptimal.games +
    hardVsOptimal.games;

  const easyDogScoreRate = (easyVsRandom.dogWins + 0.5 * easyVsRandom.ties) / easyVsRandom.games;
  const mediumDogScoreRate =
    (mediumVsRandom.dogWins + 0.5 * mediumVsRandom.ties) / mediumVsRandom.games;
  const hardDogScoreRate = (hardVsRandom.dogWins + 0.5 * hardVsRandom.ties) / hardVsRandom.games;

  const easyRandCatWinRate = easyVsRandom.catWins / easyVsRandom.games;
  const mediumRandCatWinRate = mediumVsRandom.catWins / mediumVsRandom.games;
  const hardRandCatWinRate = hardVsRandom.catWins / hardVsRandom.games;

  const easyOptCatWinRate = easyVsOptimal.catWins / easyVsOptimal.games;
  const mediumOptCatWinRate = mediumVsOptimal.catWins / mediumVsOptimal.games;
  const hardOptCatWinRate = hardVsOptimal.catWins / hardVsOptimal.games;

  const monotonicDifficultyCurve =
    easyDogScoreRate < mediumDogScoreRate &&
    mediumDogScoreRate < hardDogScoreRate &&
    easyRandCatWinRate > mediumRandCatWinRate &&
    mediumRandCatWinRate > hardRandCatWinRate &&
    easyOptCatWinRate > mediumOptCatWinRate &&
    mediumOptCatWinRate > hardOptCatWinRate;

  const hardVsOptimalCatWins = hardVsOptimal.catWins;

  const report = {
    totalGames,
    vsRandomCat: {
      easy: {
        ...easyVsRandom,
        dogScoreRate: Number(easyDogScoreRate.toFixed(4)),
        catWinRate: Number(easyRandCatWinRate.toFixed(4)),
      },
      medium: {
        ...mediumVsRandom,
        dogScoreRate: Number(mediumDogScoreRate.toFixed(4)),
        catWinRate: Number(mediumRandCatWinRate.toFixed(4)),
      },
      hard: {
        ...hardVsRandom,
        dogScoreRate: Number(hardDogScoreRate.toFixed(4)),
        catWinRate: Number(hardRandCatWinRate.toFixed(4)),
      },
    },
    vsOptimalCat: {
      easy: { ...easyVsOptimal, catWinRate: Number(easyOptCatWinRate.toFixed(4)) },
      medium: { ...mediumVsOptimal, catWinRate: Number(mediumOptCatWinRate.toFixed(4)) },
      hard: { ...hardVsOptimal, catWinRate: Number(hardOptCatWinRate.toFixed(4)) },
    },
    monotonicDifficultyCurve,
    hardVsOptimalCatWins,
  };

  console.log('Claws in the Sand — AI Balance Evaluation (3,600 games)');
  console.log(JSON.stringify(report, null, 2));

  if (totalGames !== 3600) {
    console.error(`Expected 3600 games, got ${totalGames}`);
    process.exit(1);
  }
  if (!monotonicDifficultyCurve) {
    console.error('AI balance gate failed: difficulty curve is not strictly monotonic.');
    process.exit(1);
  }
  if (hardVsOptimalCatWins !== 0) {
    console.error(
      `AI balance gate failed: Hard AI lost ${hardVsOptimalCatWins} games to optimal Cat.`,
    );
    process.exit(1);
  }
}

main();

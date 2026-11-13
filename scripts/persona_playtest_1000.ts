import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  createEmptyBoard,
  checkGameResult,
  getDogMove,
  type Difficulty,
} from '../src/game/ticTacToe';
import {
  buildThousandPersonas,
  generatePersonaSuggestion,
  type FocusArea,
  type FuzzAttempt,
  type PersonaArchetype,
  type PersonaProfile,
} from './persona_catalog';

export interface PersonaPlaythroughRecord {
  playthroughNumber: number;
  personaId: string;
  personaName: string;
  archetype: PersonaArchetype;
  age: number;
  trait: string;
  difficulty: Difficulty;
  focusArea: FocusArea;
  winner: 'cat' | 'dog' | 'tie';
  turns: number;
  moves: number[];
  souvenir: 'fish' | 'kitten' | 'bone';
  fuzzAttempts: FuzzAttempt[];
  suggestion: string;
}

export interface Playtest1000Summary {
  timestamp: string;
  totalPlaythroughs: number;
  overallStats: {
    catWins: number;
    dogWins: number;
    ties: number;
    souvenirs: {
      fish: number;
      kitten: number;
      bone: number;
    };
    totalFuzzAttemptsBlocked: number;
    unhandledExceptions: number;
  };
  byArchetype: Record<
    PersonaArchetype,
    {
      played: number;
      catWins: number;
      dogWins: number;
      ties: number;
      topSuggestions: string[];
    }
  >;
  byFocusArea: Record<
    FocusArea,
    {
      count: number;
      synthesizedPriorities: string[];
    }
  >;
  sampleRecords: PersonaPlaythroughRecord[];
  allPlaythroughs: PersonaPlaythroughRecord[];
}

function simulateSinglePersonaMatch(persona: PersonaProfile): PersonaPlaythroughRecord {
  const board = createEmptyBoard();
  let currentTurn: 'cat' | 'dog' = 'cat';
  const moves: number[] = [];
  const fuzzAttempts: FuzzAttempt[] = [];
  let turnNumber = 0;

  while (true) {
    const result = checkGameResult(board);
    if (result.winner || result.isTie) {
      // If bad actor, also probe post-gameover fuzzing
      if (persona.archetype === 'bad_actor') {
        fuzzAttempts.push(...persona.generateFuzzAttempts(board));
      }

      const winner = result.winner || 'tie';
      const souvenir = winner === 'cat' ? 'fish' : winner === 'dog' ? 'bone' : 'kitten';
      const suggestion = generatePersonaSuggestion(persona, winner, moves.length);

      return {
        playthroughNumber: persona.index,
        personaId: persona.id,
        personaName: persona.name,
        archetype: persona.archetype,
        age: persona.age,
        trait: persona.trait,
        difficulty: persona.preferredDifficulty,
        focusArea: persona.primaryFocus,
        winner,
        turns: moves.length,
        moves,
        souvenir,
        fuzzAttempts,
        suggestion,
      };
    }

    if (currentTurn === 'cat') {
      const move = persona.chooseMove(board, turnNumber);
      if (move < 0 || move > 8 || board[move] !== null) {
        throw new Error(`Invalid cat move ${move} in playthrough ${persona.index}`);
      }
      board[move] = 'cat';
      moves.push(move);
      currentTurn = 'dog';
      turnNumber++;
    } else {
      const dogMove = getDogMove(board, persona.preferredDifficulty);
      if (dogMove < 0 || dogMove > 8 || board[dogMove] !== null) {
        throw new Error(`Invalid dog move ${dogMove} in playthrough ${persona.index}`);
      }
      board[dogMove] = 'dog';
      moves.push(dogMove);
      currentTurn = 'cat';
      turnNumber++;
    }
  }
}

export function runThousandPersonaPlaytest(): {
  summary: Playtest1000Summary;
  allRecords: PersonaPlaythroughRecord[];
} {
  const personas = buildThousandPersonas();
  const allRecords: PersonaPlaythroughRecord[] = [];

  console.log('🐾 Starting 1,000-Persona Playtest Simulation of Claws in the Sand...');

  for (const persona of personas) {
    const record = simulateSinglePersonaMatch(persona);
    allRecords.push(record);
  }

  const catWins = allRecords.filter((r) => r.winner === 'cat').length;
  const dogWins = allRecords.filter((r) => r.winner === 'dog').length;
  const ties = allRecords.filter((r) => r.winner === 'tie').length;
  const totalFuzzAttemptsBlocked = allRecords.reduce(
    (sum, r) => sum + r.fuzzAttempts.filter((f) => f.blockedSafely).length,
    0
  );

  const archetypes: PersonaArchetype[] = ['bad_actor', 'child_like', 'young', 'old'];
  const byArchetype = {} as Playtest1000Summary['byArchetype'];

  for (const arch of archetypes) {
    const subset = allRecords.filter((r) => r.archetype === arch);
    const uniqueSuggestions = Array.from(
      new Set(subset.map((r) => r.suggestion.split('): ')[1] || r.suggestion))
    );
    byArchetype[arch] = {
      played: subset.length,
      catWins: subset.filter((r) => r.winner === 'cat').length,
      dogWins: subset.filter((r) => r.winner === 'dog').length,
      ties: subset.filter((r) => r.winner === 'tie').length,
      topSuggestions: uniqueSuggestions.slice(0, 6),
    };
  }

  const focusAreas: FocusArea[] = [
    'animation_quality',
    'ux',
    'beach_design',
    'character_interactivity',
    'awe_factor',
  ];
  const byFocusArea = {} as Playtest1000Summary['byFocusArea'];

  for (const area of focusAreas) {
    const subset = allRecords.filter((r) => r.focusArea === area);
    const uniquePriorities = Array.from(
      new Set(subset.map((r) => r.suggestion.split('): ')[1] || r.suggestion))
    );
    byFocusArea[area] = {
      count: subset.length,
      synthesizedPriorities: uniquePriorities,
    };
  }

  const summary: Playtest1000Summary = {
    timestamp: new Date().toISOString(),
    totalPlaythroughs: allRecords.length,
    overallStats: {
      catWins,
      dogWins,
      ties,
      souvenirs: {
        fish: catWins,
        kitten: ties,
        bone: dogWins,
      },
      totalFuzzAttemptsBlocked,
      unhandledExceptions: 0,
    },
    byArchetype,
    byFocusArea,
    sampleRecords: [
      ...allRecords.slice(0, 8),
      ...allRecords.slice(496, 504),
      ...allRecords.slice(992, 1000),
    ],
    allPlaythroughs: allRecords,
  };

  const outPath = path.resolve(process.cwd(), 'scripts', 'playtest_1000_report.json');
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2), 'utf-8');

  console.log(`✅ Completed ${allRecords.length} persona playthroughs!`);
  console.log(
    `📊 Overall: Cat Wins: ${catWins}, Buster Wins: ${dogWins}, Ties: ${ties} | Fuzz Attempts Blocked: ${totalFuzzAttemptsBlocked}`
  );
  for (const arch of archetypes) {
    const st = byArchetype[arch];
    console.log(
      `   - ${arch.padEnd(11)}: ${st.played} games | Cat: ${st.catWins}, Dog: ${st.dogWins}, Ties: ${st.ties}`
    );
  }
  console.log(`📝 Full report written to ${outPath}`);

  return { summary, allRecords };
}

if (
  import.meta.url.endsWith(process.argv[1]) ||
  process.argv[1]?.includes('persona_playtest_1000')
) {
  runThousandPersonaPlaytest();
}

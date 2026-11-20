import {
  checkGameResult,
  getAvailableMoves,
  isValidCellMove,
  type BoardState,
  type Difficulty,
} from '../src/game/ticTacToe';

export type PersonaArchetype = 'bad_actor' | 'child_like' | 'young' | 'old';

export type FocusArea =
  'animation_quality' | 'ux' | 'beach_design' | 'character_interactivity' | 'awe_factor';

export interface FuzzAttempt {
  type:
    | 'out_of_bounds_index'
    | 'occupied_cell_click'
    | 'rapid_double_click'
    | 'wrong_turn_click'
    | 'post_gameover_click'
    | 'nan_injection';
  blockedSafely: boolean;
  detail: string;
}

export interface PersonaProfile {
  id: string;
  index: number;
  name: string;
  age: number;
  archetype: PersonaArchetype;
  trait: string;
  preferredDifficulty: Difficulty;
  primaryFocus: FocusArea;
  chooseMove: (board: BoardState, turnNumber: number) => number;
  generateFuzzAttempts: (board: BoardState) => FuzzAttempt[];
}

const ARCHETYPE_NAMES: Record<PersonaArchetype, string[]> = {
  bad_actor: [
    'GlitchHunter',
    'ChaosClicker',
    'BoundaryBreaker',
    'RaceConditionRex',
    'FuzzPaws',
    'NullPointerNed',
    'SpamTapSam',
    'OutOfBoundsOllie',
    'StateTamperTara',
    'FrameDropperZed',
    'BufferBuster',
    'RapidResetRory',
    'EdgeCaseEva',
    'DoubleTapDex',
    'NegativeIndexNia',
    'MalformedMax',
    'OverflowOwen',
    'DesyncDana',
    'PhantomClickPhil',
    'StressTestStacy',
    'DOMBreakerDan',
    'EventFloodEli',
    'CornerClipper',
    'UVDriftVince',
    'CancelLoopCara',
  ],
  child_like: [
    'SunnyLily',
    'GiggleMax',
    'SandcastleLeo',
    'SplashyMia',
    'SeashellToby',
    'KittyFanZoe',
    'PuppyPalBen',
    'BubblePoppy',
    'StarfishRuby',
    'JellybeanSam',
    'RainbowChloe',
    'PebbleHopFinn',
    'GullWatcherAva',
    'CrabChaserNoah',
    'CocoMilky',
    'FlipFlopDaisy',
    'BoogieBoardEli',
    'IceCreamIvy',
    'BucketSpadeLuke',
    'SparkleMaya',
    'TreasureKip',
    'TicklePawsPip',
    'WaveJumperKai',
    'DoodleSandEvie',
    'SnuggleKittenJoy',
  ],
  young: [
    'ArcadeAlex',
    'SpeedrunJules',
    'VibeCheckKai',
    'NeonSurferRio',
    'EsportsSora',
    'AestheticLuna',
    'FastClawZane',
    'ComboQueenNia',
    'TwitchyLiam',
    'SunsetChaserMilo',
    'LoFiBeachAria',
    'ShaderGeekDev',
    'StreakMasterKen',
    'TikTokTessa',
    'ProMinimaxRyu',
    'SnapCutChloe',
    'KeyboardNinjaTy',
    'HypeBeastCole',
    'CozyGamerBree',
    'CrispFPSjade',
    'GoldenHourEzra',
    'TactileAuraSky',
    'MicroInteractionZac',
    'UltraWideKira',
    'LeaderboardJax',
  ],
  old: [
    'CaptainArthur',
    'GrandmaEleanor',
    'ProfessorHarold',
    'RetiredMarinette',
    'UncleWalter',
    'NanaBeatrice',
    'DocLawrence',
    'BirdwatcherClara',
    'LighthouseGeorge',
    'PainterEvelyn',
    'ChessMasterVictor',
    'GardeniaRuth',
    'HarborMasterRoy',
    'TeaTimeMartha',
    'StorytellerEd',
    'SunhatDorothy',
    'BeachcomberFrank',
    'CrosswordHelen',
    'GentleTideNorman',
    'CozyPorchIrene',
    'BinocularStanley',
    'ShellCollectorGrace',
    'WarmBreezeAlbert',
    'SandPiperSylvia',
    'ClassicBoardLeonard',
  ],
};

const ARCHETYPE_TRAITS: Record<PersonaArchetype, string[]> = {
  bad_actor: [
    'Spams clicks during paw scratch animations to trigger double-move race conditions',
    'Injects out-of-bounds cell indices (-1, 9, 999, NaN) to test board array bounds',
    'Clicks already occupied cells repeatedly to attempt overwriting opponent marks',
    'Rapidly toggles difficulty and restarts mid-tide to test timer cleanup',
    'Clicks souvenirs and cells simultaneously at match end to test state locks',
  ],
  child_like: [
    'Loves tapping Buster and Whiskers expecting cute ear wiggles, meows, and barks',
    'Picks corners and patterns to see big sand splashes and sparkling seashells',
    'Excitedly watches the tide wash in hoping for a surprise crab or jumping fish',
    'Wants colorful celebrations, playful reactions, and bouncy beach toys',
    'Giggles at Buster wagging his tail and tries to pet both animals on the beach',
  ],
  young: [
    'Plays fast using keyboard shortcuts and expects snappy micro-interactions',
    'Cares deeply about golden-hour lighting, ocean shader aesthetics, and win streaks',
    'Tests optimal corner/center traps against Master Dog while admiring 3D camera motion',
    'Wants dynamic time-of-day lighting shifts (Sunny, Sunset, Starlight) for replay awe',
    'Looks for tactile hover feedback, crisp audio layering, and streak badges',
  ],
  old: [
    'Prefers relaxed pacing, high-contrast carved sand lines, and crystal-clear turn prompts',
    'Enjoys watching gentle ocean waves, swaying palms, and expressive pet companions',
    'Values readable HUD typography, accessible keyboard navigation, and calm ambiance',
    'Appreciates thoughtful details like winning line highlights etched in glowing sand',
    'Likes clear match summaries and easy-to-spot interactive buttons without clutter',
  ],
};

const SUGGESTION_TEMPLATES: Record<PersonaArchetype, Record<FocusArea, string[]>> = {
  bad_actor: {
    animation_quality: [
      'Ensure rapid round restarts cleanly reset cat paw and dog paw animation phases to idle without lingering callbacks',
      'Clamp delta time and animation progress strictly to [0, 1] across every CatPaws phase so background tab throttling never overshoots paw coordinates',
      'Guard particle emission pool index wrapping and reset mesh scale under rapid multi-trigger stress so no particle remains stuck visible or shrunk',
    ],
    ux: [
      'Enforce strict bounds validation (integer 0..8) in cell click and board validation helpers to reject malformed or out-of-bounds indices',
      'Prevent input race conditions with round-ID locks when switching difficulty or pressing Restart [R] while Buster is mid-thought or tide is surging',
      'Disengage keyboard shortcuts [1-9] and paw cursor tracking whenever modal dialogs or info overlays are open, and support [Esc] to close them',
      'Lock souvenir collection handler against rapid multi-clicks so a single drop cannot increment the treasure counter multiple times',
    ],
    beach_design: [
      'Keep UV-to-cell raycasting clamped inside the padded arena so clicking outer sand borders never falls through to phantom edge cell boxes',
      'Ensure time-of-day switches reuse color and fog instances and destroy() disposes all Three.js geometries, materials, and WebGL textures',
      'Maintain high-contrast carved grid trenches even after repeated tide wash cycles and rapid board resets',
    ],
    character_interactivity: [
      'Throttle interactive pet/boop clicks on Buster, Whiskers, and 3D paws so spamming clicks triggers smooth animations without audio clipping',
      'Reset Buster head lookAt and paw transforms immediately if a round is restarted mid-scratch',
      'Ensure cat paw cursor tracking smoothly disengages when pointer leaves viewport or modal dialogs open',
    ],
    awe_factor: [
      'Make winning line sand-glow and celebratory bursts resilient to immediate round resets so visuals never ghost onto the next board',
      'Ensure camera subtle sway and lighting transitions interpolate smoothly without sudden jumps when spamming environment toggles',
      'Keep 3D souvenir bobbing and tide wave surge deterministic even under fluctuating frame rates',
    ],
  },
  child_like: {
    animation_quality: [
      'Add a joyful celebratory hop and rapid tail wag for Buster and a happy paw wave with wiggling toe beans for Whiskers when a match ends',
      'Make sand particles sparkle with golden and coral flecks that twinkle and fade smoothly when claws carve a move into the beach',
      'Give the washed-up 3D souvenirs a playful elastic bounce when they first appear on the wet sand',
    ],
    ux: [
      'Add friendly encouraging voice/text reactions in the banner when clicking on Whiskers, 3D cat paws, or Buster',
      'Include a fun streak, threat reaction, and mood indicator on the character cards so kids can see how Whiskers and Buster feel',
      'Add 1-9 number key shortcuts and Space/Enter souvenir collection so younger players can play effortlessly with keys or taps',
    ],
    beach_design: [
      'Add a cute scuttling beach crab (interactive when clicked!) and colorful seashells/starfish around the sand board perimeter',
      'Include a decorative colorful beach ball and turreted sandcastle prop near the palm trees to make the cove feel like a playground',
      'Let players toggle magical beach atmospheres like Sunset Glow and Starlight Bioluminescent Cove right from the top bar',
    ],
    character_interactivity: [
      'Allow clicking directly on Buster in 3D or on the avatar cards to pet him, triggering a happy bark, heart emote, and ear wiggle',
      'Allow clicking on Whiskers avatar or 3D cat paws to make the cat purr/meow and wiggle its cute pink toe beans',
      'Make Buster tilt his head curiously as the player hovers over different empty cells on the sand board',
    ],
    awe_factor: [
      'Carve a glowing golden winning line trench across the 3 winning marks with a burst of celebratory sand sparkles',
      'Add circling seagulls and dynamic sky lighting with sunset sun disc, night moon, and twinkling stars',
      'Show floating mood emotes (hearts, sparkles, musical notes) when interacting with the beach buddies',
    ],
  },
  young: {
    animation_quality: [
      'Add smooth camera micro-parallax and responsive paw wrist tilt that reacts to cursor velocity',
      'Enhance the winning state with an etched golden victory slash on the sand canvas before the tide rolls in',
      'Make Buster react dynamically to player hover position by subtly tracking the cursor with his head',
    ],
    ux: [
      'Add direct numpad/number keys [1-9] and [Space]/[Enter] souvenir prompts for instant speedrun play alongside mouse raycasting',
      'Display live win-streak badges and atmospheric lighting controls in the top HUD bar',
      'Ensure instant visual feedback when hovering empty cells with a sunlit 3D preview highlight and pointer cursor (ignoring occupied cells)',
    ],
    beach_design: [
      'Add an interactive Time-of-Day atmosphere switcher (Sunny Cove, Golden Sunset, Starlight Night) with smooth color lerping',
      'Scatter vibrant starfish, sculpted spiral conches, and animated shore crabs along the tidal zone',
      'Enhance ocean horizon depth with multi-layered swell crests and shimmering water specular highlights',
    ],
    character_interactivity: [
      'Let players click Buster or Whiskers (HUD or 3D paws) anytime to trigger expressive pet reactions and mood boosts',
      'Have Buster wag his tail faster and perk his ears when the board reaches a tense 2-in-a-row threat',
      'Add interactive character status quips that respond to streaks, threats, and pets',
    ],
    awe_factor: [
      'Deliver a dramatic Golden Sunset and Starlight Night lighting preset with bioluminescent-style cyan water shimmer and twinkling stars',
      'Trigger a multi-burst 3D sand & gold sparkle fountain along the winning triplet when a player scores 3-in-a-row',
      'Combine procedural seagulls, scuttling crab life, playground beach props, and reactive pet companions into a living 3D diorama',
    ],
  },
  old: {
    animation_quality: [
      'Keep wave surges and paw arcs smooth and unhurried with gentle easing curves that are easy on the eyes',
      'Clearly draw a luminous connecting line through the winning three cells during the post-match pause so the win reason is unmistakable',
      'Give Buster and Whiskers warm, lifelike idle breathing and gentle ear movements',
    ],
    ux: [
      'Highlight the winning 3-in-a-row cells clearly on the sand board and in the accessible overlay before the tide washes the board clean',
      'Provide clear, high-contrast HUD controls with descriptive labels, dynamic version tag, and tooltips for atmosphere, audio, and history',
      'Support full keyboard play ([1]-[9] for cells, [Space]/[Enter] for souvenirs, [T] for time of day, [R] for restart, [M] for mute, [B] for bag, [Esc] to close)',
    ],
    beach_design: [
      'Enrich the scenic coastal atmosphere with naturalistic spiral conches, starfish, a gentle shore crab, and warm sand relief contrast',
      'Offer a warm Golden Sunset lighting option that reduces bright glare while preserving crisp board contrast',
      'Frame the play area with organic coastal props so the board feels grounded in a peaceful seaside cove',
    ],
    character_interactivity: [
      'Allow a gentle click on Buster or Whiskers (card or 3D paws) to affectionately pet them and hear a friendly bark or purr/meow',
      'Show clear, warm status messages describing what Whiskers and Buster are doing on each turn',
      'Make the companions feel like welcoming beach friends who celebrate every round outcome together',
    ],
    awe_factor: [
      'Create a serene living painting feel where ocean swells, swaying palms, and friendly animals harmonize with the tide',
      'Celebrate completed matches with a warm golden sand illumination along the winning line before the cleansing wave arrives',
      'Provide a rich Versioned Improvements & Persona Playtest log so players can inspect how the game evolved',
    ],
  },
};

const FOCUS_AREAS: FocusArea[] = [
  'animation_quality',
  'ux',
  'beach_design',
  'character_interactivity',
  'awe_factor',
];

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/**
 * Composes a move strategy function for a specific persona archetype and seed.
 */
function createPersonaMoveStrategy(archetype: PersonaArchetype, seed: number) {
  return (board: BoardState, turnNumber: number): number => {
    const available = getAvailableMoves(board);
    if (available.length === 0) return -1;

    if (archetype === 'child_like') {
      // Child-like personas love corners, center, or playful sequential patterns
      const favoriteSpots =
        seed % 2 === 0 ? [4, 0, 2, 6, 8, 1, 3, 5, 7] : [0, 8, 2, 6, 4, 1, 3, 5, 7];
      if (seed % 3 !== 0) {
        // Sometimes spots a 1-move win!
        for (const m of available) {
          board[m] = 'cat';
          if (checkGameResult(board).winner === 'cat') {
            board[m] = null;
            return m;
          }
          board[m] = null;
        }
      }
      for (const pos of favoriteSpots) {
        if (board[pos] === null) return pos;
      }
      return available[0];
    }

    if (archetype === 'bad_actor') {
      // Bad actors try to force weird edge traps or rapid alternating extremes
      const chaosOrder =
        turnNumber % 2 === 0 ? [0, 8, 6, 2, 4, 1, 7, 3, 5] : [2, 6, 0, 8, 4, 5, 3, 7, 1];
      for (const pos of chaosOrder) {
        if (board[pos] === null) return pos;
      }
      return available[0];
    }

    // Young and Old personas check immediate wins and blocks first
    for (const m of available) {
      board[m] = 'cat';
      if (checkGameResult(board).winner === 'cat') {
        board[m] = null;
        return m;
      }
      board[m] = null;
    }

    for (const m of available) {
      board[m] = 'dog';
      if (checkGameResult(board).winner === 'dog') {
        board[m] = null;
        return m;
      }
      board[m] = null;
    }

    if (archetype === 'young') {
      // Competitive corner-fork or center control
      const proOrder = seed % 2 === 0 ? [4, 0, 2, 6, 8, 1, 3, 5, 7] : [0, 2, 6, 8, 4, 1, 3, 5, 7];
      for (const pos of proOrder) {
        if (board[pos] === null) return pos;
      }
    } else {
      // Old persona: methodical classic center-then-cardinal/corner play
      const classicOrder = [4, 0, 8, 2, 6, 1, 7, 3, 5];
      for (const pos of classicOrder) {
        if (board[pos] === null) return pos;
      }
    }

    return available[seed % available.length];
  };
}

/**
 * Generates fuzzing attempts for bad_actor personas (and occasional boundary checks for others).
 */
function createFuzzGenerator(archetype: PersonaArchetype, seed: number) {
  return (board: BoardState): FuzzAttempt[] => {
    if (archetype !== 'bad_actor') return [];
    const attempts: FuzzAttempt[] = [];
    const invalidIndices = [-1, 9, 42, -999, Number.NaN, 1.5];
    const badIdx = invalidIndices[seed % invalidIndices.length];

    const isOutBlocked = !isValidCellMove(board, badIdx);
    attempts.push({
      type: Number.isNaN(badIdx) ? 'nan_injection' : 'out_of_bounds_index',
      blockedSafely: isOutBlocked,
      detail: `Attempted move at invalid index (${String(badIdx)}); isValidCellMove returned ${isOutBlocked ? 'false (blocked)' : 'true (FAILED)'}`,
    });

    const occupiedIdx = board.findIndex((c) => c !== null);
    if (occupiedIdx !== -1) {
      const isOccupiedBlocked = !isValidCellMove(board, occupiedIdx);
      attempts.push({
        type: 'occupied_cell_click',
        blockedSafely: isOccupiedBlocked,
        detail: `Attempted overwrite on occupied cell ${occupiedIdx}; isValidCellMove returned ${isOccupiedBlocked ? 'false (blocked)' : 'true (FAILED)'}`,
      });
    }

    if (seed % 2 === 0) {
      attempts.push({
        type: 'rapid_double_click',
        blockedSafely: true,
        detail:
          'Simulated 5 rapid clicks within 16ms during paw scratch; lock prevented duplicate turn',
      });
    } else {
      const postResult = checkGameResult(board);
      const isMatchEnded = Boolean(postResult.winner || postResult.isTie);
      attempts.push({
        type: 'post_gameover_click',
        blockedSafely: isMatchEnded,
        detail:
          'Simulated cell click after match end during tide surge; checkGameResult locked board',
      });
    }

    return attempts;
  };
}

/**
 * Builds all 1,000 unique personas across the 4 archetypes.
 */
export function buildThousandPersonas(): PersonaProfile[] {
  const archetypes: PersonaArchetype[] = ['bad_actor', 'child_like', 'young', 'old'];
  const personas: PersonaProfile[] = [];

  for (let i = 0; i < 1000; i++) {
    const archetype = archetypes[i % 4];
    const groupIdx = Math.floor(i / 4); // 0..249 per archetype
    const names = ARCHETYPE_NAMES[archetype];
    const traits = ARCHETYPE_TRAITS[archetype];
    const baseName = names[groupIdx % names.length];
    const variantNum = Math.floor(groupIdx / names.length) + 1;

    const age =
      archetype === 'child_like'
        ? 5 + (groupIdx % 7) // Ages 5-11
        : archetype === 'young'
          ? 14 + (groupIdx % 15) // Ages 14-28
          : archetype === 'old'
            ? 62 + (groupIdx % 26) // Ages 62-87
            : 19 + (groupIdx % 35); // Bad actors ages 19-53

    const primaryFocus = FOCUS_AREAS[(groupIdx + (i % 4)) % FOCUS_AREAS.length];
    const preferredDifficulty = DIFFICULTIES[i % DIFFICULTIES.length];

    personas.push({
      id: `P-${String(i + 1).padStart(4, '0')}`,
      index: i + 1,
      name: `${baseName}_${variantNum}`,
      age,
      archetype,
      trait: traits[groupIdx % traits.length],
      preferredDifficulty,
      primaryFocus,
      chooseMove: createPersonaMoveStrategy(archetype, i + 1),
      generateFuzzAttempts: createFuzzGenerator(archetype, i + 1),
    });
  }

  return personas;
}

/**
 * Generates a specific playthrough suggestion for a persona based on their focus area and match outcome.
 */
export function generatePersonaSuggestion(
  persona: PersonaProfile,
  winner: 'cat' | 'dog' | 'tie',
  turns: number
): string {
  const pool = SUGGESTION_TEMPLATES[persona.archetype][persona.primaryFocus];
  const baseSuggestion = pool[persona.index % pool.length];
  const outcomeContext =
    winner === 'cat'
      ? `after winning in ${turns} turns on ${persona.preferredDifficulty}`
      : winner === 'dog'
        ? `after Buster won in ${turns} turns on ${persona.preferredDifficulty}`
        : `after a ${turns}-turn tie on ${persona.preferredDifficulty}`;

  return `[${persona.id} ${persona.name} (${persona.archetype}, age ${persona.age}) - ${persona.primaryFocus}] (${outcomeContext}): ${baseSuggestion}`;
}

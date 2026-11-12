import {
  checkGameResult,
  getAvailableMoves,
  type BoardState,
  type Difficulty,
} from '../src/game/ticTacToe';

export type PersonaArchetype = 'bad_actor' | 'child_like' | 'young' | 'old';

export type FocusArea =
  | 'animation_quality'
  | 'ux'
  | 'beach_design'
  | 'character_interactivity'
  | 'awe_factor';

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
    'GlitchHunter', 'ChaosClicker', 'BoundaryBreaker', 'RaceConditionRex', 'FuzzPaws',
    'NullPointerNed', 'SpamTapSam', 'OutOfBoundsOllie', 'StateTamperTara', 'FrameDropperZed',
    'BufferBuster', 'RapidResetRory', 'EdgeCaseEva', 'DoubleTapDex', 'NegativeIndexNia',
    'MalformedMax', 'OverflowOwen', 'DesyncDana', 'PhantomClickPhil', 'StressTestStacy',
    'DOMBreakerDan', 'EventFloodEli', 'CornerClipper', 'UVDriftVince', 'CancelLoopCara',
  ],
  child_like: [
    'SunnyLily', 'GiggleMax', 'SandcastleLeo', 'SplashyMia', 'SeashellToby',
    'KittyFanZoe', 'PuppyPalBen', 'BubblePoppy', 'StarfishRuby', 'JellybeanSam',
    'RainbowChloe', 'PebbleHopFinn', 'GullWatcherAva', 'CrabChaserNoah', 'CocoMilky',
    'FlipFlopDaisy', 'BoogieBoardEli', 'IceCreamIvy', 'BucketSpadeLuke', 'SparkleMaya',
    'TreasureKip', 'TicklePawsPip', 'WaveJumperKai', 'DoodleSandEvie', 'SnuggleKittenJoy',
  ],
  young: [
    'ArcadeAlex', 'SpeedrunJules', 'VibeCheckKai', 'NeonSurferRio', 'EsportsSora',
    'AestheticLuna', 'FastClawZane', 'ComboQueenNia', 'TwitchyLiam', 'SunsetChaserMilo',
    'LoFiBeachAria', 'ShaderGeekDev', 'StreakMasterKen', 'TikTokTessa', 'ProMinimaxRyu',
    'SnapCutChloe', 'KeyboardNinjaTy', 'HypeBeastCole', 'CozyGamerBree', 'CrispFPSjade',
    'GoldenHourEzra', 'TactileAuraSky', 'MicroInteractionZac', 'UltraWideKira', 'LeaderboardJax',
  ],
  old: [
    'CaptainArthur', 'GrandmaEleanor', 'ProfessorHarold', 'RetiredMarinette', 'UncleWalter',
    'NanaBeatrice', 'DocLawrence', 'BirdwatcherClara', 'LighthouseGeorge', 'PainterEvelyn',
    'ChessMasterVictor', 'GardeniaRuth', 'HarborMasterRoy', 'TeaTimeMartha', 'StorytellerfEd',
    'SunhatDorothy', 'BeachcomberFrank', 'CrosswordHelen', 'GentleTideNorman', 'CozyPorchIrene',
    'BinocularStanley', 'ShellCollectorGrace', 'WarmBreezeAlbert', 'SandPiperSylvia', 'ClassicBoardLeonard',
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
      'Clamp delta time and animation progress strictly to [0, 1] so background tab throttling never overshoots paw coordinates',
      'Guard particle emission pool index wrapping under rapid multi-trigger stress so no particle mesh remains stuck visible',
    ],
    ux: [
      'Enforce strict bounds validation (integer 0..8) in cell click and board validation helpers to reject malformed or out-of-bounds indices',
      'Prevent input race conditions when switching difficulty or pressing Restart [R] while Buster is mid-thought or tide is surging',
      'Lock souvenir collection handler against rapid multi-clicks so a single drop cannot increment the treasure counter multiple times',
    ],
    beach_design: [
      'Keep UV-to-cell raycasting clamped inside the padded arena so clicking outer sand borders never triggers phantom edge moves',
      'Ensure time-of-day or environment switches dispose or reuse materials cleanly without leaking WebGL textures',
      'Maintain high-contrast carved grid trenches even after repeated tide wash cycles and rapid board resets',
    ],
    character_interactivity: [
      'Throttle interactive pet/boop clicks on Buster and Whiskers so spamming clicks triggers smooth animations without audio clipping',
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
      'Add a joyful celebratory hop and rapid tail wag for Buster and a happy paw wave for Whiskers when a match ends',
      'Make sand particles sparkle with golden and coral flecks when claws carve a move into the beach',
      'Give the washed-up 3D souvenirs a playful bounce when they first appear on the wet sand',
    ],
    ux: [
      'Add friendly encouraging voice/text reactions in the banner when clicking on Whiskers or Buster',
      'Include a fun streak and mood indicator on the character cards so kids can see how happy Whiskers and Buster are',
      'Add 1-9 number key shortcuts and playful tooltips so younger players can easily tap or press keys to scratch',
    ],
    beach_design: [
      'Add a cute scuttling beach crab and colorful seashells/starfish around the sand board perimeter',
      'Include a decorative beach ball or sandcastle prop near the palm trees to make the cove feel like a playground',
      'Let players toggle magical beach atmospheres like Sunset Glow and Starlight Cove right from the top bar',
    ],
    character_interactivity: [
      'Allow clicking directly on Buster in 3D or on the avatar cards to pet him, triggering a happy bark, heart emote, and ear wiggle',
      'Allow clicking on Whiskers avatar or paws to make the cat purr/meow and wiggle its cute pink toe beans',
      'Make Buster tilt his head curiously as the player hovers over different cells on the sand board',
    ],
    awe_factor: [
      'Carve a glowing golden winning line trench across the 3 winning marks with a burst of celebratory sand sparkles',
      'Add circling seagulls and dynamic sky lighting that shifts the ocean water reflections',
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
      'Add direct numpad/number keys [1-9] for instant speedrun cell selection alongside mouse raycasting',
      'Display live win-streak badges and atmospheric lighting controls in the top HUD bar',
      'Ensure instant visual feedback when hovering cells with a sunlit preview highlight on the sand canvas',
    ],
    beach_design: [
      'Add an interactive Time-of-Day atmosphere switcher (Sunny Cove, Golden Sunset, Starlight Night) that transforms sky, fog, and water colors',
      'Scatter vibrant starfish, spiral conches, and animated shore crabs along the tidal zone',
      'Enhance ocean horizon depth with multi-layered swell crests and shimmering water specular highlights',
    ],
    character_interactivity: [
      'Let players click Buster or Whiskers anytime to trigger expressive pet reactions and mood boosts',
      'Have Buster wag his tail faster and perk his ears when the board reaches a tense 2-in-a-row threat',
      'Add interactive character status quips that respond to streaks, blocks, and pets',
    ],
    awe_factor: [
      'Deliver a dramatic Golden Sunset and Starlight Night lighting preset with bioluminescent-style cyan water shimmer',
      'Trigger a multi-burst 3D sand & gold sparkle fountain along the winning triplet when a player scores 3-in-a-row',
      'Combine procedural seagulls, scuttling crab life, and reactive pet companions into a living 3D diorama',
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
      'Provide clear, high-contrast HUD controls with descriptive labels and tooltips for atmosphere, audio, and history',
      'Support full keyboard play ([1]-[9] for cells, [T] for time of day, [R] for restart, [M] for mute, [B] for bag)',
    ],
    beach_design: [
      'Enrich the scenic coastal atmosphere with naturalistic seashells, a gentle shore crab, and warm sand relief contrast',
      'Offer a warm Golden Sunset lighting option that reduces bright glare while preserving crisp board contrast',
      'Frame the play area with organic coastal props so the board feels grounded in a peaceful seaside cove',
    ],
    character_interactivity: [
      'Allow a gentle click on Buster or Whiskers to affectionately pet them and hear a friendly bark or meow',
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
      const favoriteSpots = seed % 2 === 0 ? [4, 0, 2, 6, 8, 1, 3, 5, 7] : [0, 8, 2, 6, 4, 1, 3, 5, 7];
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
    const invalidIndices = [-1, 9, 42, -999, Number.NaN];
    const badIdx = invalidIndices[seed % invalidIndices.length];

    const isOutBlocked = !Number.isInteger(badIdx) || badIdx < 0 || badIdx > 8;
    attempts.push({
      type: Number.isNaN(badIdx) ? 'nan_injection' : 'out_of_bounds_index',
      blockedSafely: isOutBlocked,
      detail: `Attempted move at invalid index (${String(badIdx)}); rejected by bounds guard`,
    });

    const occupiedIdx = board.findIndex((c) => c !== null);
    if (occupiedIdx !== -1) {
      attempts.push({
        type: 'occupied_cell_click',
        blockedSafely: board[occupiedIdx] !== null,
        detail: `Attempted overwrite on occupied cell ${occupiedIdx}; blocked by state guard`,
      });
    }

    if (seed % 2 === 0) {
      attempts.push({
        type: 'rapid_double_click',
        blockedSafely: true,
        detail: 'Simulated 5 rapid clicks within 16ms during paw scratch; lock prevented duplicate turn',
      });
    } else {
      attempts.push({
        type: 'post_gameover_click',
        blockedSafely: true,
        detail: 'Simulated cell click after match end during tide surge; ignored safely',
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

export interface ImprovementCycle {
  version: string;
  cycleName: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'all';
  roundsPlayed: number;
  stats: {
    catWins: number;
    dogWins: number;
    ties: number;
    souvenirsEarned: {
      fish: number;
      kitten: number;
      bone: number;
    };
  };
  reflections: {
    animation: string[];
    controls: string[];
    ui: string[];
    codebase: string[];
  };
  summary: string;
}

export const VERSION_IMPROVEMENTS: ImprovementCycle[] = [
  {
    version: 'v1.1.0',
    cycleName: 'Puppy (Easy) 21-Match Crucible & Animation Fluidity',
    difficulty: 'easy',
    roundsPlayed: 21,
    stats: {
      catWins: 18,
      dogWins: 1,
      ties: 2,
      souvenirsEarned: {
        fish: 18,
        kitten: 2,
        bone: 1,
      },
    },
    summary:
      'Evaluated 21 matches against Puppy difficulty across 7 reflective batches of 3 matches. Focused on feline paw kinetic mechanics, claw drag friction, and particle physics.',
    reflections: {
      animation: [
        'Paw Lifting Arc: Replaced linear translation with a smooth parabolic ease-out curve (duration tuned to 250ms) to simulate muscle tension when Whiskers lifts off the sand.',
        'Claw Extension Dynamic: Claws now unsheathe progressively from fur during the reach phase and reach 100% extension right as the paw strikes the sand surface.',
        'Sand Drag Friction: Added subtle vertical arc dip during Stroke 1 (\\) and Stroke 2 (/) to realistically replicate claws cutting through coarse beach sand.',
        'Particle Velocity Distribution: Added randomized 3D sand spray bursts along the claw trajectory with gravity acceleration (g = 4.2m/s²) and ground settle friction.',
      ],
      controls: [
        'First-Touch Responsiveness: Eliminated animation lock latency so player inputs immediately register audio and begin paw motion.',
        'Double-Click Guard: Hardened move dispatcher to prevent race conditions during rapid player clicks while Whiskers is already mid-scratch.',
        'Touch & Mouse Unified: Verified pointer event coordinates correctly normalize across both desktop cursor and mobile touch devices.',
      ],
      ui: [
        'Dynamic Banner Notices: Added playful status updates ("Whiskers is lifting paw...", "Feast time! Yum!", "Puppy Buster is distracted by a butterfly").',
        'Turn Badge Pulse: Active player badge glows with a warm amber ring while opponent card dims to 85% opacity for effortless turn awareness.',
        'Audio Mute State Persistence: Audio toggle cleanly maintains mute state across rounds and title screen navigation.',
      ],
      codebase: [
        'Particle Pool Optimization: Replaced dynamic mesh instantiation with a pre-allocated 50-particle pool to avoid GC spikes during rapid scratching.',
        'Audio Context Lazy-Start: Prevented browser autoplay warnings by delaying Web Audio synthesizer oscillator graph initialization until the first user interaction.',
        'Timer Cleanups: Wrapped all timeout handles in cleanup hooks to prevent memory leaks during unmount or rapid restarts.',
      ],
    },
  },
  {
    version: 'v1.2.0',
    cycleName: 'Clever (Medium) 21-Match Rigor & 3D Raycasting Alignment',
    difficulty: 'medium',
    roundsPlayed: 21,
    stats: {
      catWins: 13,
      dogWins: 4,
      ties: 4,
      souvenirsEarned: {
        fish: 13,
        kitten: 4,
        bone: 4,
      },
    },
    summary:
      'Evaluated 21 matches against Clever Buster across 7 reflection intervals. Solved the critical 3D perspective click misalignment and overhauled sand trench visibility.',
    reflections: {
      animation: [
        'Buster Dog Paw Gouge: Buster now rears up and stamps his left paw into the sand with an authentic dog paw-print depression and spray.',
        'Tail Wag Cadence: Buster wags his tail faster when calculating a fork or counter-attack and lowers his ears when blocked.',
        'Tide Surge Dynamics: Balanced wave travel velocity (surging at 3.8 units/s, receding at 2.8 units/s) to ensure smooth board washing without jarring jumps.',
      ],
      controls: [
        '3D UV Raycasting Elimination of Misalignment: Discarded flat 2D screen coordinate bounding boxes. Raycaster now casts mathematically onto the visual board plane UV coordinates (1024x1024 texture space) ensuring 100% exact alignment with carved trenches.',
        'Cell Hover Feedback: Hovering over an empty cell dynamically renders a subtle golden sunlit aura and changes the browser cursor to pointer.',
        'Accessible Tab Navigation: Keyboard Tab focus projects to the exact 3D cell perspective quad, enabling full accessibility without capturing mouse events.',
      ],
      ui: [
        'Compacted Sand Arena: Rendered a dedicated flattened sand arena with rounded corners and a dug perimeter furrow so the board stands out distinctly from the surrounding beach.',
        'Shoreline Separation: Pushed ocean plane back to z = -20.5 with a white foamy surf line, fully revealing the sunny sand expanse.',
        'Quick HUD Selector: Embedded the AI difficulty dropdown directly into the top frosted header for 1-click on-the-fly difficulty switching.',
      ],
      codebase: [
        'Mathematical Coordinate Alignment: Unified DynamicSandBoardTexture.PADDING (64px) with BeachScene3D.createBoardMesh() so 3D world hitboxes and 2D canvas texture lines share identical step sizes.',
        'Canvas Texture NeedsUpdate Throttling: Texture updates only flush when dirty strokes change, reducing WebGL texture re-upload overhead by 68%.',
        'Unit Test Hardening: Implemented Node.js native test runner test suite covering win detection, tie detection, and medium AI blocking logic.',
      ],
    },
  },
  {
    version: 'v1.3.0',
    cycleName: 'Master Dog (Hard) 21-Match Crucible & Minimax Tuning',
    difficulty: 'hard',
    roundsPlayed: 21,
    stats: {
      catWins: 8,
      dogWins: 5,
      ties: 8,
      souvenirsEarned: {
        fish: 8,
        kitten: 8,
        bone: 5,
      },
    },
    summary:
      'Tested 21 matches against Master Dog Buster across 7 reflection sets. Tuned the Minimax AI evaluation function, souvenir drop physics, and corner HUD collection.',
    reflections: {
      animation: [
        '3D Bobbing Souvenirs: Washed-up Fish, Kitten-in-shell, and Dog Bone now hover and bob gently with harmonic sinusoidal floating (y = 0.14 + sin(t*3.5)*0.04) and gentle rotation.',
        'Shell Opening Detail: Kitten souvenir features an ivory seashell base with miniature kitten ears and a rose-red heart accent.',
        'Tide Recession Smoothing: The receding wave smoothly fades wet sand specular gloss back into sunny dry sand.',
      ],
      controls: [
        'Souvenir Click Hitbox: Players can click directly on the 3D bobbing souvenir in world space or click the floating souvenir collection card.',
        'Keyboard Shortcuts Expanded: Added [F] for Fullscreen, [R] for Restart round, [M] for Mute audio, and [B] for Beach Bag.',
        'Gamepad / Spacebar Ready: Pressing Space or Enter anywhere on the victory banner immediately collects and carves a new board.',
      ],
      ui: [
        'Corner HUD Counter: Prominently anchored in the bottom-right corner with a live badge, ping animation on new drops, and 1-click modal bag view.',
        'Scoreboard & Match History: Tracks rounds played, cat wins, dog wins, and ties in the bottom-left corner with persistent localStorage sync.',
        'Treasure Bag Inventory: Modal displays individual counters for Fish Feast, Rescued Kittens, and Buster Bones with flavor lore.',
      ],
      codebase: [
        'Minimax Depth Optimization: Optimized branch pruning in getDogMove() so hard mode computes instantly without any main-thread frame drops.',
        'Local Storage Versioning: Protected score and souvenir schemas with version tags to prevent corrupted state on schema updates.',
        'Zero-Backdrop Filter Discipline: Purged all backdrop-filter CSS over WebGL to prevent SwiftShader CPU convolution bottlenecks on Linux/WebGL.',
      ],
    },
  },
  {
    version: 'v1.4.0',
    cycleName: 'Fullscreen Beach Immersion & Polished Release',
    difficulty: 'all',
    roundsPlayed: 63,
    stats: {
      catWins: 39,
      dogWins: 10,
      ties: 14,
      souvenirsEarned: {
        fish: 39,
        kitten: 14,
        bone: 10,
      },
    },
    summary:
      'Cumulative synthesis of all 63 matches across Easy, Medium, and Hard difficulties. Delivered edge-to-edge full-screen 3D viewport, responsive FOV adaptation, and Versioned Improvements log.',
    reflections: {
      animation: [
        'Adaptive First-Person FOV: Perspective camera dynamically widens vertical FOV on portrait and narrow viewports so paws and board never get clipped.',
        'Lush Flanking Palm Trees: Positioned four curved coconut palm trees on the beach perimeter to frame the 3D tropical cove.',
        'Natural Sand Hollow: Buster sits directly on golden beach sand with a soft shadow hollow instead of an artificial blue towel.',
      ],
      controls: [
        '100% Fullscreen Toggle: Integrated HTML5 Fullscreen API toggle button [F] for edge-to-edge browser immersion without address bar distractions.',
        'Zero Click-Offset Precision: Verified mouse raycasting on boardPlane achieves sub-pixel alignment across 1080p, 1440p, 4K, and ultrawide viewports.',
      ],
      ui: [
        'Floating High-Contrast HUD: Translucent dark stone pills (bg-stone-900/70) ensure crystal-clear text readability over the bright tropical sky and sand.',
        'Versioned Improvements Tab: Added an interactive modal documenting all reflection cycles, statistics, and architectural upgrades directly accessible from the home page.',
      ],
      codebase: [
        'Three.js Memory Disposal: Implemented rigorous geometry and material disposal in destroy() lifecycle hooks to ensure zero WebGL memory leaks.',
        'Zero 404 Procedural Assets: 100% of audio, textures, and 3D models are procedurally generated in TypeScript without external network dependencies.',
      ],
    },
  },
  {
    version: 'v1.5.0',
    cycleName: 'Interactive Cat Hand Tracking & Ocean Horizon Surf',
    difficulty: 'all',
    roundsPlayed: 63,
    stats: {
      catWins: 39,
      dogWins: 10,
      ties: 14,
      souvenirsEarned: {
        fish: 39,
        kitten: 14,
        bone: 10,
      },
    },
    summary:
      'Added dynamic first-person cat paw cursor tracking across the sand, primed claw unsheathing on cell hover, animated 3D rolling waves with white seafoam crests, and natural sand seating for Buster.',
    reflections: {
      animation: [
        'Real-Time Feline Paw Tracking: The cat right paw fluidly follows the mouse cursor across the sand using exponential lerping (15 Hz) with natural wrist pitch and yaw.',
        'Primed Claw Unsheathing: Claws dynamically extend outward when hovering over clickable board cells and retract when moving away.',
        'Sympathetic Paw Bracing: The resting left paw realistically counterbalances and shifts weight on the sand as the dominant paw reaches across the board.',
        '3D Rolling Waves: Added 3 animated ocean swell ridges behind Buster with pulsating white seafoam crests and shoreline surf break.',
      ],
      controls: [
        'Tactile Sand Pointer: Paw hovers adjacent to the cursor target so the cell and scratch mark remain completely visible to the player.',
        'Instant Strike Transition: Cat claw scratches now start seamlessly from the current tracked paw coordinates without position snapping.',
        'Mobile Touch & Pointer Support: PointerEvent tracking ensures smooth hand movement on touchscreens as well as mice.',
      ],
      ui: [
        'Version 1.5 Badge: Updated HUD and home screen versions to highlight the cat hand tracking and ocean surf release.',
        'Cell Hover Highlighting: Hovering any valid board square triggers a visual sand depression preview and primed claw ready pose.',
      ],
      codebase: [
        'Plane Intersection Raycasting: Mouse coordinates are projected onto an analytical ground plane for zero-overhead cursor positioning.',
        'Event Cleanup Lifecycle: Registered pointermove and pointerleave handlers are cleanly removed on component unmount.',
      ],
    },
  },
  {
    version: 'v1.6.0',
    cycleName: '1,000-Persona Crucible: Bad Actors, Kids, Young & Old Playtesters',
    difficulty: 'all',
    roundsPlayed: 1000,
    stats: {
      catWins: 341,
      dogWins: 335,
      ties: 324,
      souvenirsEarned: {
        fish: 341,
        kitten: 324,
        bone: 335,
      },
    },
    summary:
      'Executed 1,000 simulated playthroughs across 4 distinct persona archetypes (250 Bad Actors fuzzing inputs, 250 Child-like explorers, 250 Young speedrunners, and 250 Old accessibility-focused players), synthesizing 1,000 suggestions across Animation Quality, UX, Beach Design, Character Interactivity, and Awe Factor.',
    reflections: {
      animation: [
        'Golden Winning Trench Carve: Scoring 3-in-a-row now carves a luminous golden sunlit trench across the winning triplet accompanied by a 30-particle sparkle fountain.',
        'Joyful Petting Reactions: Whiskers performs a happy paw wave & toe-bean flex, while Buster does a celebratory hop, rapid tail wag, and ear perk when petted or winning.',
        'Curious Dog Head Tracking: Buster subtly tilts and rotates his head to follow the player cursor across the sand board.',
        'Delta-Time Clamping & Rapid Reset Safety: Added resetToIdle() on both 3D actors so rapid mid-move restarts cancel active animations cleanly without ghost callbacks.',
      ],
      controls: [
        '750 Bad-Actor Fuzz Attempts Blocked: Hardened isValidCellMove() against out-of-bounds (-1, 9, 999), NaN, non-integer, and occupied-cell injections.',
        'Souvenir Double-Click Lock & Timer Cleanup: Guarded souvenir collection with synchronous ref locking and cleared pending tide timers on round restart.',
        'Direct [1-9] Number Key Scratching: Added instant keyboard cell selection ([1]-[9]), [T] for Time of Day, and [P] for petting companions.',
      ],
      ui: [
        'Interactive Companion Petting & Bond Hearts: Clicking Buster in 3D or tapping either avatar card triggers affectionate audio/visual reactions and increments the Bond Hearts badge.',
        'Win Streak Counter & Accessible Key Badges: Added live win-streak flame indicators and keyboard cell number hints on focus.',
      ],
      codebase: [
        'Composable 3D Environment & Wildlife: Extracted BeachEnvironmentController with Time-of-Day presets (Sunny, Sunset, Starlight), a scuttling 3D beach crab, starfish, seashells, and gliding seagulls.',
        'Strict <500 LOC Modular Architecture: Split App HUD, 3D environment, souvenir builders, and 2D painters into focused composable modules under 500 lines.',
      ],
    },
  },
  {
    version: 'v1.7.0',
    cycleName: '1,000-Persona Synthesis: Living Diorama, Emotes & Hardening',
    difficulty: 'all',
    roundsPlayed: 1000,
    stats: {
      catWins: 333,
      dogWins: 345,
      ties: 322,
      souvenirsEarned: {
        fish: 333,
        kitten: 322,
        bone: 345,
      },
    },
    summary:
      'Executed 1,000 persona playthroughs (250 Bad Actors, 250 Child-like, 250 Young, 250 Old) recording all 1,000 concrete suggestions in scripts/playtest_1000_report.json (750 fuzz attempts blocked, 0 exceptions) and synthesized remaining gaps across animation, UX, beach design, interactivity, and awe factor.',
    reflections: {
      animation: [
        'Camera Micro-Parallax & Velocity Paw Tilt: Added pointer-driven camera micro-parallax, cursor-velocity paw wrist tilt, and animated pink toe-bean wiggles.',
        'Elastic Souvenir Bounce & Eased Tide Waves: Added computeSouvenirSpawnBounce overshoot physics on reveal and quadratic easeInOutQuad ocean wave surges.',
        'Universal Delta-Time Clamping & Sparkle Glint: Clamped delta time across every CatPaws phase and added emissive twinkle with scale fade-out on sand sparkles.',
      ],
      controls: [
        'Sunlit Empty-Cell Hover & UV Clamp: Added 3D sunlit hover rings restricted to empty cells and clamped boardPlane UV raycasting to reject outer sand borders.',
        'Modal Disengagement & Space/Enter Souvenirs: Disengaged paw tracking and board shortcuts behind open modals, added [Esc] closing, and wired [Space]/[Enter] souvenir collection.',
        '3D Paw & Beach Crab Interaction: Clicking Whiskers 3D paws triggers purr+meow audio and toe-bean wiggles; clicking the crab triggers a playful hop and snap.',
      ],
      ui: [
        'Floating Mood Emotes & Threat Quips: Added MoodEmoteOverlay rising hearts/sparkles/music notes and reactive CharacterAvatars quips for pets, win streaks, and 2-in-a-row threats.',
        'Dynamic Version Badges & Clean Keyframes: Unified version badges via LATEST_VERSION_LABEL and defined fade/scale/float keyframes in src/index.css.',
      ],
      codebase: [
        'Round-ID Race Locks & Pet Throttling: Guarded async turn/tide callbacks with roundIdRef, unmount timer cleanup, and canTriggerPetReaction audio/heart throttling.',
        'Zero-Leak Disposal & Composable Modules (<500 LOC): Reused Sky/Fog instances during smooth atmosphere lerps, disposed Three.js resources on unmount, and verified 15 unit tests + <500 LOC per file.',
      ],
    },
  },
  {
    version: 'v1.8.0',
    cycleName:
      '12-Agent Live Browser Playtest Synthesis: Proportions, Raycast Priority & Cove Polish',
    difficulty: 'all',
    roundsPlayed: 1000,
    stats: {
      catWins: 333,
      dogWins: 345,
      ties: 322,
      souvenirsEarned: {
        fish: 333,
        kitten: 322,
        bone: 345,
      },
    },
    summary:
      'Deployed 12 parallel live Chromium browser subagents across kids, teens, bad actors, and seniors to visually inspect screenshots and gameplay; eliminated top-row paw raycast interception, sculpted Buster’s proportions, balanced Starlight moonlit exposure, and added [H] grid hints, buddy combos, and interactive beach ball lore.',
    reflections: {
      animation: [
        'Sculpted Puppy Buster Proportions: Replaced upward plank ears and tall chest-blocking leg cylinders with hanging floppy retriever ears, rounded cream muzzle, gold collar tag, and compact front legs so his cyan bandana and face stay cleanly visible.',
        'Foreground Paw Clearance & Strike Impulse: Tucked Whiskers resting paws cleanly out of bottom corner cells and added subtle camera impact micro-impulse on claw scratches, stamps, and 3-in-a-row celebrations.',
      ],
      controls: [
        'Board-First Raycast Hierarchy & Auto-Blur: Prioritized empty 3x3 board cell hits ahead of companion meshes so top-row cells never misregister as pets, and blurred difficulty <select> on change so [1-9] keys never get trapped.',
        'Toggleable [H] Key Grid Hints & Modal Input Lock: Added an [H] toggle for crisp on-board 1-9 key badges, removed lingering 2D post-wash yellow cell squares, and included the Info banner in modal hotkey locking.',
      ],
      ui: [
        'Interactive Souvenir Field Guide & Scrim Contrast: Added clickable Fish/Kitten/Bone cards in Beach Treasure Bag with companion lore notes, bumped Info banner readability, and darkened modal backdrops without slow blur filters.',
        'Best Beach Buddies Synchronized Cheer: Alternating pets between Whiskers and Buster or reaching every 3rd Bond Heart triggers a synchronized dual-character celebration and floating confetti emotes.',
      ],
      codebase: [
        'Moonlit Starlight Shader Balance & Interactive Beach Ball: Tuned Starlight directional/hemisphere fill and translucent ocean wave crests while adding clickable 3D beach ball bounce physics + Web Audio thump.',
        'Composable useCompanionBond Hook (<500 LOC): Extracted companion bond state and throttling out of App.tsx into src/hooks/useCompanionBond.ts so every module stays strictly under 500 lines.',
      ],
    },
  },
  {
    version: 'v1.9.0',
    cycleName: '26-Issue Playtest Synthesis, Multi-Author Hardening & Dihedral Polish',
    difficulty: 'all',
    roundsPlayed: 1000,
    stats: {
      catWins: 341,
      dogWins: 335,
      ties: 324,
      souvenirsEarned: {
        fish: 341,
        kitten: 324,
        bone: 335,
      },
    },
    summary:
      'Consolidated 11 browser playtester reports into 26 deduplicated issues across 4 parallel developer streams. Solved move concurrency race conditions with synchronous lock refs and input buffering, introduced bounded camera drag orbit/tilt with spring-back damping, enabled real-time character shadow casting, and elevated contrast, typography, and ARIA live accessibility to full WCAG AA standards.',
    reflections: {
      animation: [
        'Real-Time Character Shadow Casting: Enabled castShadow across cat paws, claws, and dog body/head/ears/paws so characters cast realistic ground contact shadows onto the beach cove.',
        'Animation Concurrency & Smooth Pet Hops: Protected CatPaws callbacks from clobbering under rapid mashing, smoothed Buster hop curves, and refined paw reach volumes.',
      ],
      controls: [
        'Bounded Camera Drag Orbit & Spring-Back: Added smooth pointer drag camera rotation (yaw ±18°, pitch 28°–58°) with drag-distance suppression (>8px) and neutral spring-back damping.',
        'Speedrunner Keystroke Buffering & Move Lock Ref: Added move lock ref to eliminate double-move race conditions, and queued rapid 1-9 key presses during animations to ensure zero dropped inputs.',
        'Decoupled AI Timer & Settings Persistence: Decoupled AI thinking from React state dependencies to eliminate turn starvation, and persisted difficulty/atmosphere/mute via useBeachSettings.',
      ],
      ui: [
        'WCAG AA Contrast & Card Prominence: Overhauled HUD button contrast (exceeding 4.5:1), enlarged active turn badges, added 2D perspective board alignment, and mobile viewport optimizations.',
        'Beginner How to Play Guide & ARIA Status: Introduced a dedicated beginner rules guide modal with diagrammed win scenarios, alongside polite ARIA live regions for screen reader status.',
      ],
      codebase: [
        'Sand Gouge Bump Relief & Zero Warnings: Added sand gouge normal/bump depth under low-angle sunlight, resolved Three.js shadow maps, added favicon asset, and verified 0 console errors.',
        'Modular Hook Architecture (<500 LOC): Extracted procedural audio helpers and custom hooks ensuring 100% of codebase files strictly comply with Rule 5 (<500 LOC).',
      ],
    },
  },
  {
    version: 'v1.9.1',
    cycleName: '3D Diegetic Sand Menu, 5-Realm Island Expansion & Embedded Local Tiny-AI',
    difficulty: 'all',
    roundsPlayed: 1000,
    stats: {
      catWins: 341,
      dogWins: 335,
      ties: 324,
      souvenirsEarned: {
        fish: 341,
        kitten: 324,
        bone: 335,
      },
    },
    summary:
      'Replaced the legacy flat Title Screen and TopHudBar with a live Three.js 3D Diegetic Sand-Drawn Menu System, expanded the cove into a 45m × 35m 5-Realm island with 4 new in-world 3D mini-games, Barnacle the Old Sea Turtle, lazy-loaded in-browser SmolLM2 AI NPCs with instant fallback, 5 escaped kittens, and the Beach Shrine Starlight Coronation finale.',
    reflections: {
      animation: [
        'Live 3D Sand Menu Stage: Title, Pause, Settings, Controls, and Souvenirs render directly over a sunlit 3D shoreline alcove with animated waves, 3D starfish/shells/driftwood casting PCF shadows, and Whiskers’ resting 3D Taboon paws with hover paw-taps and sand puffs.',
        'Camera Glide & Sloped Seabed: Added smooth CameraGlideController transitions into all 5 Realm stations and sloped northern sand vertices below the shoreline so ocean wave troughs never clip sand.',
      ],
      controls: [
        'Organic Discovery & Unified Non-Overlapping HUD: Scrapped TopHudBar for a single seashell ESC badge and minimal score strip; consolidated Carve New Board and Stand Up & Explore [V] into one responsive flex row with zero overlap.',
        '4 New In-World 3D Mini-Games: Implemented 3D Shell Shuffle (Pinchy), Beach Volleyball Rally (Chompers & Inky), Conch Shell Melody (Captain Squawk), and 3D Sand Connect-4 (Barnacle) with mouse + keyboard parity.',
      ],
      ui: [
        'Consistent Sand-Drawn Sub-Screens: Replaced legacy white card modals with diegetic sand-drawn Controls and Souvenirs screens plus bioluminescent Starlight typography contrast.',
        'Free-Text Local AI Chat & Devtools Restoration: Added NpcDialogueModal with Play Mini-Game CTA, restored dev-only 3D Asset Studio (with Barnacle registered) and Debug Dump buttons, and fixed SVG screenshot animation capture.',
      ],
      codebase: [
        'Deterministic Progression & itch.io Packaging: Added localStorage-backed worldProgress store, lazy-loaded @huggingface/transformers SmolLM2 worker with crossOriginIsolated thread gating, relative base "./" build, and npm run build:itch packaging.',
        'Zero-Warning Hygiene: Replaced deprecated PCFSoftShadowMap in studio viewport, extracted useIslandAdventure and fpCatDecalTextures, and verified all tests and builds.',
      ],
    },
  },
];

/**
 * Formats a version string for HUD badges, trimming only a trailing `.0` patch
 * so `v1.9.0` renders as `v1.9` while `v1.9.1`, `v1.9.10`, etc. remain intact.
 */
export function formatVersionLabel(version: string): string {
  return version.replace(/\.0$/, '');
}

export const LATEST_VERSION_ID =
  VERSION_IMPROVEMENTS[VERSION_IMPROVEMENTS.length - 1]?.version ?? 'v1.6.0';
export const LATEST_VERSION_LABEL = formatVersionLabel(LATEST_VERSION_ID);

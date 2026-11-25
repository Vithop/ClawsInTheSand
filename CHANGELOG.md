# Changelog

All notable changes to **Claws in the Sand** are documented in this file.

## [1.9.1] - 2026-11-25 — Diegetic Sand-Drawn Menu, 5-Realm Island Explorer, Tiny-AI NPCs & itch.io Packaging *(Unvalidated Release)*

### Overview
Expands **Claws in the Sand** from 3D Beach Tic-Tac-Toe into a surprise **First-Person Cat Beach RPG Mini-Game Explorer** with a full-screen stick-drawn-in-sand UI, 5 coastal realms with custom in-world 3D mini-games, embedded browser Tiny-AI NPC conversations, hidden kittens, a secret **Sunken Cat Kingdom Starlight Coronation** ending, and itch.io HTML5 distribution packaging.

### Major Additions
- **Full-Screen Diegetic Sand-Drawn UI & Minimal HUD**:
  - Replaced legacy `TopHudBar`, `TitleScreen`, and `CharacterAvatars` with `SandMenuShell`, `SandTitleScreen`, `SandPauseMenu`, and `MinimalGameHud` using self-hosted `@fontsource/architects-daughter` and `@fontsource/patrick-hand` fonts.
  - Recessed stick-carved sand typography, animated lapping turquoise surf header, frosted tide-wash transitions, single-active carved sand oval selection, and an uncluttered ESC seashell HUD.
- **Organic Discovery Hook & Deterministic World Progress (`src/game/worldProgress.ts`)**:
  - Preserves a 100% straight-faced Tic-Tac-Toe surface on launch and Round 1, unlocking free-roam exploration after the first completed round (or secretly when pressing `WASD` at Buster's board).
  - Auto-saves realms won, collected/placed Shell Runes, rescued kittens, coronation state, and rolling NPC memory in `localStorage`.
- **Expanded 45m × 35m Island, 5 Realms & 4 New 3D Mini-Games**:
  - Expanded `beachEnvironment`, `beachScene3D`, and `FirstPersonCatController` (`x ∈ [-18.5, 19.5], z ∈ [-1.85, 12.2]`) with `setInputPaused`, `setPose`, `activate(preservePose)`, and `[E]` interact detection.
  - **Sand Realm (Buster)**: Classic Sand Tic-Tac-Toe → *Amber Sand Rune*.
  - **Castle Realm (Pinchy at Grand Sandcastle Ruins)**: 3D Shell Shuffle (`shellShuffle3D.ts`) → *Coral Castle Rune*.
  - **Surf Realm (Chompers & Inky at Shoreline Court)**: 3D Beach Volleyball (`beachVolleyball3D.ts`) → *Azure Surf Rune*.
  - **Sky Realm (Captain Squawk on Driftwood Pier)**: 4-Conch Simon Melody (`conchMelody3D.ts`) → *Pearl Sky Rune*.
  - **Deep Realm (Barnacle the Old Sea Turtle at Tide-Pool Lagoon)**: 3D Shell Connect-4 (`connect4Logic.ts` & `connect4Game3D.ts`) → *Emerald Deep Rune*.
- **5 Hidden Kittens & Sunken Cat Kingdom Starlight Coronation (`src/game/three/beachShrine.ts`)**:
  - 5 escaped kittens scattered across coastal landmarks gather around the Eastern Headland Cat-Ear Stone Arch & 5-Socket Coral Pedestal when petted.
  - Socketing all 5 Shell Runes triggers the Starlight Coronation sequence, raising the Sunken Pirate Hoard Chest & Royal Golden Cat Crown from the surf.
- **Embedded Browser Tiny-AI NPCs (`src/game/ai/*`, `src/components/NpcDialogueModal.tsx`)**:
  - Lazy Web Worker running `HuggingFaceTB/SmolLM2-135M-Instruct` (`q4`, WebGPU with itch.io-safe WASM fallback) paired with an instant reactive fallback brain and warm sand-parchment free-text chat modal.
- **itch.io HTML5 Packaging**:
  - Configured `base: './'` and ES worker bundling in `vite.config.ts`, added `build:itch` zip packaging in `package.json`, and created `ITCH_LAUNCH_KIT.md`.

---

## [1.9.0] - 2026-11-14 — 26-Issue Playtest Synthesis, Multi-Author Hardening & Zero-Overlap Release

### 11-Subagent Browser Playtest & Multi-Author Synthesis Summary
- **11 Parallel Chromium Subagents Dispatched**: Evaluated game dynamics across `bad-actor-spam`, `bad-actor-bounds`, `bad-actor-state`, `bad-actor-keyboard`, `child-petting`, `young-speedrunner`, `young-lighting`, `young-camera`, `senior-readability`, `senior-a11y`, and `senior-onboarding` on `http://localhost:3000/`.
- **26 Deduplicated Issues Resolved Across 4 Zero-Overlap Developer Streams**:
  - **CRITICAL (`CRIT-1`)**: Move concurrency race condition permanently freezing the turn loop eliminated via synchronous `moveInProgressRef` and animation callback preservation.
  - **HIGH (13 issues)**: AI turn starvation resolved via decoupled timers (`HIGH-1`), global hotkeys guarded against form inputs (`HIGH-2`), WCAG AA contrast failures fixed across top HUD and badges (`HIGH-3`), active player card emphasis increased (`HIGH-4`), mobile tri-layer UI collision prevented (`HIGH-5`), title screen CTA height fitted to viewport (`HIGH-6`), visible focus rings added to select/buttons (`HIGH-7`), ARIA live status announcements integrated (`HIGH-8`), real-time character shadow casting enabled (`HIGH-9`), bounded 3D camera drag orbit/tilt added with neutral spring-back damping (`HIGH-10`), 2D perspective alignment matched to 3D board plane (`HIGH-11`), rapid speedrunner keystrokes buffered (`HIGH-12`), and paw raycasting volume refined (`HIGH-13`).
  - **MEDIUM (14 issues)**: Typography floor enforced at ≥12px (`MED-1`), focus trapping added to dialogs (`MED-2`), modal stacking collisions prevented (`MED-3`), unconfirmed reset protected (`MED-4`), settings persisted to `localStorage` (`MED-5`), sand border margin clicks clamped (`MED-6`), hover flickering fixed (`MED-7`), sand gouge normal/bump depth added (`MED-8`), celestial transit exclusivity enforced (`MED-9`), snappy speedrunner AI pacing tuned (`MED-10`), reduced-motion support added (`MED-11`), ARIA tab semantics added to souvenirs (`MED-12`), and souvenir overlay click-through enabled (`MED-13`).
  - **LOW & POLISH (8 issues)**: Procedural audio master gain routing (`LOW-1`), atmosphere banner clobbering fixed (`LOW-2`), key repeat throttled (`LOW-3`), deprecated Three.js APIs eliminated (`LOW-4`), favicon asset added to eliminate 404 (`LOW-5`), starlight sand particles balanced (`LOW-6`), dedicated "How to Play" modal with beginner diagrams added (`LOW-7`), and initial hint visibility tuned (`LOW-8`).

### Improvements Implemented by Focus Area

#### 1. Character & Animation Quality (`character-dev`)
- **Real-Time Shadow Casting Pipeline (`src/game/three/catPaws.ts`, `src/game/three/dogCharacter.ts`)**: Enabled `castShadow = true` on cat paws, claws, and dog body/head/ears/paws for authentic contact shadows on beach sand.
- **Animation Concurrency Safety (`src/game/three/catPaws.ts`)**: Preserved pending animation callbacks during rapid clicks and prevented phase clobbering.
- **Hit Volume Refinement & Pet Hop Smoothing (`src/game/three/dogCharacter.ts`, `src/game/three/catPaws.ts`)**: Streamlined paw reach bounding boxes and smoothed Buster's hop trajectory curves.

#### 2. Beach 3D Scene & Environment (`beach-dev`)
- **Bounded Camera Drag Orbit & Spring-Back Damping (`src/game/three/beachScene3D.ts`)**: Added pointer drag camera rotation (yaw ±18°, pitch 28°–58°) with neutral spring-back lerping and drag gesture thresholding (>8px) to prevent accidental cell clicks.
- **Sand Gouge Normal/Bump Relief & Three.js Modernization (`src/game/three/beachTextures.ts`, `src/game/three/beachScene3D.ts`)**: Added specular normal/bump relief to carved scratches and replaced deprecated shadow map filters.
- **Horizon Transit & UV Margin Clamping (`src/game/three/beachEnvironment.ts`, `src/game/three/beachTextures.ts`)**: Prevented simultaneous sun/moon celestials in sky and clamped perimeter margin clicks to the nearest board cells.

#### 3. UX, Accessibility & Responsive Layout (`ux-dev`)
- **WCAG AA Contrast Elevation & Active Card Accentuator (`src/components/TopHudBar.tsx`, `src/components/CharacterAvatars.tsx`)**: Elevated HUD text contrast beyond 4.5:1, enlarged active turn badges, and added subtle pulse/glow to the active companion card.
- **Dedicated "How to Play" Modal & Mobile Viewport Fit (`src/components/HowToPlayModal.tsx`, `src/components/TitleScreen.tsx`)**: Created a beginner rules guide with visual 3x3 diagrams and optimized title screen vertical height (<580px) for mobile screens.
- **ARIA Live Status & Focus Trapping (`src/components/TopHudBar.tsx`, `src/components/useModalFocusTrap.ts`, `src/components/SouvenirModal.tsx`)**: Wrapped game status updates in `role="status"` with `aria-live="polite"` and trapped keyboard focus in dialogs.

#### 4. Game Logic, Pacing & Controls (`logic-dev`)
- **Move Concurrency Lock & Keystroke Buffering (`src/App.tsx`, `src/game/ticTacToe.ts`)**: Added synchronous `moveInProgressRef` to eliminate multi-cell race conditions, alongside an input buffer for speedrunners.
- **Decoupled AI Pacing & Settings Persistence (`src/hooks/useBeachSettings.ts`, `src/App.tsx`, `src/hooks/useBeachGameControls.ts`)**: Decoupled AI thinking timers from UI state, introduced `useBeachSettings` for persistent player preferences, and added form element hotkey guards.
- **Procedural Audio Extraction (`src/audio/proceduralAudioHelpers.ts`, `src/audio/soundEffects.ts`)**: Extracted noise buffer generation and sparkle chimes into helper modules to maintain 100% compliance with Rule 5 (<500 LOC per file).

---

## [1.8.0] - 2026-11-13 — 12-Agent Live Browser Playtest Synthesis & 3D Cove Refinement

### Live Multi-Agent Browser Playtest Summary
- **12 Parallel Live Chromium Subagents Dispatched**: Observed and visually inspected screenshots across Child (`SandcastleLeo` age 6, `SunnyLily` age 7, `ShellSeekerMaya` age 9), Teen/Young (`ReflexKai` age 15, `ArcadeAlex` age 17, `LoFiChloe` age 18), Bad Actor (`GlitchHunter` age 24, `ChaosVex` age 27, `BoundaryZack` age 34, `RapidResetRory` age 26), and Older (`GrandmaEleanor` age 68, `CritiqueArthur` age 69, `CozyMartha` age 76) personas on `http://localhost:3000/`.
- **High-Priority Real-Browser Bugs Caught & Resolved**:
  - Top-row sand clicks accidentally triggering Buster pets instead of carving cells `1`–`3`.
  - Difficulty `<select>` trapping DOM focus and consuming subsequent `[1-9]` / `[R]` / `[T]` / `[P]` hotkeys.
  - Info banner failing to block global hotkeys while open (`showInfoBanner` excluded from `hasModalOpen`).
  - Misaligned 2D winning-cell square ring lingering over the cleaned board and overlapping 3D souvenirs.
  - Overly bright Starlight mode sand exposure, harsh horizontal wave bars, tall chest-blocking Buster front legs, upward plank ears, and offscreen cove props.

### Improvements Implemented by Focus Area

#### 1. Animation Quality (`animation_quality`)
- **Sculpted Golden Retriever Proportions (`src/game/three/dogCharacter.ts`)**: Replaced rigid plank ears and boxy muzzle with drooping rounded floppy ears, a sculpted oval cream muzzle, gold collar tag, and compact front legs so Buster's face and cyan bandana stay cleanly visible.
- **Foreground Paw Clearance & Tactile Camera Impulse (`src/game/three/catPaws.ts`, `src/game/three/beachScene3D.ts`)**: Repositioned Whiskers' resting paws cleanly clear of bottom corner cells `7` & `9` and added subtle micro-impulse camera feedback during sand scratches, dog stamps, and 3-in-a-row celebrations.

#### 2. User Experience & Input Safety (`ux`)
- **Board-First Raycast Hierarchy (`src/game/three/scenePointerEvents.ts`)**: Reordered `handlePointerDown` so valid empty 3x3 board cell raycasts take strict priority ahead of foreground cat paws and Buster's mesh.
- **Auto-Blur Selector & Modal Hotkey Guard (`src/components/TopHudBar.tsx`, `src/App.tsx`)**: Blurred difficulty `<select>` immediately on change, prevented label wrapping via `whitespace-nowrap`, and included `showInfoBanner` in `hasModalOpen`.
- **Toggleable `[H]` Grid Key Hints & Clean Post-Wash View (`src/components/BeachBoard3D.tsx`, `src/hooks/useBeachGameControls.ts`)**: Added `[H]` hotkey and header button for toggling crisp `1`–`9` cell badges on demand, removed the misaligned 2D winning-cell overlay box, and increased modal backdrop contrast.

#### 3. Beach Design (`beach_design`)
- **Moonlit Starlight Exposure & Ocean Wave Softening (`src/game/three/beachEnvironment.ts`)**: Calibrated Starlight lighting (`sunIntensity: 0.45`, cool indigo fill) and translucent rolling wave crests so night sand feels authentically moonlit and waves read gently behind Buster.
- **Cove Framing & Interactive 3D Beach Ball (`src/game/three/beachProps.ts`, `src/game/three/beachScene3D.ts`, `src/audio/soundEffects.ts`)**: Adjusted camera distance and moved coastal props (`beachBall`, sandcastle, palm trees, crab) slightly inward into viewport framing, and made the 3D beach ball bounce and spin with synthesized `playBallBounce()` audio on click.

#### 4. Character Interactivity (`character_interactivity`)
- **Best Beach Buddies Combo (`src/hooks/useCompanionBond.ts`, `src/game/interactionGuards.ts`, `src/game/bannerCopy.ts`)**: Added `shouldTriggerBuddyCombo` so alternating pets between Whiskers and Buster (or hitting every 3rd Bond Heart) triggers a joint dual-character celebration and celebratory emote burst.

#### 5. Awe Factor & Modular Architecture (`awe_factor`)
- **Interactive Souvenir Field Guide Lore (`src/components/SouvenirModal.tsx`)**: Turned Fish Snack, Kitten, and Buster Bone cards into interactive Field Guide buttons revealing illustrated companion stories and care tips, while extracting `useCompanionBond` so every file stays strictly under 500 lines.

---

## [1.7.0] - 2026-11-13 — 1,000-Persona Synthesis, Living Diorama & Hardening Update

### 1,000-Persona Playtest Summary
- **Total Playthroughs Executed**: 1,000 distinct personas recorded in `scripts/playtest_1000_report.json` (`200` suggestions per focus area across `animation_quality`, `ux`, `beach_design`, `character_interactivity`, and `awe_factor`)
  - **250 Bad Actors (`bad_actor`, ages 19–53)**: Live `isValidCellMove` and `checkGameResult` fuzzing of out-of-bounds/non-integer/NaN indices (`-1`, `9`, `42`, `-999`, `NaN`, `1.5`), occupied-cell overwrites, rapid multi-clicks, and post-gameover probes (`750` fuzz attempts blocked safely, `0` unhandled exceptions; Cat: `37`, Dog: `196`, Ties: `17`).
  - **250 Child-Like Personas (`child_like`, ages 5–11)**: Playful exploration, beach playground discovery, 3D companion tapping, and floating mood reactions (Cat: `97`, Dog: `149`, Ties: `4`).
  - **250 Young Personas (`young`, ages 14–28)**: Speedrun keyboard shortcuts, cursor velocity micro-motion, threat reactions, and atmospheric visuals (Cat: `79`, Dog: `0`, Ties: `171`).
  - **250 Old Personas (`old`, ages 62–87)**: Smooth eased wave transitions, crisp sunlit hover feedback, descriptive status quips, and full keyboard play (Cat: `120`, Dog: `0`, Ties: `130`).
- **Overall Match Breakdown**: `333` Cat Wins (`333` Fish 🐟), `345` Buster Wins (`345` Bones 🦴), `322` Ties (`322` Kittens 🐱).

### Improvements Implemented by Focus Area

#### 1. Animation Quality (`animation_quality`)
- **Camera Micro-Parallax & Velocity Paw Tilt (`src/game/three/beachScene3D.ts`, `src/game/three/catPaws.ts`)**: Added smooth pointer-driven camera micro-parallax with gentle ocean sway, plus cursor-velocity wrist banking/pitching on Whiskers' tracking paw.
- **Toe-Bean Wiggle & Souvenir Elastic Bounce (`src/game/three/catPaws.ts`, `src/game/interactionGuards.ts`)**: Whiskers flexes and wiggles pink toe beans during happy waves, and washed-up 3D souvenirs bounce in with an overshoot spring (`computeSouvenirSpawnBounce`).
- **Eased Tide Curves & Delta Clamping (`src/game/interactionGuards.ts`, `src/game/three/souvenirMeshBuilder.ts`)**: Replaced linear wave travel with `computeTideWaveZ` quadratic easing, enforced `clampDeltaTime` across every `CatPaws` phase, and added emissive twinkle + scale decay to 3D sparkle particles.

#### 2. User Experience & Input Safety (`ux`)
- **Sunlit Empty-Cell Hover Highlight & UV Border Clamp (`src/game/three/hoverIndicator.ts`, `src/game/three/scenePointerEvents.ts`)**: Added a glowing 3D golden sand ring only over empty valid cells and clamped UV raycasting on `boardPlane` so outer border clicks never fall through to edge hitboxes.
- **Modal Input Disengagement & `[Space]`/`[Enter]` Souvenir Flow (`src/hooks/useBeachGameControls.ts`, `src/App.tsx`)**: Paused 3D paw tracking and board shortcuts whenever modals/overlays open, added `[Esc]` dismissal, and wired `[Space]`/`[Enter]` to collect souvenirs and start the next round.
- **Round-ID Race Locks & Pet Throttling (`src/App.tsx`, `src/game/interactionGuards.ts`, `src/audio/soundEffects.ts`)**: Guarded async move/tide callbacks with `roundIdRef`, added unmount timer cleanup, and throttled petting clicks (`canTriggerPetReaction`) and vocal audio synthesis.

#### 3. Beach Design (`beach_design`)
- **Playground Props & Spiral Conches (`src/game/three/beachProps.ts`)**: Added a rocking striped 3D beach ball, a turreted sandcastle with a fluttering coral pennant flag, and sculpted multi-whorl spiral conch shells around the cove.
- **Smooth Atmosphere Lerp & WebGL Disposal (`src/game/three/beachEnvironment.ts`, `src/game/three/sceneResourceDisposer.ts`)**: Smoothly interpolated lighting, sky, fog, and ocean colors across Sunny, Sunset, and Starlight presets without reallocating `Color`/`Fog`, and disposed geometries/materials/textures on `destroy()`.

#### 4. Character Interactivity (`character_interactivity`)
- **Clickable 3D Cat Paws & Beach Crab (`src/game/three/scenePointerEvents.ts`, `src/audio/soundEffects.ts`)**: Players can now click Whiskers' 3D paws directly to trigger purr+meow synthesis (`playCatPurr`) and toe-bean wiggles, or click the scuttling beach crab for a playful hop and `playCrabSnap`.
- **2-in-a-Row Threat Reactivity & Status Quips (`src/game/ticTacToe.ts`, `src/game/three/dogCharacter.ts`, `src/components/CharacterAvatars.tsx`)**: Added `getBoardThreatState` so Buster perks his ears and wags faster on 2-in-a-row threats while character cards surface dynamic streak, threat, and pet quips.

#### 5. Awe Factor & Modular Architecture (`awe_factor`)
- **Starlight Bioluminescence & Sky Celestials (`src/game/three/beachEnvironment.ts`, `src/game/three/beachProps.ts`)**: Added a sunset horizon sun disc, night moon, twinkling starfield, water specular shimmer path, and pulsing bioluminescent cyan shoreline/wave glow in Starlight mode.
- **Floating Mood Emotes & Composable <500 LOC Modules (`src/components/MoodEmoteOverlay.tsx`, `src/hooks/useMoodEmotes.ts`)**: Added rising floating mood emotes (`❤️`, `✨`, `🎵`, `🐾`) on companion pets and round finishes while splitting scene/HUD helpers cleanly so all code files remain under 500 lines.

---

## [1.6.0] - 2026-11-12 — 1,000-Persona Playtest Crucible & Living Beach Update

### 1,000-Persona Playtest Summary
- **Total Playthroughs Executed**: 1,000 distinct personas (`scripts/persona_playtest_1000.ts` & `scripts/persona_catalog.ts`)
  - **250 Bad Actors (`bad_actor`, ages 19–53)**: Fuzzing out-of-bounds cell indices (`-1`, `9`, `42`, `-999`, `NaN`), clicking occupied cells, spamming double-clicks during paw scratch animations, and triggering rapid mid-tide restarts (750 fuzz attempts blocked with 0 unhandled exceptions; Cat: 35, Dog: 191, Ties: 24).
  - **250 Child-Like Personas (`child_like`, ages 5–11)**: Playful corner/pattern exploration, tapping characters for cute reactions, and cheering for beach wildlife and souvenirs (Cat: 106, Dog: 143, Ties: 1).
  - **250 Young Personas (`young`, ages 14–28)**: Fast keyboard shortcut play, corner-fork strategy, win-streak tracking, and dynamic lighting aesthetics (Cat: 77, Dog: 1, Ties: 172).
  - **250 Old Personas (`old`, ages 62–87)**: Methodical classic strategy, high-contrast winning line visibility, accessible controls, and warm companion feedback (Cat: 123, Dog: 0, Ties: 127).
- **Overall Match Breakdown**: 341 Cat Wins (341 Fish 🐟), 335 Buster Wins (335 Bones 🦴), 324 Ties (324 Kittens 🐱).

### Improvements Implemented by Focus Area

#### 1. Animation Quality (`animation_quality`)
- **Golden Winning Line Trench (`src/game/three/beachTextures.ts`)**: Scoring 3-in-a-row now carves a glowing golden sunlit trench across the three winning squares before the ocean tide rolls in.
- **Joyful Petting & Victory Animations (`src/game/three/catPaws.ts`, `src/game/three/dogCharacter.ts`)**: Whiskers performs a happy paw wave and toe-bean flex (`triggerHappyWave()`), while Buster performs an excited bounce hop, rapid tail wag, and ear perk (`triggerPetReaction()`).
- **Curious Dog Head Tracking (`src/game/three/dogCharacter.ts`)**: Buster subtly tilts and rotates his head (`setCursorLookTarget()`) to follow the player's cursor across the sand board.
- **Rapid-Restart & Delta-Time Hardening**: Clamped frame delta-time and added `resetToIdle()` on both 3D character controllers and `resetAnimations()` on `BeachScene3D` so rapid mid-move restarts cancel active animations cleanly without ghost callbacks.

#### 2. User Experience & Input Safety (`ux`)
- **Strict Move Validation (`src/game/ticTacToe.ts`)**: Added `isValidCellMove()` to reject out-of-bounds indices, `NaN`, non-integers, and occupied cells, verified by automated unit tests (`src/game/ticTacToe.test.ts`).
- **Souvenir Double-Click Lock & Timer Cleanup (`src/App.tsx`)**: Added synchronous `souvenirCollectedRef` locking so rapid clicks cannot collect a single souvenir multiple times, and cleared pending tide timers on round reset.
- **Direct Keyboard Play (`src/App.tsx`, `src/components/BeachBoard3D.tsx`)**: Added `[1]`–`[9]` number keys for direct cell scratching, `[T]` to cycle Time of Day, `[P]` to pet Whiskers/Buster, plus visible key badges on focus.
- **Composable Top HUD (`src/components/TopHudBar.tsx`)**: Extracted a clean, high-contrast HUD bar with one-click Time-of-Day switching, AI difficulty selection, audio mute, fullscreen toggle, and `v1.6` history log.

#### 3. Beach Design (`beach_design`)
- **Time-of-Day Atmosphere Switcher (`src/game/three/beachEnvironment.ts`)**: Added interactive **Sunny Cove**, **Golden Sunset**, and **Starlight Night** lighting presets that dynamically transform sky background, horizon fog, directional sun/moon light, hemisphere fill, and ocean water shader reflections.
- **Coastal Wildlife & Props (`src/game/three/beachEnvironment.ts`)**: Added an animated 3D scuttling red beach crab near the shoreline, scattered 3D starfish and seashells around the board perimeter, and circling seagulls gliding in the coastal sky.

#### 4. Character Interactivity (`character_interactivity`)
- **3D & HUD Companion Petting (`src/game/three/beachScene3D.ts`, `src/components/CharacterAvatars.tsx`)**: Players can click directly on Buster in the 3D scene or click either character's HUD card (or press `[P]`) to pet them, triggering happy barks/meows, 3D animations, affectionate banner notices, and incrementing the live **Bond Hearts (`❤️`)** counter.
- **Live Win Streak Indicator (`src/components/CharacterAvatars.tsx`)**: Displays an active flame streak badge when the player chains consecutive victories.

#### 5. Awe Factor & Modular Architecture (`awe_factor`)
- **Celebratory 3D Sparkle Fountain (`src/game/three/beachScene3D.ts`)**: Scoring 3-in-a-row or petting companions bursts golden and coral sand sparkles into the air.
- **Composable <500 LOC Codebase**: Split `BeachScene3D`, `App`, and `SandCanvasEngine` into focused composable modules (`beachEnvironment.ts`, `souvenirMeshBuilder.ts`, `TopHudBar.tsx`, `sandCanvasPainters.ts`) so every file in the repository is strictly under 500 lines.

---

## [1.5.0] - Interactive Cat Hand Tracking & Ocean Horizon Surf
- Added real-time first-person cat paw cursor tracking across the sand with primed claw unsheathing on cell hover and 3D rolling ocean waves.

## [1.4.0] - Fullscreen Beach Immersion & Polished Release
- Delivered edge-to-edge full-screen 3D viewport, adaptive FOV, flanking palm trees, and Versioned Improvements modal.

## [1.3.0] - Master Dog (Hard) Crucible & Minimax Tuning
- Tuned unbeatable Minimax AI, 3D bobbing souvenirs (Fish, Kitten-in-shell, Bone), and persistent Beach Treasure Bag inventory.

## [1.2.0] - Clever (Medium) Rigor & 3D Raycasting Alignment
- Implemented 3D UV raycasting on `boardPlane` for sub-pixel alignment with carved sand trenches.

## [1.1.0] - Puppy (Easy) Crucible & Animation Fluidity
- Introduced parabolic paw lifting arcs, progressive claw extension, procedural Web Audio synthesis, and 3D sand particle physics.

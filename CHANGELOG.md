# Changelog

All notable changes to **Claws in the Sand** are documented in this file.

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

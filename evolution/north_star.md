# Claws in the Sand — Evolution North Star Charter

## Abstract North Star
Elevate **Claws in the Sand** into an unforgettable, studio-grade cozy 3D beach adventure: tactile hand-carved charm, crisp silhouettes across Sunny/Sunset/Starlight skies, responsive paw-and-sand game feel, memorable island companions, and a cohesive 5-realm kitten-rescue journey culminating in a celebratory Royal Coronation.

## Weighted Quality Pillars (1–5 Rubric)
1. **Visual Craft & Atmosphere (`visual_craft`, weight: 0.30)**
   - Grounded 3D models (`y = 0`), zero shoreline clipping, clean joint continuity, readable silhouettes and carved sand contrast across `Sunny`, `Sunset`, and `Starlight` skies.
2. **Tactile Juice & Animation Feel (`tactile_juice`, weight: 0.25)**
   - Smooth eased camera transitions, expressive paw/character motion grounded in real-world movement references mapped to each animal's anatomy (e.g., beach volleyball bump/spike/dive poses for Taboon, Sammy, and Pip), synchronized particles and audio cues, zero jarring snaps or stuck states.
3. **Diegetic Clarity & Accessibility (`diegetic_clarity`, weight: 0.25)**
   - Zero-overlap responsive layouts (`1280×720`, `1231×1274`, `390×844`), intuitive discoverability without tutorial walls, keyboard/pointer/gamepad parity, and clean `Reduced Motion` support.
4. **Gameplay Depth, Plot & Replayability (`gameplay_depth`, weight: 0.20)**
   - Engaging Buster matches, fun and fair 3D island mini-games (`Shell Shuffle`, `Beach Volleyball Pong`, `Conch Shell Melody`, `3D Sand Connect-4`) where player skill beats bots cleanly, charming NPC dialogue, and a rewarding path to rescuing all 5 kittens and completing the Royal Coronation.

## Explicit Non-Goals & Integrity Invariants
- Never add noisy arcade HUD clutter or generic neon UI that breaks the hand-carved beach aesthetic.
- Never sacrifice WebGL performance (`<= 113` idle board draw calls, `<= 175` FP forward calls, `0` geometry/texture leak delta) or `<= 500 LOC` modular architecture.
- Never inflate bundle size with dev-only tools or fake synthetic playtest opinions.
- **Keep anti-spoof checkpoints active:** `PlaythroughCheckpointLedger` (`window.__CLAWS_CHECKPOINTS__`) remains enforced to ensure automated agents complete genuine playthroughs rather than spoofing `localStorage`.
- **Model-agnostic orchestration:** Primary interactive work currently uses Gemini Helium; keep evolution docs and `budget.json` routed by capability tier (`none` / `flash` / `pro`) instead of pinning legacy model names.

## Active Anti-Pattern Guardrails (Updated from Human `-1` RL Feedback)
- *(None yet — human `-1` course corrections will be promoted here automatically.)*

## Game Ontology & Relationship Targeting
- Track every Guardian, Mini-Game, Escaped Kitten, Wildlife species, Landmark, Collectible, and Integrity System individually in `evolution/ontology.json`, with metaphorical relationships to **Taboon** (`strong` / `thin` / `gap`) so hypotheses deepen specific underdeveloped bonds rather than generic polish.
- **Developing NPC Character Itself (Workflow Rule):** During `OBSERVE -> DIAGNOSE -> HYPOTHESIZE`, develop each character's personality directly through physical, species-authentic interactions (`Taboon ↔ character` reactions with animation, particle/ripple, audio, and body/mood tells) — extending beyond Buster's Board-mode `performCharacterPetReaction` to Pinchy, Sammy, Pip, Captain Squawk, Barnacle, all 5 kittens, and offshore wildlife.
- **Hidden Discovery Chain (`Character → Mini-Game → Reward → [Clues] → Beach Shrine`):** Keep the meaning of each reward and its link to the Beach Shrine layered behind investigation, environmental storytelling, and cryptic character hints rather than explicit HUD waypoint spoilers (`getIslandQuestGuide`).
- **Named Kitten Ecologies (No Mini-Game):** Give each escaped kitten its own character name (`Saffron`, `Pebble`, `Drift`, `Splash`, `Ripple` proposed in `evolution/ontology.json`), build a **real 3D micro-habitat/prop** matching each kitten's nature (e.g., swaying dune bush for Saffron, shell alcove for Pebble, coiled rope nest for Drift, driftwood/kelp cover for Splash, mossy tidepool reeds for Ripple), and tie each Guardian's dialogue hint directly to that physical place.
- Promote an ontology edge (`gap -> thin -> strong`) only after Tier-A checks, live visual inspection, and independent Blind Judge confirmation.

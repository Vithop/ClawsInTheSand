# Claws in the Sand — Feline POV & Platforming Design Pack

This folder captures the real-world feline locomotion study, the implemented head-level first-person cat camera & animal scaling updates, and the pre-production storyboards and playable physics prototype for Tibo's coastal platforming courses.

## Contents

- **[feline-pov-and-locomotion-research.md](./feline-pov-and-locomotion-research.md)** — Timestamped biomechanical learnings from *Cats Wearing GoPro Show You Their Busy Lives (Ep 27).mp4*, collar-cam vs. true cat head/eye POV calibration, and a summary of what has already been implemented in the codebase (`0.38 m` eye scale, full world-grounded 4-legged FP body, proportional island animals).
- **[platforming-storyboard.md](./platforming-storyboard.md)** — Visual storyboards, physics-calibrated gap/height budgets, Mermaid beat maps, and open design decisions for:
  - **Course A:** Broken Ocean Pier → Captain Squawk & 4 Conch Shells (Sky Realm)
  - **Course B:** Hidden Cliffside Beach Shrine (Stalk crawl arch, sandstone climb, and Power Pounce chasm)
- **[prototypes/tibo-platforming-prototype.html](./prototypes/tibo-platforming-prototype.html)** — Standalone offline-ready HTML5 playable side-view prototype driven by Tibo's exact `src/game/fpMovementPhysics.ts` constants. Open directly in any browser to test Auto-Demo Runs or play manually (`A/D`, `Shift`, `C` Stalk, `Space` / Hold-`Space` Power Pounce).
- **`assets/`** — Concept storyboard art (`storyboard_1..4_*.jpg`) and GoPro video frame reference sheets (`video_ref_*.jpg`).

## Next Session Kickoff Checklist

When starting a fresh session to review and build out the 3D platforming environments:

1. Review the 4 open design decisions at the end of **[platforming-storyboard.md](./platforming-storyboard.md)** (water fall recovery, unlockable return shortcuts, difficulty/mantle feel, and Hidden Shrine placement).
2. Play through **[prototypes/tibo-platforming-prototype.html](./prototypes/tibo-platforming-prototype.html)** to confirm gap widths, crawl height (`0.34 m`), and Power Pounce feel.
3. Implement the 3D environment & physics upgrades:
   - Upgrade `getIslandSurfaceHeight` into a multi-platform + low-ceiling registry (`src/threeJSAssets/environment/islandPlatformGeometry.ts`).
   - Add pure, unit-tested feline paw-scramble mantle (`0.20 m` lip tolerance) and cozy splash-checkpoint recovery to `src/game/fpMovementPhysics.ts` and `src/game/scene/firstPersonCatController.ts`.
   - Rebuild the West Driftwood Pier extending north over the water (`z = +1.8` → `-12.2`) and relocate/elevate the Hidden Beach Shrine (`+1.75 m`) behind the far-east cliff & driftwood crawl-arch using `GeometryBatchCollector` to stay within the `<= 175` FP draw-call budget and `<= 500` LOC file ceiling.
   - Update `scripts/playthrough_nav.ts`, `scripts/deep_playthrough.ts`, and run `npm run verify`, `npm run build`, `npm run verify:prod-bundle`, `npm run evolution:eval-pack`, and `e2e/webgl-telemetry.spec.ts`.

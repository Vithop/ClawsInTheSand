# Claws in the Sand — Workspace Rules

## Architecture & Directory Boundaries

- **3D Assets (`src/threeJSAssets/`)**: Pure reusable Three.js models, rigs, shaders, and textures organized by domain:
  - `characters/<animal>/` — Every animal character lives in its own subfolder (`crab/`, `dog/`, `fish/`, `kitten/`, `mouse/`, `octopus/`, `seagull/`, `seal/`, `shark/`, `taboon/`, `turtle/`).
  - `environment/` — Lighting, ocean shader, scenery props, palm trees, Beach Shrine, Grand Sandcastle, and `sandBoardMeshes.ts` (board plane, hitboxes, tide wave, sand particles).
  - `souvenirs/` — 3D souvenir assembly (`souvenirMeshBuilder.ts` composing `fish`, `kitten`, and sculpted `bone`).
  - `textures/` — Procedural canvas textures.
  - `shared/` — Shared utilities (`geometryBatcher.ts`, `resourceDisposer.ts`, `rigTypes.ts`).
  - Never import from `src/game/scene/` inside `src/threeJSAssets/`.
- **Runtime 3D Scene (`src/game/scene/`)**: Gameplay scene orchestration (`beachScene3D.ts`, `boardOrbitController.ts`, `souvenirSceneController.ts`, `sandEffectsController.ts`, `firstPersonCatController.ts`, `scenePointerEvents.ts`, `sceneTelemetry.ts`). Keep `sceneTelemetry.ts` lightweight and active in production builds for Playwright WebGL benchmarks.
- **3D Mini-Games (`src/game/minigames/`)**: Station controllers and pure mini-game logic (`shellShuffle3D.ts`, `beachVolleyball3D.ts`, `volleyballVfx.ts`, `conchMelody3D.ts`, `connect4Game3D.ts`, `connect4Logic.ts`). Keep pure logic modules (like `connect4Logic.ts`) free of Three.js/WebGL imports.
- **Pure Game Logic (`src/game/`)**: Keep `src/game/*.ts` (outside `src/game/scene/` and `src/game/minigames/*3D.ts`) free of Three.js/WebGL imports so unit tests and React UI modals run without WebGL (e.g., `src/game/souvenirs.ts`, `src/game/worldProgress.ts`, `src/game/coronationCheckpoints.ts`).

## Dev Tools & Production Tree-Shaking (`devtools/`)

- All dev-only tooling (`ThreeJSEditor`, `DebugDump`, `AnimationInspector`) lives in top-level `devtools/` (imported via `@devtools/*`), never inside `src/`.
- Gate every `@devtools/*` dynamic import, keyboard shortcut, and dev-only UI button behind the compile-time `__ENABLE_DEVTOOLS__` flag (configured via `VITE_ENABLE_DEVTOOLS` / `--mode devtools` in `vite.config.ts`). Never add static top-level imports from `devtools/` into `src/`.
- Production builds (`npm run build`) must emit zero `devtools/` chunks or studio-only Three.js addons (`OrbitControls`, `TransformControls`, `GLTFExporter`, editor-only 4-legged `TaboonCharacter`).
- Use `npm run build:devtools` and `npm run verify:e2e:devtools` (`playwright test --project=devtools`) for devtools verification; keep `npm run verify:e2e` (`--project=chromium`) testing the production bundle.
- Preserve `vite.config.ts`'s `server.hmr` and `server.watch` (`DISABLE_HMR`) settings and comments verbatim.

## Three.js & DOM Performance Guardrails

- Batch static same-material procedural meshes using `GeometryBatchCollector` (`src/threeJSAssets/shared/geometryBatcher.ts`) and use `THREE.InstancedMesh` for repeated details and particle pools. Always dispose temporary source geometries so WebGL geometry/texture leak deltas remain `0`.
- For invisible raycast hit proxies, set `material.visible = false` (not `transparent: true, opacity: 0`) so they incur zero draw calls.
- Never read DOM layout properties (`offsetWidth`, `offsetHeight`, `clientWidth`, `clientHeight`) inside `requestAnimationFrame` loops; use CSS `translate3d(...) translate(-50%, -50%)`, cache viewport dimensions on resize, and skip style writes below a `0.5px` delta.
- Stay within the evolution draw-call budgets (`<= 113` idle board draw calls, `<= 175` FP forward calls) and keep `0` WebGL geometry/texture leak delta across warmed-up remount cycles.

## Input & Lifecycle Safety

- Every `window` or `document` `keydown` listener in `src/` MUST guard with `isEditableEventTarget(e.target)` (enforced by ESLint) and yield while modal dialogs or dev overlays are open so typing `Space`, `Enter`, or `Backspace` inside inputs/textareas is never hijacked.
- Mode teardown and cleanup methods (`deactivate()`, `dispose()`, `exitMinigame()`) MUST be unconditional and idempotent—never early-return on transient flags such as `inputPaused` that may be toggled before React runs sibling `useEffect` hooks.
- Never attach unbatched multi-mesh 3D collectibles directly to the first-person camera viewport; prefer lightweight corner HUD indicators or strictly batched (`<= 2` draw calls) look-down rigs that hide when not pitched down.

## Daily Evolution & Agent Integrity (`evolution/`, `metrics/`)

- Keep `PlaythroughCheckpointLedger` (`window.__CLAWS_CHECKPOINTS__`) active—it exists specifically to prevent automated agents from spoofing completion via `localStorage`. Never strip or bypass it.
- Treat `evolution/north_star.md`, `evolution/budget.json`, and `evolution/session_handoff.md` as the source of truth for daily runs. Route sub-agents by capability tier (`none` / `flash` / `pro`) rather than hardcoding specific model names in docs.
- Run `npm run evolution:deep-playthrough` every 3 accepted merges and `npm run evolution:eval-pack` for multi-sky/desktop/mobile visual verification.

## Hygiene & Verification

- Do not commit or leave ad-hoc `tester_*.png` or debug screenshots at the repo root or in `screenshots/`.
- Enforce `<= 500 LOC`, directory boundaries (`threeJSAssets` vs. `game/scene`, pure `src/game/` WebGL-free, zero static `@devtools/*` imports), and `isEditableEventTarget` guards via `npm run lint` (`eslint.config.js`).
- Before declaring any 3D camera, viewmodel, HUD, or video-prototype deliverable complete (including subagent handoffs), independently verify live browser screenshots and/or `<video>` playback frames plus WebGL draw-call and `0`-leak gates (`visual-craft-qa`).
- Set `NotificationTimeoutSeconds` on background verification scripts and always race Playwright `page.evaluate` media/event promises against explicit `setTimeout` fallbacks so scripts can never hang silently.
- Verify changes with `npm run verify` (ESLint, `tsc --noEmit`, Prettier, Vitest + coverage, AI balance eval), `npm run build`, and `npm run verify:e2e`; promote verified benchmark updates with `npm run scorecard:promote`.

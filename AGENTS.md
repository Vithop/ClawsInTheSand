# Claws in the Sand — Workspace Rules

## Architecture & Directory Boundaries

- **3D Assets (`src/threeJSAssets/`)**: Pure reusable Three.js models, rigs, shaders, and textures organized by domain:
  - `characters/<animal>/` — Every animal character lives in its own subfolder (`taboon/`, `dog/`, `kitten/`, `octopus/`, `shark/`, `crab/`, `seagull/`, `fish/`).
  - `environment/` — Lighting, ocean shader, scenery props, palm trees, and `sandBoardMeshes.ts` (board plane, hitboxes, tide wave, sand particles).
  - `souvenirs/` — 3D souvenir assembly (`souvenirMeshBuilder.ts` composing `fish`, `kitten`, and sculpted `bone`).
  - `textures/` — Procedural canvas textures.
  - `shared/` — Shared utilities (`geometryBatcher.ts`, `resourceDisposer.ts`, `rigTypes.ts`).
  - Never import from `src/game/scene/` inside `src/threeJSAssets/`.
- **Runtime 3D Scene (`src/game/scene/`)**: Gameplay scene orchestration (`beachScene3D.ts`, `boardOrbitController.ts`, `souvenirSceneController.ts`, `sandEffectsController.ts`, `firstPersonCatController.ts`, `scenePointerEvents.ts`, `sceneTelemetry.ts`). Keep `sceneTelemetry.ts` lightweight and active in production builds for Playwright WebGL benchmarks.
- **Pure Game Logic (`src/game/`)**: Keep `src/game/*.ts` (outside `src/game/scene/`) free of Three.js/WebGL imports so unit tests, `playtest:1000`, and React UI modals run without WebGL (e.g., `src/game/souvenirs.ts` owns data types and `localStorage` persistence; `src/threeJSAssets/souvenirs/` owns 3D meshes).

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

## Hygiene & Verification

- Do not commit or leave ad-hoc `tester_*.png` or debug screenshots at the repo root or in `screenshots/`.
- Verify changes with `npm run verify` (ESLint, `tsc --noEmit`, Prettier, Vitest + coverage, AI balance eval) and `npm run build`; promote verified benchmark updates with `npm run scorecard:promote`.

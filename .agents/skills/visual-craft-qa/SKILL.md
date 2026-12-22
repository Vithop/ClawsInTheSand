---
name: visual-craft-qa
description: >-
  Run a concise visual, framing, motion, fairness, teardown, and WebGL-budget QA
  audit on Claws in the Sand before shipping UI, 3D scene, camera, or mini-game
  changes.
---

# Visual Craft QA (`visual-craft-qa`)

Run after editing HUD/menus, 3D models/shaders, cameras, controls, or mini-games. Inspect actual rendered pixels—never pass based on DOM assertions alone.

## 1. Fast Automated Capture (0-Token First)
- **Visual pack (17 desktop + mobile shots):** `npm run evolution:eval-pack -- --label <id>`
  - Covers `Sunny` / `Sunset` / `Starlight` Board & FP views, Grand Sandcastle, NPC dialogue, all 4 mini-games, and `390×844` mobile views.
  - Check `manifest.json`: `totalConsoleErrors: 0`, `overflowPx: 0` on every shot.
- **Full walkthrough (every 3 accepted merges):** `npm run evolution:deep-playthrough -- --label <id>`
  - Verifies 7 stations end-to-end with `0` console/page errors.
- **Pair with targeted live inspection** when verifying an interaction or animation not covered by the pack (always race Playwright `page.evaluate` media/event promises against a `5s` timeout).

## 2. Hard Visual & Layout Gates
- **Viewports:** `1280×720` (desktop), `1231×1274` (near-square), `390×844` (mobile portrait).
- **Zero overlap & overflow:** Sibling HUD controls must have `>= 8px` separation and zero `getBoundingClientRect()` overlap; `scrollWidth <= innerWidth`; no clipped banners or cut-off buttons.
- **3D grounding & silhouettes:**
  - Characters/props rest cleanly on `y = 0` with connected joints and contact shadows.
  - No shoreline sand clipping through ocean troughs.
  - Sky celestials, dock posts, hats, and perimeter props stay cleanly framed across `Sunny`, `Sunset`, and `Starlight` with readable carved-sand contrast.

## 3. Motion, Fairness & Input Parity
- **Transitions & feedback:** Smooth glides between `menu`, `board`, `firstPersonCat`, and mini-games; immediate SFX + VFX on hover, scratch, pet, hit, and win; `Reduced Motion` skips heavy wipes cleanly.
- **Mini-game quality:** Check both **fairness** (CPU reaction delay/speed leaves skill-based winners possible) and **animal hit animations** (telegraph/crouch → contact → follow-through rather than static sliding).
- **Input & typing parity:** Verify keyboard, pointer, and mobile touch/gamepad controls; type `Space`, `Enter`, and `Backspace` inside an `<input>`/`<textarea>` (NPC chat, Debug Dump note) across modes to confirm game hotkeys stay muted.
- **Checkpoints intact:** Keep `PlaythroughCheckpointLedger` (`window.__CLAWS_CHECKPOINTS__`) active and never bypass it via `localStorage`.

## 4. Teardown, Performance & Video Gates
- **Teardown:** `FP Cat → Esc (Pause) → Resume` hides viewmodel paws/look-down body, restores `camera.fov`/`camera.near`, and keeps movement responsive.
- **WebGL & code budgets:**
  - Idle Board draw calls `<= 113` (watch `board_starlight` in `manifest.json`).
  - First-Person Cat forward calls `<= 175` (even with `5/5` kittens).
  - `0` WebGL geometry/texture leak delta across 3+ warmed-up remount cycles.
  - `0` files `> 500 LOC`; `0` leaked `devtools/` chunks in `npm run verify:prod-bundle`.
- **Video proof (when recording `.webm` on Windows):** Launch Chromium with `--force-device-scale-factor=1 --window-size=1280,720` and context `viewport`/`screen` `1280×720`, `deviceScaleFactor: 1`. Open the flushed `.webm` via a temp `file:///` HTML page (never `page.setContent`/`about:blank`), wait for `loadeddata` + `seeked` (5s timeout fallback), screenshot over a high-contrast background, and inspect with `read_file` for edge-to-edge fill with zero grey borders.

## 5. Escalation / Failure Rule
Report concrete regressions with the shot path, measured metric, and exact component/file. Do not declare a 3D, camera, HUD, or video change done until pixels, console errors, draw calls, and leak deltas are verified.

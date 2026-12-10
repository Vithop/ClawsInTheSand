# Evolution Session Handoff

> Read this file **first** at the start of every daily scheduled run (~400 tokens).
> If `Status` is `PAUSED_AT_HARD_CUTOFF` or `IN_PROGRESS`, resume from `Next Immediate Step` instead of starting a new diagnosis.

- **Status:** `IDLE`
- **Last Updated:** `2026-12-10`
- **Active Hypothesis ID:** `none` (last completed: `hyp_004` — ACCEPTED)
- **Target Pillar:** `tactile_juice` or `diegetic_clarity` (next cycle check unread human notes first; `visual_craft` banditScore raised to `0.578`; `mergesSinceDeepPlaythrough` reset to `0`)
- **Working Branch / Commit:** `main`
- **Elapsed Time (Current Hypothesis):** `0 min`

## Stage Checklist (Last Run: `run_004` / `hyp_004`)
- [x] `OBSERVE` — Checked `get_latest_playtest_dump` + `list_playtest_dumps` (no unread dumps beyond dump #6 resolved in `hyp_002`)
- [x] `META_TOOLING_PIVOT` & `DIAGNOSE` — Built 0-token `playerPos` telemetry + `scripts/deep_playthrough.ts` to complete 3/3 cadence deep playthrough across all 7 stations; diagnosed Conch Melody bulbous white lip egg-blob + clipped Captain Squawk hat, Connect-4 crossbar/HUD overlap, and Volleyball Taboon/button overlap
- [x] `HYPOTHESIZE` — Locked `hyp_004` (`visual_craft` + `diegetic_clarity`) and upgraded `scripts/capture_eval_pack.ts` with Vite in-process `preview()`, shared `scripts/playthrough_nav.ts`, and mini-game shots (`hyp_004_before`)
- [x] `IMPLEMENT` — Redesigned `buildMusicalConchMesh` pearlescent rolled porcelain lip rim + recessed dark-plum cavity (`conchMelody3D.ts`), refined camera targets across `ConchMelody3D`, `Connect4Game3D`, and `BeachVolleyball3D`, and added projection + aperture ordering unit tests (`minigameFraming.test.ts`)
- [x] `VERIFY_TIER_A` — 92/92 unit tests (`94.41%` stmts, `88.63%` branches), lint, format, prod-bundle clean, 7/7 Playwright E2E, `107` board / `154-155` FP draws, `0` WebGL leaks, `7/7` deep playthrough stations passed, `46.4%-61.0%` mini-game pixel diff, promoted `metrics/baseline.json`
- [x] `EVALUATE_TIER_B` — Independent position-swapped Blind Multimodal Judge unanimously accepted `hyp_004` (`8.74` vs `6.84` / `+1.90` in R1; `8.28` vs `6.88` / `+1.40` in R2; `0` non-target regressions) + verified live mobile (`390x844`) & portrait (`1231x1274`) screenshots (`0px` overflow)
- [x] `RATCHET` — Promoted scorecard, committed on `main`, appended `evolution/ledger.jsonl`, updated `evolution/state_digest.json` and `evolution/session_handoff.md`

## Files Touched (Last Accepted Hypothesis)
- `src/game/minigames/conchMelody3D.ts`, `src/game/minigames/connect4Game3D.ts`, `src/game/minigames/beachVolleyball3D.ts`, `src/game/minigames/minigameFraming.test.ts`
- `src/game/scene/sceneTelemetry.ts`, `src/game/scene/beachScene3D.ts`
- `scripts/playthrough_nav.ts`, `scripts/deep_playthrough.ts`, `scripts/capture_eval_pack.ts`, `package.json`
- `metrics/baseline.json`, `metrics/history.jsonl`, `evolution/ledger.jsonl`, `evolution/state_digest.json`, `evolution/session_handoff.md`, `evolution/runtime_status.json`, `evolution/trace.jsonl`

## Open Blockers / Context Notes
- Candidate gaps noticed during `run_004` diagnosis & mobile QA for `hyp_005+`:
  - `useBeachGameControls.ts`: re-binding `window` `keydown` listener on `nearestInteractable` updates causes an ~180ms timing race when `[E]` is pressed on the frame a prompt appears.
  - `tactile_juice`: `ShellShuffle3D` smooth coconut lift/drop & swap easing, `Connect4Game3D` winning 4-token glow/bounce pulse, and `BeachVolleyball3D` spike ball squash & sand puff.
  - `diegetic_clarity` (`390x844` mobile): `MinigameStationHud.tsx` top score/ESC badge and bottom `Desktop recommended` toast overlap `controlsHint` on `390px` narrow portrait viewports.

## Next Immediate Step
- Check `get_latest_playtest_dump` for any new human playtest notes, capture baseline eval pack, and start `run_005` targeting the highest-priority gap (`tactile_juice` or `diegetic_clarity`).

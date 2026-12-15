# Evolution Session Handoff

> Read this file **first** at the start of every daily scheduled run (~400 tokens).
> If `Status` is `PAUSED_AT_HARD_CUTOFF` or `IN_PROGRESS`, resume from `Next Immediate Step` instead of starting a new diagnosis.

- **Status:** `IDLE`
- **Last Updated:** `2026-12-15`
- **Active Hypothesis ID:** `none` (last completed: `hyp_005` — ACCEPTED)
- **Target Pillar:** `diegetic_clarity` or `gameplay_depth` (both at `banditScore: 0.35`, with `diegetic_clarity` highest weighted at `0.25`; check unread human playtest notes first; `mergesSinceDeepPlaythrough: 1 / 3`)
- **Working Branch / Commit:** `main`
- **Elapsed Time (Current Hypothesis):** `0 min`

## Stage Checklist (Last Run: `run_005` / `hyp_005`)
- [x] `OBSERVE` — Started `evolution:dashboard` (`:3100`), checked `get_latest_playtest_dump` + `list_playtest_dumps` (no unread dumps beyond #6), verified `IDLE` handoff (`mergesSinceDeepPlaythrough: 0`)
- [x] `DIAGNOSE` — Audited `ShellShuffle3D`, `Connect4Game3D`, `BeachVolleyball3D`, `MinigameStationHud`, `MinimalGameHud`, and `useBeachGameControls`; identified `390x844` mobile HUD/ESC/banner collisions, ~180ms keydown-rebind drops on `[E]` prompts, instant coconut teleportation/linear swaps, and missing Connect-4 / Volleyball strike & drop feedback
- [x] `HYPOTHESIZE` — Locked `hyp_005` (`tactile_juice` + `diegetic_clarity`) and added `mobile_volleyball_390x844` + `mobile_conch_390x844` to `scripts/capture_eval_pack.ts` (`hyp_005_before` baseline)
- [x] `IMPLEMENT` — Refactored `useBeachGameControls` to ref-backed single listener; fixed `MinigameStationHud` & `MinimalGameHud` mobile `<640px` stacking/wrapping; added eased coconut reveal/hopping swaps in `ShellShuffle3D`, `getConnect4WinningCells` + drop preview/landing ripple/win pulse in `Connect4Game3D`, and Power Spike shock-ring/ball squash in `BeachVolleyball3D` + unit tests (`minigamePolish.test.ts`, `connect4Logic.test.ts`); eliminated `webgl-telemetry.spec.ts` `waveMesh`/Pause GPU warmup race
- [x] `VERIFY_TIER_A` — `19` test files / `98` passed (`94.69%` stmts, `88.84%` branches), lint & prettier clean, prod-bundle clean, `7/7` Playwright E2E, `107` board / `155–158` FP draws, `0` WebGL leaks, `13/13` eval-pack shots (`5.44%–25.97%` target pixel diffs), promoted `metrics/baseline.json` (`-6.9ms` input p95, `10/10` hard gates `PASS`)
- [x] `EVALUATE_TIER_B` — Independent position-swapped Blind Multimodal Judge unanimously accepted `hyp_005` (`8.68` vs `6.65` / `+2.03` in R1; `8.92` vs `6.85` / `+2.07` in R2; `0` non-target regressions)
- [x] `RATCHET` — Promoted scorecard, appended `evolution/ledger.jsonl`, updated `evolution/state_digest.json` & `evolution/session_handoff.md`, committed on `main`

## Files Touched (Last Accepted Hypothesis)
- `src/hooks/useBeachGameControls.ts`, `src/components/MinimalGameHud.tsx`, `src/components/MinigameStationHud.tsx`
- `src/game/minigames/connect4Logic.ts`, `src/game/minigames/connect4Logic.test.ts`, `src/game/minigames/connect4Game3D.ts`, `src/game/minigames/shellShuffle3D.ts`, `src/game/minigames/beachVolleyball3D.ts`, `src/game/minigames/minigamePolish.test.ts`
- `e2e/webgl-telemetry.spec.ts`, `scripts/capture_eval_pack.ts`, `scripts/playthrough_nav.ts`
- `metrics/baseline.json`, `metrics/history.jsonl`, `evolution/ledger.jsonl`, `evolution/state_digest.json`, `evolution/session_handoff.md`, `evolution/runtime_status.json`, `evolution/trace.jsonl`

## Open Blockers / Context Notes
- Candidate gaps noted by Blind Judge & `run_005` visual audit for `hyp_006+`:
  - `diegetic_clarity` (`390x844` narrow portrait): `ConchMelody3D` crops the outer pink & purple conches at narrow portrait aspect ratios (`aspect < 1`) — adaptive horizontal FOV (`aspect < 1` widening) would keep all 4 conches & Captain Squawk cleanly in frame on phones.
  - `tactile_juice` / `visual_craft`: `BeachVolleyball3D` Power Spike `impactRing` (`0xfacc15`) blends softly into sunlit sand — shifting to higher-contrast coral-orange (`0xf97316`) / surf-cyan (`0x38bdf8`) outer ring (`0.32–0.46m`) will make strike timing pop more clearly against pale sand.
  - `gameplay_depth`: Optional mobile touch controls or subtle sound/visual cue parity when exploring First-Person Cat on touch screens (`WASD` hint currently assumes keyboard).

## Next Immediate Step
- Check `get_latest_playtest_dump` for any new human playtest notes, inspect baseline eval pack, and start `run_006` targeting `diegetic_clarity` (`banditScore: 0.35`, weight `0.25`) or `gameplay_depth`.

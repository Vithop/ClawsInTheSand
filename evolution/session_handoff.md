# Evolution Session Handoff

> Read this file **first** at the start of every daily scheduled run (~400 tokens).
> If `Status` is `PAUSED_AT_HARD_CUTOFF` or `IN_PROGRESS`, resume from `Next Immediate Step` instead of starting a new diagnosis.

- **Status:** `IDLE`
- **Last Updated:** `2026-12-08`
- **Active Hypothesis ID:** `none`
- **Target Pillar:** `none`
- **Working Branch / Commit:** `main`
- **Elapsed Time (Current Hypothesis):** `0 min`

## Stage Checklist
- [ ] `OBSERVE` — Capture Eval Pack + check Playtest Companion dumps & human RL feedback
- [ ] `DIAGNOSE` — Read-only Critic selects highest-leverage hypothesis from `state_digest.json`
- [ ] `HYPOTHESIZE` — Lock Experiment Card (footprint, predicted delta, kill rules)
- [ ] `IMPLEMENT` — Apply scoped changes on isolated branch
- [ ] `VERIFY_TIER_A` — Zero-token `npm run verify`, `npm run verify:e2e`, `npm run scorecard`
- [ ] `EVALUATE_TIER_B` — Position-swapped Blind Multimodal Judge on composite contact sheets
- [ ] `RATCHET` — Merge + `scorecard:promote` (or revert + log negative memory)

## Files Touched (WIP)
- *(none)*

## Open Blockers / Context Notes
- Foundation initialized. Next prerequisite before running live autonomous iterations: build Phase 1 (Coronation End-Game Screen + Anti-Cheat Checkpoint Trace) and Phase 3 (`scripts/capture_eval_pack.ts` + Full-Playthrough Explorer Agent).

## Next Immediate Step
- Build Phase 1: add the Royal Coronation End-Game Screen and verified gameplay checkpoint trace for Buster + all 4 island mini-games.

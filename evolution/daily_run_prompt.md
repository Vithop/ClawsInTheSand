# Daily Evolution Run Prompt — Claws in the Sand

Use the prompt below inside your **Automations** dashboard (**Reuse conversation: OFF** / remove `--reuse-conversation` from `args` so each daily run starts in a brand-new session). Do **not** launch the background dashboard server on port `3100`.

```text
Run one daily evolution cycle for Claws in the Sand in c:\Users\Vithuran\Documents\Github\ClawsInTheSand following evolution/budget.json (60-minute soft window, 120-minute hard cutoff, Meta-Tooling Pivot on high token burn) and AGENTS.md. Start fresh in this new session — do not start or leave the background dashboard server running on port 3100.

1) Read evolution/session_handoff.md, evolution/north_star.md, evolution/ontology.json, evolution/state_digest.json, evolution/judge_anchors.json, and evolution/feedback.jsonl first, and check claws-playtest_companion/get_latest_playtest_dump for unread human notes. If Status is PAUSED_AT_HARD_CUTOFF or IN_PROGRESS, resume from Next Immediate Step; otherwise start the next highest-priority hypothesis targeting a `gap` or `thin` relationship edge in evolution/ontology.json inside the lowest-scoring pillar:
   - Develop each NPC's character itself (not milestone checklists) through physical, species-authentic reactions when Taboon interacts with them (articulated animation, particles/ripples, audio, and body/mood tell).
   - Deepen the hidden discovery chain (`Taboon -> Character -> Mini-Game -> Reward -> [Hidden Clues] -> Beach Shrine`) with environmental clues and cryptic character hints rather than explicit HUD waypoint spoilers.
   - Develop named kitten ecologies (`Saffron`, `Pebble`, `Drift`, `Splash`, `Ripple`) with real 3D nature/habitat props matching each kitten's personality (dune bush, crumbled sandcastle/shell alcove, coiled rope nest, hollow driftwood/kelp, mossy tidepool reeds) tied to their neighboring Guardian's hint.

2) Update evolution/runtime_status.json and evolution/trace.jsonl via scripts/evolution_trace.ts at every stage transition (OBSERVE -> DIAGNOSE -> HYPOTHESIZE -> IMPLEMENT -> VERIFY_TIER_A -> EVALUATE_TIER_B -> RATCHET or META_TOOLING_PIVOT). Keep updates file-based only; do not spawn `npm run evolution:dashboard`.

3) Keep changes strictly scoped, <= 500 LOC per file, and verify with npm run format, npm run verify, npm run build, npm run verify:prod-bundle, npm run evolution:eval-pack -- --label <hyp_id>, npm run scorecard -- --label <hyp_id>, Playwright E2E (`npm run test:e2e`), `npm run evolution:deep-playthrough -- --label <hyp_id>` whenever mergesSinceDeepPlaythrough hits cadence, and live visual inspection via two position-swapped independent Blind Multimodal Judges (`flash`) before ratcheting.

4) On ACCEPT, promote the improved ontology edge status (`gap` -> `thin` -> `strong`) in evolution/ontology.json, run `npx tsx scripts/scorecard.ts --promote --skip-run --label <hyp_id>`, commit with semver on main using author Vithuran Sadagopan <vithuran.sada@gmail.com>, append to evolution/ledger.jsonl, update evolution/state_digest.json and evolution/session_handoff.md; if approaching the 120-minute hard cutoff, stop cleanly and dump exact resume state into evolution/session_handoff.md.
```

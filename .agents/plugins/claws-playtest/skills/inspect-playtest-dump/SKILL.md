---
name: inspect-playtest-dump
description: >-
  Inspect Claws in the Sand playtest dumps captured from localhost:3000 via the
  claws-playtest MCP plugin or playtest-dumps/latest.json and latest.png.
---

# Inspect Playtest Dump (`inspect-playtest-dump`)

Use when a user references a bug report/playtest dump from `localhost:3000`, at the start of an evolution cycle to check for unread human notes, or when asked to open the Playtest Companion.

## 1. Fetch the Latest Dump
- **Preferred (MCP):** Call `get_latest_playtest_dump` with `includeScreenshot: true` to read the JSON and see the PNG in one step.
- **Fallback (filesystem):** Read `playtest-dumps/latest.json` and `playtest-dumps/latest.png` with `read_file`.
- **History / UI:** Use `list_playtest_dumps(limit)` to browse archived dumps, or `open_playtest_companion` to open the side-pane dashboard.

## 2. Extract Key Facts
From the dump JSON, check only what matters for the note:
- **Identity & note:** `dumpId`, `capturedAt`, `appVersion`, `playtesterNote` (skip if `dumpId` was already handled in `evolution/session_handoff.md` or `evolution/feedback.jsonl`).
- **Context:** `view.activeScreen`, `view.viewport`, `view.ui`, and `settings` (`timeOfDay`, `cameraMode`, `difficulty`, `reducedMotion`).
- **State & locks:** `gameplay` (`boardAscii`, `currentTurn`, `gameOutcome`, `isMoveLocked`, `isDogThinking`, `isAnimatingMove`, `souvenir`), `scene3d` (`cameraPosition`, `wavePhase`, `isSoftwareGl`, active animations).
- **Diagnostics:** `telemetry`, `console.entries` (errors/warnings), and `storage.localStorage`.

## 3. Inspect Screenshot + Route Action
1. Examine `latest.png` directly against `playtesterNote`—note exact visual/framing/overlap/orientation issues.
2. Map the issue to its owning module (`src/threeJSAssets/`, `src/game/scene/`, `src/game/minigames/`, `src/components/`, `src/hooks/`).
3. If the dump comes from a human playtest note:
   - Fix directly when requested, **or** record it in the daily evolution loop via `npm run evolution:feedback -- --reward <-1|0|1> --pillar <pillar> --dump <dumpId> --reason "<summary>"`.
   - Record the handled `dumpId` so future runs do not re-process it.

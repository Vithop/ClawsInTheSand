---
name: inspect-playtest-dump
description: Inspect Claws in the Sand playtest dumps captured from localhost:3000 via the Playtest Companion plugin or playtest-dumps/latest.json and playtest-dumps/latest.png.
---

# Inspect Playtest Dump

When a playtest dump arrives (via user prompt or the Playtest Companion side pane):

1. Read `playtest-dumps/latest.json` (or call `get_latest_playtest_dump`) to inspect:
   - `playtesterNote` and `dumpId`
   - `view.activeScreen`, `settings`, and `gameplay` (`board`, `boardAscii`, `currentTurn`, `gameOutcome`, animations/locks)
   - `scene3d` and `telemetry`
   - `storage.localStorage` and `console.entries`
2. Read `playtest-dumps/latest.png` with `read_file` to visually inspect the rendered WebGL scene and HUD overlays together.
3. Open the interactive companion dashboard in Antigravity's side pane at any time via `open_playtest_companion`.

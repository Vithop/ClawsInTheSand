# ClawsInTheSand — Milestone M2 Product Management Plan (`PM_PLAN.md`)

## 1. Executive Summary of Playtest Synthesis

Across the M1 real-browser playtests (Squads 2, 3, and 5; 30 personas × 10 games = 300 documented runs, 300 unique opinions; Squads 1 and 4 did not produce `personas_report.md` files), **ClawsInTheSand** demonstrated strong technical stability (**0 console errors, 0 page errors** across all 300 runs) and a charming 3D beach aesthetic.

However, the playtests surfaced **five universal themes** that must be addressed in Milestone M3:
1. **AI Balance Crisis (100% Player Win Rate)**: Players won **300 out of 300 games**, even on `hard` difficulty with random or edge-only playstyles. Buster's AI does not block forks or two-in-a-row threats.
2. **Input & Transition Races**: Rapid clicking during Buster's turn or mid-transition can feel unresponsive or risk double-triggering round/souvenir actions.
3. **Accessibility & Keyboard Gaps**: Keyboard-only and screen-reader users lack `1`–`9` / arrow-key grid navigation, `aria-live` turn announcements, high-contrast focus rings, and `Escape` modal handling.
4. **Mobile Viewport Polish**: On 375×667 and 390×844 viewports, HUD buttons feel cramped, victory banners wrap excessively, and double-tap zoom can interfere with rapid play.
5. **Replayability, Audio & QoL**: Players strongly requested persistent stats (`localStorage`), a "Swap First Mover" option, winning-line highlights, clear Sound On/Off controls, Reduced Motion / Turbo mode, Local 2-Player Pass & Play, and a Share Result button.

---

## 2. Prioritized Bug Fixes

### BUG-1 [P0 — Critical]: AI Opponent Too Passive (100% Player Win Rate)
- **Observation**: Across all 300 documented games on Easy, Medium, and Hard, the human/bot player won 100% of rounds.
- **Fix Criteria**:
  - **Hard**: Implement optimal Minimax (with alpha-beta pruning or depth scoring) so Buster blocks all forks/threats and forces at least a draw against optimal play.
  - **Medium**: Implement tactical threat-blocking (win if possible, block immediate 2-in-a-row, otherwise smart heuristic).
  - **Easy**: Keep casual/random behavior so beginners can win comfortably.
- **Verification**: Add unit tests in `src/game/ticTacToe.test.ts` verifying Hard AI never loses against optimal or corner-spamming playstyles.

### BUG-2 [P1 — High]: Input-Lock & Timeout Race During AI Turn / Transitions
- **Observation**: Rapidly clicking multiple cells during Buster's turn or clicking "New Round" / "Collect Souvenir" mid-turn can cause unresponsive input or stale AI timeouts.
- **Fix Criteria**:
  - Strictly lock board cell input while `isAiThinking` or round-over transition is active, with a clear visual indicator ("Buster is thinking...").
  - Debounce "New Round" / "Collect Souvenir" buttons and clear any pending AI `setTimeout` on round restart or unmount.
- **Verification**: Unit/E2E test clicking multiple cells rapidly during AI turn and restarting mid-turn.

### BUG-3 [P1 — High]: Mobile Viewport Layout & Touch Ergonomics (375×667, 390×844)
- **Observation**: Narrow mobile screens experience cramped top HUD icons, multi-line wrapping on victory banners, and accidental double-tap zoom.
- **Fix Criteria**:
  - Add `touch-action: manipulation` on interactive board/HUD elements to prevent double-tap zoom.
  - Ensure modals have no horizontal overflow on 375px width and HUD controls group cleanly.
  - Keep the victory banner concise and pin layout elements to prevent Cumulative Layout Shift (CLS).
- **Verification**: Real-browser E2E check at `375×667` and `390×844` verifying zero horizontal overflow.

### BUG-4 [P2 — Medium]: WebGL Context Loss & High-DPI Performance
- **Observation**: 4K/Retina displays can incur unnecessary GPU fill-rate overhead, and `webglcontextlost` lacks a graceful fallback.
- **Fix Criteria**:
  - Clamp `devicePixelRatio` to `Math.min(window.devicePixelRatio, 2)`.
  - Handle `webglcontextlost` gracefully with a user-friendly reload/2D-fallback prompt.
  - Dispose unused Three.js geometries/materials on unmount.

---

## 3. Prioritized New Features

### FEAT-1 [P0 — High]: Full Keyboard Navigation & Screen-Reader Accessibility
- **Acceptance Criteria**:
  - Support `ArrowUp/Down/Left/Right` navigation and `1`–`9` number key shortcuts to place marks on the 3×3 grid.
  - Support `R` key to start a New Round after game over, and `Escape` to close any open modal (`HowToPlayModal`, `SouvenirModal`, `AnimationInspector`).
  - Add `aria-label` with coordinates and occupant (e.g., `"Row 1, Column 2: Empty"`) and `data-testid="cell-0"`..`"cell-8"` consistently across 2D and 3D boards.
  - Add an `aria-live="polite"` region announcing turn changes and round outcomes.
  - Add visible high-contrast focus rings (`focus-visible:ring-4`).

### FEAT-2 [P1 — High]: Persistent Stats, Win Streak, Reset & First-Mover Toggle
- **Acceptance Criteria**:
  - Persist Win / Loss / Tie counts and current Win Streak in `localStorage`.
  - Add a "Reset Score" button in the HUD/settings to clear session/saved stats cleanly.
  - Add a "Swap First Mover" (Cat vs. Dog goes first) toggle so players can practice playing second.

### FEAT-3 [P1 — High]: Winning-Line Highlight & Turn-Indicator Clarity
- **Acceptance Criteria**:
  - Highlight the 3 winning cells with a persistent golden/sand glow until the next round starts.
  - Display a clear turn-indicator banner ("Your Turn" vs. "Buster is thinking...").
  - Show a subtle hover/touch-down preview on empty cells before placement.

### FEAT-4 [P2 — Medium]: Audio Controls, Reduced Motion & Turbo Mode
- **Acceptance Criteria**:
  - Add a clearly labeled "Sound On / Off" button in the top HUD bar, with separate toggles/sliders for SFX and Ocean Ambience if applicable.
  - Add a "Reduced Motion" toggle (respecting `prefers-reduced-motion`) that disables camera shake and particle bursts.
  - Add a "Turbo / Instant" toggle that reduces AI thinking delay and round-transition waits for fast sessions.

### FEAT-5 [P2 — Medium]: Local 2-Player Pass & Play + Hint Button
- **Acceptance Criteria**:
  - Add a "2-Player Local" mode toggle on the Title Screen / HUD so two people can play on the same device.
  - Add an optional "Hint" button in single-player mode that highlights a recommended cell.

### FEAT-6 [P3 — Nice-to-Have]: Photo Mode, Share Result & Readable Rules
- **Acceptance Criteria**:
  - Add a "Photo Mode" button that temporarily hides HUD overlays for clean 3D beach screenshots.
  - Add a "Share Result" button on the victory/draw banner that copies a Wordle-style 3×3 emoji grid to the clipboard.
  - Increase `HowToPlayModal` body text to `>= 16px` and include a keyboard shortcuts cheat-sheet.

---

## 4. Scope Boundaries (M2/M3 Release)

### In Scope
- AI Minimax (Hard) and tactical blocking (Medium) + unit tests.
- Input locking, timeout cleanup, mobile responsive polish, WebGL DPR clamping & context-loss handling.
- Keyboard navigation (`1`–`9`, Arrows, `R`, `Escape`), ARIA labels/live regions, `data-testid` standardization.
- Persistent `localStorage` stats, Reset Score, Swap First Mover, Winning-Line highlight, Turn banner.
- Sound On/Off, Reduced Motion / Turbo toggles, Local 2-Player mode, Hint, Photo Mode, Share Result, and readable HowToPlay modal.

### Out of Scope (Deferred to Future Milestones)
- 4×4 / 5×5 "Grand Beach" or Misère board variants.
- Online multiplayer, Twitch chat polls, or cloud leaderboards.
- Full PWA offline service worker / manifest.
- Gamepad API controller support.
- Custom 3D fur/collar/prop shop or seasonal weather systems.

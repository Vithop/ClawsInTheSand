# Project: ClawsInTheSand — End-to-End Playtesting, Feature/Bug-Fix & Validation

## Architecture & Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Three.js, Tailwind CSS v4
- **Build & Serve**: `npm run build` -> `npm run preview -- --port 3000` (or `npm run dev` on port 3000)
- **Tests**: `npm test` (`tsx --test src/game/ticTacToe.test.ts`)
- **Real Browser**: `/usr/bin/chromium` (Chromium 156) via `playwright-core` with `--headless=new --no-sandbox --disable-dev-shm-usage --enable-unsafe-swiftshader`

## Code Layout
- `src/` — React + Three.js game source code
- `scripts/` — Automation and playtest scripts
- `public/` — Static assets
- `.agents/teamwork/` — Agent coordination metadata only (no source code)

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M0 | Environment Setup | `npm install`, `playwright-core`, verify build/test/Chromium | none | DONE |
| M1 | 50-Persona Playtesting | 50 personas × 10 real-browser games + 10 unique opinions each (500 runs, 500 opinions) | M0 | DONE |
| M2 | PM Reflection & Plan | PM analyzes opinions, defines prioritized feature & bug-fix plan (`PM_PLAN.md`) | M1 | DONE |
| M3 | Development Implementation | Developers implement `PM_PLAN.md`; Reviewer + Auditor verify | M2 | DONE |
| M4 | PM + Project Manager QA | PM & Project Manager delegate QA workers to validate implemented features/fixes in browser | M3 | DONE |
| M5 | Final Validation Replay | PM and original 50 personas replay the game in real browser for final validation | M4 | DONE |

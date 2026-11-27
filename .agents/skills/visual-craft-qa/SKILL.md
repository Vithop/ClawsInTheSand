---
name: visual-craft-qa
description: >-
  Run a structured visual correctness, zero-overlap, smooth-motion, diegetic
  consistency, and fun-factor QA audit on Claws in the Sand in a live browser
  before shipping UI, 3D scene, camera, or mini-game changes.
---

# Visual Craft & Game-Feel QA Runbook

Use this skill after modifying HUD layouts, 3D meshes/shaders, camera controllers, menus, or mini-games.

## 1. Zero-Overlap & Responsive Layout Check
1. Inspect live rendered views at desktop (`1280×720`), near-square (`1231×1274`), and mobile (`390×844`).
2. Verify all sibling interactive controls in the same region (especially end-of-round bottom actions, top-right score strip, and dev dock) have zero `getBoundingClientRect()` overlap and clean spacing (`>= 8px`).
3. Confirm no overlay or modal escapes the viewport or traps keyboard/pointer input, and check `document.documentElement.scrollWidth <= window.innerWidth`.

## 2. 3D Grounding, Framing & Silhouette Check
1. Visually read the live browser screenshot—do not rely solely on DOM checks.
2. Check every 3D foreground element:
   - Resting paws/props sit cleanly on `y = 0` with connected joints and contact shadows.
   - Ocean wave troughs show zero sand-plane clipping along the shoreline.
   - Peripheral props (starfish, shells, driftwood, landmarks) sit cleanly inside the frame without awkward edge cropping.
3. Toggle `Sunny`, `Sunset`, and `Starlight` skies to confirm carved typography and 3D silhouettes remain high-contrast in all atmospheres.

## 3. Smooth Motion & Tactile Juice Check
1. Verify smooth camera transitions between Title/Pause (`menu`), Board (`board`), First-Person Cat (`firstPersonCat`), and Mini-Game stations—zero jarring pops or stuck pointer lock.
2. Confirm hover, click, scratch, pet, and win interactions trigger immediate SFX + 3D visual motion/particles with **0 console errors and 0 WebGL warnings**.
3. Verify `Reduced Motion` skips heavy wipes/motion cleanly.

## 4. Fun-Factor & Anti-Softlock Loop Check
1. Play a full round to completion (win, tie, or loss) and confirm instant replay, clean timer cancellation on Home/Esc, and responsive keyboard + pointer parity.
2. Confirm Title Screen remains spoiler-free and diegetic sub-screens (`Controls`, `Souvenirs`, `Settings`) stay visually unified with the 3D sand menu.
3. Enter First-Person Cat POV, interact (`[E]`) with an NPC, send a free-text chat message, launch a 3D mini-game, and exit cleanly back to the beach.

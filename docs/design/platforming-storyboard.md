# Tibo Feline Platforming — Storyboards & Level Design Proposal

Translating the real-world feline roaming behaviors documented in [feline-pov-and-locomotion-research.md](./feline-pov-and-locomotion-research.md)—narrow-wall balancing, under-obstacle low stalking, edge assessment, vertical stone-wall scrambling, and coiled leaping—into two signature cozy platforming journeys calibrated directly to Tibo's live `src/game/fpMovementPhysics.ts` metrics.

> **Interactive Prototype:** Open [prototypes/tibo-platforming-prototype.html](./prototypes/tibo-platforming-prototype.html) directly in any browser to watch the Auto-Demo Run or play both courses interactively (`A/D`, `Shift`, `C` Stalk, `Space` / Hold-`Space` Power Pounce).

---

## 1. Visual Storyboards

### Course A: Broken Ocean Pier (Overview)
![Course A Overview — Broken Driftwood Ocean Pier jutting into turquoise water toward Captain Squawk](./assets/storyboard_1_pier_overview.jpg)

### Course A: First-Person Cat-Eye POV Edge Assessment
![Course A First-Person Cat-Eye POV — Assessing a broken pier gap over sunlit shallow caustics](./assets/storyboard_2_pier_fp_pov.jpg)

### Course B: Hidden Shrine Trail (Stalk Crawl Arch & Cliffside Sea-Stack Chasm)
![Course B Approach — Stalking low under a sunlit driftwood crawl-arch toward terraced cliff ledges and sea-stack chasm](./assets/storyboard_3_shrine_trail.jpg)

### Course B: Hidden Sanctuary Overlook Arrival
![Course B Arrival — Elevated Hidden Beach Shrine overlooking Buster, Sandcastle, palm grove, and the ocean pier below](./assets/storyboard_4_shrine_sanctuary.jpg)

---

## 2. Physics Calibration Budget (Grounded in Live Tibo Metrics)

Every gap, step-up, and crawl ceiling is sized strictly within Tibo's verified `src/game/fpMovementPhysics.ts` envelope:

| Feline Ability | Live Game Physics | Comfortable Design Window | Video Behavior Anchor |
| :--- | :--- | :--- | :--- |
| **Standing Eye / Body Height** | `0.38 m` eyes / `0.42 m` body | Blocked by `0.34 m` driftwood crawl-arches | Walking patrol posture (`01:33–01:44`) |
| **Stalk / Crouch (`C` / `Ctrl`)** | `0.22 m` eyes / `0.25 m` body | Glides cleanly under `0.34 m` arches (`9 cm` headroom) | Creeping under leaves & tables (`04:28`, `08:56`) |
| **Standard Walk Hop (`Space`)** | Apex `0.73 m`, Air `0.63 s`, Reach `~2.28 m` | Gaps `0.95–1.40 m`, Step-ups `+0.32–0.50 m` | Low wall & patio hops (`00:07–00:09`) |
| **Sprint Jump (`Shift + Space`)** | Apex `0.73 m`, Reach `~3.42 m` | Wide gaps `1.45–1.95 m` | Brisk alley trot & leaps (`03:51`) |
| **Charged Power Pounce (`Hold C + Space`)** | Horiz `5.0–7.8 m/s`, Apex `0.45 m`, Arc `> 2.2 m` | Chasm jumps `1.65–1.95 m` (even `+0.20 m` uphill!) | Coiled leap across elevated parapet gaps (`08:42`) |
| **Forgiving Paw-Scramble Mantle *(new)*** | Auto-mantle within `0.18–0.20 m` of ledge lip | Prevents frustrating shin-bonks on cliff/piling edges | Stone-wall paw hook & scramble (`02:09–02:17`) |
| **Coyote Time & Jump Buffer** | `110 ms` coyote + `120 ms` pre-land buffer | Makes narrow beam & crate chains feel silky | Already active in `fpMovementPhysics.ts` |

---

## 3. Course A: The Broken Ocean Pier (Sky Realm → Captain Squawk)

**Location Change:** Extend the West Driftwood Pier (`x = -14.0`) northward **across the shoreline (`z = -2.35`) far out over the sparkling turquoise shallows (`z = +1.8` → `z = -12.2`)**, with Captain Squawk and the 4 musical Conch Shells waiting on a wide, sunlit ocean-end deck.

```mermaid
flowchart LR
  S["Beach Entrance Ramp<br/>z: +1.8 -> +0.2 · y: 0 -> 0.42m"] --> D1["Safe Deck 1<br/>Checkpoint · y: 0.42m"]
  D1 -->|"1.05m Broken Plank Hop"| TP["Tilted Plank + Beam<br/>0.42m -> 0.52m · Narrow 0.48m"]
  TP -->|"1.40m Hop / Drop"| CR["Bobbing Crate Buoy<br/>y: 0.30m ± 0.04m · Checkpoint"]
  CR -->|"0.70m Up-Hop +0.32m"| PL["Sturdy Pier Piling<br/>y: 0.62m · Edge Vista"]
  PL -->|"1.00m Leap"| END["Captain Squawk Ocean Deck<br/>y: 0.52m · 4 Musical Conches"]
```

### Experience Beats
1. **Sunlit Ramp & Warmup Gap (`1.05 m`):** Tibo trots up the driftwood ramp onto the first weathered deck, facing a jagged missing-plank gap over clear turquoise water and sunlit caustics.
2. **Narrow Driftwood Balance Beam (`0.48 m` wide):** A sun-bleached log bridges a collapsed span—evoking the narrow stone-wall balance walk from the GoPro video (`02:28`).
3. **Bobbing Floating Crate → Sturdy Piling (`+0.32 m` climb):** Hop down onto a gently bobbing wooden supply crate (midpoint checkpoint), then spring up onto a flat-topped pier piling and onto Captain Squawk's final ocean deck.
4. **Cozy Non-Punishing Water Splash:** Slipping off splashes playfully into the turquoise shallows and pops Tibo cleanly back onto the last safe pier checkpoint (`Safe Deck 1` or `Crate`).
5. **Conch Melody Payoff:** Reaching Captain Squawk frames the 3D Conch Shell Melody mini-game surrounded by open ocean and horizon sky.

---

## 4. Course B: The Hidden Cliffside Beach Shrine (Stalk, Climb & Power Pounce)

**Location Change:** Move the Beach Shrine from flat open sand into a **secluded elevated sandstone cove sanctuary** tucked behind the far-east palm grove & tide-pool cliffs (`x ≈ 15.5–21.5`, `z ≈ 9.5–16.0`, elevated **`+1.75 m`** above beach level), visible as an intriguing silhouette from afar with golden sunbeams and starfish hinting at the hidden entrance.

```mermaid
flowchart LR
  IN["Palm-Shaded Cove Entry<br/>Starfish & Dust Motes · y: 0m"] -->|"C Stalk Low (0.34m Arch)"| TUN["Gnarled Driftwood Crawl Arch<br/>Length: 1.8m · Forced Crouch"]
  TUN -->|"Hop +0.38m"| B1["Boulder Step 1<br/>y: 0.38m"]
  B1 -->|"Hop +0.40m"| B2["Mossy Ledge 2<br/>Checkpoint · y: 0.78m"]
  B2 -->|"Hop +0.42m"| LP["Cliff Launch Pad<br/>Checkpoint · y: 1.20m"]
  LP -->|"Power Pounce! 1.80m Gap · +0.20m"| SS["Sea-Stack Overlook<br/>y: 1.40m · Mantle Assist"]
  SS -->|"Final Step +0.35m"| SH["Hidden Cat-Kingdom Shrine<br/>y: 1.75m · Panoramic Vista"]
```

### Experience Beats
1. **Discovery & Low Stalk Tunnel (`0.34 m` clearance):** Bright pink starfish and golden light motes lead to a gnarled driftwood arch over soft sand. Standing Tibo (`0.42 m`) gently bumps with a diegetic `[C] Stalk low` cue; crouching to `0.22 m` glides cleanly underneath.
2. **Terraced Sandstone Wall-Hops (`+0.38 m → +0.40 m → +0.42 m`):** A cozy rhythmic staircase of solid mossy sea-carved sandstone steps climbs the cat-scale coastal bluff, supported by the forgiving `0.20 m` feline paw-scramble mantle.
3. **Signature Sea-Stack Power Pounce (`1.80 m` gap, `+0.20 m` rise):** At the mossy Cliff Launch Pad (`y = 1.20 m`), Tibo faces a clearly jumpable ~3.3 cat-length sunlit tide-pool cleft. Coiling `[Hold C + Hold Space]` (`0.18 m` eye height, claws unsheathing) launches cleanly across onto the flat `1.8 m`-wide Sea-Stack Overlook (`y = 1.40 m`), with a cozy splash reset if Tibo ever slips short.
4. **Panoramic Sanctuary Arrival (`+0.35 m` final step):** One final easy hop onto the `+1.75 m` Cat-Ear Sandstone Shrine terrace opens a sweeping northwest vista down across the Grand Sandcastle, Buster (cyan bandana) at the sand board, palm groves, and the exact Broken Ocean Pier jutting out to Captain Squawk below.

---

## 5. Planned 3D Architecture & Budget Guardrails

- **Unified Multi-Platform & Ceiling Collision (`src/threeJSAssets/environment/islandPlatformGeometry.ts`):** Upgrade `getIslandSurfaceHeight(x, z)` to query typed `PlatformSurface` decks/ramps/bobbing-crates (`surfaceY <= feetY + stepUpTolerance` so Tibo walks underneath overhangs and lands cleanly on top) plus `LowCeilingVolume` boxes for `0.34 m` stalk arches.
- **Forgiving Feline Mantle & Water Checkpoint (`src/game/fpMovementPhysics.ts` + `firstPersonCatController.ts`):** Pure, unit-tested paw-scramble mantle assist (`0.20 m` lip tolerance) and cozy splash-checkpoint recovery (`<= 500` LOC, WebGL-free physics).
- **Draw-Call Budget (`<= 175` FP forward calls, `0` WebGL leaks):** Batch broken pier planks, pilings, rope rails, sandstone cliff steps, and driftwood crawl-arch meshes via `GeometryBatchCollector` (~8–12 draw calls total).
- **Playthrough & Mobile Parity:** Works natively with keyboard, hardware gamepads, and `MobileExplorationGamepad` (`Stalk` toggle + hold `Jump`), with updated routes in `scripts/playthrough_nav.ts` and `scripts/deep_playthrough.ts`.

---

## 6. Open Design Decisions for Review

1. **Broken Pier Fall Recovery:** Cozy wet-paw splash reset back to last safe pier checkpoint vs. wading back to the beach entrance ramp?
2. **Unlockable Return Shortcuts:** Unlock a lowered gangplank / sandstone ramp on repeat visits (for easy Coronation socketing), or keep the platforming challenge active every time?
3. **Challenge Tuning:** Keep the forgiving `0.20 m` paw-scramble mantle and `1.05–1.80 m` gaps, or tighten the balance beams / add an extra bobbing buoy?
4. **Hidden Shrine Location:** Confirm the elevated `+1.75 m` far-east sandstone cliff sanctuary overlooking the whole cove, or relocate to another corner?

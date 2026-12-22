# Real-World Feline Roaming & First-Person POV Research

**Primary Reference Analyzed:** *Cats Wearing GoPro Show You Their Busy Lives (Ep 27).mp4* (`10:02`, `1920×1080`, sampled across 64 full-video overview frames + five 16-frame action bursts + two 150 ms biomechanical micro-bursts).

This document preserves all camera, locomotion, animation, and world-scale learnings extracted from the footage so future work (including coastal platforming, new animal companions, and island exploration) stays grounded in authentic feline movement.

---

## 1. Collar-Cam vs. True Cat Head / Eye POV Calibration

In the reference video, the GoPro hangs from the cat's collar **below the chin / upper chest (~14–18 cm above ground)** rather than at the cat's eyes. Translating the footage into a true **head/eye-mounted POV** requires five deliberate corrections:

| Dimension | Collar-Cam in Video | True Cat Head / Eye POV (Game Standard) | Why It Matters |
| :--- | :--- | :--- | :--- |
| **Eye height** | ~14–18 cm (chest/throat) | **`0.38 m` walk**, **`0.34 m` sprint/bound**, **`0.22 m` stalk**, **`0.18 m` pounce coil** | Clears sand clutter while keeping Tibo authentically small relative to piers, sandcastles, palm trees, and larger companions like Buster. |
| **Forward offset** | Recessed behind chin/throat | **Forward of shoulders & forelegs** (at skull/eye plane) | Removes the chin/whisker ceiling obstruction (top 15–25% of video) and keeps front legs naturally *underneath* the camera. |
| **Neutral gaze pitch** | Tilted down (`-12°` to `-18°`), horizon pinned near top | **`-0.07 rad` (`-4.0°`)** neutral resting pitch (`-1.22` to `+0.88 rad` clamp) | Scans the path 1.5–3 m ahead while keeping landmarks, palm fronds, and seagulls framed naturally. |
| **Roll & stabilization** | Pendulum shoulder swing (`±8°–15°` collar sway) | **Neck gimbal stabilization**: `±0.7°` walk micro-roll, `±1.3°` sprint roll, up to `±2.6°` agile turn/strafe bank | Watching the cat's own **shadow** (`01:26–01:44`) proves the cat's head stays rock-steady while the collar swings below. Keeping ~15% of raw collar roll feels unmistakably alive without motion sickness. |
| **Field of View (FOV)** | Ultra-wide GoPro fisheye | **`74°` standing**, **`78°` sprint**, **`81°` pounce**, **`66°` stalk** (`63°` coil) | Reflects cats' wide ~200° visual field while narrowing subtly for predatory tunnel focus during crouch/stalking. |

---

## 2. Core Feline Locomotion & Behavior Learnings

### Reference Frame Sheets
- **Terrace patrol walk & shadow head stability (`01:24–01:44`):** `assets/video_ref_terrace_walk.jpg`
- **150 ms stride cadence & low vertical bounce (`01:33.4–01:35.8`):** `assets/video_ref_stride_cadence.jpg`
- **Vertical stone-wall paw-hook scramble & ledge balance (`02:09–02:29`):** `assets/video_ref_wall_climb.jpg`
- **Roof parapet edge assessment, controlled drop & landing dip (`08:42.8–08:46.2`):** `assets/video_ref_jump_drop.jpg`

![Terrace walk and shadow head stability](./assets/video_ref_terrace_walk.jpg)
![150ms stride cadence micro-burst](./assets/video_ref_stride_cadence.jpg)
![Stone-wall climb and narrow ledge balance](./assets/video_ref_wall_climb.jpg)
![Parapet edge assessment and cushioned landing](./assets/video_ref_jump_drop.jpg)

### Six Design Principles Derived from the Footage
1. **"Liquid Glide" Walk — Almost Zero Vertical Bounce (`01:33.40–01:35.79`):**
   - Full left-right-left stride cadence is **`~0.60–0.65 s` (`~1.55–1.65 Hz`, ~3.2 footfalls/s)**.
   - Unlike heavy bipedal human bob, a cat's 4-beat lateral gait (`BL -> FL -> BR -> FR`) and neck damper absorb vertical shock so vertical eye bounce stays tiny (`~0.008 m` walk / `0.003 m` stalk), paired with a subtle **figure-8 lateral weight shift (`±0.010 m`)** and **micro-roll (`±0.7°`)**.
2. **Silky Acceleration & Stop-and-Scan Rhythm (`00:19–00:21`, `03:50–03:59`, `07:25–08:11`):**
   - Real cats alternate between fluid gliding bursts (smooth exponential accel/decel, `accelTau = 0.08 s`, `decelTau = 0.11 s`) and dead-still alert scans, plus snappy hairpin turns with inward banking roll.
3. **Front Paws Are Peripheral Stride Glimpses, Never Constant Foreground Obstacles (`00:16.40`, `01:24.08`, `01:33.45`, `01:41.42`):**
   - Even from the lower chest-mounted GoPro, front paws appear in only ~10% of walking frames—briefly peeking into the bottom edge at the peak of each alternating forward stride.
   - At true head height, paws sit cleanly tucked below the viewport at idle and enter the bottom corners organically from a **real world-grounded 4-legged cat body** during walking strides, stalks, jumps, swipes, and look-down glances.
4. **Wall-Hugging & Low-Clearance Under-Object Exploration (`00:13–00:15`, `01:32–01:42`, `04:28–04:56`, `08:56`):**
   - Cats naturally thread tight corridors (between walls and flowerpots) and crouch sleekly underneath low tables and foliage (`~0.22 m` eye height). This directly inspires **low-clearance driftwood crawl-arches (`0.34 m`)** and **narrow pier balance beams** for platforming.
5. **Gaze-Led Climbing & Paw-Scramble Mantle (`02:09–02:17`):**
   - Before ascending a stone wall, one front paw reaches up to test grip (`02:09.09`), gaze pitches **upward** during launch, and the instant paws hook the rim (`02:17.06`), gaze pitches **downward** to verify narrow ledge footing. Translates directly to takeoff pitch lift + forgiving `0.20 m` paw-scramble ledge mantling.
6. **Edge Drop Assessment & Cushioned Forelimb Touchdown (`08:42.83–08:46.19`):**
   - At ledges, cats lean over the lip to judge drop height, lower smoothly, and absorb landing over **`~220–240 ms`** with a coupled vertical + nose-down pitch dip before springing cleanly back to level.

---

## 3. Baseline Already Implemented in the Codebase

The following foundation from this research is already live, tested, and verified (`0` console errors, `0` WebGL leaks, `123–130` FP draw calls):

- **Pure Feline Physics & Head-Stabilized Camera:** `src/game/fpMovementPhysics.ts`, `src/game/fpCameraPoseHelpers.ts`, `src/game/scene/firstPersonCatController.ts`, `src/game/scene/fpInputController.ts`
  - Authentic eye height (`0.38 m` walk / `0.34 m` sprint / `0.22 m` stalk / `0.18 m` coil), feline FOV (`74° / 78° / 66°`), glide inertia, neck-stabilized gait sway & micro-roll, turn/strafe banking, jump/landing pitch choreography, and full `Reduced Motion` gating.
- **Full World-Grounded 4-Legged Headless FP Tibo Body:** `src/threeJSAssets/characters/taboon/taboonFpBodyBuilder.ts`, `src/game/scene/fpViewmodelRig.ts`
  - Unified 12-draw-call world-grounded cat body with clamped 2-bone IK front legs, cream paws tucked out of sight at idle and naturally peeking into bottom corners on alternating strides, 4-beat articulated hind legs, right-paw claw swipe lifted from the sand, and 2-joint wagging ringed tail revealed cleanly when looking down.
- **Proportional Animal Sizing Across the Island:**
  - Buster (`0.68×` at `z = -1.16` with scale-aware board IK & souvenir eat lunge), Pip the Mouse (`0.45×`), Sammy the Seal (`0.82×`), Captain Squawk (`0.76×` perched; sky gulls `0.85×`), Barnacle the Turtle (`0.82×`), Pinchy (`1.0×` / cove crab `0.85×`), 5 Escaped Kittens (`0.82×`), Offshore Octopus & Shark (`0.76×` / `0.85×`), and Taboon Volleyball Avatar (`0.72×`).

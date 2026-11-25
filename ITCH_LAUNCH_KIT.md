# Claws in the Sand — itch.io Launch Kit (v1.9.1)

> **Marketing Rule**: Keep the itch.io store page **100% straight-faced and spoiler-free**! Present it purely as a cozy, tactile 3D Beach Tic-Tac-Toe game between Whiskers (a cat) and Buster (a golden retriever pup). Do NOT spoil island exploration, the 5 Realms, Tiny-AI NPCs, hidden kittens, or the Sunken Cat Kingdom ending—let players stumble upon them organically!

---

## Store Page Copy

### Title
**Claws in the Sand**

### Short Description / Tagline (itch.io Classification: Games → Strategy / Casual)
A cozy 3D beach Tic-Tac-Toe game where you carve X's in the sand against Buster the golden pup—complete with ocean tide wash-aways and washed-up souvenirs.

### Full Description

Welcome to **Sunny Beach Cove**! Grab a stick (or extend a paw) and settle in for a relaxing afternoon of **3D Beach Tic-Tac-Toe** right on the warm shoreline.

You play as **Whiskers**, scratching crisp three-clawed X's directly into damp beach sand against **Buster**, a friendly golden retriever pup who stamps his paw print across the 3×3 grid. Between rounds, an animated ocean wave sweeps up the shore to smooth the sand clean—sometimes leaving behind a little treasure from the tide.

#### Features
- **Tactile Sand Carving Physics**: Real-time 3D sand gouge relief, particle sprays, and procedural paw-scraping Web Audio synthesis.
- **Three Buster AI Personalities**: Play casually against *Puppy (Easy)*, challenge *Clever (Medium)*, or test your skills against unbeatable *Master (Hard)*—or switch to *2-Player Local* pass-and-play.
- **Ocean Tide Wash-Away & Souvenirs**: Watch the surf roll over the board after each match to reset the sand, bringing fresh **Fish Snacks**, **Seashell Kittens**, and **Buster Bones** into your Beach Treasure Bag.
- **Three Coastal Atmospheres**: Cycle seamlessly between *Sunny Cove*, *Golden Sunset*, and *Starlight* shoreline lighting.
- **Full Keyboard & Mouse Support**: Play with mouse clicks or keys `[1]`–`[9]`, `[H]` for grid hints, `[T]` for atmosphere, `[M]` for mute, and `[Esc]` for the sand-carved pause menu.
- **Zero External Assets**: 100% procedural 3D meshes, textures, and audio running smoothly right in your browser.

#### Controls
- **Click / Tap** or **Keys `1`–`9`**: Scratch your mark into a sand square
- **Drag on Board**: Gently tilt camera view around the sand board
- **`Space` / `Enter`**: Collect tide souvenir & carve a fresh board
- **`T`**: Cycle Sunny / Sunset / Starlight atmosphere
- **`M`**: Toggle Sound
- **`Esc`**: Open Sand Pause Menu

#### Suggested itch.io Tags
`tic-tac-toe`, `cats`, `dogs`, `cozy`, `beach`, `3d`, `relaxing`, `casual`, `board-game`, `web`, `threejs`, `procedural`

---

## itch.io HTML5 Embed & Release Checklist

1. **Build Artifact**:
   - Run `npm run build:itch`
   - Upload `claws-in-the-sand-itch.zip` (created from `dist/` with relative `./` asset paths).
   - Select **"This file will be played in the browser"**.
2. **Embed Viewport Options**:
   - **Kind of project**: HTML
   - **Viewport dimensions**: `1280` × `720` (16:9 landscape recommended; scales responsively down to mobile)
   - **Frame options**:
     - [x] **Fullscreen button** enabled
     - [x] **Mobile friendly** checked (shows clean desktop recommendation pill on small phones)
     - [x] **Scrollbars** disabled
     - [x] **Start automatically** optional (starts quickly on a cozy sand-carved title screen)
3. **Optional Performance Option (`SharedArrayBuffer`)**:
   - **Safe by default**: The game automatically falls back to single-threaded WASM (`numThreads = 1`) when `crossOriginIsolated` is `false`, so it works out-of-the-box in standard itch.io embeds.
   - **Optional**: Enable **"SharedArrayBuffer support"** in the itch.io embed settings if you want multi-threaded WASM (`numThreads = 4`) acceleration on supported browsers.
4. **Pre-Upload Smoke Check**:
   - Serve `dist/` via `npx vite preview` and verify zero console errors, 0 broken font/worker paths under relative `./` URLs, and smooth 1280×720 rendering.

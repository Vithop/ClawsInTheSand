# Claws in the Sand — itch.io Launch Kit (Deadpan Edition)

## Store Title & Tagline
- **Title:** `Claws in the Sand`
- **Tagline:** `Cozy 3D Cat-vs-Dog Beach Tic-Tac-Toe carved straight into sunlit sand.`

## Spoiler-Free Description (100% Straight-Faced)
Step onto a sunny coastal cove as Whiskers the tabby cat and challenge Buster the beach pup to classic 3×3 Tic-Tac-Toe! Scratch your claw marks directly into wet shoreline sand, watch the tide wash the board clean between rounds, and collect beach souvenirs.

- **1P vs Buster AI** (Puppy, Clever, Master) or **2P Local Pass & Play**
- **3 Coastal Skies:** Sunny, Sunset, and Starlight
- **Tactile Sand-Carved Menus** with relaxing ocean waves and procedural beach audio
- **Playable in Browser** (Desktop & Mobile)

## itch.io Embed Checklist
- **Kind of project:** HTML
- **Embed in page:** `1280 × 720` (Viewport), enable **Fullscreen button**
- **Frame options:** Mobile friendly (`Yes`), SharedArrayBuffer (`Optional` — game automatically gates WASM threads via `crossOriginIsolated`)
- **Upload artifact:** `claws-in-the-sand-itch.zip` (generated via `npm run build:itch`)

## Swapping the Live Feedback URL
Before uploading, set your live itch.io page URL in [`src/game/worldProgress.ts`](src/game/worldProgress.ts):
```ts
export const FEEDBACK_URL = 'https://your-name.itch.io/claws-in-the-sand';
```

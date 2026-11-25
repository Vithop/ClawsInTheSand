/// <reference types="vite/client" />

/**
 * Compile-time build gate controlled by `VITE_ENABLE_DEVTOOLS` / Vite `--mode devtools`.
 * Always `true` in `vite dev` and `npm run build:devtools`, and `false` in production `npm run build`
 * so Rollup completely tree-shakes `devtools/` and studio-only 3D dependencies from production bundles.
 */
declare const __ENABLE_DEVTOOLS__: boolean;

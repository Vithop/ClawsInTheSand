import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { playtestDumpPlugin } from './scripts/vitePlaytestDumpPlugin.ts';

export default defineConfig(({ command, mode }) => {
  const enableDevtools =
    process.env.VITE_ENABLE_DEVTOOLS !== undefined
      ? process.env.VITE_ENABLE_DEVTOOLS === 'true'
      : command === 'serve' || mode === 'devtools';

  return {
    base: './',
    plugins: [react(), tailwindcss(), playtestDumpPlugin()],
    worker: {
      format: 'es',
    },
    define: {
      __ENABLE_DEVTOOLS__: JSON.stringify(enableDevtools),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
        '@devtools': path.resolve(import.meta.dirname, 'devtools'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

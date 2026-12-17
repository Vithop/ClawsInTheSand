import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { vitePlaytestDumpPlugin } from './scripts/vitePlaytestDumpPlugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command, mode }) => {
  const enableDevtools =
    process.env.VITE_ENABLE_DEVTOOLS !== undefined
      ? process.env.VITE_ENABLE_DEVTOOLS === 'true'
      : command === 'serve' || mode === 'devtools';

  return {
    base: './',
    plugins: [react(), tailwindcss(), vitePlaytestDumpPlugin()],
    worker: {
      format: 'es',
    },
    define: {
      __ENABLE_DEVTOOLS__: JSON.stringify(enableDevtools),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@devtools': path.resolve(__dirname, 'devtools'),
      },
    },
    server: {
      port: 3000,
      // HMR is disabled when DISABLE_HMR=true to prevent unexpected reloads during automated runs.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      port: 4173,
    },
  };
});

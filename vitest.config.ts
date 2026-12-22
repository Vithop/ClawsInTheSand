import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  define: {
    __ENABLE_DEVTOOLS__: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
      '@devtools': path.resolve(import.meta.dirname, 'devtools'),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'devtools/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/game/**/*.ts', 'src/hooks/**/*.ts'],
      exclude: [
        'src/threeJSAssets/**',
        'src/game/scene/**',
        'src/game/minigames/*3D.ts',
        'src/game/minigames/minigameStationManager.ts',
        'src/game/minigames/minigameTypes.ts',
        'src/game/ai/npcAiWorker.ts',
        'src/game/ai/npcAiManager.ts',
        'src/game/testHelpers.ts',
        'src/**/*.test.{ts,tsx}',
        'src/**/*.bench.ts',
      ],
    },
  },
});

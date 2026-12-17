import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  define: {
    __ENABLE_DEVTOOLS__: JSON.stringify(false),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@devtools': path.resolve(__dirname, 'devtools'),
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/game/**/*.ts'],
      exclude: [
        'src/game/**/*.test.ts',
        'src/game/scene/**',
        'src/game/minigames/*3D.ts',
        'src/game/minigames/minigameStationManager.ts',
        'src/game/ai/npcAiWorker.ts',
      ],
      thresholds: {
        statements: 85,
        branches: 80,
      },
    },
  },
});

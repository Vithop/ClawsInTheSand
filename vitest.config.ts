import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/game/**/*.ts', 'src/hooks/**/*.ts'],
      exclude: [
        'src/game/three/**',
        'src/game/sandCanvas*.ts',
        'src/game/testHelpers.ts',
        'src/**/*.test.{ts,tsx}',
        'src/**/*.bench.ts',
      ],
    },
  },
});

import { defineConfig } from '@playwright/test';

const PLAYWRIGHT_PORT = Number(process.env.PLAYWRIGHT_PORT || 3010);
const PLAYWRIGHT_BASE_URL = `http://127.0.0.1:${PLAYWRIGHT_PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: [['list'], ['json', { outputFile: 'metrics/.tmp-e2e.json' }]],
  use: {
    baseURL: PLAYWRIGHT_BASE_URL,
    headless: true,
    trace: 'retain-on-failure',
    launchOptions: {
      args: [
        '--force-device-scale-factor=1',
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        '--use-angle=swiftshader',
      ],
    },
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: ['**/devtools-editor.spec.ts'],
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'devtools',
      testMatch: ['**/devtools-editor.spec.ts'],
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
      },
    },
  ],
  webServer: {
    command: `npx vite preview --port ${PLAYWRIGHT_PORT} --strictPort --host 127.0.0.1`,
    url: PLAYWRIGHT_BASE_URL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});

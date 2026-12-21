import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const localChrome = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/local/chrome/chrome';
const launchOptions = existsSync(localChrome) ? { executablePath: localChrome } : {};

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    launchOptions,
  },
  webServer: {
    // Real local backend (server.py) with a disposable SQLite data directory.
    command: 'node tests/e2e/start-test-server.mjs',
    url: 'http://127.0.0.1:4173/api/auth/session',
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
});

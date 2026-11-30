import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const baseURL = `http://localhost:${process.env.COOKIE_E2E_PORT || 3189}`;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  workers: 1,
  outputDir: '../../.codex/cookie-consent-playwright',
  use: { baseURL, browserName: 'chromium', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    cwd: root,
    command: 'node tests/cookies/test-server.mjs',
    url: baseURL + '/api/health',
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    timeout: 120_000,
  },
});

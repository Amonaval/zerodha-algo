import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: 'http://127.0.0.1:5189', viewport: { width: 1440, height: 900 },
    trace: 'off', screenshot: 'off', video: 'off', serviceWorkers: 'block' },
  webServer: [{ command: 'node ../scripts/browser-fixture.mjs',
    url: 'http://127.0.0.1:5189/health', reuseExistingServer: false, timeout: 60_000 },
  { command: 'node ../scripts/browser-fixture.mjs --canonical',
    url: 'http://127.0.0.1:5192/health', reuseExistingServer: false, timeout: 60_000 },
  { command: 'node ../scripts/account-browser-fixture.cjs', url: 'http://127.0.0.1:5190/api/account/config',
    reuseExistingServer: false, timeout: 60_000 },
  { command: 'node ../scripts/workspace-browser-fixture.cjs', url: 'http://127.0.0.1:5191/api/account/config',
    reuseExistingServer: false, timeout: 60_000 },
  { command: 'node ../scripts/workspace-browser-fixture.cjs --canonical', url: 'http://127.0.0.1:5000/api/account/config', reuseExistingServer: false, timeout: 60_000 },
  { command: 'npm run start', url: 'http://127.0.0.1:3000/api/account/config', reuseExistingServer: false, timeout: 60_000 }],
});

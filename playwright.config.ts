import { defineConfig } from '@playwright/test';

/**
 * Browser tests against the server-rendered demo (`npm run build:lib && npm run build:demo` first).
 * Locally this uses the installed Google Chrome; CI installs Playwright's Chromium.
 * The matrix script (tools/matrix) reuses the smoke spec against apps on other Angular versions
 * by setting E2E_BASE_URL and E2E_NO_SERVER.
 */
const port = Number(process.env['E2E_PORT'] ?? 4400);
const baseURL = process.env['E2E_BASE_URL'] ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL,
    channel: process.env['CI'] ? undefined : 'chrome',
    viewport: { width: 1280, height: 800 },
  },
  webServer: process.env['E2E_NO_SERVER']
    ? undefined
    : {
        command: 'node dist/demo/server/server.mjs',
        env: { PORT: String(port) },
        url: baseURL,
        reuseExistingServer: !process.env['CI'],
        timeout: 60_000,
      },
});

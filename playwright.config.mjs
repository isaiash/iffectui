import { defineConfig } from '@playwright/test';
const port = Number(process.env.IFFECTUI_TEST_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests/browser',
  use: { browserName: 'chromium', baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {} },
  webServer: { command: `vite --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`, url: baseURL, reuseExistingServer: false },
});

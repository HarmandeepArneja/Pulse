import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { DATABASE_URL } from './support/database.mjs';

const API_PORT = 3101;
const WEB_PORT = 3100;
const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// Starts the real API and the frontend (in e2e mode), then drives them with a
// real browser. Only sign-in is simulated; everything else is the real app.
export default defineConfig({
  testDir: './tests',
  outputDir: here('./test-results'),
  // Tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never', outputFolder: here('./playwright-report') }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Lets the tests use a browser that's already installed on this machine.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node backend/src/server.js',
      cwd: '..',
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        NODE_ENV: 'test',
        AUTH_MODE: 'test',
        DATABASE_URL,
        PORT: String(API_PORT),
        FRONTEND_URL: `http://localhost:${WEB_PORT}`,
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run dev --workspace frontend -- --mode e2e --port ${WEB_PORT} --strictPort`,
      cwd: '..',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

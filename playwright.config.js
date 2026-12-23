import { defineConfig, devices } from '@playwright/test';
const browsers = (process.env.BROWSERS ?? process.env.BROWSER ?? 'chromium,firefox,webkit').split(',');
const projects = browsers.map(browserName => ({ name: browserName, use: { browserName } }));
if (process.env.MOBILE !== 'false') {
  if (browsers.includes('chromium')) projects.push({ name: 'Pixel 7', use: { ...devices['Pixel 7'] } });
  if (browsers.includes('webkit')) projects.push({ name: 'iPhone 14', use: { ...devices['iPhone 14'] } });
}
const baseURL = process.env.CALENDARS_BASE_URL ?? 'http://127.0.0.1:4173/';
export default defineConfig({
  testDir: './tests/browser', fullyParallel: true, retries: process.env.CI ? 1 : 0, reporter: [['list']], projects,
  use: { baseURL, serviceWorkers: 'block', trace: 'retain-on-failure' },
  webServer: process.env.CALENDARS_BASE_URL ? undefined : { command: 'node vendor/fragment-kit-v0.12.0/tools/serve.mjs --port 4173', url: baseURL, reuseExistingServer: !process.env.CI },
});

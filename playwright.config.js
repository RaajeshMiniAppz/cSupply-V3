import { defineConfig, devices } from '@playwright/test';

const BASE = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [ ['list'], ['html', {outputFolder:'playwright-report',open:'never'}], ['junit', {outputFile:'test-results/junit.xml'}] ],
  use: { baseURL: BASE, trace:'retain-on-failure', screenshot:'only-on-failure', video:'retain-on-failure' },
  projects: [
    {name:'desktop-chromium', use:{...devices['Desktop Chrome'], viewport:{width:1440,height:900}}},
    {name:'desktop-firefox', use:{...devices['Desktop Firefox'], viewport:{width:1366,height:768}}},
    {name:'desktop-webkit', use:{...devices['Desktop Safari'], viewport:{width:1440,height:900}}},
    {name:'tablet-chromium', use:{...devices['Desktop Chrome'], viewport:{width:820,height:1180}, isMobile:true, hasTouch:true}},
    {name:'mobile-android', use:{...devices['Pixel 7']}},
    {name:'mobile-iphone', use:{...devices['iPhone 13']}},
  ],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: `${BASE}/v3/`, reuseExistingServer: !process.env.CI, timeout:60000 },
});

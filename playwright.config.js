import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',fullyParallel:true,forbidOnly:!!process.env.CI,retries:process.env.CI?1:0,reporter:process.env.CI?'github':'list',timeout:30000,
 use:{baseURL:'http://127.0.0.1:4173/v3/',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'desktop-firefox',use:{...devices['Desktop Firefox']}},{name:'mobile-android',use:{...devices['Pixel 7']}},{name:'mobile-iphone',use:{...devices['iPhone 13']}}],
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 4173',url:'http://127.0.0.1:4173/v3/',reuseExistingServer:!process.env.CI,timeout:45000}});

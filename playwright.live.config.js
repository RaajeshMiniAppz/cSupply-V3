import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
  testDir:'./tests/smoke', timeout:30000, retries:1, workers:1,
  reporter:[['list'],['html',{outputFolder:'live-smoke-report',open:'never'}]],
  use:{baseURL:'https://csupply.miniappz.in', ...devices['Desktop Chrome'], trace:'retain-on-failure', screenshot:'only-on-failure'},
  projects:[{name:'public-chromium',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}}],
});

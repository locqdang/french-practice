import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'tests',testMatch:'practice.spec.ts',workers:1,reporter:'list',projects:[
  {name:'Desktop Chromium',use:{...devices['Desktop Chrome']}},
  {name:'Touch Chromium',use:{...devices['Pixel 7']}},
]});

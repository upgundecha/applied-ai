import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'**/*.spec.ts',
 use:{baseURL:'http://127.0.0.1:4321/applied-ai/',launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}},
 webServer:{command:'node scripts/serve-preview.mjs',url:'http://127.0.0.1:4321/applied-ai/',reuseExistingServer:!process.env.CI,timeout:30000},
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1,defaultBrowserType:'chromium'}}],
 reporter:'list',
});

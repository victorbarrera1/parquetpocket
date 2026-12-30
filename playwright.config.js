import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'./tests/e2e', timeout:120000, use:{baseURL:'http://127.0.0.1:4173', browserName:'chromium', headless:true}, webServer:{command:'npm run dev -- --host 0.0.0.0 --port 4173 --bypass-lock',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI,timeout:30000}});

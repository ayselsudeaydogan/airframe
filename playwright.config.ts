import { defineConfig } from '@playwright/test'
const production = !!process.env.AIRFRAME_PRODUCTION
const url = production ? 'http://127.0.0.1:4173/airframe/' : 'http://127.0.0.1:5175/'
export default defineConfig({
  testDir: './e2e', workers: 1, timeout: 60000,
  use: { baseURL: url, browserName: 'chromium',
    launchOptions: { args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: production ? 'npm run preview -- --host 127.0.0.1 --port 4173' : 'npm run dev -- --host 127.0.0.1 --port 5175', url, reuseExistingServer: !process.env.CI }
})

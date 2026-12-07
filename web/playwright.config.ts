import { defineConfig, devices } from '@playwright/test'

// The browser test runs against the real app, started by script/e2e.sh.
export default defineConfig({
  testDir: './e2e',
  // Never the app on :8080 by default: the test writes data.
  use: { baseURL: 'http://localhost:8090', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})

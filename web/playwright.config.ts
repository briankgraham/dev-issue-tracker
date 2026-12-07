import { defineConfig, devices } from '@playwright/test'

// The browser test runs against the real app, started by script/e2e.sh, which
// chooses the port. No default: the test writes data, so it must not guess.
const port = process.env.APP_PORT
if (!port) throw new Error('Run the browser test with script/e2e.sh (npm run e2e)')

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})

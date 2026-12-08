import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // The same two names as `paths` in tsconfig.app.json.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@test': fileURLToPath(new URL('./test', import.meta.url)),
    },
  },
  server: {
    strictPort: true,
    // The browser sees one origin, as in production, so no CORS is needed.
    proxy: { '/api': 'http://localhost:3000' },
  },
  // e2e/ belongs to Playwright, which has its own runner.
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    coverage: {
      enabled: true,
      // Every source file, so one that no test imports counts as uncovered.
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text-summary', 'html'],
      // Only in CI, which runs every test. A single file run locally would always
      // be under the minimum.
      thresholds: process.env.CI
        ? { lines: 90, statements: 90, branches: 85, functions: 85 }
        : undefined,
    },
  },
})

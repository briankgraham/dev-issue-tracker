import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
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
  },
})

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
  },
})

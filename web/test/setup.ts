import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Runs before every test file: no test sees another's page, fake server or chosen user.
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

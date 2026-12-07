import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test.each([
  [200, 'ok'],
  [503, 'down'],
])('shows the API status for HTTP %i', async (status, label) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))

  render(<App />)

  expect(await screen.findByText(`API and database: ${label}`)).toBeDefined()
})

test('shows down when the request itself fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')))

  render(<App />)

  expect(await screen.findByText('API and database: down')).toBeDefined()
})

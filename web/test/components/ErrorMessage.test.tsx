import { fireEvent, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { button, heading, json, renderAt } from '../support/app'
import { open } from '../support/trackerApi'

test('explains when the API cannot be reached', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad gateway', { status: 502 })))
  renderAt('/')

  expect(await screen.findByText('The server could not be reached')).toBeDefined()
})

test.each([
  { status: 500, shown: true },
  { status: 404, shown: false },
])('a $status shows the request ID: $shown', async ({ status, shown }) => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: 'Failed', request_id: 'abc-123' } }, status)))
  renderAt('/')

  expect(await screen.findByText('Failed')).toBeDefined()
  expect(screen.queryByText('abc-123') !== null).toBe(shown)
})

test('a failed load can be tried again', async () => {
  const { server } = open('/')
  await heading('Projects')
  server.down = true
  fireEvent.click((await screen.findAllByRole('link', { name: /Website/ }))[0])
  await heading("Couldn't load this project")

  server.down = false
  button('Try again').focus()
  fireEvent.click(button('Try again'))

  expect(await heading('Website')).toBeDefined()
  // The button is gone; focus is at the start of the content, not the top of the document.
  expect(document.activeElement).toBe(screen.getByRole('main'))
})

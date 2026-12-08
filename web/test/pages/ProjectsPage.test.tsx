import { fireEvent, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { button, type } from '../support/app'
import { open } from '../support/trackerApi'

test('new project fields are checked on leaving them, but not when never typed in', async () => {
  const { server } = open('/')
  await screen.findByRole('link', { name: /WEB/ })
  const key = screen.getByLabelText('Key')
  // Space for each error is there beforehand, so showing one moves nothing. jsdom has
  // no layout; that the space is big enough was measured in a browser.
  expect(document.querySelectorAll('[data-reserve]')).toHaveLength(2)

  fireEvent.blur(key)
  expect(screen.queryByRole('alert')).toBeNull()

  type('Key', 'web')
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.blur(key)
  expect(screen.getByRole('alert').textContent).toBe('Key has already been taken')
  expect(key.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(key.getAttribute('aria-describedby')!)?.textContent).toBe('Key has already been taken')

  type('Key', 'OPS')
  expect(screen.queryByRole('alert')).toBeNull()
  type('Name', 'Operations')
  fireEvent.click(button('Create project'))

  expect(await screen.findByRole('link', { name: 'OPS Operations' })).toBeDefined()
  expect(server.sent).toEqual([{ key: 'OPS', name: 'Operations' }])
})

test('a long emoji name is counted as the API counts it', async () => {
  open('/')
  await screen.findByRole('link', { name: /WEB/ })

  type('Name', '🚀'.repeat(60))
  fireEvent.blur(screen.getByLabelText('Name'))

  expect(screen.queryByRole('alert')).toBeNull()
})

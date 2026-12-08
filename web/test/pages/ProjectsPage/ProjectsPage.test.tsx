import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { button, type } from '@test/support/app'
import { held, open } from '@test/support/trackerApi'

async function openDialog() {
  await screen.findByRole('link', { name: /WEB/ })
  fireEvent.click(button('New project'))
  await screen.findByRole('dialog', { name: 'New project' })
}

test('new project fields are checked on leaving them, but not when never typed in', async () => {
  const { server } = open('/')
  await openDialog()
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
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent).toEqual([{ key: 'OPS', name: 'Operations' }])
})

test('a long emoji name is counted as the API counts it', async () => {
  open('/')
  await openDialog()

  type('Name', '🚀'.repeat(60))
  fireEvent.blur(screen.getByLabelText('Name'))

  expect(screen.queryByRole('alert')).toBeNull()
})

test('the dialog starts in Key, and Escape closes it and gives focus back', async () => {
  const { server } = open('/')
  await screen.findByRole('link', { name: /WEB/ })
  button('New project').focus()
  await openDialog()
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Key')))

  fireEvent.keyDown(screen.getByLabelText('Key'), { key: 'Escape' })

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(button('New project')))
  expect(server.sent).toEqual([])
})

test('the dialog cannot be closed or sent twice while saving', async () => {
  const { server } = open('/')
  const release = held(server)
  await openDialog()
  type('Key', 'OPS')
  type('Name', 'Operations')
  fireEvent.click(button('Create project'))
  await waitFor(() => expect(button('Create project').getAttribute('aria-disabled')).toBe('true'))

  fireEvent.click(button('Create project'))
  fireEvent.keyDown(screen.getByLabelText('Key'), { key: 'Escape' })

  expect(screen.getByRole('dialog')).toBeDefined()
  expect(button('Cancel').hasAttribute('disabled')).toBe(true)
  expect(button('Close').hasAttribute('disabled')).toBe(true)
  release()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(server.sent).toHaveLength(1)
})

test('each project card shows its counts, and a count opens that list', async () => {
  open('/')
  const count = await screen.findByRole('link', { name: 'Open 4 in Website' })
  expect(screen.getByRole('link', { name: 'In progress 1 in Website' })).toBeDefined()
  expect(screen.getByText('7 issues in all')).toBeDefined()

  fireEvent.click(count)

  expect(await screen.findByRole('link', { name: 'Open', current: 'page' })).toBeDefined()
})

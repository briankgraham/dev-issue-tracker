import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { button, type } from '@test/support/app'
import { held, open } from '@test/support/trackerApi'

test('status changes from the details panel, and only on Update', async () => {
  const { server } = open('/projects/WEB/issues/1')
  const select = await screen.findByLabelText<HTMLSelectElement>('Status')
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()

  type('Status', 'done')
  expect(server.sent).toEqual([])
  fireEvent.click(button('Update'))

  expect(await screen.findByText('Status changed to Resolved.')).toBeDefined()
  expect(server.sent).toEqual([{ status: 'done', lock_version: 0 }])
  expect(select.value).toBe('done')
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()
})

test('a status change on a stale issue conflicts instead of overwriting', async () => {
  const { someoneElseSaves } = open('/projects/WEB/issues/1')
  const select = await screen.findByLabelText<HTMLSelectElement>('Status')
  type('Status', 'done')
  someoneElseSaves()

  fireEvent.click(button('Update'))

  expect(await screen.findByText('Someone else changed this')).toBeDefined()
  await waitFor(() => expect(select.value).toBe('open'))
})

test('a slow status save leaves focus where you have moved to', async () => {
  const { server } = open('/projects/WEB/issues/1')
  await screen.findByLabelText('Status')
  const release = held(server)
  type('Status', 'done')
  fireEvent.click(button('Update'))
  const comment = screen.getByLabelText('Add a comment')
  comment.focus()

  release()

  await screen.findByText('Status changed to Resolved.')
  expect(document.activeElement).toBe(comment)
})

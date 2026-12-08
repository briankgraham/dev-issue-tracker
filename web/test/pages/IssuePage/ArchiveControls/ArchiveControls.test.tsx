import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { button, json, renderAt } from '@test/support/app'

// One issue, which DELETE archives and unarchive restores.
function open(permissions: string[]) {
  const issue = { id: 1, number: 1, title: 'Bug', description: '', status: 'open', priority: 'low', assignee: null, lock_version: 0, deleted_at: null as string | null }
  const sent: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Ada', role: 'admin', permissions }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.endsWith('/history')) return json({ events: [] })
      if (init.method !== 'GET') {
        sent.push(`${init.method} ${url}`)
        issue.deleted_at = init.method === 'DELETE' ? '2026-12-07T10:00:00Z' : null
        return init.method === 'DELETE' ? new Response(null, { status: 204 }) : json({ issue })
      }
      return json({ issue: { ...issue } })
    }),
  )
  renderAt('/projects/WEB/issues/1')
  return sent
}

test('deleting takes a second press, makes the issue read-only, and can be undone', async () => {
  const sent = open(['comment', 'write_issues', 'delete_issues'])
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  expect(document.activeElement).toBe(button('Cancel'))
  expect(sent).toEqual([])

  fireEvent.click(button('Delete issue'))

  await screen.findByText('This issue is archived. It is read-only until unarchived.')
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  expect(screen.queryByLabelText('Status')).toBeNull()
  expect(screen.queryByLabelText('Add a comment')).toBeNull()
  await waitFor(() => expect(document.activeElement).toBe(button('Unarchive')))

  fireEvent.click(button('Unarchive'))

  await screen.findByRole('button', { name: 'Edit' })
  expect(sent).toEqual(['DELETE /api/projects/WEB/issues/1', 'POST /api/projects/WEB/issues/1/unarchive'])
})

test('others are told why they cannot delete or see history, and nothing is sent', async () => {
  const sent = open(['comment', 'write_issues'])
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  fireEvent.click(button('History'))

  screen.getByText('Only admins can delete issues.')
  screen.getByText("Only admins can view an issue's history.")
  expect(sent).toEqual([])
})

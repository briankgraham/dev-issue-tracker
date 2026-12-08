import { fireEvent, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { heading, json, link, renderAt } from '@test/support/app'
import { open as openAs, switchTo } from '@test/support/rolesApi'
import { open } from '@test/support/trackerApi'

test.each([
  { page: '/projects/WEB', open: 'New issue', field: 'Description' },
  { page: '/projects/WEB/issues/1', open: 'Edit', field: 'Title' },
])('a failed refetch on $page keeps what was typed', async ({ page, open, field }) => {
  let down = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      if (down) return json({ error: { message: 'Something went wrong' } }, 500)
      if (url === '/api/projects') return json({ projects: [] })
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.endsWith('/issues')) return json({ issues: [], page: 1, per_page: 25, total: 0 })
      return json({ issue: { id: 1, number: 1, title: 'Bug', description: '', assignee: null, lock_version: 0 } })
    }),
  )
  const client = renderAt(page)
  fireEvent.click(await screen.findByRole('button', { name: open }))
  fireEvent.change(await screen.findByLabelText(field), { target: { value: 'Half typed' } })

  down = true
  await client.invalidateQueries()

  expect((await screen.findAllByText('Something went wrong')).length).toBeGreaterThan(0)
  expect(screen.getByDisplayValue('Half typed')).toBeDefined()
})

test.each([
  ['/projects/%3F', '/api/projects/%3F'],
  ['/projects/WEB/issues/%3F', '/api/projects/WEB/issues/%3F'],
])('%s asks for that record, not a list', async (page, record) => {
  const fetch = vi.fn(async (url: string) =>
    url === '/api/users'
      ? json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      : json({ error: { message: 'Resource not found' } }, 404),
  )
  vi.stubGlobal('fetch', fetch)
  renderAt(page)

  expect(await screen.findByText('Resource not found')).toBeDefined()
  const asked = fetch.mock.calls.map(([url]) => String(url))
  expect(asked).toContain(record)
  // A bare "?" would have turned part of a path into a query.
  expect(asked.filter((url) => url.includes('?'))).toEqual([])
})

test('the skip link moves focus past the header and projects', async () => {
  open('/')
  await heading('Projects')

  fireEvent.click(link('Skip to content'))

  expect(document.activeElement).toBe(screen.getByRole('main'))
})

test('switching user discards drafts', async () => {
  openAs('/projects/WEB/issues/1', 2)
  fireEvent.change(await screen.findByLabelText('Add a comment'), { target: { value: 'Typed by Mia' } })

  switchTo(3)

  expect((await screen.findByLabelText<HTMLTextAreaElement>('Add a comment')).value).toBe('')
})

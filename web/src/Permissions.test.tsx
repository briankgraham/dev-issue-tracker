import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status })

const users = [
  { id: 1, name: 'Ada', role: 'admin', permissions: ['comment', 'write_issues', 'manage_projects'] },
  { id: 2, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] },
  { id: 3, name: 'Vic', role: 'viewer', permissions: ['comment'] },
]
const issue = { id: 1, number: 1, title: 'Bug', description: '', status: 'open', priority: 'medium', assignee: null, lock_version: 0 }

function open(path: string, userId: number) {
  sessionStorage.setItem('userId', String(userId))
  const server = { users }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: server.users })
      if (init.method === 'PATCH') return json({ error: { message: "You don't have permission to do that" } }, 403)
      if (url === '/api/projects') return json({ projects: [] })
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.endsWith('/issues')) return json({ issues: [], page: 1, per_page: 25, total: 0 })
      return json({ issue })
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { client, server }
}

const switchTo = (id: number) => fireEvent.change(screen.getByLabelText('Viewing as'), { target: { value: String(id) } })

test.each([
  { page: '/', userId: 2, button: 'Create project', note: 'Only admins can create projects.' },
  { page: '/projects/WEB', userId: 3, button: 'New issue', note: "Viewers can't create issues." },
  { page: '/projects/WEB/issues/1', userId: 3, button: 'Edit', note: "Viewers can't edit issues." },
])('$page blocks "$button" and says why when pressed', async ({ page, userId, button, note }) => {
  open(page, userId)
  const blocked = await screen.findByRole('button', { name: button })

  expect(blocked.getAttribute('aria-disabled')).toBe('true')
  expect(screen.queryByText(note)).toBeNull()
  fireEvent.click(blocked)
  expect(within(blocked.parentElement!).getByRole('status').textContent).toBe(note)
  // Pressing it did nothing else: no form opened.
  expect(screen.queryByLabelText('Title')).toBeNull()

  switchTo(1)
  expect((await screen.findByRole('button', { name: button })).getAttribute('aria-disabled')).toBeNull()
  expect(screen.queryByText(note)).toBeNull()
})

test('a viewer can still comment', async () => {
  open('/projects/WEB/issues/1', 3)

  expect(await screen.findByRole('button', { name: 'Comment' })).toBeDefined()
})

test('switching user discards drafts', async () => {
  open('/projects/WEB/issues/1', 2)
  fireEvent.change(await screen.findByLabelText('Add a comment'), { target: { value: 'Typed by Mia' } })

  switchTo(3)

  expect((await screen.findByLabelText<HTMLTextAreaElement>('Add a comment')).value).toBe('')
})

test('losing the role mid-edit keeps the draft and shows the refusal', async () => {
  const { client, server } = open('/projects/WEB/issues/1', 2)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My title' } })

  server.users = users.map((user) => (user.id === 2 ? { ...user, role: 'viewer', permissions: ['comment'] } : user))
  await client.invalidateQueries()
  expect(await screen.findByRole('option', { name: 'Mia (viewer)' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText("You don't have permission to do that")).toBeDefined()
  expect(screen.getByDisplayValue('My title')).toBeDefined()
})

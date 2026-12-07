import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status })

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

function stubApi() {
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
    if (init.method === 'POST') {
      const error = { message: 'Validation failed', details: { title: ["can't be blank"] } }
      return json({ error }, 422)
    }
    if (url === '/api/projects') return json({ projects: [] })
    if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
    return json({ issues: [], page: 1, per_page: 25, total: 0 })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

test('sends the chosen user and shows validation errors from the API', async () => {
  const fetch = stubApi()
  renderAt('/projects/WEB')

  fireEvent.click(await screen.findByRole('button', { name: 'New issue' }))
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Steps' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create issue' }))

  expect(await screen.findByText("Title can't be blank")).toBeDefined()
  // What was typed survives a failed save.
  expect(screen.getByDisplayValue('Steps')).toBeDefined()
  const post = fetch.mock.calls.find(([, init]) => init.method === 'POST')!
  expect(post[1].headers).toMatchObject({ 'X-User-Id': '7' })
})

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

test.each(['/projects/%3F', '/projects/WEB/issues/%3F'])('%s asks for that record, not a list', async (page) => {
  const fetch = vi.fn(async (url: string) =>
    url === '/api/users'
      ? json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      : json({ error: { message: 'Resource not found' } }, 404),
  )
  vi.stubGlobal('fetch', fetch)
  renderAt(page)

  expect(await screen.findByText('Resource not found')).toBeDefined()
  expect(fetch.mock.calls.map(([url]) => url).at(-1)).toMatch(/%3F$/)
})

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

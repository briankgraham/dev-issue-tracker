import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status })

// A project of 30 open issues and nothing else. `saved` holds back the answer to a create.
function open(path: string, saved: Promise<void> = Promise.resolve()) {
  const requests: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['write_issues'] }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (init.method === 'POST') {
        await saved
        return json({ issue: { number: 31, title: 'Bug' } }, 201)
      }

      requests.push(url)
      const query = new URL(url, 'http://test').searchParams
      const page = Number(query.get('page') ?? 1)
      const total = (query.get('status') ?? 'open') === 'open' ? 30 : 0
      const issue = { id: page, number: page, title: `On page ${page}`, status: 'open', priority: 'low', assignee: null }
      return json({ issues: total && page <= 2 ? [issue] : [], page, per_page: 25, total })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return requests
}

const link = (name: string) => screen.getByRole('link', { name })
const current = (name: string) => link(name).getAttribute('aria-current')

test('the URL chooses the status and page', async () => {
  const requests = open('/projects/WEB?status=open&page=2')

  expect(await screen.findByText('Page 2 of 2 · 30 issues')).toBeDefined()
  expect(requests).toEqual(['/api/projects/WEB/issues?status=open&page=2'])
  expect(current('Open')).toBe('page')
  expect(current('All')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Next' })).toBeNull()
})

test('paging keeps the status, and changing status starts at page 1', async () => {
  const requests = open('/projects/WEB?status=open')

  fireEvent.click(await screen.findByRole('link', { name: 'Next' }))
  expect(await screen.findByText('On page 2')).toBeDefined()
  fireEvent.click(link('Done'))

  expect(await screen.findByText('No issues with status “Done”.')).toBeDefined()
  expect(requests.slice(1)).toEqual([
    '/api/projects/WEB/issues?status=open&page=2',
    '/api/projects/WEB/issues?status=done',
  ])
})

test('a page past the end offers the way back', async () => {
  open('/projects/WEB?page=9')

  expect(await screen.findByText('Nothing on this page.')).toBeDefined()
  fireEvent.click(link('Previous'))
  expect(await screen.findByText('On page 2')).toBeDefined()
})

async function create() {
  fireEvent.click(await screen.findByRole('button', { name: 'New issue' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bug' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create issue' }))
}

test.each(['?status=done', '?page=2'])('creating from %s, which would hide the new issue, goes to All', async (search) => {
  const requests = open(`/projects/WEB${search}`)

  await create()

  expect(await screen.findByText('On page 1')).toBeDefined()
  expect(current('All')).toBe('page')
  expect(requests.at(-1)).toBe('/api/projects/WEB/issues')
})

test('creating where the new issue shows stays there and reloads the list', async () => {
  const requests = open('/projects/WEB?status=open')
  await screen.findByText('On page 1')

  await create()

  await waitFor(() => expect(requests).toHaveLength(2))
  expect(requests[1]).toBe('/api/projects/WEB/issues?status=open')
  expect(current('Open')).toBe('page')
})

test('a create that finishes after you leave does not bring you back', async () => {
  let finish = () => {}
  const requests = open('/projects/WEB?status=done', new Promise<void>((resolve) => (finish = resolve)))
  await create()

  fireEvent.click(screen.getByRole('link', { name: 'Issue Tracker' }))
  expect(await screen.findByRole('heading', { name: 'Projects', level: 1 })).toBeDefined()
  finish()
  await new Promise((resolve) => setTimeout(resolve, 20))

  expect(screen.getByRole('heading', { name: 'Projects', level: 1 })).toBeDefined()
  expect(requests).toHaveLength(1)
})

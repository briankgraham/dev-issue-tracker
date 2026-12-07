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

const issue = {
  id: 1,
  number: 1,
  title: 'Bug',
  description: '',
  status: 'open',
  priority: 'medium',
  assignee: null,
  lock_version: 0,
}
const comment = (id: number, body: string) => ({
  id,
  body,
  user: { id: 7, name: 'Mia' },
  created_at: '2026-12-07T10:00:00Z',
})

function stubApi({ holdFirstLoad = false } = {}) {
  const comments: ReturnType<typeof comment>[] = []
  const server = { failPosts: false, releaseFirstLoad: () => {} }
  let loads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (!url.endsWith('/comments')) return json({ issue })

      if (init.method === 'POST') {
        if (server.failPosts) return json({ error: { message: 'Something went wrong' } }, 500)
        const saved = comment(comments.length + 1, JSON.parse(init.body as string).body)
        comments.push(saved)
        return json({ comment: saved }, 201)
      }
      // Answered with what existed when the request arrived.
      const response = json({ comments })
      if (holdFirstLoad && loads++ === 0) {
        await new Promise<void>((resolve) => (server.releaseFirstLoad = resolve))
      }
      return response
    }),
  )
  return { server, comments }
}

function openIssue() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/WEB/issues/1']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

const box = () => screen.findByLabelText<HTMLTextAreaElement>('Add a comment')
const write = async (value: string) => fireEvent.change(await box(), { target: { value } })
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Comment' }))

test('a draft survives editing the issue and new comments arriving', async () => {
  const { comments } = stubApi()
  const client = openIssue()
  await write('Half a thought')

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  comments.push(comment(1, 'From someone else'))
  await client.invalidateQueries()

  expect(await screen.findByText('From someone else')).toBeDefined()
  expect((await box()).value).toBe('Half a thought')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect((await box()).value).toBe('Half a thought')
})

test('a failed post keeps the text; a successful one shows it and clears the box', async () => {
  const { server } = stubApi()
  openIssue()
  await write('It fails on Safari')

  server.failPosts = true
  send()
  expect(await screen.findByText('Something went wrong')).toBeDefined()
  expect((await box()).value).toBe('It fails on Safari')

  server.failPosts = false
  send()
  await waitFor(async () => expect((await box()).value).toBe(''))
  expect(screen.getByRole('listitem').textContent).toContain('It fails on Safari')
  expect(screen.queryByText('Something went wrong')).toBeNull()
})

test('posting before the comments have loaded still shows the new one', async () => {
  const { server } = stubApi({ holdFirstLoad: true })
  openIssue()
  await write('Quick reply')

  send()

  expect(await screen.findByRole('listitem')).toBeDefined()
  server.releaseFirstLoad()
  await waitFor(async () => expect((await box()).value).toBe(''))
  expect(screen.getByRole('listitem').textContent).toContain('Quick reply')
})

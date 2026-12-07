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

const mia = { id: 7, name: 'Mia', role: 'admin', permissions: ['comment', 'write_issues', 'manage_projects'] }

// One project with 30 issues, of which the first on each page is returned.
// `hold` delays an answer; `down` makes reads of records fail.
function open(path: string) {
  const issue = { id: 1, number: 1, title: 'Bug', description: '', status: 'open', priority: 'low', assignee: null, lock_version: 0 }
  const server = { down: false, hold: undefined as Promise<void> | undefined, sent: [] as object[] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [mia, { ...mia, id: 8, name: 'Max' }] })
      if (init.method !== 'GET') {
        const body = JSON.parse(init.body as string)
        server.sent.push(body)
        await server.hold
        if (init.method === 'POST') return json({ project: { id: 2, key: body.key, name: body.name } }, 201)
        const { lock_version, ...changes } = body
        if (lock_version !== issue.lock_version) return json({ error: { message: 'Someone else changed this' } }, 409)
        Object.assign(issue, changes, { lock_version: lock_version + 1 })
        return json({ issue })
      }
      if (url === '/api/projects') return json({ projects: [{ id: 1, key: 'WEB', name: 'Website' }] })
      if (server.down) return json({ error: { message: 'Something went wrong' } }, 500)
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.includes('/issues/')) return json({ issue: { ...issue } })
      const page = Number(new URL(url, 'http://test').searchParams.get('page') ?? 1)
      if (page > 1) await server.hold
      return json({ issues: [{ ...issue, id: page, title: `On page ${page}` }], page, per_page: 25, total: 30 })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const someoneElseSaves = () => (issue.lock_version += 1)
  return { server, someoneElseSaves }
}

const heading = (name: string) => screen.findByRole('heading', { name, level: 1 })
const link = (name: string) => screen.getByRole('link', { name })
const button = (name: string) => screen.getByRole('button', { name })
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const held = (server: { hold?: Promise<void> }) => {
  let release = () => {}
  server.hold = new Promise<void>((resolve) => (release = resolve))
  return () => release()
}

test('focus and the tab title follow you to a new page, but not on first load or a filter', async () => {
  open('/projects/WEB')
  const first = await heading('Website')
  expect(document.title).toBe('Website · Issue Tracker')
  expect(document.activeElement).toBe(document.body)

  fireEvent.click(link('Open'))
  await screen.findByText('On page 1')
  expect(document.activeElement).toBe(document.body)
  expect(first.isConnected).toBe(true)

  fireEvent.click(link('On page 1'))
  const issueHeading = await heading('Bug')
  await waitFor(() => expect(document.activeElement).toBe(issueHeading))
  expect(document.title).toBe('WEB-1 Bug · Issue Tracker')

  // Switching user rebuilds the page; focus must stay with the dropdown.
  const viewer = screen.getByLabelText('Viewing as')
  viewer.focus()
  fireEvent.change(viewer, { target: { value: '8' } })
  await heading('Bug')
  expect(document.activeElement).toBe(viewer)
})

test('the skip link moves focus past the header and projects', async () => {
  open('/')
  await heading('Projects')

  fireEvent.click(link('Skip to content'))

  expect(document.activeElement).toBe(screen.getByRole('main'))
})

test('the breadcrumb returns to the tab and page you came from', async () => {
  open('/projects/WEB?status=open&page=2')
  fireEvent.click(await screen.findByRole('link', { name: 'On page 2' }))
  await heading('Bug')

  expect(link('WEB').getAttribute('href')).toBe('/projects/WEB?status=open&page=2')
})

test('focus goes into a form and back to the button that opened it', async () => {
  open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))

  fireEvent.click(button('Cancel'))

  expect(document.activeElement).toBe(button('Edit'))
})

test('the old rows stay while the next page loads', async () => {
  const { server } = open('/projects/WEB')
  await screen.findByText('On page 1')
  const release = held(server)

  fireEvent.click(link('Next'))

  await waitFor(() => expect(screen.getByRole('table').parentElement?.getAttribute('aria-busy')).toBe('true'))
  expect(screen.getByText('On page 1')).toBeDefined()
  release()
  expect(await screen.findByText('On page 2')).toBeDefined()
})

test('a failed load can be tried again', async () => {
  const { server } = open('/')
  await heading('Projects')
  server.down = true
  fireEvent.click((await screen.findAllByRole('link', { name: /Website/ }))[0])
  await heading("Couldn't load this project")

  server.down = false
  fireEvent.click(button('Try again'))

  expect(await heading('Website')).toBeDefined()
})

test('status changes from the details panel, and only on Update', async () => {
  const { server } = open('/projects/WEB/issues/1')
  const select = await screen.findByLabelText<HTMLSelectElement>('Status')
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()

  type('Status', 'done')
  expect(server.sent).toEqual([])
  fireEvent.click(button('Update'))

  expect(await screen.findByText('Status changed to Done.')).toBeDefined()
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

test('a saved edit shows even if reloading it fails', async () => {
  const { server } = open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  type('Title', 'New title')
  server.down = true

  fireEvent.click(button('Save'))

  expect(await heading('New title')).toBeDefined()
  expect(screen.getByText('Changes saved.')).toBeDefined()
})

test('while saving, fields are read-only and a second press sends nothing', async () => {
  const { server } = open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  type('Title', 'New title')
  const release = held(server)

  fireEvent.click(button('Save'))
  await waitFor(() => expect(button('Save').getAttribute('aria-disabled')).toBe('true'))
  fireEvent.click(button('Save'))

  expect(screen.getByLabelText<HTMLInputElement>('Title').readOnly).toBe(true)
  expect(server.sent).toHaveLength(1)
  release()
  expect(await heading('New title')).toBeDefined()
})

test('new project fields are checked on leaving them, but not when never typed in', async () => {
  const { server } = open('/')
  await screen.findByRole('link', { name: /WEB/ })
  const key = screen.getByLabelText('Key')
  // Space for each error is there beforehand, so showing one moves nothing. jsdom has
  // no layout; that the space is big enough was measured in a browser.
  expect(document.querySelectorAll('.error-slot')).toHaveLength(2)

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

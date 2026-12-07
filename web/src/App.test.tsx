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
}

function stubApi() {
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member' }] })
    if (init.method === 'POST') {
      const error = { message: 'Validation failed', details: { title: ["can't be blank"] } }
      return json({ error }, 422)
    }
    if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
    return json({ issues: [] })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

test('sends the chosen user and shows validation errors from the API', async () => {
  const fetch = stubApi()
  renderAt('/projects/WEB')

  fireEvent.change(await screen.findByLabelText('Description'), { target: { value: 'Steps' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create issue' }))

  expect(await screen.findByText("title can't be blank")).toBeDefined()
  // What was typed survives a failed save.
  expect(screen.getByDisplayValue('Steps')).toBeDefined()
  const post = fetch.mock.calls.find(([, init]) => init.method === 'POST')!
  expect(post[1].headers).toMatchObject({ 'X-User-Id': '7' })
})

test('explains when the API cannot be reached', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad gateway', { status: 502 })))
  renderAt('/')

  expect(await screen.findByText('The server could not be reached')).toBeDefined()
})

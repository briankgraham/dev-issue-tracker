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
const ROLES = ['viewer', 'member', 'admin']

const ada = { id: 1, name: 'Ada', email: 'ada@example.com', role: 'admin', permissions: ['manage_users'], assignable_roles: ['admin'] }
const vic = { id: 2, name: 'Vic', email: 'vic@example.com', role: 'viewer', permissions: ['comment'], assignable_roles: ROLES }

function open(userId: number, patch?: () => Response) {
  sessionStorage.setItem('userId', String(userId))
  const server = { users: [ada, vic] }
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    if (url === '/api/users') return json({ users: server.users })
    if (init.method === 'PATCH') {
      if (patch) return patch()
      const { role } = JSON.parse(init.body as string)
      server.users = [ada, { ...vic, role }]
      return json({ user: server.users[1] })
    }
    return json({ projects: [] })
  })
  vi.stubGlobal('fetch', fetch)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/admin/users']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { fetch, server, client }
}

const choose = (role: string) => fireEvent.change(screen.getByLabelText('Role of Vic'), { target: { value: role } })

test('an admin changes a role, and the "Viewing as" list follows', async () => {
  const { fetch } = open(1)
  await screen.findByLabelText('Role of Vic')
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()

  choose('member')
  fireEvent.click(screen.getByRole('button', { name: 'Update' }))

  expect(await screen.findByText('Vic is now Member.')).toBeDefined()
  expect(screen.getByRole('option', { name: 'Vic (member)' })).toBeDefined()
  const [url, init] = fetch.mock.calls.find(([, init]) => init.method === 'PATCH')!
  expect([url, init.body]).toEqual(['/api/users/2', '{"role":"member"}'])
})

test('only the roles the API allows are offered', async () => {
  open(1)

  const select = await screen.findByLabelText('Role of Vic')
  expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Viewer', 'Member', 'Admin'])
  // The only admin has nothing to choose.
  expect(screen.queryByLabelText('Role of Ada')).toBeNull()
  expect(screen.getByText(/The only admin/)).toBeDefined()
})

test('a choice that stops being allowed cannot be sent', async () => {
  const { server, client } = open(1)
  await screen.findByLabelText('Role of Vic')
  choose('member')

  server.users = [ada, { ...vic, role: 'admin', assignable_roles: ['admin'] }]
  await client.invalidateQueries()

  expect(await screen.findByRole('option', { name: 'Vic (admin)' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Update' })).toBeNull()
})

test('a refusal from the API is shown', async () => {
  open(1, () => json({ error: { message: 'Validation failed', details: { role: ["can't change: this is the only admin"] } } }, 422))
  await screen.findByLabelText('Role of Vic')

  choose('member')
  fireEvent.click(screen.getByRole('button', { name: 'Update' }))

  expect(await screen.findByText("Role can't change: this is the only admin")).toBeDefined()
  expect(screen.getByLabelText<HTMLSelectElement>('Role of Vic').value).toBe('viewer')
})

test('anyone else gets no user table, and a blocked link that says why', async () => {
  open(2)

  expect(await screen.findByText('Only admins can manage users.')).toBeDefined()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
  const blocked = screen.getByRole('button', { name: 'Users' })
  expect(blocked.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(blocked)
  expect(within(blocked.parentElement!).getByRole('status').textContent).toBe('Only admins can manage users.')
})

test('a failed reload of the users is reported once', async () => {
  const { fetch, client } = open(1)
  await screen.findByLabelText('Role of Vic')

  fetch.mockImplementation(async () => json({ error: { code: 'internal_error', message: 'Something went wrong', details: {} } }, 500))
  await client.invalidateQueries({ queryKey: ['users'] })

  expect(await screen.findAllByRole('button', { name: 'Try again' })).toHaveLength(1)
})

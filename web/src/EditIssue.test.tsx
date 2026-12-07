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

// A tiny server holding one issue, with the same version rule as the API.
function stubApi() {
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
  const patches: object[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (init.method !== 'PATCH') return json({ issue })

      const { lock_version, ...changes } = JSON.parse(init.body as string)
      patches.push({ lock_version, ...changes })
      if (lock_version !== issue.lock_version) {
        return json({ error: { message: 'Someone else changed this' } }, 409)
      }
      Object.assign(issue, changes, { lock_version: lock_version + 1 })
      return json({ issue })
    }),
  )
  const someoneElseSaves = (changes: object) =>
    Object.assign(issue, changes, { lock_version: issue.lock_version + 1 })
  return { patches, someoneElseSaves }
}

async function startEditing() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/WEB/issues/1']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  return client
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

test('a conflict keeps the draft, shows the newer values and can be overridden', async () => {
  const { patches, someoneElseSaves } = stubApi()
  const client = await startEditing()
  type('Title', 'My title')

  // The page refetches (as on tab focus) after another person saves.
  someoneElseSaves({ status: 'done' })
  await client.invalidateQueries()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Someone else changed this')).toBeDefined()
  expect(screen.getByDisplayValue('My title')).toBeDefined()
  expect(screen.getByRole('region', { name: 'Current values' }).textContent).toContain('Done')
  // A field left alone now shows the other person's value.
  expect(screen.getByLabelText<HTMLSelectElement>('Status').value).toBe('done')
  // The refetch did not move the form on to the newer version.
  expect(patches).toEqual([{ lock_version: 0, title: 'My title' }])

  fireEvent.click(screen.getByRole('button', { name: 'Save mine anyway' }))

  expect(await screen.findByRole('heading', { name: 'My title' })).toBeDefined()
  // Only the edited field was sent, so the other person's status survives.
  expect(patches[1]).toEqual({ lock_version: 1, title: 'My title' })
  expect(screen.getByLabelText<HTMLSelectElement>('Status').value).toBe('done')
})

test('discarding after a conflict shows what the other person saved', async () => {
  const { patches, someoneElseSaves } = stubApi()
  await startEditing()
  type('Title', 'My title')
  someoneElseSaves({ title: 'Their title' })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  fireEvent.click(await screen.findByRole('button', { name: 'Discard mine' }))

  expect(await screen.findByRole('heading', { name: 'Their title' })).toBeDefined()
  expect(patches).toHaveLength(1)
})

import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { json, link, renderAt } from '@test/support/app'
import { open } from '@test/support/listApi'

const current = (name: string) => link(name).getAttribute('aria-current')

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

  fireEvent.click(screen.getByRole('link', { name: 'DevTrack' }))
  expect(await screen.findByRole('heading', { name: 'Projects', level: 1 })).toBeDefined()
  finish()
  await new Promise((resolve) => setTimeout(resolve, 20))

  expect(screen.getByRole('heading', { name: 'Projects', level: 1 })).toBeDefined()
  expect(requests).toHaveLength(1)
})

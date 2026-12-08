import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { heading, json, link, renderAt } from '@test/support/app'
import { open } from '@test/support/listApi'
import { held, open as openTracker } from '@test/support/trackerApi'

const current = (name: string) => link(name).getAttribute('aria-current')

test('the URL chooses the status and page', async () => {
  const requests = open('/projects/WEB?status=open&page=2')

  expect(await screen.findByText('Page 2 of 2 · 30 issues')).toBeDefined()
  expect(requests).toEqual(['/api/projects/WEB/issues?status=open&page=2'])
  expect(current('Open')).toBe('page')
  expect(current('All')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Next' })).toBeNull()
})

test('the issues are asked for without waiting for the project', async () => {
  const requests: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requests.push(url)
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: [] }] })
      if (url === '/api/projects') return json({ projects: [] })
      // Neither answers: both must already have been sent.
      return new Promise<Response>(() => {})
    }),
  )
  renderAt('/projects/WEB')

  await waitFor(() => expect(requests).toContain('/api/projects/WEB/issues'))
  expect(requests).toContain('/api/projects/WEB')
})

test('paging keeps the status, and changing status starts at page 1', async () => {
  const requests = open('/projects/WEB?status=open')

  fireEvent.click(await screen.findByRole('link', { name: 'Next' }))
  expect(await screen.findByText('On page 2')).toBeDefined()
  fireEvent.click(link('Resolved'))

  expect(await screen.findByText('No issues with status “Resolved”.')).toBeDefined()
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

test('the old rows stay while the next page loads', async () => {
  const { server } = openTracker('/projects/WEB')
  await screen.findByText('On page 1')
  const release = held(server)

  fireEvent.click(link('Next'))

  await waitFor(() => expect(screen.getByRole('list', { name: 'Recent issues' }).getAttribute('aria-busy')).toBe('true'))
  expect(screen.getByText('On page 1')).toBeDefined()
  expect(screen.getByText('Loading…')).toBeDefined()
  release()
  expect(await screen.findByText('On page 2')).toBeDefined()
})

test('an old row opened while paging leads back to its own page', async () => {
  const { server } = openTracker('/projects/WEB')
  await screen.findByText('On page 1')
  held(server)
  fireEvent.click(link('Next'))
  await waitFor(() => expect(screen.getByRole('list', { name: 'Recent issues' }).getAttribute('aria-busy')).toBe('true'))

  fireEvent.click(link('On page 1'))
  await heading('Bug')

  expect(link('WEB').getAttribute('href')).toBe('/projects/WEB')
})

test('the summary shows the project\'s counts and keeps them while another tab loads', async () => {
  open('/projects/WEB')
  const summary = () => screen.getByLabelText('Issues by status').textContent
  await screen.findByText('On page 1')
  expect(summary()?.replaceAll(' ', '')).toBe('Open30Inprogress5Resolved0')

  fireEvent.click(link('Resolved'))

  // Before the new tab has answered.
  expect(summary()?.replaceAll(' ', '')).toBe('Open30Inprogress5Resolved0')
})

test('a count card filters the list, like its tab', async () => {
  const requests = open('/projects/WEB')
  await screen.findByText('On page 1')

  fireEvent.click(screen.getByRole('link', { name: /^Resolved ?0$/ }))

  expect(await screen.findByText('No issues with status “Resolved”.')).toBeDefined()
  expect(requests.at(-1)).toBe('/api/projects/WEB/issues?status=done')
  expect(current('Resolved')).toBe('page')
  expect(screen.getByRole('link', { name: /^Resolved ?0$/ }).getAttribute('aria-current')).toBe('true')
})

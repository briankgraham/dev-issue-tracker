import { fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { json, renderAt } from './app'

const mia = { id: 7, name: 'Mia', role: 'admin', permissions: ['comment', 'write_issues', 'manage_projects'] }

// One project with 30 issues, of which the first on each page is returned.
// `hold` delays writes and later pages, `holdIssue` reading the issue; `down` makes reads of records fail.
export function open(path: string) {
  const issue = { id: 1, number: 1, title: 'Bug', description: '', status: 'open', priority: 'low', assignee: null, lock_version: 0 }
  const server = { down: false, hold: undefined as Promise<void> | undefined, holdIssue: undefined as Promise<void> | undefined, sent: [] as object[] }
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
        if (changes.title === '') return json({ error: { message: 'Validation failed', details: { title: ["can't be blank"] } } }, 422)
        Object.assign(issue, changes, { lock_version: lock_version + 1 })
        return json({ issue })
      }
      if (url === '/api/projects') return json({ projects: [{ id: 1, key: 'WEB', name: 'Website', counts: { open: 4, in_progress: 1, done: 0, canceled: 2 } }] })
      if (server.down) return json({ error: { message: 'Something went wrong' } }, 500)
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.includes('/issues/')) {
        await server.holdIssue
        return json({ issue: { ...issue } })
      }
      const page = Number(new URL(url, 'http://test').searchParams.get('page') ?? 1)
      if (page > 1) await server.hold
      return json({ issues: [{ ...issue, id: page, title: `On page ${page}` }], page, per_page: 25, total: 30 })
    }),
  )
  renderAt(path)
  const someoneElseSaves = (changes: object = {}) =>
    Object.assign(issue, changes, { lock_version: issue.lock_version + 1 })
  return { server, someoneElseSaves }
}

export const held = (server: { hold?: Promise<void> }) => {
  let release = () => {}
  server.hold = new Promise<void>((resolve) => (release = resolve))
  return () => release()
}

export async function editing() {
  const api = open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  return api
}
export const explanation = () => screen.findByRole('region', { name: 'Current values' })

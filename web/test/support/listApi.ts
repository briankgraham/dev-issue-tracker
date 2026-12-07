import { vi } from 'vitest'
import { json, renderAt } from './app'

// A project of 30 open issues and nothing else. `saved` holds back the answer to a create.
export function open(path: string, saved: Promise<void> = Promise.resolve()) {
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
      return json({ issues: total && page <= 2 ? [issue] : [], page, per_page: 25, total, counts: { open: 30, in_progress: 5, done: 0, canceled: 0 } })
    }),
  )
  renderAt(path)
  return requests
}

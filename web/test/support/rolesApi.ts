import { fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { json, renderAt } from './app'

export const users = [
  { id: 1, name: 'Ada', role: 'admin', permissions: ['comment', 'write_issues', 'manage_projects'] },
  { id: 2, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] },
  { id: 3, name: 'Vic', role: 'viewer', permissions: ['comment'] },
]
const issue = { id: 1, number: 1, title: 'Bug', description: '', status: 'open', priority: 'medium', assignee: null, lock_version: 0 }

export function open(path: string, userId: number) {
  sessionStorage.setItem('userId', String(userId))
  const server = { users }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: server.users })
      if (init.method === 'PATCH') return json({ error: { message: "You don't have permission to do that" } }, 403)
      if (url === '/api/projects') return json({ projects: [] })
      if (url === '/api/projects/WEB') return json({ project: { id: 1, key: 'WEB', name: 'Website' } })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (url.endsWith('/issues')) return json({ issues: [], page: 1, per_page: 25, total: 0 })
      return json({ issue })
    }),
  )
  const client = renderAt(path)
  return { client, server }
}

export const switchTo = (id: number) => fireEvent.change(screen.getByLabelText('Viewing as'), { target: { value: String(id) } })

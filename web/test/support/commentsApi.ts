import { fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { json, renderAt } from './app'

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
export const comment = (id: number, body: string) => ({
  id,
  body,
  user: { id: 7, name: 'Mia' },
  created_at: '2026-12-07T10:00:00Z',
})

export function stubApi({ holdFirstLoad = false, permissions = ['comment', 'write_issues'] } = {}) {
  const comments: ReturnType<typeof comment>[] = []
  const server = { failPosts: false, deleteStatus: 204, deleted: [] as string[], releaseFirstLoad: () => {} }
  let loads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (init.method === 'DELETE') {
        server.deleted.push(url)
        if (server.deleteStatus === 500) return json({ error: { message: 'Something went wrong' } }, 500)
        const at = comments.findIndex((c) => url.endsWith(`/comments/${c.id}`))
        comments.splice(at, 1)
        if (server.deleteStatus === 404) return json({ error: { message: 'Not found' } }, 404)
        return new Response(null, { status: 204 })
      }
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

export const openIssue = () => renderAt('/projects/WEB/issues/1')
export const box = () => screen.findByLabelText<HTMLTextAreaElement>('Add a comment')
export const write = async (value: string) => fireEvent.change(await box(), { target: { value } })
export const send = () => fireEvent.click(screen.getByRole('button', { name: 'Comment' }))
export const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

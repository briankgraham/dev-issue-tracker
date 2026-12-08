import { fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { json, renderAt } from './app'

const mia = { id: 7, name: 'Mia', role: 'viewer', permissions: ['comment'] }
const project = { id: 2, key: 'API', name: 'Backend' }
const result = (number: number) => ({ id: number, number, title: `Login bug ${number}`, status: 'open', priority: 'low', project })

// Ten matches for anything, except "none". A search for "slow" is never answered.
export function open(path: string) {
  const searches: { url: string; signal: AbortSignal }[] = []
  const server = { down: false }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [mia] })
      if (url === '/api/projects') return json({ projects: [{ ...project, counts: { open: 0, in_progress: 0, done: 0, canceled: 0 } }] })
      if (url.startsWith('/api/issues?')) {
        searches.push({ url, signal: init.signal! })
        if (server.down) return json({ error: { message: 'Something went wrong' } }, 500)
        const query = new URL(url, 'http://test').searchParams
        if (query.get('q') === 'slow') return new Promise<Response>(() => {})
        const total = query.get('q') === 'none' ? 0 : 10
        const issues = Array.from({ length: total }, (_, index) => result(index + 1))
        return json({ issues, page: Number(query.get('page') ?? 1), per_page: 25, total })
      }
      if (url.endsWith('/comments')) return json({ comments: [] })
      return json({ issue: { ...result(1), description: '', assignee: null, lock_version: 0 } })
    }),
  )
  renderAt(path)
  return { searches, server }
}

export const box = () => screen.findByRole('combobox', { name: 'Search issues' }) as Promise<HTMLInputElement>

export async function search(text: string) {
  const input = await box()
  input.focus()
  fireEvent.change(input, { target: { value: text } })
  return input
}
export const press = (input: HTMLElement, key: string) => fireEvent.keyDown(input, { key })

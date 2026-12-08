import { Mantine } from '@test/support/mantine'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, test, vi } from 'vitest'
import History from '@/pages/IssuePage/History/History'
import { json } from '@test/support/app'

const event = (id: number, action: string, details: object = {}, user: object | null = { id: 1, name: 'Ada' }) => ({
  id,
  action,
  details,
  user,
  created_at: '2026-12-07T10:00:00Z',
})

test('says who did what, with labels rather than stored values', async () => {
  const events = [
    event(1, 'created', {}, null),
    event(2, 'updated', {
      status: { from: 'open', to: 'done' },
      assignee: { from: null, to: 'Max' },
      description: {},
    }),
    event(3, 'comment_deleted', { author: 'Vic' }),
  ]
  vi.stubGlobal('fetch', vi.fn(async () => json({ events })))
  render(
    <QueryClientProvider client={new QueryClient()}>
      <History projectKey="WEB" number="1" />
    </QueryClientProvider>,
    { wrapper: Mantine },
  )

  const lines = (await screen.findAllByRole('listitem')).map((line) => line.querySelector('span')?.textContent)

  // Hours and minutes only.
  expect(document.querySelector('time')?.textContent).not.toMatch(/\d:\d\d:\d\d/)
  expect(lines).toEqual([
    'Who not recorded created the issue',
    'Ada status: Open → Resolved, assignee: none → Max, description edited',
    'Ada deleted a comment by Vic',
  ])
})

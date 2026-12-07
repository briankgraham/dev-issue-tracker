import { fireEvent, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { open, switchTo } from '../support/rolesApi'

test.each([
  { page: '/', userId: 2, button: 'Create project', note: 'Only admins can create projects.' },
  { page: '/projects/WEB', userId: 3, button: 'New issue', note: "Viewers can't create issues." },
  { page: '/projects/WEB/issues/1', userId: 3, button: 'Edit', note: "Viewers can't edit issues." },
])('$page blocks "$button" and says why when pressed', async ({ page, userId, button, note }) => {
  open(page, userId)
  const blocked = await screen.findByRole('button', { name: button })

  expect(blocked.getAttribute('aria-disabled')).toBe('true')
  expect(screen.queryByText(note)).toBeNull()
  fireEvent.click(blocked)
  expect(within(blocked.parentElement!).getByRole('status').textContent).toBe(note)
  // Pressing it did nothing else: no form opened.
  expect(screen.queryByLabelText('Title')).toBeNull()

  switchTo(1)
  expect((await screen.findByRole('button', { name: button })).getAttribute('aria-disabled')).toBeNull()
  expect(screen.queryByText(note)).toBeNull()
})

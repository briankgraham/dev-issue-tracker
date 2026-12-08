import { fireEvent, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { button } from '@test/support/app'
import { open } from '@test/support/trackerApi'

// As when the file is gone after a deploy.
vi.mock('@/pages/ProjectsPage/NewProject/NewProjectDialog/NewProjectDialog', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

test('if the dialog cannot be loaded the page says so and stays', async () => {
  // React reports what a boundary caught; that is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  open('/')
  await screen.findByRole('link', { name: /WEB/ })

  fireEvent.click(button('New project'))

  expect((await screen.findByRole('alert')).textContent).toContain("Couldn't open the form")
  expect(screen.getByRole('link', { name: /WEB/ })).toBeDefined()
})

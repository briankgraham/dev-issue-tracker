import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { heading, link } from '../support/app'
import { open } from '../support/trackerApi'

test('focus and the tab title follow you to a new page, but not on first load or a filter', async () => {
  open('/projects/WEB')
  const first = await heading('Website')
  expect(document.title).toBe('Website · Issue Tracker')
  expect(document.activeElement).toBe(document.body)

  fireEvent.click(link('Open'))
  await screen.findByText('On page 1')
  expect(document.activeElement).toBe(document.body)
  expect(first.isConnected).toBe(true)

  fireEvent.click(link('On page 1'))
  const issueHeading = await heading('Bug')
  await waitFor(() => expect(document.activeElement).toBe(issueHeading))
  expect(document.title).toBe('WEB-1 Bug · Issue Tracker')

  // Switching user rebuilds the page; focus must stay with the dropdown.
  const viewer = screen.getByLabelText('Viewing as')
  viewer.focus()
  fireEvent.change(viewer, { target: { value: '8' } })
  await heading('Bug')
  expect(document.activeElement).toBe(viewer)
})

test('going back before a page has loaded still focuses the heading', async () => {
  const { server } = open('/projects/WEB')
  await screen.findByText('On page 1')
  server.holdIssue = new Promise<void>(() => {})
  fireEvent.click(link('On page 1'))
  await screen.findByText('Loading…')

  fireEvent.click(screen.getAllByRole('link', { name: /Website/ })[0])

  const back = await heading('Website')
  await waitFor(() => expect(document.activeElement).toBe(back))
})

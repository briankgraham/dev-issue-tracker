import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { button, heading, link, type } from '@test/support/app'
import { held, open } from '@test/support/trackerApi'

test('the breadcrumb returns to the tab and page you came from', async () => {
  open('/projects/WEB?status=open&page=2')
  fireEvent.click(await screen.findByRole('link', { name: 'On page 2' }))
  await heading('Bug')

  expect(link('WEB').getAttribute('href')).toBe('/projects/WEB?status=open&page=2')
})

test('focus goes into a form and back to the button that opened it', async () => {
  open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))

  fireEvent.click(button('Cancel'))

  expect(document.activeElement).toBe(button('Edit'))
})

test('Edit waits for a status save, so it cannot conflict with it', async () => {
  const { server } = open('/projects/WEB/issues/1')
  await screen.findByLabelText('Status')
  const release = held(server)
  type('Status', 'done')
  fireEvent.click(button('Update'))
  await waitFor(() => expect(button('Edit').getAttribute('aria-disabled')).toBe('true'))

  fireEvent.click(button('Edit'))
  expect(screen.queryByLabelText('Title')).toBeNull()

  release()
  await screen.findByText('Status changed to Resolved.')
  await waitFor(() => expect(button('Edit').getAttribute('aria-disabled')).toBeNull())
})

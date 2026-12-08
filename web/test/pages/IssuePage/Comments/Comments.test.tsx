import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { box, comment, openIssue, send, stubApi, write } from '@test/support/commentsApi'
import { open } from '@test/support/rolesApi'

test('a draft survives editing the issue and new comments arriving', async () => {
  const { comments } = stubApi()
  const client = openIssue()
  await write('Half a thought')

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  comments.push(comment(1, 'From someone else'))
  await client.invalidateQueries()

  expect(await screen.findByText('From someone else')).toBeDefined()
  expect((await box()).value).toBe('Half a thought')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect((await box()).value).toBe('Half a thought')
})

test('a failed post keeps the text; a successful one shows it and clears the box', async () => {
  const { server } = stubApi()
  openIssue()
  await write('It fails on Safari')

  server.failPosts = true
  send()
  expect(await screen.findByText('Something went wrong')).toBeDefined()
  expect((await box()).value).toBe('It fails on Safari')

  server.failPosts = false
  send()
  await waitFor(async () => expect((await box()).value).toBe(''))
  expect(screen.getByRole('listitem').textContent).toContain('It fails on Safari')
  expect(screen.queryByText('Something went wrong')).toBeNull()
})

test('posting before the comments have loaded still shows the new one', async () => {
  const { server } = stubApi({ holdFirstLoad: true })
  openIssue()
  await write('Quick reply')

  send()

  expect(await screen.findByRole('listitem')).toBeDefined()
  server.releaseFirstLoad()
  await waitFor(async () => expect((await box()).value).toBe(''))
  expect(screen.getByRole('listitem').textContent).toContain('Quick reply')
})

test('a viewer can still comment', async () => {
  open('/projects/WEB/issues/1', 3)

  expect(await screen.findByRole('button', { name: 'Comment' })).toBeDefined()
})

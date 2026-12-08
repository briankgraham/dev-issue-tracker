import { fireEvent, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { comment, openIssue, press, stubApi } from '@test/support/commentsApi'

const admin = ['comment', 'delete_comments', 'write_issues']

test('an admin deletes a comment after confirming; cancelling keeps it', async () => {
  const { server, comments } = stubApi({ permissions: admin })
  comments.push(comment(1, 'Remove me'), comment(2, 'Keep me'))
  openIssue()
  await screen.findByText('Remove me')
  const first = () => screen.getAllByRole('button', { name: /^Delete comment by Mia/ })[0]

  fireEvent.click(first())
  expect(document.activeElement?.textContent).toBe('Cancel')
  press('Cancel')
  expect(server.deleted).toEqual([])
  expect(document.activeElement).toBe(first())

  fireEvent.click(first())
  screen.getByRole('button', { name: 'Delete comment' }).focus()
  press('Delete comment')

  expect(await screen.findByText('Comment deleted.')).toBeDefined()
  expect(screen.queryByText('Remove me')).toBeNull()
  expect(screen.getByText('Keep me')).toBeDefined()
  expect(server.deleted).toEqual(['/api/projects/WEB/issues/1/comments/1'])
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Comments' }))
})

test('a failed delete keeps the comment; one already deleted just disappears', async () => {
  const { server, comments } = stubApi({ permissions: admin })
  comments.push(comment(1, 'Remove me'))
  openIssue()
  await screen.findByText('Remove me')
  press(/^Delete comment by Mia/)

  server.deleteStatus = 500
  press('Delete comment')
  expect(await screen.findByText('Something went wrong')).toBeDefined()
  expect(screen.getByText('Remove me')).toBeDefined()

  server.deleteStatus = 404
  press('Delete comment')
  expect(await screen.findByText('Comment deleted.')).toBeDefined()
  expect(screen.queryByText('Remove me')).toBeNull()
})

test('someone who is not an admin is told why they cannot delete', async () => {
  const { server, comments } = stubApi()
  comments.push(comment(1, 'Stays'))
  openIssue()
  await screen.findByText('Stays')

  press(/^Delete comment by Mia/)

  expect(screen.getByText('Only admins can delete comments.')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Delete comment' })).toBeNull()
  expect(server.deleted).toEqual([])
})

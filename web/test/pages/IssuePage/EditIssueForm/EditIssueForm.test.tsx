import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { button, heading, json, renderAt, type } from '@test/support/app'
import { open as openAs, users } from '@test/support/rolesApi'
import { editing, explanation, held, open } from '@test/support/trackerApi'

// A tiny server holding one issue, with the same version rule as the API.
function stubApi() {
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
  const patches: object[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/users') return json({ users: [{ id: 7, name: 'Mia', role: 'member', permissions: ['comment', 'write_issues'] }] })
      if (url === '/api/projects') return json({ projects: [] })
      if (url.endsWith('/comments')) return json({ comments: [] })
      if (init.method !== 'PATCH') return json({ issue })

      const { lock_version, ...changes } = JSON.parse(init.body as string)
      patches.push({ lock_version, ...changes })
      if (lock_version !== issue.lock_version) {
        return json({ error: { message: 'Someone else changed this' } }, 409)
      }
      Object.assign(issue, changes, { lock_version: lock_version + 1 })
      return json({ issue })
    }),
  )
  const someoneElseSaves = (changes: object) =>
    Object.assign(issue, changes, { lock_version: issue.lock_version + 1 })
  return { patches, someoneElseSaves }
}

async function startEditing() {
  const client = renderAt('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  return client
}

test('a conflict keeps the draft, shows the newer values and can be overridden', async () => {
  const { patches, someoneElseSaves } = stubApi()
  const client = await startEditing()
  type('Title', 'My title')

  // The page refetches (as on tab focus) after another person saves.
  someoneElseSaves({ status: 'done' })
  await client.invalidateQueries()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Someone else changed this')).toBeDefined()
  expect(screen.getByDisplayValue('My title')).toBeDefined()
  expect(screen.getByRole('region', { name: 'Current values' }).textContent).toContain('Resolved')
  // A field left alone now shows the other person's value.
  expect(screen.getByLabelText<HTMLSelectElement>('Status').value).toBe('done')
  // The refetch did not move the form on to the newer version.
  expect(patches).toEqual([{ lock_version: 0, title: 'My title' }])

  fireEvent.click(screen.getByRole('button', { name: 'Save mine anyway' }))

  expect(await screen.findByRole('heading', { name: 'My title' })).toBeDefined()
  // Only the edited field was sent, so the other person's status survives.
  expect(patches[1]).toEqual({ lock_version: 1, title: 'My title' })
  expect(screen.getByLabelText<HTMLSelectElement>('Status').value).toBe('done')
})

test('discarding after a conflict shows what the other person saved', async () => {
  const { patches, someoneElseSaves } = stubApi()
  await startEditing()
  type('Title', 'My title')
  someoneElseSaves({ title: 'Their title' })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  fireEvent.click(await screen.findByRole('button', { name: 'Discard mine' }))

  expect(await screen.findByRole('heading', { name: 'Their title' })).toBeDefined()
  expect(patches).toHaveLength(1)
})

test('a saved edit shows even if reloading it fails', async () => {
  const { server } = open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  type('Title', 'New title')
  server.down = true

  fireEvent.click(button('Save'))

  expect(await heading('New title')).toBeDefined()
  expect(screen.getByText('Changes saved.')).toBeDefined()
})

test('while saving, fields are read-only and a second press sends nothing', async () => {
  const { server } = open('/projects/WEB/issues/1')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  type('Title', 'New title')
  const release = held(server)

  fireEvent.click(button('Save'))
  await waitFor(() => expect(button('Save').getAttribute('aria-disabled')).toBe('true'))
  fireEvent.click(button('Save'))

  expect(screen.getByLabelText<HTMLInputElement>('Title').readOnly).toBe(true)
  expect(server.sent).toHaveLength(1)
  release()
  expect(await heading('New title')).toBeDefined()
})

test('a field changed and put back is not saved over someone else', async () => {
  const { server, someoneElseSaves } = await editing()
  type('Status', 'done')
  type('Status', 'open')
  type('Description', 'Mine')
  someoneElseSaves({ status: 'in_progress' })
  fireEvent.click(button('Save'))
  await explanation()

  fireEvent.click(button('Save mine anyway'))

  await screen.findByText('Changes saved.')
  expect(server.sent.at(-1)).toEqual({ description: 'Mine', lock_version: 1 })
})

test('every conflict moves focus to the explanation', async () => {
  const { someoneElseSaves } = await editing()
  type('Title', 'Mine')
  someoneElseSaves()
  fireEvent.click(button('Save'))
  const first = await explanation()
  await waitFor(() => expect(document.activeElement).toBe(first))

  someoneElseSaves()
  button('Save mine anyway').focus()
  fireEvent.click(button('Save mine anyway'))

  await waitFor(() => expect(document.activeElement).toBe(first))
})

test('a validation error after a conflict does not lead to another conflict', async () => {
  const { someoneElseSaves } = await editing()
  type('Title', '')
  someoneElseSaves()
  fireEvent.click(button('Save'))
  await explanation()
  fireEvent.click(button('Save mine anyway'))
  await screen.findByText("Title can't be blank")

  type('Title', 'Fixed')
  fireEvent.click(button('Save mine anyway'))

  expect(await heading('Fixed')).toBeDefined()
})

test('losing the role mid-edit keeps the draft and shows the refusal', async () => {
  const { client, server } = openAs('/projects/WEB/issues/1', 2)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My title' } })

  server.users = users.map((user) => (user.id === 2 ? { ...user, role: 'viewer', permissions: ['comment'] } : user))
  await client.invalidateQueries()
  expect(await screen.findByRole('option', { name: 'Mia (viewer)' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText("You don't have permission to do that")).toBeDefined()
  expect(screen.getByDisplayValue('My title')).toBeDefined()
})

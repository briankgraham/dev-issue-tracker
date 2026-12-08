import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { DEBOUNCE_MS } from '@/App/SearchBox/SearchBox'
import { heading } from '@test/support/app'
import { open, press, search } from '@test/support/searchApi'

const pause = () => new Promise((resolve) => setTimeout(resolve, DEBOUNCE_MS + 50))
// Only the suggestions: the "Viewing as" list has options too.
const options = () => {
  const list = screen.queryByRole('listbox', { name: 'Search issues' })
  return list ? within(list).queryAllByRole('option') : []
}
const urls = (searches: { url: string }[]) => searches.map((sent) => sent.url)

test('asks once for a typed word, not once a letter, and nothing for spaces', async () => {
  const { searches } = open('/')
  await search('   ')
  await pause()
  expect(searches).toEqual([])

  await search('log')
  await search('logi')
  await search('login')

  // Eight issues and the way to the rest.
  await waitFor(() => expect(options()).toHaveLength(9))
  expect(options()[0].textContent).toContain('API-1Login bug 1Open')
  expect(screen.getByText('10 results')).toBeDefined()
  expect(urls(searches)).toEqual(['/api/issues?q=login'])
})

test('searches for a single character', async () => {
  const { searches } = open('/')
  await search('b')

  await waitFor(() => expect(options()).toHaveLength(9))
  expect(urls(searches)).toEqual(['/api/issues?q=b'])
})

test('cancels a search that the typing has overtaken', async () => {
  const { searches } = open('/')
  await search('slow')
  await waitFor(() => expect(searches).toHaveLength(1))
  expect(screen.getByText('Searching…')).toBeDefined()

  await search('login')

  await waitFor(() => expect(options()).toHaveLength(9))
  expect(searches[0].signal.aborted).toBe(true)
})

test('arrows and Enter open an issue, and the box empties', async () => {
  open('/')
  const input = await search('login')
  await waitFor(() => expect(options()).toHaveLength(9))

  press(input, 'ArrowDown')
  press(input, 'Enter')

  await heading('Login bug 1')
  expect(input.value).toBe('')
  expect(input.getAttribute('aria-expanded')).toBe('false')
})

test('Enter with nothing highlighted shows every result', async () => {
  const { searches } = open('/')
  const input = await search('login')
  await waitFor(() => expect(options()).toHaveLength(9))

  // jsdom does not submit a form on Enter. A browser does, unless the key press was
  // cancelled, so check that first.
  expect(press(input, 'Enter')).toBe(true)
  fireEvent.submit(input.form!)

  await heading('Search results')
  expect(screen.getByRole('list', { name: 'Matches' }).children).toHaveLength(10)
  expect(input.value).toBe('login')
  expect(options()).toHaveLength(0)
  // The page shows the cached answer at once and checks it again, with the same request.
  expect(new Set(urls(searches))).toEqual(new Set(['/api/issues?q=login']))
})

test('Enter on a highlighted suggestion does not also submit the search', async () => {
  open('/')
  const input = await search('login')
  await waitFor(() => expect(options()).toHaveLength(9))
  press(input, 'ArrowDown')

  expect(press(input, 'Enter')).toBe(false)
})

test('Escape closes the list, and a second one empties the box', async () => {
  open('/')
  const input = await search('login')
  await waitFor(() => expect(options()).toHaveLength(9))

  press(input, 'Escape')
  await pause()
  expect([input.getAttribute('aria-expanded'), input.value]).toEqual(['false', 'login'])

  press(input, 'Escape')
  expect(input.value).toBe('')
})

test('leaving the box does not open the highlighted issue', async () => {
  open('/')
  const input = await search('login')
  await waitFor(() => expect(options()).toHaveLength(9))
  press(input, 'ArrowDown')

  fireEvent.blur(input)

  expect(input.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('heading', { name: 'Login bug 1' })).toBeNull()
  expect(input.value).toBe('login')
})

test('says when nothing matches, and when search fails', async () => {
  const { server } = open('/')
  await search('none')
  expect(await screen.findByText('No issues match.')).toBeDefined()

  server.down = true
  await search('login')
  expect(await screen.findByText("Couldn't search. Press Enter to try again.")).toBeDefined()
})

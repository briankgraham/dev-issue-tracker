import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { heading, link } from '@test/support/app'
import { box, open } from '@test/support/searchApi'

test('the URL chooses the search and page', async () => {
  const { searches } = open('/search?q=login&page=2')

  await heading('Search results')
  expect((await box()).value).toBe('login')
  expect(await screen.findByText('Page 2 of 1 · 10 issues')).toBeDefined()
  expect(searches.map((sent) => sent.url)).toEqual(['/api/issues?q=login&page=2'])
  expect(link('Login bug 1').getAttribute('href')).toBe('/projects/API/issues/1')
  expect(link('Previous').getAttribute('href')).toBe('/search?q=login')
})

test('without a search nothing is asked', async () => {
  const { searches } = open('/search')

  expect(await screen.findByText('Type a title or an issue key in the search box.')).toBeDefined()
  expect(searches).toEqual([])
})

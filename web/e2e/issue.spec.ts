import { expect, test } from '@playwright/test'

// One path through every layer: the built app, the API and Postgres. It catches
// what the component tests cannot, such as the two sides disagreeing about a field.
test('create an issue, comment on it, change its status, and reload', async ({ page }) => {
  const title = `Browser test ${Date.now()}`

  await page.goto('/projects/WEB')
  await page.getByRole('button', { name: 'New issue' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByRole('button', { name: 'Create issue' }).click()
  await page.getByRole('link', { name: title, exact: true }).click()

  await page.getByLabel('Add a comment').fill('Seen it too')
  await page.getByRole('button', { name: 'Comment', exact: true }).click()
  await expect(page.getByText('Comment posted.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Status' }).selectOption('in_progress')
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByRole('button', { name: 'Update' })).toBeHidden()

  // The server must answer this URL with the app, and everything must have been saved.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress')
  await expect(page.getByText('Seen it too')).toBeVisible()
})

test('the app refuses a host name it does not know', async ({ request }) => {
  const response = await request.get('/api/users', { headers: { Host: 'attacker.example' } })

  expect(response.status()).toBe(403)
  expect((await response.json()).error.code).toBe('host_not_allowed')
})

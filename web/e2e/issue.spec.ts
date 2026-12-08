import { expect, test } from '@playwright/test'

// The Content-Security-Policy exists only in the built app, so a library or change that
// breaks it shows up nowhere else. The browser reports each refusal on the console.
let refused: string[] = []
test.beforeEach(({ page }) => {
  refused = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) refused.push(message.text())
  })
})
test.afterEach(() => expect(refused).toEqual([]))

test('the page refuses a script that is not the app\'s own', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'window.injected = true'
    document.body.append(script)
  })

  expect(await page.evaluate(() => 'injected' in window)).toBe(false)
  // This refusal was the point.
  await expect.poll(() => refused.length).toBeGreaterThan(0)
  refused = []
})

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

// Real key presses: a component test cannot show that letters survive typing or that
// Enter submits the form, and both once broke.
test('search for an issue from another page, by keyboard', async ({ page }) => {
  const word = `findme${Date.now()}`

  await page.goto('/projects/WEB')
  await page.getByRole('button', { name: 'New issue' }).click()
  await page.getByLabel('Title').fill(`Search ${word}`)
  await page.getByRole('button', { name: 'Create issue' }).click()
  await expect(page.getByRole('link', { name: `Search ${word}`, exact: true })).toBeVisible()

  await page.goto('/')
  const box = page.getByRole('combobox', { name: 'Search issues' })
  await box.pressSequentially(word, { delay: 30 })
  await expect(box).toHaveValue(word)

  await box.press('Enter')
  await expect(page).toHaveURL(`/search?q=${word}`)
  await expect(page.getByRole('link', { name: `Search ${word}` })).toBeVisible()

  // Typing again brings the suggestions back; pick the first with the arrows.
  // Focus alone leaves the cursor where the page put it, so go to the end first.
  await box.press('End')
  await box.press('Backspace')
  await expect(page.getByRole('option', { name: new RegExp(word) })).toBeVisible()
  await box.press('ArrowDown')
  await box.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: `Search ${word}` })).toBeVisible()
})

// The dialog adds styles as it opens, which the policy could refuse.
test('leave the new project dialog with Escape, then create a project in it', async ({ page }) => {
  await page.goto('/')
  // The first user is who the page starts as.
  await page.getByRole('combobox', { name: 'Viewing as' }).selectOption({ index: 0 })
  const open = page.getByRole('button', { name: 'New project' })
  await open.click()
  await expect(page.getByRole('textbox', { name: 'Key' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(open).toBeFocused()

  await open.click()
  await page.getByRole('textbox', { name: 'Key' }).fill('E2E')
  await page.getByRole('textbox', { name: 'Name' }).fill('Browser test')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('main').getByRole('link', { name: 'E2E Browser test' }).first()).toBeVisible()
})

// Only the build splits the dialog into its own file.
test('the dialog is fetched on the first press, and its absence is reported', async ({ page }) => {
  let asked = 0
  await page.route('**/assets/NewProjectDialog-*.js', (route) => {
    asked += 1
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('combobox', { name: 'Viewing as' }).selectOption({ index: 0 })
  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
  expect(asked).toBe(0)

  await page.getByRole('button', { name: 'New project' }).click()

  await expect(page.getByRole('alert')).toContainText("Couldn't open the form")
  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
  expect(asked).toBe(1)
})

// The file is held back, as on a slow network: nothing may appear or move meanwhile. A component test cannot see this, because jsdom has no layout.
test('while the dialog loads, nothing appears or moves', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/NewProjectDialog-*.js', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/')
  await page.getByRole('combobox', { name: 'Viewing as' }).selectOption({ index: 0 })
  const button = page.getByRole('button', { name: 'New project' })
  const cards = page.getByRole('list', { name: 'All projects' })
  await expect(cards).toBeVisible()
  const before = [await button.boundingBox(), await cards.boundingBox()]

  const text = await page.getByRole('main').innerText()

  const asked = page.waitForRequest('**/assets/NewProjectDialog-*.js')
  await button.click()
  await asked
  // Longer than the 200ms after which a loading indicator would show itself.
  await page.waitForTimeout(500)
  expect(await page.getByRole('main').innerText()).toBe(text)
  expect([await button.boundingBox(), await cards.boundingBox()]).toEqual(before)

  release()
  await expect(page.getByRole('dialog')).toBeVisible()
})

// Only the built image has the server that compresses.
test('the built app gzips its script and the API', async ({ request }) => {
  const html = await (await request.get('/', { headers: { Accept: 'text/html' } })).text()
  const script = html.match(/\/assets\/[^"]+\.js/)![0]
  const user = (await (await request.get('/api/users')).json()).users[0]

  for (const path of [script, '/api/projects/WEB/issues']) {
    const response = await request.get(path, { headers: { 'Accept-Encoding': 'gzip', 'X-User-Id': String(user.id) } })
    expect(response.headers()['content-encoding'], path).toBe('gzip')
  }
})

test('the app refuses a host name it does not know', async ({ request }) => {
  const response = await request.get('/api/users', { headers: { Host: 'attacker.example' } })

  expect(response.status()).toBe(403)
  expect((await response.json()).error.code).toBe('host_not_allowed')
})

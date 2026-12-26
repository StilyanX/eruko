// The app in a browser some years old: Safari before 26, which has no Navigation API, no
// createWritable, no highlights and no checkVisibility. This engine has them taken away before
// the app starts; its rendering is still the engine's own.
import { test, expect } from './test.mjs'
import { UNITS } from '../src/shell/registry.js'

/** The title of a first visit. */
const FIRST = UNITS[0]?.title ?? ''
const GONE = 'delete FileSystemFileHandle.prototype.createWritable\n'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    delete (/** @type {any} */ (window).navigation)
    delete (/** @type {any} */ (Element.prototype).checkVisibility)
    delete (/** @type {any} */ (CSS).highlights)
  })
  await page.route('**/record/worker.js', async route => {
    const res = await route.fetch()
    await route.fulfill({ response: res, body: GONE + (await res.text()) })
  })
})

test('links, Back, Forward and a reload move between pages, to the top or the place left', async ({
  page
}) => {
  /** @type {string[]} */
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: 390, height: 600 })
  await page.goto('')
  expect(await page.evaluate(() => 'navigation' in window)).toBe(false)
  await expect(page.locator('.home-first h1')).toHaveText(FIRST)
  const { title = '', slug = '' } = UNITS[0] ?? {}
  await page.getByRole('link', { name: 'Choose another course' }).click()
  await expect(page.locator('h1')).toHaveText('What do you want to learn?')
  await page.locator(`main a[href$="${slug}"]`).first().click()
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page).toHaveURL(new RegExp(`${slug}$`))
  await expect(page.locator('h1')).toBeFocused()
  await page.getByRole('link', { name: 'All lessons' }).click()
  await expect(page.locator('h1')).toHaveText('All lessons')
  await page.goto('about')
  await expect(page.locator('h1')).toHaveText('About Eruko')
  const left = await page.evaluate(() => {
    scrollTo(0, 200)
    return scrollY
  })
  expect(left).toBeGreaterThan(0)
  await page.waitForTimeout(400)
  // Pressed in place: Playwright's own click would scroll it into view first.
  await page.locator('main a[href$="licences"]').evaluate(a => a instanceof HTMLElement && a.click())
  await expect(page.locator('h1')).toHaveText('Licences')
  await page.goBack()
  await expect(page.locator('h1')).toHaveText('About Eruko')
  // The browser rounds the place it goes back to.
  await expect.poll(() => page.evaluate(top => Math.abs(scrollY - top), left)).toBeLessThanOrEqual(1)
  await page.goForward()
  await expect(page.locator('h1')).toHaveText('Licences')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Licences')
  expect(errors).toEqual([])
})

test('work saved at the first visit is there at the next', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('.home-first h1')).toHaveText(FIRST)
  await page.evaluate(async () => {
    const { persistedStore } = await import(`${location.origin}/eruko/record/store.js`)
    const store = persistedStore('aether-test-first')
    store.set(() => ({ kept: true }))
    store.flush()
  })
  const saved = () =>
    page.evaluate(async () => {
      const db = await import(`${location.origin}/eruko/record/index.js`)
      return [db.storedText('aether-test-first'), db.storedVersion('aether-test-first')]
    })
  await expect.poll(saved).toEqual(['{"kept":true}', 1])
  await page.reload()
  await expect(page.locator('.home-first h1')).toHaveText(FIRST)
  expect(await saved()).toEqual(['{"kept":true}', 1])
})

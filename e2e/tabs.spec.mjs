// Several tabs on one record: every tab opens the record in its own
// connection and saves on its own, no tab's save is lost to another's, and a stuck, hidden, closed
// or frozen tab stops no other tab from saving.
import { test, expect } from './test.mjs'
import { UNITS } from '../src/shell/registry.js'

const KEY = 'aether-test-tabs'

/**
 * A tab whose being hidden the test sets: the browser under test shows every tab as in view.
 * @param {import('@playwright/test').BrowserContext} context
 */
async function openTab(context) {
  const page = await context.newPage()
  await page.addInitScript(() => {
    let hidden = false
    Object.defineProperty(document, 'visibilityState', {
      get: () => (hidden ? 'hidden' : 'visible')
    })
    Object.defineProperty(window, 'hideTab', {
      value: (/** @type {boolean} */ h) => {
        hidden = h
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
  })
  await page.goto('./')
  await expect(page.locator('.home-first h1')).toHaveText(UNITS[0]?.title ?? '')
  return page
}

/** @param {import('@playwright/test').Page} page */
const holds = page =>
  page.evaluate(async () =>
    (await import(`${location.origin}/eruko/record/index.js`)).holdsRecord()
  )

/**
 * Set `name` to true in the test part, in this tab, and write it at once.
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
const change = (page, name) =>
  page.evaluate(async (/** @type {[string, string]} */ [key, name]) => {
    const { persistedStore } = await import(`${location.origin}/eruko/record/store.js`)
    const store = persistedStore(key)
    store.set((/** @type {Record<string, unknown>} */ prev) => ({ ...prev, [name]: true }))
    store.flush()
  }, /** @type {[string, string]} */ ([KEY, name]))

/** @param {import('@playwright/test').Page} page */
const value = page =>
  page.evaluate(
    async key =>
      (await import(`${location.origin}/eruko/record/store.js`)).persistedStore(key).get(),
    KEY
  )

/** @param {import('@playwright/test').Page} page */
const saved = page =>
  page.evaluate(
    async key => (await import(`${location.origin}/eruko/record/index.js`)).storedText(key),
    KEY
  )

test('a second tab opens the app, and both tabs hold the record', async ({ context }) => {
  const a = await openTab(context)
  const b = await openTab(context)
  await expect(b.getByText('not answering')).toHaveCount(0)
  await expect(a.getByText('not answering')).toHaveCount(0)
  await expect.poll(() => holds(a)).toBe(true)
  await expect.poll(() => holds(b)).toBe(true)
})

test('two tabs saving the same part at once keep both changes, in both tabs', async ({
  context
}) => {
  const a = await openTab(context)
  const b = await openTab(context)
  await Promise.all([change(a, 'fromA'), change(b, 'fromB')])
  const both = { fromA: true, fromB: true }
  await expect.poll(() => value(a)).toEqual(both)
  await expect.poll(() => value(b)).toEqual(both)
  await expect.poll(() => saved(b).then(t => JSON.parse(t ?? '{}'))).toEqual(both)
  // and the record holds both after a reload
  await b.reload()
  await expect(b.locator('.home-first h1')).toHaveText(UNITS[0]?.title ?? '')
  expect(await value(b)).toEqual(both)
})

test('three tabs saving many parts at once lose none', async ({ context }) => {
  const first = await openTab(context)
  const tabs = [first, await openTab(context), await openTab(context)]
  await Promise.all(
    tabs.map((tab, t) =>
      Promise.all(Array.from({ length: 10 }, (_, i) => change(tab, `t${t}n${i}`)))
    )
  )
  /** @type {Record<string, boolean>} */
  const all = {}
  for (let t = 0; t < 3; t++) for (let i = 0; i < 10; i++) all[`t${t}n${i}`] = true
  for (const tab of tabs) await expect.poll(() => value(tab), { timeout: 15000 }).toEqual(all)
  await first.reload()
  await expect(first.locator('.home-first h1'))
    .toHaveText(UNITS[0]?.title ?? '', { timeout: 8000 })
    .catch(async e => {
      throw new Error(`${e}\n${await first.locator('body').innerText()}`)
    })
  expect(JSON.parse((await saved(first)) ?? '{}')).toEqual(all)
})

test('a hidden tab and a tab in view both save on their own', async ({ context }) => {
  const a = await openTab(context)
  const b = await openTab(context)
  await a.evaluate(() => /** @type {any} */ (window).hideTab(true))
  await change(a, 'afterA')
  await change(b, 'afterB')
  await expect.poll(() => value(a)).toEqual({ afterA: true, afterB: true })
  await expect.poll(() => holds(a)).toBe(true)
})

test('a tab closed loses no save made in another', async ({ context }) => {
  const a = await openTab(context)
  const b = await openTab(context)
  await change(b, 'sentAsItClosed')
  await a.close()
  await expect.poll(() => saved(b), { timeout: 10000 }).toBe('{"sentAsItClosed":true}')
  await expect(b.getByText('not answering')).toHaveCount(0)
})

test('a stuck tab does not stop another from saving, and catches up once it comes into view', async ({
  context,
  browserName
}) => {
  test.skip(browserName !== 'chromium', 'the tab is stuck through Chromium\'s debugger')
  const a = await openTab(context)
  const b = await openTab(context)
  const cdp = await context.newCDPSession(a)
  await cdp.send('Debugger.enable')
  await cdp.send('Debugger.pause')
  await change(b, 'whileStuck')
  await expect.poll(() => saved(b), { timeout: 10000 }).toBe('{"whileStuck":true}')
  await expect(b.getByText('not answering')).toHaveCount(0)
  await cdp.send('Debugger.resume')
  await a.evaluate(() => /** @type {any} */ (window).hideTab(false))
  await expect.poll(() => saved(a), { timeout: 10000 }).toBe('{"whileStuck":true}')
})

test('a tab about to be frozen closes its connection first, and another keeps saving', async ({
  context
}) => {
  const a = await openTab(context)
  const b = await openTab(context)
  // The browser sends this before it freezes a tab (Page Lifecycle); the test browser cannot freeze
  // on request, so the test sends it.
  await a.evaluate(() => document.dispatchEvent(new Event('freeze')))
  await change(b, 'whileFrozen')
  await expect.poll(() => saved(b)).toBe('{"whileFrozen":true}')
  await expect(b.getByText('not answering')).toHaveCount(0)
})

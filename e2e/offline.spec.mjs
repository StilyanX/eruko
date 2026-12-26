// The app opens with no connection after the first visit: the service
// worker keeps every file of its list, so once it has taken over, the page reloads offline and
// every unit's page draws, a topic with its maths and the record's SQLite included.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import http from 'node:http'
import { test, expect } from './test.mjs'
import { UNITS } from '../src/shell/registry.js'

test.use({ serviceWorkers: 'allow' })

test.beforeAll(() => {
  test.setTimeout(120_000)
  execFileSync('node', ['scripts/packs.mjs'])
})

/**
 * Have the worker keep the next files, as shell/keep-offline.js does, `times` times over or until
 * none is left, with no pause between.
 * @param {import('@playwright/test').Page} page
 * @param {string[]} [packs] those of the courses opened
 * @param {number} [times]
 * @returns {Promise<{ left: number, stopped: boolean, pause: number }>} the last answer
 */
const keepMore = (page, packs = [], times = Infinity) =>
  page.evaluate(async ([keep, n]) => {
    const { active } = await navigator.serviceWorker.ready
    for (let i = 1; ; i++) {
      const answer = await new Promise(done => {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = e => done(e.data)
        active?.postMessage({ keep }, [port2])
      })
      if (!answer.left || answer.stopped || i >= n) return answer
    }
  }, /** @type {const} */ ([packs, times]))

/** The packs of a course in English. @param {(typeof UNITS)[number]} unit */
const packsOf = unit => [...new Set(unit.pages.map(p => p.file.split('/')[0] ?? ''))]

/** How many files are kept whose address holds `part`. @param {import('@playwright/test').Page} page @param {string} part */
const keptOf = (page, part) =>
  page.evaluate(async s => (await (await caches.open('eruko')).keys()).filter(r => r.url.includes(s)).length, part)

/** @param {import('@playwright/test').Page} page */
const controlled = page =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done))
  })

/**
 * The app behind a host that answers 429 while `busy`, or past `aMinute` requests a minute, as GitHub
 * Pages does past its limit, and without its packs when `bare`; it notes how many files it was asked
 * for at once and in all.
 * @param {string} to the app's server
 */
async function limitedHost(to) {
  /** @type {{ url: string, busy: boolean, bare: boolean, aMinute: number, asked: number, refused: number, most: number, close: () => void, changed: ((path: string, body: string) => string) | null }} */
  const host = { url: '', busy: false, bare: false, aMinute: Infinity, asked: 0, refused: 0, most: 0, close: () => {}, changed: null }
  const { hostname, port } = new URL(to)
  /** @type {number[]} */
  let lately = []
  let open = 0
  const server = http.createServer((req, res) => {
    host.asked++
    host.most = Math.max(host.most, ++open)
    res.on('close', () => open--)
    lately = lately.filter(at => at > Date.now() - 60_000)
    if (host.busy || lately.length >= host.aMinute) {
      host.refused++
      return void res.writeHead(429, { 'retry-after': '7' }).end('Rate limits exceeded')
    }
    lately.push(Date.now())
    if (host.bare && req.url?.endsWith('.pack')) return void res.writeHead(404).end()
    // The app's server and no other, whatever the address asked for.
    http.get({ hostname, port, path: req.url }, from => {
      const { 'content-length': _, ...headers } = from.headers
      const { changed } = host
      res.writeHead(from.statusCode ?? 500, headers)
      if (!changed || !/svg|javascript/.test(headers['content-type'] ?? '')) return void from.pipe(res)
      let body = ''
      from.setEncoding('utf8').on('data', s => (body += s)).on('end', () => res.end(changed(req.url ?? '', body)))
    })
  })
  await new Promise(done => server.listen(0, '127.0.0.1', () => done(undefined)))
  const at = server.address()
  host.url = `http://127.0.0.1:${typeof at === 'object' && at ? at.port : 0}/eruko/`
  host.close = () => {
    server.closeAllConnections()
    server.close()
  }
  return host
}

test('after the first visit, home, its own screens, every unit and the licences open offline', async ({
  page,
  context,
  browserName
}) => {
  test.setTimeout(120_000)
  /** @type {string[]} */
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('')
  await expect(page.locator('h1')).toBeVisible()
  await controlled(page)
  // A course is kept once it is opened.
  for (const unit of UNITS) {
    await page.goto(unit.slug)
    await expect(page.locator('h1')).toHaveText(unit.title)
    for (const pack of packsOf(unit))
      await expect.poll(() => keptOf(page, `/units/${pack}/core/`), { timeout: 30_000 }).toBeGreaterThan(0)
  }
  expect(await keepMore(page)).toMatchObject({ left: 0 })
  // A page drawn under the worker fetches its faces through it, and the worker keeps each.
  await page.reload()
  await expect(page.locator('h1')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const faces = () => keptOf(page, '.woff2')
  // Firefox draws the reloaded page from its own font cache, past the worker, which then keeps a
  // face on a later visit.
  if (browserName !== 'firefox') await expect.poll(faces).toBeGreaterThan(0)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('h1')).toBeVisible()
  for (const unit of UNITS) {
    await page.goto(unit.slug)
    await expect(page.locator('h1')).toHaveText(unit.title)
  }
  // The app's own screens, and a licence's whole text.
  for (const at of ['explore', 'settings', 'answers', 'about', 'accessibility', 'licences', 'sources']) {
    await page.goto(at)
    await expect(page.locator('h1')).not.toHaveText(/connection|Page not found/)
  }
  await page.goto('licences')
  await expect(page.locator('.about-licences summary').first()).toBeVisible()
  for (const summary of await page.locator('.about-licences summary').all()) await summary.click()
  await expect(page.locator('.about-text p').first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('This text did not load')
  expect(await page.evaluate(async () => (await fetch('shell/favicon-hat.svg')).ok)).toBe(true)
  // A maths topic, its formulas set from the MathML generated for it.
  const topic = UNITS.flatMap(u =>
    u.pages.filter(p => p.file.endsWith('/topic')).map(p => ({ u, p }))
  )[0]
  if (topic) {
    await page.goto(`${topic.u.slug}/${topic.p.slug}`)
    await expect(page.locator('h1')).toHaveText(topic.p.title)
    await expect(page.locator('main math').first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('a first visit asks a host that answers 200 a minute for under 100 files, a course opened comes in its pack, and both open offline', async ({
  page,
  context,
  baseURL
}) => {
  test.setTimeout(120_000)
  const [first] = UNITS
  if (!first) throw new Error('No unit is listed.')
  const host = await limitedHost(baseURL ?? '')
  host.aMinute = 200
  try {
    await page.goto(host.url)
    await expect(page.locator('.home-first h1')).toHaveText(UNITS[0]?.title ?? '')
    await controlled(page)
    expect(await keepMore(page)).toMatchObject({ left: 0 })
    expect(host.asked).toBeLessThan(100)
    await page.getByRole('link', { name: 'Choose another course' }).click()
    await page.locator(`a.card[href$="/${first.slug}"]`).click()
    await expect(page.locator('h1')).toHaveText(first.title)
    await page.locator('.st-act .btn').click()
    await expect(page.locator('.bar-back')).toHaveText(first.title)
    expect(await keepMore(page, packsOf(first))).toMatchObject({ left: 0 })
    expect(host.refused).toBe(0)
    await context.setOffline(true)
    await page.goto(`${host.url}${first.slug}?view=all`)
    await page.locator('.lessons details a').last().evaluate(a => a instanceof HTMLElement && a.click())
    await expect(page.locator('.bar-back')).toHaveText(first.title)
  } finally {
    host.close()
  }
})

test('a page kept in the place of a read-aloud file is thrown out, and the file is fetched and kept', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  const types = await page.evaluate(async () => {
    const url = new URL('shell/speech/piper-phonemize-1.0.0/piper_phonemize.wasm', document.baseURI).href
    const [name = ''] = await caches.keys()
    const cache = await caches.open(name)
    await cache.put(url, new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }))
    const got = (await fetch(url)).headers.get('content-type')
    return [got, (await cache.match(url))?.headers.get('content-type')]
  })
  expect(types).toEqual(['application/wasm', 'application/wasm'])
})

test('a new version is kept whole while the old one goes on, and opens offline once every tab is closed', async ({ page, context, baseURL }) => {
  const host = await limitedHost(baseURL ?? '')
  const mark = '<!-- new -->'
  const hat = () => page.evaluate(async () => (await fetch('shell/favicon-hat.svg')).text())
  try {
    await page.goto(host.url)
    await controlled(page)
    expect(await keepMore(page)).toMatchObject({ left: 0 })
    const was = await hat()
    const sha = (/** @type {string} */ s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
    host.changed = (path, body) =>
      path.endsWith('/favicon-hat.svg') ? body + mark : path.endsWith('/sw-manifest.gen.js') ? body.replace(sha(was), sha(was + mark)) : body
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready
      await r.update()
      while (!r.waiting) await new Promise(done => setTimeout(done, 50))
    })
    expect(await hat()).toBe(was)
    const next = await context.newPage()
    await page.close()
    page = next
    await page.goto('about:blank')
    await context.setOffline(true)
    await expect(async () => {
      await page.goto(host.url)
      expect(await hat()).toBe(was + mark)
      await page.goto('about:blank')
    }).toPass()
  } finally {
    host.close()
  }
})

test('a busy host with no packs is asked for little at a time, never blanks a page kept, and the rest is kept later', async ({
  page,
  baseURL
}) => {
  test.setTimeout(120_000)
  const host = await limitedHost(baseURL ?? '')
  host.bare = true
  const all = UNITS.flatMap(packsOf)
  try {
    await page.goto(host.url)
    await expect(page.locator('h1')).toBeVisible()
    await controlled(page)
    // The first visit asks for what the page needs, not for the whole list.
    expect(host.asked).toBeLessThan(500)
    host.most = 0
    const some = await keepMore(page, all, 5 + all.length)
    expect(some.left).toBeGreaterThan(0)
    // Four by the test, four by the page's own asking.
    expect(host.most).toBeLessThanOrEqual(8)
    host.busy = true
    const refused = await keepMore(page, all, 1)
    expect(refused).toMatchObject({ stopped: true, pause: 7 })
    await page.reload()
    await expect(page.locator('h1')).toBeVisible()
    host.busy = false
    const before = host.asked
    const more = await keepMore(page, all, 2)
    // Nothing kept is asked for again.
    expect(more.left).toBeLessThan(some.left)
    expect(host.asked - before).toBeLessThan(200)
  } finally {
    host.close()
  }
})

test('a first visit whose code a busy host refuses says so, and tries again by itself', async ({
  page,
  baseURL
}) => {
  const host = await limitedHost(baseURL ?? '')
  // The page itself comes; nothing after it.
  await page.route('**/eruko/', async route => {
    const response = await route.fetch()
    host.busy = true
    await route.fulfill({ response })
  }, { times: 1 })
  await page.goto(host.url)
  await expect(page.locator('h1')).toHaveText('Eruko did not load')
  host.busy = false
  await expect(page.locator('.home-first h1')).toHaveText(UNITS[0]?.title ?? '', { timeout: 28_000 })
  host.close()
})

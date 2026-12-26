// The frame and the screens every unit shares (Home, Courses, a course's page, its lessons and its
// practice, Settings, Your answers, About Eruko, the failure screens), on whichever units the
// registry lists. What one unit's pages say is in its own spec.
import { readFileSync } from 'node:fs'
import { test, expect } from './test.mjs'
import { UNITS } from '../src/shell/registry.js'
import { ASIDE } from '../src/shell/units.gen.js'
import { lockNote } from '../src/shell/unit-view.js'
import { viewOf } from '../src/shell/views.js'
import { addDays, studyDay } from '../src/kernel/days.logic.js'
import { mathDue, sectionTestRecord } from './arithmetic-records.mjs'

const [FIRST] = UNITS
if (!FIRST) throw new Error('No unit is listed.')
/** A study page of it. */
const PLACE = FIRST.pages.find(p => p.repeats) ?? { slug: '', title: '' }
const KEY = FIRST.parts[0]?.key ?? ''
const day = studyDay(Date.now())

/**
 * Open the app with these parts stored, as an older visit left them; a text is stored as it is.
 * @param {import('@playwright/test').Page} page
 * @param {Record<string, unknown>} parts
 */
const setUp = (page, parts) =>
  page.addInitScript(
    entries => {
      if (sessionStorage.getItem('set')) return
      sessionStorage.setItem('set', '1')
      for (const [key, value] of entries) localStorage.setItem(key, value)
    },
    Object.entries(parts).map(([k, v]) => /** @type {const} */ ([k, typeof v === 'string' ? v : JSON.stringify(v)]))
  )

test('a first visit: Home offers the first course, the others, old answers and the language; the menu leads to and from it', async ({ page }) => {
  await page.goto('./')
  const menu = page.getByRole('navigation', { name: 'Menu' })
  await expect(page.locator('.home-first h1')).toHaveText(FIRST.title ?? '')
  await expect(menu.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'Bring back a copy' })).toHaveAttribute('href', /\/answers$/)
  await page.getByRole('link', { name: 'Choose another course' }).click()
  await expect(page.locator('h1')).toHaveText('What do you want to learn?')
  await expect(page.locator('a.card')).toHaveCount(UNITS.length)
  for (const u of UNITS) await expect(page.locator(`a.card[href$="/${u.slug}"]`)).toContainText(`${u.title} ${u.line}`)
  await expect(page.locator('a.card').first()).toContainText('Start here if unsure')
  await menu.getByRole('link', { name: 'Home' }).click()
  await expect(page.locator('.home-first h1')).toHaveText(FIRST.title ?? '')
  await page.getByRole('link', { name: 'Start', exact: true }).click()
  await expect(page.locator('.bar-back')).toHaveText(FIRST.title)
})

/**
 * Where what a button opened stands: beside its button, over none of it, and inside the screen.
 * @param {import('@playwright/test').Locator} button
 * @param {import('@playwright/test').Locator} list
 * @param {number} width
 */
async function standsAt(button, list, width) {
  const [at, box] = [await button.boundingBox(), await list.boundingBox()]
  if (!at || !box) throw new Error('no box')
  expect(box.y >= at.y + at.height || box.y + box.height <= at.y, `${width}: over its button`).toBe(true)
  expect(Math.min(Math.abs(box.y - at.y - at.height), Math.abs(at.y - box.y - box.height)), `${width}: far from it`).toBeLessThan(24)
  expect(box.x < at.x + at.width && box.x + box.width > at.x, `${width}: not in line with it`).toBe(true)
  expect(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= 793, `${width}: off the screen`).toBe(true)
}

test('what a button opens stands by its button, on the screen: the languages, the reading speeds; the letter is whole', async ({ page }) => {
  test.setTimeout(120_000)
  for (const width of [1970, 1593, 390, 320]) {
    await page.setViewportSize({ width, height: 793 })
    await page.goto('./')
    const tongue = page.locator('[popovertarget="tongue"]')
    await tongue.click()
    await standsAt(tongue, page.locator('#tongue'), width)
    // on Home it covers no title, row or button
    const list = await page.locator('#tongue').boundingBox()
    for (const box of await page.locator('.st h1, .st-lead p, .st .rows a, .st-act .btn').evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON())))
      expect(!list || box.bottom <= list.y || box.top >= list.y + list.height || box.right <= list.x || box.left >= list.x + list.width, `${width}: covers ${JSON.stringify(box)}`).toBe(true)
    for (const path of ['explore', `${FIRST.slug}/${PLACE.slug}`]) {
      await page.goto(path)
      await expect(page.locator('h1')).toBeVisible()
      // Reading aloud, held: no voice is loaded for this.
      await page.evaluate(async at => {
        const { reading } = await import(at)
        reading.set({ state: 'paused', loaded: null, failed: false })
      }, new URL('shell/read-aloud.js', await page.evaluate(() => document.baseURI)).href)
      const speed = page.getByRole('button', { name: 'Speed' })
      await speed.click()
      await standsAt(speed, page.locator('#bar-speed'), width)
      await page.keyboard.press('Escape')
    }
    await page.getByRole('button', { name: 'Report a problem' }).click()
    const letter = await page.locator('#letter').boundingBox()
    expect(letter && letter.x >= 0 && letter.y >= 0 && letter.x + letter.width <= width && letter.y + letter.height <= 793).toBe(true)
  }
})

test('between the list of courses and a course only its sign travels, and a press ends it', async ({ page }) => {
  await page.goto('explore')
  // What moves, by the part of the page it moves.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document)
    /** @type {string[][]} */
    const seen = []
    Object.assign(window, { seen })
    document.startViewTransition = change => {
      const travel = start(change)
      void travel.ready.then(() => seen.push(document.getAnimations().map(a => (a.effect instanceof KeyframeEffect && a.effect.pseudoElement) || '').filter(p => p.includes('sign') || /(old|new)\(root/.test(p)).map(p => p.replace(/.*\((.*)\)/, '$1'))), () => seen.push([]))
      return travel
    }
  })
  const seen = () => page.evaluate(() => /** @type {string[][]} */ (Reflect.get(window, 'seen')))
  await page.locator(`a.card[href$="/${FIRST.slug}"]`).click()
  await expect(page.locator('h1')).toHaveText(FIRST.title)
  await expect.poll(async () => [...new Set((await seen()).flat())]).toEqual(['sign'])
  await page.locator('.st-back').click()
  await expect(page.locator('a.card')).toHaveCount(UNITS.length)
  await expect.poll(async () => (await seen()).length).toBe(2)
  // Nothing keeps the name, so the next travel has one sign to carry.
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Settings' }).click()
  await expect(page.locator('h1')).toHaveText('Settings')
  expect((await seen()).length).toBe(2)
})

test('the large sign keeps the share it had; only what was done since it was last seen pours in', async ({ page }) => {
  await page.goto('about')
  const news = await page.evaluate(async () => {
    const { bigSign } = await import(/** @type {string} */ (new URL('./parts/sign.dom.js', document.baseURI).href))
    const { morph } = await import(/** @type {string} */ (new URL('./parts/view.dom.js', document.baseURI).href))
    const { UNITS } = await import(/** @type {string} */ (new URL('./shell/registry.js', document.baseURI).href))
    const box = document.body.appendChild(document.createElement('div'))
    box.style.width = '300px'
    const out = []
    for (const [state, from] of /** @type {const} */ ([['d...', 'x'], ['d...', 'x'], ['dd..', 'x'], ['d...', 'x'], ['dx', 0.5]])) {
      box.replaceChildren()
      morph(box, [bigSign(UNITS[0].sign, state, from)])
      await new Promise(done => setTimeout(done, 100))
      out.push(box.querySelectorAll('.sign-new').length > 0)
    }
    return out
  })
  expect(news).toEqual([false, false, true, false, true])
})

test('the large sign is still drawn after the clock has redrawn the page: Home, a course', async ({ page }) => {
  await page.clock.install()
  for (const path of ['./', FIRST.slug]) {
    await page.goto(path)
    const parts = page.locator('.sign-big > *')
    await expect(parts).not.toHaveCount(0)
    const n = await parts.count()
    await page.clock.runFor(31_000)
    await expect(parts).toHaveCount(n)
  }
})

/** Each kind of page, on the record it is met with. */
const LEFT_OPEN = /** @type {const} */ ([
  ['Home before any course', './', {}, false],
  ['Home', './', mathDue(45), false],
  ["Home, the day's 20 done", './', mathDue(45, 20), false],
  ['Courses', 'explore', {}, false],
  ['a course', FIRST.slug, mathDue(45), false],
  ['All lessons', `${FIRST.slug}?view=all`, mathDue(45), false],
  ['a lesson', `${FIRST.slug}/${FIRST.pages.find(p => !p.start && !p.repeats)?.slug}`, {}, false],
  ['a question', `${FIRST.slug}/mixed-practice`, mathDue(45), false],
  ["the day's end", `${FIRST.slug}/mixed-practice`, mathDue(45, 20), false],
  ['Settings', 'settings', mathDue(45, 20), false],
  ['a lesson read aloud', `${FIRST.slug}/${FIRST.pages.find(p => !p.start && !p.repeats)?.slug}`, {}, true],
  ['Home read aloud', './', mathDue(45), true]
])
for (const [name, path, parts, aloud] of LEFT_OPEN)
  test(`left open past two turns of the clock, nothing on the page goes or changes: ${name}`, async ({ page }) => {
    await page.clock.install()
    await setUp(page, parts)
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    if (aloud)
      await page.evaluate(async at => {
        const { reading } = await import(at)
        reading.set({ state: 'playing', loaded: null, failed: false })
      }, new URL('shell/read-aloud.js', await page.evaluate(() => document.baseURI)).href)
    // What opening a page sets off is over, then the page as it stands: its elements and where each is.
    await page.clock.runFor(5000)
    await page.evaluate(() => Promise.allSettled([document.fonts.ready, ...document.getAnimations().map(a => a.finished)]))
    const now = () =>
      page.evaluate(() =>
        [...document.body.querySelectorAll('*')].map(e => {
          const { x, y, width, height } = e.getBoundingClientRect()
          return [e.tagName, e.getAttribute('class'), e.childElementCount ? '' : e.textContent, ...[x, y, width, height].map(Math.round)].join(' ')
        })
      )
    const before = await now()
    await page.clock.runFor(31_000)
    expect(await now()).toEqual(before)
  })

test('the two buttons on Home stand and measure the same in every language', async ({ page }) => {
  for (const width of [1970, 1100, 390]) {
    await page.setViewportSize({ width, height: 844 })
    /** @type {unknown} */
    let first
    for (const name of ['English', 'Deutsch', 'Français', 'Italiano']) {
      await page.goto('./')
      await page.locator('[popovertarget="tongue"]').click()
      await page.locator('#tongue').getByRole('button', { name }).click()
      await expect(page.locator('[popovertarget="tongue"]')).toHaveText(name)
      await page.evaluate(() => document.fonts.ready)
      const at = await Promise.all(['.chips a', '.chips .btn[popovertarget]', '.st-stage'].map(x => page.locator(x).first().boundingBox()))
      first ??= at
      expect(at, `${width} ${name}`).toEqual(first)
    }
  }
})

test('the menu and the choices of Settings stay where they are when the language changes', async ({ page }) => {
  for (const width of [1970, 1593, 390]) {
    await page.setViewportSize({ width, height: 844 })
    /** @type {unknown} */
    let first
    for (const name of ['English', 'Deutsch', 'Français', 'Italiano']) {
      await page.goto('settings')
      await page.locator('.set-language label', { hasText: name }).click()
      await expect(page.locator('.set-language label', { hasText: name }).locator('input')).toBeChecked()
      await page.evaluate(() => document.fonts.ready)
      const at = await page.locator('.bar-tools > *, .set-language label').evaluateAll(all =>
        all.map(e => [e.getBoundingClientRect().x, e.getBoundingClientRect().y + scrollY].map(Math.round))
      )
      first ??= at
      expect(at, `${width} ${name}`).toEqual(first)
    }
  }
})

test('the menu holds the same four in one order, marks the place, and a study page has the way back instead', async ({ page }) => {
  await page.goto('explore')
  const menu = page.getByRole('navigation', { name: 'Menu' })
  await expect(menu.locator('a, button')).toHaveText(['Home', 'Courses', 'Listen', 'Settings'])
  await expect(menu.getByRole('link', { name: 'Courses' })).toHaveAttribute('aria-current', 'page')
  await menu.getByRole('link', { name: 'Settings' }).click()
  await expect(page.locator('h1')).toHaveText('Settings')
  await expect(menu.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')
  await page.goto(`${FIRST.slug}/${PLACE.slug}`)
  await expect(page.locator('.bar-tools').locator('a, button')).toHaveText(['Listen'])
  await expect(page.locator('.bar-place')).toHaveText(PLACE.title)
  await page.getByRole('button', { name: 'Report a problem' }).click()
  await expect(page.getByRole('dialog', { name: 'Report a problem' })).toContainText(`${FIRST.title}, ${PLACE.title}`)
  await page.keyboard.press('Escape')
  await page.locator('.bar-back').click()
  await expect(page.locator('h1')).toHaveText(FIRST.title)
})

test('on a phone the menu is a bar at the foot that covers no content, and the way back is 44px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setUp(page, mathDue(3))
  await page.goto('./')
  await expect(page.locator('.st-act .btn')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const bar = await page.locator('.bar-tools').boundingBox()
  const act = await page.locator('.st-act .btn').boundingBox()
  expect([bar?.x, bar?.width, Math.round((bar?.y ?? 0) + (bar?.height ?? 0))]).toEqual([
    0,
    // The page beside its scrollbar's place.
    await page.evaluate(() => document.body.offsetWidth),
    844
  ])
  expect((bar?.y ?? 0) - (act?.y ?? 0) - (act?.height ?? 0)).toBeGreaterThanOrEqual(23)
  // Every word of the menu whole, in every language and at one and a half times the size.
  for (const tag of ['de', 'fr', 'it']) {
    await page.evaluate(tag => localStorage.setItem('aether-language', tag), tag)
    await page.goto('about')
    await expect(page.locator('html')).toHaveAttribute('lang', tag)
    await page.addStyleTag({ content: 'html { font-size: 150% !important }' })
    expect(
      await page.locator('.bar-tools > *').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth || el.getBoundingClientRect().right > document.body.offsetWidth).length)
    ).toBe(0)
  }
  await page.evaluate(() => localStorage.removeItem('aether-language'))
  await page.goto('explore')
  await expect(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const last = await page.locator('a.card').last().boundingBox()
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0)
  }).toPass({ timeout: 5000 })
  for (const unit of UNITS) {
    await page.goto(`${unit.slug}/${unit.pages[0]?.slug}`)
    const back = page.locator('.bar-back')
    await expect(back).toHaveText(unit.title)
    const box = await back.boundingBox()
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
  }
})

test('Home counts the day: what was answered stays counted after a reload, and past 20 the rest can wait', async ({ page }) => {
  await setUp(page, mathDue(10, 4))
  await page.goto('./')
  const go = page.locator('.st-act .btn')
  await expect(go).toHaveAccessibleName(`Review 7, ${FIRST.title}`)
  await page.reload()
  await expect(go).toHaveAccessibleName(`Review 7, ${FIRST.title}`)
  await expect(page.locator('h1')).toHaveText(FIRST.title)
  // the course's page says the same and shows as much of its sign
  const gold = () => page.locator('.sign-big rect.sign-kept').count()
  const home = await gold()
  await page.goto(FIRST.slug)
  await expect(go).toHaveText('Review 7')
  await expect.poll(gold).toBe(home)
})

test('Home left open past the night turns to the new day with no reload', async ({ page }) => {
  // 03:59 belongs to the day before; the study day turns at 04:00.
  await page.clock.install({ time: new Date(`${addDays(day, 1)}T03:59:00`) })
  const parts = JSON.stringify(mathDue(10, 4)).replaceAll(addDays(day, 30), addDays(day, 1))
  await setUp(page, JSON.parse(parts))
  await page.goto('./')
  const go = page.locator('.st-act .btn')
  await expect(go).toHaveAccessibleName(/^Review 7,/)
  await page.clock.runFor(90_000)
  await expect(go).toHaveAccessibleName(/^Review (?!7,)\d+,/)
})

for (const unit of UNITS)
  test(`${unit.slug}: one main button, All lessons, no word on how it works; the old addresses open it`, async ({ page }) => {
    await page.goto(unit.slug)
    await expect(page.locator('h1')).toHaveText(unit.title)
    await expect(page.locator('.btn-primary')).toHaveCount(1)
    if (unit.sections) {
      await page.getByRole('link', { name: 'All lessons' }).click()
      await expect(page.locator('.lessons details')).not.toHaveCount(0)
      await expect(page.locator('.lessons details[open]')).toHaveCount(1)
      await page.getByRole('link', { name: unit.title, exact: true }).click()
      await expect(page.locator('h1')).toHaveText(unit.title)
    }
    // Nothing is said of how the course works beside it, and no old address of what said it is lost.
    await expect(page.locator('.st-note').first()).toHaveText('Not yet checked by anyone outside Eruko.')
    for (const old of ['?view=practice', '?view=how', '/review', ...(unit.pages.some(p => p.start) ? [] : ['/start'])]) {
      await page.goto(`${unit.slug}${old}`)
      await expect(page.locator('h1')).toHaveText(unit.title)
    }
  })

const WITH_SECTIONS = UNITS.find(u => (u.sections?.length ?? 0) > 1)
test('Back before a lesson has come: the course stays, and the lesson is not drawn at its address', async ({ page }) => {
  /** @type {() => void} */
  let release = () => {}
  const held = new Promise(done => (release = () => done(undefined)))
  /** @type {string[]} */
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(FIRST?.slug ?? '')
  await expect(page.locator('.st-act .btn')).toBeVisible()
  await page.route('**/*.js', async route => {
    await held
    await route.continue()
  })
  await page.locator('.st-act .btn').click()
  await expect(page).not.toHaveURL(new RegExp(`${FIRST?.slug}$`))
  await page.goBack()
  await expect(page.locator('.st-act .btn')).toBeVisible()
  release()
  await page.waitForTimeout(800)
  await expect(page.locator('h1')).toHaveText(FIRST?.title ?? '')
  await expect(page.locator('.st-act .btn')).toBeVisible()
  expect(errors).toEqual([])
})

test('All lessons: the arrow keys walk it, and Back from a lesson returns to the part that was open', async ({ page }) => {
  test.skip(!WITH_SECTIONS, 'no unit has two sections')
  await page.goto(`${WITH_SECTIONS?.slug}?view=all`)
  const parts = page.locator('.lessons summary')
  await parts.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(parts.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  const open = page.locator('.lessons details[open]')
  await expect(open).toHaveAttribute('id', 'part-2')
  const lesson = open.locator('a').first()
  await expect(lesson).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.bar-back')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.lessons details[open]')).toHaveAttribute('id', 'part-2')
  await parts.nth(1).focus()
  await page.keyboard.press('Escape')
  await expect(page.locator('h1')).toHaveText(WITH_SECTIONS?.title ?? '')
  await expect(page.locator('.lessons')).toHaveCount(0)
})

/** The first locked lesson a fresh record shows: its unit, title and reason. */
const LOCKED = UNITS.flatMap(u =>
  viewOf(u.slug)
    .rows({}, '')
    .items.map((it, i) => ({ slug: u.slug, title: it.title, why: it.state ?? lockNote(it, i), to: it.to }))
    .filter(r => r.why && !r.to)
)[0]
test('a locked lesson is still text in its place: its title and its reason, no link, no Tab stop, whole at 320 px in forced colours', async ({
  page
}) => {
  test.skip(!LOCKED, 'no unit shows a locked lesson on a fresh record')
  await page.emulateMedia({ forcedColors: 'active' })
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(`${LOCKED?.slug}?view=all`)
  const row = page
    .locator('.lessons li')
    .filter({ hasText: `${LOCKED?.title} ${LOCKED?.why}` })
    .first()
  await expect(row).toHaveCount(1)
  await expect(row.locator('a, button, input, [tabindex]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('Settings takes a theme and a spacing at once, in every tab, and the next visit opens in them', async ({ page, context }) => {
  await page.goto('settings')
  const other = await context.newPage()
  await other.goto('explore')
  await page.getByRole('radio', { name: 'Dark', exact: true }).check()
  await page.getByRole('radio', { name: 'Wider' }).check()
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(other.locator('body')).toHaveCSS('background-color', 'rgb(27, 27, 29)')
  await expect(page.locator('html')).toHaveAttribute('data-spacing', 'wide')
  // The first frame: no stylesheet has loaded yet, and the ground is already the theme's.
  await other.route('**/style/**', r => r.abort())
  await other.reload()
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(other.locator('body')).toHaveCSS('background-color', 'rgb(27, 27, 29)')
})

// The day's questions: what is due, and the new problem that waits beside it, as Home counts them.
test('the red button takes what is due', async ({ page }) => {
  await setUp(page, mathDue(3))
  await page.goto(FIRST.slug)
  const main = page.locator('.st-act .btn')
  await expect(main).toHaveText('Review 4')
  await expect(main).toHaveAttribute('href', /\/mixed-practice$/)
  // With answers kept, Courses needs no way to bring them.
  await page.goto('explore')
  await expect(page.locator('a.card').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bring back a copy' })).toHaveCount(0)
})

test('an open section test reads the same on the course page and on All lessons', async ({ page }) => {
  await setUp(page, { [KEY]: sectionTestRecord() })
  await page.goto(FIRST.slug)
  const test = page.locator('.st-more .rows li', { hasText: 'Section test: ' })
  await expect(test).toHaveCount(1)
  const line = String(await test.textContent())
  await page.goto(`${FIRST.slug}?view=all`)
  await expect(page.locator('.lessons li', { hasText: line.trim() }).first()).toHaveText(line)
})

test('the main button stands on one line in every course, under a name of one line or two', async ({ page }) => {
  await page.setViewportSize({ width: 1593, height: 793 })
  const tops = new Set()
  for (const { slug } of UNITS) {
    await page.goto(slug)
    const main = page.locator('.st-act .btn')
    await expect(main).toBeVisible()
    tops.add(await main.evaluate(el => Math.round(el.getBoundingClientRect().top)))
  }
  expect([...tops]).toHaveLength(1)
})

test('All lessons ends with the End level, which says when it opens, and begins with Number facts', async ({ page }) => {
  await page.goto(`${FIRST.slug}?view=all`)
  await expect(page.locator('.lessons summary').first()).toContainText('Number facts')
  await expect(page.locator('.lessons details').first().locator('a')).toHaveAttribute('href', /\/number-facts$/)
  await expect(page.locator('.lessons details').last().locator('li').last()).toHaveText(/^End level opens after /)
})

test('with nothing due the course has no row or button that opens an empty practice', async ({ page }) => {
  await setUp(page, mathDue(0))
  await page.goto(FIRST.slug)
  await expect(page.locator('.st-act .btn')).toHaveText('Start')
  await expect(page.locator('main')).not.toContainText('Mixed practice')
})

test('a theme kept as high contrast by an older Eruko still holds, and Settings shows its light', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aether-theme', 'light-more'))
  await page.goto('settings')
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.getByRole('radio', { name: 'Light', exact: true })).toBeChecked()
})

test('a device that asks for more contrast gets it with no pick in Settings', async ({ browser }) => {
  const ctx = await browser.newContext({ contrast: 'more' })
  const page = await ctx.newPage()
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more')
  await ctx.close()
})

test('a language picked is kept: the page reloads in it, says who has checked it, and stays in it', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Deutsch' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de', { timeout: 15000 })
  await expect(page.locator('h1')).toHaveText('Arithmetik')
  await expect(page.locator('main')).toContainText('noch niemand geprüft')
  await page.goto('settings')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await page.getByRole('radio', { name: 'English' }).check()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en', { timeout: 15000 })
})

test('Added courses hides the courses only this copy has, and shows them again', async ({ page }) => {
  test.skip(!ASIDE.length, 'this copy has no added course')
  await page.goto('settings')
  const choice = page.getByRole('group', { name: 'Added courses' })
  await expect(choice.getByRole('radio', { name: 'Shown' })).toBeChecked()
  await choice.getByRole('radio', { name: 'Hidden' }).click()
  await expect(choice.getByRole('radio', { name: 'Hidden' })).toBeChecked({ timeout: 15000 })
  await page.goto('explore')
  await expect(page.locator('a.card').first()).toBeVisible()
  await expect(page.locator('a.card')).toHaveCount(UNITS.length - ASIDE.length)
  await page.goto('settings')
  await choice.getByRole('radio', { name: 'Shown' }).click()
  await expect(choice.getByRole('radio', { name: 'Shown' })).toBeChecked({ timeout: 15000 })
  await page.goto('explore')
  await expect(page.locator('a.card')).toHaveCount(UNITS.length)
})

/** @param {import('@playwright/test').Page} page */
const stored = page =>
  page.evaluate(async key => {
    const { persistedStore } = await import(`${location.origin}/eruko/record/store.js`)
    return persistedStore(key).get()
  }, KEY)

test('Your answers: save a copy, erase, bring it back, join it with what is here, and undo', async ({ page }) => {
  await setUp(page, mathDue(6))
  await page.goto('answers')
  await expect(page.locator('main')).toContainText('Last copy: never')
  await expect(page.locator('.answers-list li')).toHaveText([new RegExp(`^${FIRST.title} \\d+ answers$`)])
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a copy' }).click()
  const file = await download
  await expect(page.locator('h1')).toHaveText('Copy saved.')
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.locator('main')).toContainText(file.suggestedFilename())
  const copy = readFileSync(await file.path(), 'utf8')
  const full = await stored(page)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('main')).toContainText(/Last copy: \d/)

  await page.getByText('Erase my answers').click()
  await expect(page.getByRole('button', { name: 'Save a copy first' })).toBeVisible()
  // While erasing is open the main button keeps them.
  await page.getByRole('button', { name: 'Keep them' }).click()
  await expect(page.getByRole('button', { name: 'Erase', exact: true })).toBeHidden()
  await page.getByText('Erase my answers').click()
  await page.getByRole('button', { name: 'Erase', exact: true }).click()
  await expect(page.locator('main')).toContainText('Nothing is kept here now.')
  await expect(page.locator('.answers-list')).toContainText('No answers yet.')
  expect(await stored(page)).toEqual({})

  // One answer given since: the join keeps it beside every answer of the copy.
  const [id = ''] = Object.keys(/** @type {{ list: object }} */ (full).list)
  const since = { date: day, right: true, next: addDays(day, 3) }
  await page.evaluate(async ([key, id, line]) => {
    const { persistedStore } = await import(`${location.origin}/eruko/record/store.js`)
    const store = persistedStore(key)
    store.set({ list: { [String(id)]: [line] } })
    store.flush()
  }, /** @type {const} */ ([KEY, id, since]))
  const choose = page.locator('input[type=file]')
  await choose.setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(copy) })
  // Every question answered once, and the four sheets of number facts.
  const n = Object.keys(/** @type {{ list: object }} */ (full).list).length + 4
  await expect(page.locator('.answers-bars li')).toHaveText([`This copy ${n}`, 'Here now 1', 'In both 0', `Joined ${n + 1}`])
  await page.getByRole('button', { name: 'Join them' }).click()
  await expect(page.locator('h1')).toHaveText(`Joined. ${n + 1} answers.`)
  const joined = /** @type {any} */ (await stored(page))
  expect(joined.list[id]).toEqual([.../** @type {any} */ (full).list[id], since])
  expect(joined.retired).toEqual(/** @type {any} */ (full).retired)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('h1')).toHaveText('Your answers')
  expect(await stored(page)).toEqual({ list: { [id]: [since] } })
})

test('a file that is no copy changes nothing and says so', async ({ page }) => {
  await setUp(page, mathDue(6))
  await page.goto('answers')
  await expect.poll(() => stored(page)).not.toEqual({})
  const before = await stored(page)
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a copy') })
  await expect(page.locator('h1')).toHaveText('Nothing was changed.')
  await expect(page.locator('main')).toContainText('This file is not an Eruko copy, or it is damaged.')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('h1')).toHaveText('Your answers')
  expect(await stored(page)).toEqual(before)
})

test('a record that cannot be read is said, kept through new work, and saved whole as a file', async ({ page }) => {
  await setUp(page, { [KEY]: '{"list": {"broken' })
  await page.goto(FIRST.slug)
  await expect(page.locator('.sys-note')).toContainText('Eruko could not read your saved')
  await page.evaluate(async key => {
    const { persistedStore } = await import(`${location.origin}/eruko/record/store.js`)
    const store = persistedStore(key)
    store.set({ start: 'new work' })
    store.flush()
  }, KEY)
  await page.waitForTimeout(500)
  await page.goto('answers')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save the answers Eruko could not read' }).click()
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(saved.unreadable).toEqual({ [KEY]: '{"list": {"broken' })
})

test('a save that fails is said on the page, with a button that saves a copy at once', async ({ page }) => {
  await page.goto(FIRST.slug)
  await expect(page.locator('h1')).toHaveText(FIRST.title)
  // That a refused write stops saving is tests/store.test.mjs; here, that a stop is seen.
  await page.evaluate(async () => {
    const store = await import(new URL('record/store.js', document.baseURI).href)
    store.health.set((/** @type {object} */ h) => ({ ...h, stopped: true }))
  })
  const note = page.locator('.sys-note')
  await expect(note).toContainText('Eruko has stopped saving')
  const download = page.waitForEvent('download')
  await note.getByRole('button', { name: 'Save a copy' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.json$/)
  await expect(note).toContainText('Download started.')
})

test('a browser that lets the site store nothing opens the app unsaved, and says so once', async ({ page }) => {
  // A private window refuses the folder the record lives in.
  await page.addInitScript(() => {
    navigator.storage.getDirectory = () => Promise.reject(new DOMException('Security error when calling GetDirectory', 'SecurityError'))
  })
  await page.goto(FIRST.slug)
  await expect(page.locator('h1')).toHaveText(FIRST.title)
  const note = page.locator('.sys-note')
  await expect(note).toContainText('Eruko cannot save anything')
  await expect(note.getByRole('button', { name: 'Save a copy' })).toBeVisible()
  // Work done here is kept for the tab's life.
  const kept = await page.evaluate(async () => {
    const record = await import(new URL('record/index.js', document.baseURI).href)
    const reply = await record.saveText('aether-test', '"x"', record.storedVersion('aether-test'))
    return [reply.ok, record.storedText('aether-test')]
  })
  expect(kept).toEqual([true, '"x"'])
})

test('About Eruko leads to the licences, each text whole, and a report is copied by hand', async ({ page }) => {
  await page.goto('about')
  await page.getByRole('button', { name: 'Report a problem' }).click()
  const letter = page.getByRole('dialog', { name: 'Report a problem' })
  await expect(letter).toContainText('Anyone can read your post')
  await expect(letter.getByRole('button', { name: 'Copy the text' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(letter).toBeHidden()
  // Every part stands open.
  for (const name of ['The makers choose', 'You choose', 'Who checks the makers', 'Who may copy it'])
    await expect(page.getByRole('heading', { name })).toBeInViewport()
  await page.getByRole('link', { name: 'Read the licences' }).click()
  await expect(page.locator('h1')).toHaveText('Licences')
  for (const summary of await page.locator('.about-licences summary').all()) {
    await summary.click()
    await expect(summary.locator('xpath=following-sibling::div').locator('p').nth(1)).toBeVisible()
  }
  await expect(page.locator('main')).not.toContainText('This text did not load')
})

test('an address that names no page says so and leads home', async ({ page }) => {
  await page.goto(`${FIRST.slug}/no-such-page`)
  await expect(page.locator('h1')).toHaveText('Page not found')
  await expect(page.getByRole('link', { name: FIRST.title })).toBeVisible()
})

test('an old address of a subject opens the courses', async ({ page }) => {
  await page.goto(FIRST.slug.split('/').slice(0, 2).join('/'))
  await expect(page.locator('h1')).toHaveText('What do you want to learn?')
  await expect(page).toHaveURL(/\/explore$/)
})

test('Enter on arriving at a lesson goes on to its next step, and focus never lands on Wrong', async ({ page }) => {
  const topic = FIRST.pages.find(p => !p.start && !p.repeats)
  await page.goto(`${FIRST.slug}/${topic?.slug}`)
  const place = page.locator('.bar-place')
  await expect(place).toContainText('step 1 of')
  await page.keyboard.press('Enter')
  await expect(place).toContainText('step 2 of')
  await expect(page.locator(':focus')).not.toHaveText(/^(Wrong|Right)$/)
})

for (const [name, size] of /** @type {const} */ ([
  ['a phone', { width: 390, height: 844 }],
  ['a monitor', { width: 1593, height: 793 }]
]))
  test(`on ${name} a step's buttons have one place in every course`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize(size)
    for (const unit of UNITS) {
      await page.goto(unit.slug)
      await page.locator('.st-act .btn').click()
      const foot = page.locator('.lesson-act, .lrn-sheet :is(.actions, .lrn-ss-pager)').filter({ has: page.locator('.btn-primary') }).last()
      await expect(foot, unit.slug).toBeVisible()
      const all = await foot.locator('.btn').evaluateAll(list =>
        list.map(b => {
          const { left, right, top, bottom } = b.getBoundingClientRect()
          return { main: b.matches('.btn-primary'), rare: b.matches('[data-act="known"], .lrn-ss-rare *'), left, right, top, bottom }
        })
      )
      const main = all.find(b => b.main)
      if (!main) throw new Error(`${unit.slug}: no main button`)
      const beside = all.filter(b => !b.main && !b.rare)
      if (size.width > 1000)
        for (const b of all) expect([b.top, b.bottom].map(Math.round), unit.slug).toEqual([main.top, main.bottom].map(Math.round))
      else {
        for (const b of all.filter(b => b.rare)) expect(b.bottom, `${unit.slug}: above`).toBeLessThanOrEqual(main.top)
        expect(Math.max(...all.map(b => b.bottom)), unit.slug).toBe(main.bottom)
        if (beside.length) expect(main.left, `${unit.slug}: at the right`).toBeGreaterThan(size.width / 2)
        else expect(main.right - main.left, `${unit.slug}: full width`).toBeGreaterThan(size.width * 0.75)
      }
    }
  })

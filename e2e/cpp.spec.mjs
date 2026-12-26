// Every move a learner makes on the C++ course's pages, and axe on each screen. A record some way
// into the course is put in the browser's key store before the page opens (cpp-records.mjs). The
// runner on the learner's computer is faked by route interception: it answers each program with
// the outputs the course's own reference solution gives, and a function problem's reference with
// a Catch2 report of every case passed, so a right program passes and any other prints nothing; or it is absent, never answers, refuses to compile, or reports a new compiler.
// With E2E_RUNNER set to a real runner's address, the calls the fake would answer go to it.
import { test, expect } from './test.mjs'
import AxeBuilder from '@axe-core/playwright'
import { CPP_PART, RUNNER } from '../src/units/cpp/core/entry.logic.js'
import { KINDS } from '../src/units/cpp/core/course.gen.js'
import { CHECK } from '../src/units/cpp/core/record.logic.js'
import { RUNNER_DOWN } from '../src/units/cpp/core/session.logic.js'
import { NOT_RECORD } from '../src/units/cpp/core/decode.logic.js'
import { causeWords } from '../src/units/cpp/core/bug.logic.js'
import { ABOUT, ALONE, BUG, BUG_KIND, FIRST, PARSONS, RECORDS, today } from './cpp-records.mjs'

/** The course's first kind, as the bar names it. */
const KIND_1 = KINDS[0]?.name ?? ''

const C = 'explore/programming/cpp'

/** @typedef {import('@playwright/test').Page} Page */
/**
 * @typedef {{ reach?: 'ok' | 'down' | 'hang', version?: string, compile?: string, wrong?: string, stderr?: string }} Fake
 * `compile`: the compiler's text for every program; `wrong`: a problem whose solution prints nothing (a function problem: passes no case).
 */

/** Each program the course holds, by its text, with the output it gives for each input. */
const OUTPUTS = new Map([[CHECK.code, new Map(CHECK.tests.map(t => [t.input, t.output]))]])
/** Each function problem's header, by its text, with the names of its Catch2 cases. */
const CASES = new Map()
for (const k of KINDS) {
  const { KIND } = await import(`../src/units/cpp/content/k${String(k.id).padStart(2, '0')}.gen.js`)
  for (const p of Object.values(KIND.problems))
    if (p.fn)
      CASES.set(
        `${p.solution.lines.join('\n')}\n`,
        [...p.examples, ...p.tests].map(t => t.input)
      )
    else
      OUTPUTS.set(
        `${p.solution.lines.join('\n')}\n`,
        new Map([...p.examples, ...p.tests].map(t => [t.input, t.output]))
      )
}

/** @param {string} s */
const escaped = s =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** @param {{ solution: { lines: readonly string[] } }} p */
const textOf = p => `${p.solution.lines.join('\n')}\n`

/**
 * Fake the runner for every page of `page`.
 * @param {Page} page
 * @param {Fake} [fake]
 */
async function stubRunner(page, fake = {}) {
  const { reach = 'ok', version = ABOUT.version, compile, wrong, stderr = '' } = fake
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST',
    'access-control-allow-headers': 'Content-Type'
  }
  /** @param {import('@playwright/test').Route} route @param {unknown} body */
  const json = (route, body) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: cors,
      body: JSON.stringify(body)
    })
  const real = reach === 'ok' && !compile && !wrong ? process.env.E2E_RUNNER : undefined
  await page.route(`${RUNNER}/**`, async route => {
    const req = route.request()
    // E2E_RUNNER names a real runner (npm run cpp-runner -- --port … --origin …) every call goes to
    if (real) return route.fulfill({ response: await route.fetch({ url: req.url().replace(RUNNER, real) }) })
    if (reach === 'down') return route.abort('connectionrefused')
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const path = new URL(req.url()).pathname
    if (path === '/') return json(route, { ok: true, compiler: 'g++', version, standard: 'c++23' })
    if (path === '/stop') return json(route, { ok: true })
    if (reach === 'hang') return undefined
    if (compile) return json(route, { compiled: false, error: compile })
    /** @type {{ files: Record<string, string>, tests: { input: string }[], kind?: string }} */
    const ask = JSON.parse(req.postData() ?? '{}')
    const code = ask.files['main.cpp'] ?? ''
    if (ask.kind === 'catch2') {
      const names = Object.values(ask.files).includes(wrong ?? '')
        ? []
        : (Object.values(ask.files)
            .map(f => CASES.get(f))
            .find(Boolean) ?? [])
      const xml = names
        .map(
          (/** @type {string} */ n) =>
            `<TestCase name="${escaped(n)}"><OverallResult success="true"/></TestCase>`
        )
        .join('')
      return json(route, {
        compiled: true,
        runs: [{ stdout: `<Catch>${xml}</Catch>`, stderr, exit: 0, signal: null, finished: true }]
      })
    }
    const outputs = wrong && code === wrong ? new Map() : OUTPUTS.get(code)
    return json(route, {
      compiled: true,
      runs: ask.tests.map(t => ({
        stdout: outputs?.get(t.input) ?? '',
        stderr,
        exit: 0,
        signal: null,
        finished: true
      }))
    })
  })
}

/**
 * Open the app on a C++ record (none for a first visit), with the runner faked.
 * @param {Page} page
 * @param {keyof typeof RECORDS | null} name
 * @param {Fake} [fake]
 */
async function setUp(page, name, fake = {}) {
  if (name)
    await page.addInitScript(
      ([key, text]) => localStorage.setItem(key, text),
      /** @type {[string, string]} */ ([CPP_PART.key, JSON.stringify(RECORDS[name]())])
    )
  await stubRunner(page, fake)
}

/**
 * The C++ record as the page holds it, read from the app's own store once the page shows.
 * @param {Page} page
 * @returns {Promise<Record<string, any>>}
 */
const stored = page =>
  page.evaluate(
    async ([key, store]) => (await import(store)).persistedStore(key).get(),
    /** @type {[string, string]} */ ([CPP_PART.key, '/eruko/record/store.js'])
  )

/**
 * The visible button of `name`.
 * @param {Page | import('@playwright/test').Locator} scope
 * @param {string | RegExp} name
 */
const button = (scope, name) =>
  scope.getByRole('button', { name, exact: true }).locator('visible=true').first()

/** @param {Page} page */
async function noViolation(page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([])
}

/**
 * Next, through each part of an explanation longer than the card, to the next item.
 * @param {import('@playwright/test').Locator} work
 */
async function nextItem(work) {
  const box = work.locator('[data-part]')
  if (!(await box.count())) return button(work, 'Next').click()
  await expect(box).toHaveAttribute('data-part', /^1 of /)
  const of = Number((await box.getAttribute('data-part'))?.split(' ').at(-1))
  for (let n = 1; n <= of; n++) {
    await expect(box).toHaveAttribute('data-part', `${n} of ${of}`)
    await button(work, 'Next').click()
  }
}

/**
 * From a trace item's table on to the part that asks what the program prints.
 * @param {import('@playwright/test').Locator} work
 */
async function toPrinted(work) {
  while (!(await work.locator('#cpp-output').count())) await button(work, 'Next').click()
}

for (const [name, size] of /** @type {const} */ ([
  ['a phone', { width: 390, height: 844 }],
  ['a narrow phone', { width: 320, height: 640 }],
  ['a monitor', { width: 1593, height: 793 }]
]))
  test(`on ${name} the program and its table stand whole: nothing of a line is off the screen, no heading touches a line`, async ({ page }) => {
    await page.setViewportSize(size)
    await setUp(page, 'trace')
    await page.goto(`${C}/work`)
    const work = page.locator('#cpp-work')
    await button(work, 'Next').click()
    await expect(work.locator('tbody tr')).toHaveCount(FIRST.trace.rows.length)
    const seen = await work.evaluate(el => {
      const box = (/** @type {string} */ s) => [...el.querySelectorAll(s)].map(x => x.getBoundingClientRect())
      const row = parseFloat(getComputedStyle(el.querySelector('.cpp-line') ?? el).lineHeight)
      const th = el.querySelectorAll('th')[1]
      return {
        lines: box('.cpp-line').every(b => b.height < row * 1.5),
        cut: [...el.querySelectorAll('.cpp-code')].some(x => x.scrollWidth > x.clientWidth),
        text: [...el.querySelectorAll('.cpp-line')].map(x => x.textContent?.replace(/^\d+/, '')),
        input: Math.abs((box('.cpp-input .label')[0]?.top ?? 0) - (box('.cpp-input .cpp-out')[0]?.top ?? 99)),
        foot: Math.max(...box('.cpp-line, tbody tr').map(b => b.bottom)),
        press: box('.lrn-ss-primary')[0]?.top ?? 0,
        beside: (box('table')[0]?.left ?? 0) >= (box('.cpp-code')[0]?.right ?? 0),
        gap: th ? parseFloat(getComputedStyle(th).paddingLeft) : 0,
        page: document.documentElement.scrollHeight - innerHeight,
        wide: document.documentElement.scrollWidth - innerWidth
      }
    })
    expect(seen.cut).toBe(false)
    expect(seen.text, 'what is copied is the source').toEqual(FIRST.trace.lines)
    expect(seen.input, "the input's name and its value on one line").toBeLessThan(16)
    expect(seen.gap).toBeGreaterThan(4)
    expect(seen.wide).toBeLessThanOrEqual(0)
    if (name === 'a monitor') {
      expect(seen.lines).toBe(true)
      expect(seen.beside).toBe(true)
      expect(seen.foot).toBeLessThanOrEqual(seen.press)
      expect(seen.page).toBeLessThanOrEqual(0)
    }
  })

test('Start lists what the learner needs; Setup refuses a missing field, then checks the runner and stores', async ({
  page
}) => {
  await setUp(page, null)
  await page.goto(`${C}/start`)
  await expect(page.locator('#cpp-needs')).toContainText('npm run cpp-runner')
  await expect(page.locator('#cpp-zone')).not.toHaveValue('')
  await expect(page.getByText('such as abc')).toBeVisible()
  await button(page, 'Store').click()
  await expect(page.locator('#cpp-setup-why')).toHaveText(
    'Type the user name of your AtCoder account.'
  )
  await expect(page.locator('#cpp-user')).toHaveAttribute('aria-describedby', 'cpp-setup-why')
  await noViolation(page)
  await page.locator('#cpp-user').fill('learner')
  await page.locator('#cpp-series').fill('abc')
  await page.locator('#cpp-series').press('Enter')
  await expect(page.locator('#cpp-setup')).toContainText(`Runner: ${ABOUT.version}, C++23.`)
  await expect(page.locator('#cpp-setup')).toContainText('AtCoder: user name learner, series abc')
  // the first kind's own filled trace follows, its rows one a press, each said; read once
  const begin = page.locator('#cpp-begin')
  const start = FIRST.start
  await expect(begin).toContainText('A program traced line by line')
  // first how the table is read, then the program and its table alone
  await expect(begin.locator('p', { hasText: 'Each cell holds what' }).locator('code')).toHaveText(
    'std::println("{}", name)'
  )
  await expect(begin.locator('table')).toHaveCount(0)
  await noViolation(page)
  await button(begin, 'Next').click()
  await expect(begin).toContainText(start.lines[5] ?? '')
  await expect(begin.locator('tbody tr')).toHaveCount(1)
  await noViolation(page)
  // one "Next" a row; the rows shown are kept over a reload
  for (let n = 2; n <= start.rows.length; n++) {
    await button(begin, 'Next').click()
    await expect(begin.locator('tbody tr')).toHaveCount(n)
    const row = start.rows[n - 1]
    await expect(page.locator('p[role=status].sr-only')).toContainText(
      `Line ${row?.line}: ${start.columns[0]}`
    )
    if (n === 2) {
      await page.waitForTimeout(1200)
      await page.reload()
      await expect(begin.locator('tbody tr')).toHaveCount(2)
    }
  }
  await expect(begin.getByRole('button', { name: 'Next', exact: true })).toBeFocused()
  await expect(begin.locator('tbody tr')).toHaveCount(start.rows.length)
  await noViolation(page)
  await button(begin, 'Next').click()
  await expect(page.locator('#cpp-begin')).toHaveCount(0)
  const r = await stored(page)
  expect(r.runtime).toEqual({ language: 'C++23', name: 'g++', version: ABOUT.version, refused: [] })
  expect(r.course[0].part).toBe('example')
})

test('Change set-up reopens the user name and the time zone with their stored values and stores them, keeping the course', async ({
  page
}) => {
  await setUp(page, 'parsons')
  await page.goto(`${C}/start`)
  const set = page.locator('#cpp-setup')
  await button(set, 'Change set-up').click()
  await expect(page.locator('#cpp-user')).toHaveValue('learner')
  // the series changes only through the contest form
  await expect(page.locator('#cpp-series')).toHaveCount(0)
  await expect(page.locator('#cpp-zone')).toHaveValue('Europe/Copenhagen')
  await noViolation(page)
  await button(set, 'Keep the set-up').click()
  await expect(button(set, 'Change set-up')).toBeVisible()
  await button(set, 'Change set-up').click()
  await page.locator('#cpp-user').fill('other_name')
  await page.locator('#cpp-zone').fill('Asia/Tokyo')
  await button(set, 'Store').click()
  await expect(set).toContainText(
    'AtCoder: user name other_name, series abc, time zone Asia/Tokyo.'
  )
  const r = await stored(page)
  const was = RECORDS.parsons()
  expect(r.server).toEqual({ ...was.server, user: 'other_name', zone: 'Asia/Tokyo' })
  expect(r.course).toEqual(was.course)
  expect(r.recall).toEqual(was.recall)
  expect(r.runtime).toEqual(was.runtime)
})

test('Setup with the runner absent names npm run cpp-runner, and stores nothing', async ({
  page
}) => {
  await setUp(page, null, { reach: 'down' })
  await page.goto(`${C}/start`)
  await page.locator('#cpp-user').fill('learner')
  await page.locator('#cpp-series').fill('abc')
  await button(page, 'Store').click()
  await expect(page.locator('#cpp-setup-why')).toContainText('start it with npm run cpp-runner')
  await noViolation(page)
  expect((await stored(page)).runtime ?? null).toBe(null)
})

test('Setup with a compiler that lacks C++23 shows its own text', async ({ page }) => {
  const error = 'main.cpp:2:10: fatal error: print: No such file or directory'
  await setUp(page, null, { compile: error })
  await page.goto(`${C}/start`)
  await page.locator('#cpp-user').fill('learner')
  await page.locator('#cpp-series').fill('abc')
  await button(page, 'Store').click()
  await expect(page.locator('#cpp-setup pre')).toHaveText(error)
  await noViolation(page)
})

test('a new learner reads at once: the filled trace, the worked example, its trace; no set-up, and the page says what is not here', async ({
  page
}) => {
  /** @type {string[]} */
  const asked = []
  page.on('request', r => asked.push(r.url()))
  await setUp(page, null, { reach: 'down' })
  await page.goto(C)
  await expect(page.locator('.st-note')).toHaveText(['Not yet checked by anyone outside Eruko.', 'Writing programs is not here yet.'])
  await page.locator('.st-act .btn').click()
  const work = page.locator('#cpp-work')
  await expect(work).toContainText('A program traced line by line')
  await noViolation(page)
  await expect(page.locator('.bar-place')).toHaveText(`${KIND_1}, step 1 of 4`)
  for (let n = 0; n <= FIRST.start.rows.length; n++) await button(work, 'Next').click()
  await expect(work.getByRole('heading', { name: 'A new kind' })).toBeVisible()
  // known already, its programs wait and the next kind opens
  await button(work, 'I already know this').click()
  await button(work, 'Show the worked example').click()
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Trace item' })).toBeVisible()
  await button(work, 'Next').click()
  await button(work, 'I do not know').click()
  await page.goto(`${C}?view=all`)
  await expect(page.locator('.lessons li').first()).toContainText('Writing programs is not here yet.')
  const r = await stored(page)
  expect(r.course.slice(0, 2).map((/** @type {{ part: string, retired: string }} */ k) => [k.part, k.retired])).toEqual([
    ['alone', ''],
    ['change', '']
  ])
  expect(asked.filter(url => url.startsWith('http://127.0.0.1:8767'))).toEqual([])
})

test('a worked example: the statement and the solution under its labels, then the trace item', async ({
  page
}) => {
  await setUp(page, 'example')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  // Nothing of the new kind shows before "I already know this" or the worked example is chosen.
  await expect(work.getByRole('heading', { name: 'A new kind' })).toBeVisible()
  await expect(work).not.toContainText(FIRST.example.statement[0] ?? '')
  await expect(button(work, 'I already know this')).toBeVisible()
  await noViolation(page)
  await button(work, 'Show the worked example').click()
  await expect(work.getByRole('heading', { name: 'Worked example' })).toBeVisible()
  await expect(work).toContainText(FIRST.example.statement[0] ?? '')
  for (const l of FIRST.example.solution.labels)
    await expect(work).toContainText(l.text.replaceAll('`', ''))
  // a span between backticks in a label is set in the code face
  const marked = FIRST.example.solution.labels.find(l => l.text.includes('`'))
  if (marked)
    await expect(
      work.locator('.cpp-label code', { hasText: marked.text.split('`')[1] ?? '' }).first()
    ).toBeVisible()
  await noViolation(page)
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Trace item' })).toBeVisible()
})

/**
 * Turn the parts of a program to the one that shows a term; each part has its own Tab stop.
 * @param {import('@playwright/test').Locator} work
 * @param {import('@playwright/test').Locator} term
 */
async function turnTo(work, term) {
  const box = work.locator('.cpp-parts')
  await expect(box).toHaveAttribute('data-part', /^1 of [2-9]$/)
  for (let n = 2; !(await term.isVisible()); n++) {
    await button(work, 'Next').click()
    await expect(box).toHaveAttribute('data-part', new RegExp(`^${n} of`))
  }
  await expect(box.locator('.cpp-term[tabindex="0"]').and(box.locator(':visible'))).toHaveCount(1)
  return term
}

test('a term in a program opens its meaning in a box at it; Escape, Tab and a press elsewhere close it; the arrows move between terms', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 1400 }) // high enough for the whole program
  await setUp(page, 'example')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await button(work, 'Show the worked example').click()
  const code = work.locator('.cpp-code').first()
  const terms = code.locator('.cpp-term')
  await expect(terms.first()).toBeVisible()
  // one Tab stop for the whole program; a name the program makes is no button
  await expect(code.locator('.cpp-term[tabindex="0"]')).toHaveCount(1)
  await expect(code.locator('.cpp-term', { hasText: /^main$/ })).toHaveCount(0)
  const box = page.locator('.cpp-term-box:popover-open')
  const first = terms.first()
  await first.click()
  await expect(box).toHaveCount(1)
  // the meaning is shown and read out, from its attribute
  const meaning = (await box.getAttribute('data-meaning')) ?? ''
  expect(meaning).toMatch(/\.$/)
  expect(await box.ariaSnapshot()).toContain(meaning)
  const at = await first.boundingBox()
  const shown = await box.boundingBox()
  expect(shown && at && shown.y >= at.y + at.height && shown.y - (at.y + at.height) < 20).toBe(true)
  await noViolation(page)
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await first.focus()
  await page.keyboard.press('ArrowRight')
  await expect(terms.nth(1)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(box).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(box).toHaveCount(0)
  await terms.nth(1).click()
  await expect(box).toHaveCount(1)
  await work.getByRole('heading', { name: 'Worked example' }).click()
  await expect(box).toHaveCount(0)
  // at each size the box stays inside the screen, its edges in view, by its term
  for (const width of [390, 320, 1593, 1970]) {
    await page.setViewportSize({ width, height: 844 }).then(() => page.waitForTimeout(300))
    const last = width === 390 ? await turnTo(work, terms.last()) : code.locator('.cpp-term:visible').last()
    await last.scrollIntoViewIfNeeded()
    await last.click()
    // read on the first frame it is drawn in: it already stands in its place there
    const at = await page.locator('.cpp-term-box:popover-open').evaluate(async b => {
      await new Promise(done => requestAnimationFrame(done))
      const r = b.getBoundingClientRect()
      const term = b.previousElementSibling?.getBoundingClientRect() ?? new DOMRect()
      return {
        inside: r.x >= 0 && r.right <= document.body.getBoundingClientRect().right && r.y >= 0 && r.bottom <= innerHeight,
        gap: r.y > term.y ? r.y - term.bottom : term.y - r.bottom
      }
    })
    expect(at.inside, `${width}`).toBe(true)
    expect(at.gap >= 0 && at.gap < 20, `${width}`).toBe(true)
    await page.keyboard.press('Escape')
  }
})

test("a trace item: every row typed, Check, then the run's table beside it, kept after a reload", async ({
  page
}) => {
  await setUp(page, 'trace')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  // how the table is filled, then the program beside its whole table, then what it prints
  await expect(work).toContainText('Each cell holds what')
  await expect(work.locator('table')).toHaveCount(0)
  await noViolation(page)
  await button(work, 'Next').click()
  await expect(work).not.toContainText('Each cell holds what')
  await expect(work.locator('thead th').first()).toHaveText('Line')
  await expect(work.locator('thead th code').first()).toHaveText(FIRST.trace.columns[0] ?? '')
  await noViolation(page)
  for (const [r, row] of FIRST.trace.rows.entries()) {
    await page.getByLabel(`Row ${r + 1}, line`, { exact: true }).fill(String(row.line))
    for (const [c, value] of row.values.entries())
      await page
        .getByLabel(`Row ${r + 1}, ${FIRST.trace.columns[c]}`, { exact: true })
        .fill(` ${value} `)
  }
  // what is typed stays over the parts and over a reload, which opens on the table
  await toPrinted(work)
  await button(work, 'Back').click()
  await expect(page.getByLabel('Row 1, line', { exact: true })).toHaveValue(String(FIRST.trace.rows[0]?.line))
  await page.waitForTimeout(1200)
  await page.reload()
  await expect(page.getByLabel('Row 1, line', { exact: true })).toHaveValue(String(FIRST.trace.rows[0]?.line))
  await toPrinted(work)
  await noViolation(page)
  await page.locator('#cpp-output').fill(FIRST.trace.output)
  await button(work, 'Check').click()
  await expect(work).toContainText('Right.')
  await expect(work).toContainText("The run's table")
  await expect(page.locator('p[role=status].sr-only')).toHaveText('Right.')
  await noViolation(page)
  await page.waitForTimeout(1200)
  await page.reload()
  await expect(work).toContainText('Your table')
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Changed example' })).toBeVisible()
})

for (const [name, size] of /** @type {const} */ ([
  ['a phone', { width: 390, height: 844 }],
  ['a monitor', { width: 1593, height: 793 }]
]))
  test(`on ${name} a trace missed is told a note at a time: its line lit with what it holds, no line moving, then the next item`, async ({
    page
  }) => {
    await page.setViewportSize(size)
    await setUp(page, 'traced')
    await page.goto(`${C}/work`)
    const work = page.locator('#cpp-work')
    const words = work.locator('.cpp-say')
    await expect(words).toHaveAttribute('data-part', /^1 of [2-9]$/)
    const parts = Number((await words.getAttribute('data-part'))?.at(-1))
    await expect(words).toContainText('Wrong.')
    await expect(work.locator('.cpp-shown')).toHaveCount(name === 'a phone' ? 0 : 1)
    await expect(work.locator('table, .cpp-num')).toHaveCount(0)
    /** @type {string[]} */
    const heights = []
    for (let n = 1; n <= parts; n++) {
      await expect(words).toHaveAttribute('data-part', `${n} of ${parts}`)
      // a question keeps its place before and after its answer
      await expect(page.locator('.bar-place')).toHaveText(`${KIND_1}, step 3 of 6`)
      await expect(page.locator('h1')).toHaveText(`${KIND_1}, step 3 of 6`)
      const program = work.locator('.cpp-shown')
      if (await program.count()) {
        expect(await program.locator('.cpp-line').count()).toBe(FIRST.trace.lines.length)
        // one line at most is lit, in view, its values from the run's own table
        const lit = program.locator('.cpp-lit')
        if (await lit.count()) {
          await expect(lit).toHaveCount(1)
          await expect(lit).toBeInViewport()
          const at = (await program.locator('.cpp-line').evaluateAll(all => all.findIndex(l => l.matches('.cpp-lit')))) + 1
          const values = FIRST.trace.rows.filter(r => r.line === at).flatMap(r => r.values)
          expect(values).toContain((await lit.locator('.cpp-holds > :not(.cpp-kept)').innerText()).split(' ').at(-1))
        }
        heights.push(await program.evaluate(p => String(p.scrollHeight)))
      }
      await noViolation(page)
      await button(work, 'Next').click()
    }
    expect(new Set(heights).size).toBe(1)
    await expect(work.getByRole('heading', { name: 'Changed example' })).toBeVisible()
  })

test('a trace item: I do not know shows the answer and when it comes back, and counts as wrong', async ({ page }) => {
  await setUp(page, 'trace')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await button(work, 'Next').click()
  await button(work, 'I do not know').click()
  await expect(work.locator('.q-answer')).toBeVisible()
  await expect(work).not.toContainText('Wrong.')
  await expect(work).toContainText('Back tomorrow.')
  expect((await stored(page)).recall.T1[0].right).toBe(false)
})

for (const [name, label, why] of /** @type {const} */ ([
  ['trace', 'Check', 'Fill the state table first.'],
  ['alone', 'Check', 'Write your program first.']
]))
  test(`Enter on arrival (${name}) records nothing: ${label} stays locked, its reason shown, while nothing is typed`, async ({
    page
  }) => {
    await setUp(page, name)
    await page.goto(`${C}/work`)
    const work = page.locator('#cpp-work')
    if (name === 'trace') {
      await button(work, 'Next').click()
      await toPrinted(work)
    }
    const press = button(work, label)
    await expect(press).toHaveAttribute('aria-disabled', 'true')
    await expect(work.locator('.why', { hasText: why }).first()).toBeVisible()
    const was = await stored(page)
    await press.focus()
    await page.keyboard.press('Enter')
    await expect(work).not.toContainText('Wrong.')
    expect((await stored(page)).recall).toEqual(was.recall)
    // one thing typed opens it
    if (name === 'trace') await page.locator('#cpp-output').fill('1')
    else await page.locator('#cpp-editor').fill('int main() {}\n')
    await expect(press).not.toHaveAttribute('aria-disabled', 'true')
    await expect(work.locator('.why', { hasText: why })).toHaveCount(0)
  })

test('a Parsons problem: Check locked with its reason until every line is placed; each place moves focus to the next line; in order with each blank filled passes', async ({
  page
}) => {
  await setUp(page, 'parsons')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'Parsons problem' })).toBeVisible()
  await noViolation(page)
  await expect(button(work, 'Check')).toHaveAttribute('aria-disabled', 'true')
  await expect(
    work.locator('.why', { hasText: 'Put every line in its place first.' })
  ).toBeVisible()
  const code = PARSONS.solution
  const moved = code.lines.flatMap((line, at) =>
    code.frame.includes(at) || !line.trim() ? [] : [at]
  )
  /** @param {number} at */
  const shown = at => {
    let text = code.lines[at] ?? ''
    for (const b of [...code.blanks].filter(b => b.line === at).sort((a, b) => b.from - a.from))
      text = text.slice(0, b.from) + '___' + text.slice(b.to)
    return text
  }
  // one placed wrongly, then taken out again
  const [first, second] = moved
  await work
    .locator('.cpp-pool-line', { hasText: shown(second ?? 0).trim() })
    .first()
    .click()
  await work.getByRole('button', { name: `Take out line ${(first ?? 0) + 1}` }).click()
  for (const [k, at] of moved.entries()) {
    await work
      .locator('.cpp-pool-line')
      .filter({ hasText: shown(at).trim() })
      .first()
      .click()
    if (k < moved.length - 1) await expect(work.locator('.cpp-pool-line').first()).toBeFocused()
  }
  await expect(work.locator('.cpp-pool-line')).toHaveCount(0)
  await expect(button(work, 'Check')).not.toHaveAttribute('aria-disabled', 'true')
  for (const [i, b] of code.blanks.entries())
    await page
      .getByLabel(`Blank ${i + 1}`, { exact: true })
      .fill((code.lines[b.line] ?? '').slice(b.from, b.to))
  await noViolation(page)
  await button(work, 'Check').click()
  await expect(work).toContainText('Right.')
  await expect(work).toContainText(
    `${PARSONS.examples.length + PARSONS.tests.length} of ${PARSONS.examples.length + PARSONS.tests.length} tests passed.`
  )
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Problem' })).toBeVisible()
})

test('the editor: Tab indents 4 spaces, Escape then Tab leaves; a program typed is kept when the screen is left', async ({
  page
}) => {
  await setUp(page, 'alone')
  await page.goto(`${C}/work`)
  const editor = page.locator('#cpp-editor')
  await editor.click()
  await page.keyboard.press('Tab')
  await page.keyboard.type('x')
  await expect(editor).toHaveValue('    x')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await expect(editor).not.toBeFocused()
  await expect(page.locator('.bar-back')).toHaveText('C++')
  await page.locator('.bar-back').click()
  await expect(page.locator('h1')).toHaveText('C++')
  await page.waitForTimeout(1200)
  await page.goto(`${C}/work`)
  await expect(page.locator('#cpp-editor')).toHaveValue('    x')
})

test("a problem: Run on the examples shows each output beside the expected one; the compiler's text verbatim", async ({
  page
}) => {
  await setUp(page, 'alone')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work).toContainText(ALONE.statement[0] ?? '')
  await page.locator('#cpp-editor').fill('int main() {}\n')
  await button(work, 'Run on the examples').click()
  await expect(work).toContainText('Example 1: given')
  await expect(work).toContainText('Nothing printed.')
  await noViolation(page)
  await page.unrouteAll()
  const error = "main.cpp:1:13: error: expected '}' at end of input"
  await stubRunner(page, { compile: error })
  await button(work, 'Run on the examples').click()
  await expect(work.locator('pre', { hasText: error })).toHaveText(error)
})

test('Tab indents each line of a selection by 4 spaces and keeps the selection', async ({
  page
}) => {
  await setUp(page, 'alone')
  await page.goto(`${C}/work`)
  const editor = page.locator('#cpp-editor')
  await editor.fill('a\nb\nc')
  await editor.evaluate(el => {
    if (el instanceof HTMLTextAreaElement) el.setSelectionRange(0, 3)
  })
  await page.keyboard.press('Tab')
  await expect(editor).toHaveValue('    a\n    b\nc')
  const selected = await editor.evaluate(el =>
    el instanceof HTMLTextAreaElement ? el.value.slice(el.selectionStart, el.selectionEnd) : ''
  )
  expect(selected).toBe('a\n    b')
})

test("a program's error text stands under the program, and a compile error lights the line it names", async ({
  page
}) => {
  const stderr = "terminate called after throwing an instance of 'std::out_of_range'"
  await setUp(page, 'alone', { stderr })
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await page.locator('#cpp-editor').fill('int main() {}\n')
  await button(work, 'Run on the examples').click()
  const error = work.locator('pre', { hasText: stderr }).first()
  await expect(error).toBeVisible()
  const under = (await error.boundingBox())?.y ?? 0
  const expected = (await work.getByText('Example 1: expected').boundingBox())?.y ?? 0
  expect(under).toBeLessThan(expected)
  await page.unrouteAll()
  const compile = "main.cpp:1:13: error: expected '}' at end of input"
  await stubRunner(page, { compile })
  await button(work, 'Check').click()
  await expect(work.locator('pre', { hasText: compile })).toBeVisible()
  await expect(work.locator('.cpp-lit')).toHaveText('int main() {}')
})

test('a kind with no never-tried problem left says it opens again once Eruko adds new problems, on the work list and its row', async ({
  page
}) => {
  await setUp(page, 'waits')
  await page.goto(`${C}/work`)
  await expect(page.locator('#cpp-work')).toContainText(
    `${KINDS[0]?.name} opens again once Eruko adds new problems to it.`
  )
  await noViolation(page)
  await page.goto(`${C}?view=all`)
  await expect(page.locator('.lessons details').first()).toBeAttached()
  await page.locator('.lessons details', { hasText: 'Opens again once Eruko adds new problems to it.' }).first().evaluate(d => d.setAttribute('open', ''))
  await expect(page.getByText('Opens again once Eruko adds new problems to it.')).toBeVisible()
})

test('Setup with a runner whose compiler differs from the one the course was built with runs every reference solution first', async ({
  page
}) => {
  test.setTimeout(60000)
  const version = 'g++ (GCC) 14.2.0'
  await setUp(page, null, { version })
  await page.goto(`${C}/start`)
  await page.locator('#cpp-user').fill('learner')
  await page.locator('#cpp-series').fill('abc')
  await button(page, 'Store').click()
  await expect(page.locator('#cpp-setup')).toContainText('AtCoder: user name learner')
  await page.goto(`${C}/work`)
  await expect
    .poll(async () => (await stored(page)).runtime?.version, { timeout: 30000 })
    .toBe(version)
  await expect(
    page.locator('#cpp-work').getByRole('heading', { name: 'A program traced line by line' })
  ).toBeVisible()
})

test('a problem written alone and right retires the kind, opens the next, and passes the turn to mixed practice', async ({
  page
}) => {
  await setUp(page, 'alone')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await page.locator('#cpp-editor').fill(textOf(ALONE))
  await button(work, 'Check').click()
  await expect(work.getByRole('heading', { name: 'Result' })).toBeVisible()
  await expect(work).toContainText('Right.')
  await expect(work).toContainText('The reference solution')
  await noViolation(page)
  // the turn passes to mixed practice, which now draws from the retired kind
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Problem' })).toBeVisible()
  const r = await stored(page)
  expect(r.course[0].retired).toBe(today)
  expect(r.course[1].part).toBe('example')
})

test('a wrong submit shows the first failed test, then the reference solution', async ({
  page
}) => {
  await setUp(page, 'alone')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await page.locator('#cpp-editor').fill('int main() {}\n')
  await button(work, 'Check').click()
  await expect(work).toContainText('Wrong.')
  await expect(work).toContainText(
    `0 of ${ALONE.examples.length + ALONE.tests.length} tests passed.`
  )
  // the failed test's input, what the program gave beside the answer, when it comes back, and the program
  await expect(work).toContainText(/What does it print for .*You wrote.*Answer.*Back tomorrow\./s)
  await expect(work.locator('.cpp-shown')).toHaveText('int main() {}')
  await expect(work.locator('.cpp-lit')).toHaveCount(0)
  await noViolation(page)
  // then the reference solution, a label at a time over its own lines
  await button(work, 'Next').click()
  await expect(work.locator('.cpp-say')).toContainText(ALONE.solution.labels[0]?.text.replaceAll('`', '') ?? '')
  await expect(work.locator('.cpp-shown .cpp-line')).toHaveCount(ALONE.solution.lines.length)
  await expect(work.locator('.cpp-lit').first()).toHaveText(ALONE.solution.lines[ALONE.solution.labels[0]?.at ?? 0] ?? '')
  await noViolation(page)
  await button(work, 'Back').click()
  await expect(work).toContainText('Wrong.')
})

test('Stop while the hidden tests run counts the submit as wrong', async ({ page }) => {
  await setUp(page, 'alone', { reach: 'hang' })
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await page.locator('#cpp-editor').fill('int main() { for (;;) {} }\n')
  await button(work, 'Check').click()
  await expect(work).toContainText('The hidden tests run.')
  await noViolation(page)
  await button(work, 'Stop').click()
  await expect(work).toContainText('Wrong.')
  await expect(work).toContainText('Stopped.')
  await expect(work).not.toContainText('tests passed')
})

test('a submit with the runner absent says how to start it, and the program waits', async ({
  page
}) => {
  await setUp(page, 'alone', { reach: 'down' })
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await page.locator('#cpp-editor').fill('int main() {}\n')
  await button(work, 'Check').click()
  await expect(page.locator('#cpp-runner-why')).toHaveText(RUNNER_DOWN)
  await expect(page.locator('#cpp-editor')).toHaveValue('int main() {}\n')
  await noViolation(page)
})

test('the practice submission, then the next contest typed, then the Contest screen above the list', async ({
  page
}) => {
  await setUp(page, 'practice')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'Practice contest', level: 3 })).toBeVisible()
  await noViolation(page)
  await button(work, 'Accepted').click()
  await expect(work.getByRole('heading', { name: 'Next contest' })).toBeVisible()
  await button(work, 'Store').click()
  await expect(page.locator('#cpp-next-why')).toHaveText('Type the date of the contest.')
  await noViolation(page)
  await page.locator('#cpp-date').fill('2099-11-07')
  await page.locator('#cpp-time').fill('13:00')
  await button(work, 'Store').click()
  await expect(work).toContainText('AtCoder Beginner Contest: Saturday 7 November, 13:00')
  const r = await stored(page)
  expect(r.server.next).toBe('2099-11-07T13:00')
  expect(r.practice).toBe(today)
})

test('on the contest day the contest is the whole plan', async ({ page }) => {
  await setUp(page, 'contestDay')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'Contest', level: 3 })).toBeVisible()
  await expect(work.getByRole('heading', { name: 'Problem' })).toHaveCount(0)
  await noViolation(page)
  // the course leads to the contest alone
  await page.goto(C)
  await expect(page.locator('.st-act .btn')).toHaveAttribute('href', /\/work$/)
})

test('the record pasted: refused when it is none, else the Reading screen, then the next contest', async ({
  page
}) => {
  await setUp(page, 'paste')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('link', { name: 'your contest record' })).toHaveAttribute(
    'href',
    'https://atcoder.jp/users/learner/history/json'
  )
  await page.locator('#cpp-paste').fill('not json')
  await button(work, 'Store').click()
  await expect(page.locator('#cpp-paste-why')).toHaveText(NOT_RECORD)
  await noViolation(page)
  const end = new Date(Date.now() - 86400000).toISOString()
  const row = {
    IsRated: true,
    ContestScreenName: 'abc430.contest.atcoder.jp',
    ContestName: 'AtCoder Beginner Contest 430',
    EndTime: end,
    InnerPerformance: 712,
    Performance: 712
  }
  await page.locator('#cpp-paste').fill(JSON.stringify([row]))
  await button(work, 'Store').click()
  await expect(work.getByRole('heading', { name: 'Reading' })).toBeVisible()
  await expect(work).toContainText('Not settled.')
  await noViolation(page)
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Next contest' })).toBeVisible()
  await page.locator('#cpp-date').fill('2099-11-14')
  await page.locator('#cpp-time').fill('13:00')
  await page.getByLabel('The series or its rating method changed').check()
  await page.locator('#cpp-series').fill('arc')
  await button(work, 'Store').click()
  await expect(work).toContainText('AtCoder Regular Contest: Saturday 14 November, 13:00')
  expect((await stored(page)).server.series).toBe('arc')
})

test('a new compiler the runner reports runs every reference solution first; one that fails is not used', async ({
  page
}) => {
  test.setTimeout(60000)
  const version = 'g++ (GCC) 17.1.0'
  await setUp(page, 'example', { version, wrong: textOf(PARSONS) })
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'New compiler' })).toBeVisible()
  await expect(work.getByRole('heading', { name: 'A new kind' })).toBeVisible({ timeout: 30000 })
  const r = await stored(page)
  expect(r.runtime.version).toBe(version)
  expect(r.runtime.refused).toEqual([PARSONS.id])
})

test('with nothing left, the work list says so and when the next item comes back, with one way back to the course', async ({
  page
}) => {
  await setUp(page, 'nothing')
  await page.goto(`${C}/work`)
  await expect(page.locator('#cpp-work')).toContainText('Nothing left.')
  await expect(page.locator('#cpp-work')).toContainText('The next item comes back on')
  await expect(page.getByRole('link', { name: 'Go to C++' })).toHaveCount(1)
})

const THEMES = ['light', 'dark', 'light-more', 'dark-more']
const WIDTHS = [390, 1440]
const PAGES = /** @type {[string, keyof typeof RECORDS | null][]} */ ([
  ['start', null],
  ['work', null],
  ['start', 'setUp'],
  ['start', 'practice'],
  ...Object.keys(RECORDS).map(n => /** @type {[string, keyof typeof RECORDS]} */ (['work', n])),
])

for (const theme of THEMES)
  for (const width of WIDTHS)
    test(`every C++ screen in the ${theme} theme at ${width}px: no axe violation, no sideways scroll, no page error`, async ({
      browser
    }) => {
      test.setTimeout(PAGES.length * 10000)
      /** @type {string[]} */
      const faults = []
      for (const [slug, name] of PAGES) {
        // each record in a browser of its own, since a record once opened is kept in its store
        const baseURL = test.info().project.use.baseURL ?? ''
        const context = await browser.newContext({
          baseURL,
          serviceWorkers: 'block',
          viewport: { width, height: 900 }
        })
        const page = await context.newPage()
        page.on('pageerror', e => faults.push(`${slug} (${name}): ${e.message}`))
        await page.addInitScript(t => localStorage.setItem('aether-theme', t), theme)
        await setUp(page, name)
        await page.goto(`${C}/${slug}`)
        await expect(page.locator('main.study h1')).toBeVisible()
        await expect(
          page.locator('#cpp-work .lrn-ss, #cpp-setup .lrn-ss, #cpp-setup p').first()
        ).toBeVisible()
        const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
        if (wide) faults.push(`${slug} (${name}): scrolls sideways`)
        const { violations } = await new AxeBuilder({ page }).analyze()
        for (const v of violations) faults.push(`${slug} (${name}): ${v.id} (${v.nodes.length})`)
        await context.close()
      }
      expect(faults).toEqual([])
    })

test('the changed example: the changed line named, what you expect typed, Run shows what it prints and the lines that differ; Next goes on to the Parsons problem', async ({
  page
}) => {
  const change = FIRST.change
  if (!change) throw new Error('kind 1 holds a changed example')
  await setUp(page, 'change')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'Changed example' })).toBeVisible()
  await expect(work).toContainText(
    change.at >= 0 ? `Line ${change.at + 1} is changed.` : 'Its input is changed.'
  )
  // Run waits for a prediction; nothing is edited
  await expect(work.locator('#cpp-editor')).toHaveCount(0)
  await expect(button(work, 'Run')).toHaveAttribute('aria-disabled', 'true')
  await page.locator('#cpp-output').fill('no such output')
  await noViolation(page)
  await button(work, 'Run').click()
  await expect(work).toContainText('Lines that differ: 1')
  await expect(work.locator('.q-put', { hasText: 'You wrote' })).toContainText('no such output')
  await expect(work.locator('.q-answer')).toHaveText(change.output.trim())
  if (change.at >= 0) await expect(work.locator('.cpp-lit')).toContainText(change.lines[change.at]?.trim() ?? '')
  await noViolation(page)
  await nextItem(work)
  await expect(work.getByRole('heading', { name: 'Parsons problem' })).toBeVisible()
  const r = await stored(page)
  expect(r.course[0].part).toBe('parsons')
  expect(Object.keys(r.recall)).toEqual(['T1'])
})

test('a bug item: the failing test shown, the line at fault pressed, its cause picked, the fix checked against every hidden test; the result names the cause and its group in the worked example', async ({
  page
}) => {
  const problem = BUG_KIND.problems[BUG.problem]
  if (!problem) throw new Error('the bug item names a problem of its kind')
  await setUp(page, 'bug')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  await expect(work.getByRole('heading', { name: 'Bug item' })).toBeVisible()
  await expect(work).toContainText(BUG.test.expected.trim().split('\n')[0] ?? '')
  await expect(work).toContainText(BUG.wrong.trim())
  await noViolation(page)
  await work.getByRole('button', { name: `Line ${BUG.line + 1}`, exact: true }).click()
  await expect(work).toContainText(`Right. Line ${BUG.line + 1} is at fault.`)
  await noViolation(page)
  await button(work, causeWords(BUG.cause).replaceAll('`', '')).click()
  await expect(work).toContainText(`Right. ${causeWords(BUG.cause).replaceAll('`', '')}`)
  const editor = page.locator('#cpp-editor')
  await expect(editor).toHaveValue(new RegExp(BUG.wrong.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  await editor.fill(`${problem.solution.lines.join('\n')}\n`)
  await noViolation(page)
  await button(work, 'Check').click()
  await expect(work.getByRole('heading', { name: 'Result' })).toBeVisible()
  await expect(work).toContainText('Right.')
  await expect(work).toContainText('The cause')
  await expect(work).toContainText('Its group in the worked example')
  await noViolation(page)
  const r = await stored(page)
  expect(r.recall[`B${BUG_KIND.id}`]?.[0]?.right).toBe(true)
  expect(r.bugs).toEqual([{ id: BUG.id, date: today, right: true }])
  // the next kind opens once the bug item is answered
  const at = r.course.findIndex((/** @type {{ kind: number }} */ k) => k.kind === BUG_KIND.id)
  expect(r.course[at + 1].opened).toBe(today)
})

test('a bug item: a wrong line shows the right one, and the item is wrong whatever the fix', async ({
  page
}) => {
  const problem = BUG_KIND.problems[BUG.problem]
  if (!problem) throw new Error('the bug item names a problem of its kind')
  await setUp(page, 'bug')
  await page.goto(`${C}/work`)
  const work = page.locator('#cpp-work')
  const other = BUG.line === 0 ? 1 : BUG.line - 1
  await work.getByRole('button', { name: `Line ${other + 1}`, exact: true }).click()
  await expect(work.locator('.q-put', { hasText: 'You wrote' }).first()).toContainText(problem.solution.lines[other]?.trim() ?? '')
  await expect(work.locator('.q-answer').first()).toHaveText(BUG.wrong.trim())
  await expect(work.locator('.cpp-lit')).toHaveText(BUG.wrong)
  await button(work, causeWords(BUG.cause).replaceAll('`', '')).click()
  await page.locator('#cpp-editor').fill(`${problem.solution.lines.join('\n')}\n`)
  // the first press stands after a reload
  await page.reload()
  await expect(work.locator('.q-put', { hasText: 'You wrote' }).first()).toContainText(problem.solution.lines[other]?.trim() ?? '')
  await expect(work.locator('.q-answer').first()).toHaveText(BUG.wrong.trim())
  await page.locator('#cpp-editor').fill(`${problem.solution.lines.join('\n')}\n`)
  await button(work, 'Check').click()
  await expect(work.getByRole('heading', { name: 'Result' })).toBeVisible()
  // every test passed, though the item is wrong
  await expect(work).not.toContainText('Stopped.')
  await expect(work).toContainText('tests passed.')
  const r = await stored(page)
  expect(r.recall[`B${BUG_KIND.id}`]?.[0]?.right).toBe(false)
})

// Every move a learner makes on Arithmetic's pages, and axe on each page. A record some way into
// the course is put in the browser's key store before the page opens (arithmetic-records.mjs); the
// app takes it over.
import { addDays, studyDay } from '../src/kernel/days.logic.js'
import { FACTS_PART, factSet } from '../src/kernel/facts.logic.js'
import { mathsStep } from '../src/kernel/maths-session.logic.js'
import { decodeArithmetic } from '../src/units/arithmetic/core/decode.logic.js'
import { MATH_PART } from '../src/units/arithmetic/core/entry.logic.js'
import { kept } from './lesson-steps.mjs'
import { lastPart } from './parts.mjs'
import { test, expect } from './test.mjs'
import AxeBuilder from '@axe-core/playwright'
import { factsRecord, factsSheet, mathDue, mathPlainFirst, mathRecord, sectionTestRecord } from './arithmetic-records.mjs'

const R = 'explore/mathematics/arithmetic'

/**
 * Open the app on a record: each part's JSON under its key, before the page's own code runs.
 * @param {import('@playwright/test').Page} page
 * @param {Record<string, unknown>} parts
 */
async function withRecord(page, parts) {
  await page.addInitScript(
    pairs => {
      for (const [key, text] of pairs) localStorage.setItem(key, text)
    },
    Object.entries(parts).map(
      ([key, value]) => /** @type {[string, string]} */ ([key, JSON.stringify(value)])
    )
  )
}

/**
 * Reload once the record has been written (a write follows a change within 400 ms).
 * @param {import('@playwright/test').Page} page
 */
async function reloadKept(page) {
  await page.waitForTimeout(1200)
  await page.reload()
}

/**
 * The visible button of `name` inside `scope`.
 * @param {import('@playwright/test').Locator | import('@playwright/test').Page} scope
 * @param {string | RegExp} name
 */
const button = (scope, name) => scope.getByRole('button', { name }).locator('visible=true').first()

test("Home's one button goes on with the course, as its own page does", async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: mathRecord(), [FACTS_PART.key]: factsRecord() })
  await page.goto(R)
  await expect(page.locator('h1')).toHaveText('Arithmetic')
  const go = page.locator('main .btn-primary')
  const to = await go.getAttribute('href')
  await page.goto('./')
  await expect(page.locator('h1')).toHaveText('Arithmetic')
  await expect(go).toHaveCount(1)
  await expect(go).toHaveAttribute('href', to ?? '')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

test('a page done every session, with nothing left on it, ends in one button to what is next', async ({
  page
}) => {
  await withRecord(page, { [MATH_PART.key]: mathRecord() })
  await page.goto(`${R}/end-level`)
  await expect(page.locator('h1')).toBeVisible()
  const next = page.locator('.lrn-way-on a.btn-primary')
  await expect(next).toHaveCount(1)
  await expect(next).toHaveText(/^Next /)
  await next.click()
  await expect(page.locator('main.study')).toBeVisible()
  await expect(page).not.toHaveURL(/end-level/)
})

test('mixed practice: a proof, its mark changed, the next problem, and a reload keeps the phase', async ({
  page
}) => {
  await withRecord(page, { [MATH_PART.key]: mathRecord(), [FACTS_PART.key]: factsRecord() })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  await expect(practice.getByRole('heading', { name: 'Question 1 of 3' })).toBeVisible()
  await button(practice, 'Show the published proof').click()
  await expect(practice.getByRole('list', { name: 'Published proof' })).toBeVisible()
  await lastPart(page)
  await button(practice, 'Right').click()
  await expect(practice).toContainText(/Right\. Back (tomorrow|in \d+ days)\./)
  // Answered, it is still the first question, until Next.
  await expect(practice.getByRole('heading', { name: 'Question 1 of 3' })).toBeVisible()
  await reloadKept(page)
  await expect(practice).toContainText(/Right\. Back (tomorrow|in \d+ days)\./)
  await lastPart(page)
  await button(practice, 'Change the last mark to Wrong').click()
  await expect(practice).toContainText('Wrong. Again today until right, then tomorrow.')
  // The solution, and where it is taught, are the next part.
  await expect(practice.getByRole('list', { name: 'Solution' })).toBeHidden()
  await button(practice, /^Next$/).click()
  await expect(practice).toContainText('Read how it works:')
  await expect(practice.getByRole('list', { name: 'Solution' })).toBeVisible()
  // The changed mark is what the record keeps.
  await reloadKept(page)
  await expect(practice).toContainText('Wrong. Again today until right, then tomorrow.')
  await lastPart(page)
  await button(practice, /^Next$/).click()
  await expect(practice).not.toContainText('Wrong.')
  await expect(practice.getByRole('heading', { name: 'Question 2 of 3' })).toBeVisible()
  await expect(practice).toContainText('Put your notes away.')
})

test('a section done a week ago ends on its test row, which opens mixed practice on the test', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: sectionTestRecord() })
  await page.goto(`${R}?view=all`)
  await page.locator('.lessons details', { hasText: 'Whole numbers' }).evaluate(d => d.setAttribute('open', ''))
  const row = page.getByRole('link', { name: /Section test/ })
  await expect(row).toBeVisible()
  await row.click()
  await expect(page).toHaveURL(/\/mixed-practice$/)
  await expect(page.locator('#ar-practice')).toContainText(/Section test, \d+ questions left/)
  // The test waits on this page, so its foot offers no way on, least of all to itself.
  await expect(page.locator('.lrn-way-on')).toHaveCount(0)
})

test('mixed practice: a typed answer checked, a typo typed once more, a second miss wrong', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: mathPlainFirst() })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  // No answer is shown before one is typed and checked.
  await expect(button(practice, 'Show the answer')).toHaveCount(0)
  await button(practice, 'Check').click()
  await expect(page.locator('p[role=status].sr-only')).toHaveText('Type your answer first.')
  await practice.getByLabel('Your answer').fill('zzz')
  await button(practice, 'Check').click()
  await expect(practice).toContainText('You wrotezzz')
  await expect(practice).toContainText('Wrong.')
  await expect(practice).not.toContainText('Answer')
  // The first miss is kept through a reload.
  await reloadKept(page)
  await expect(practice).toContainText('You wrotezzz')
  await expect(practice).not.toContainText('Answer')
  await button(practice, 'I made a typo').click()
  await expect(practice.getByLabel('Your answer, typed again')).toBeFocused()
  await practice.getByLabel('Your answer, typed again').fill('zzz')
  await button(practice, 'Check').click()
  // The first part: the verdict, both values side by side, when it returns. No line through the
  // learner's own, and the solution on the next part.
  await expect(practice).toContainText(/Wrong\.\s*You wrotezzz\s*Answer8\s?000\s*Again today until right, then tomorrow\./)
  await expect(practice.locator('.q-own')).toHaveText('zzz')
  await expect(practice.locator('s')).toHaveCount(0)
  await expect(practice.getByRole('list', { name: 'Solution' })).toBeHidden()
  // The app marked it: no Change the last mark.
  await expect(button(practice, /Change the last mark/)).toHaveCount(0)
  await lastPart(page)
  await expect(button(practice, /Change the last mark/)).toHaveCount(0)
  await expect(practice.getByRole('list', { name: 'Solution' })).toBeVisible()
  // The miss, the typed answer and its solution stand after a reload.
  await reloadKept(page)
  await expect(practice.locator('.q-own')).toHaveText('zzz')
  await expect(practice).toContainText(/Wrong\.\s*You wrote.*Answer.*Again today until right, then tomorrow\./s)
})

test('mixed practice: an answer asked for on paper stands under its name, and nothing is called wrong', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: mathRecord(), [FACTS_PART.key]: factsRecord() })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  await button(practice, 'I do not know').click()
  await expect(practice).toContainText('Again today until right, then tomorrow.')
  await expect(practice).not.toContainText('Wrong.')
  await expect(practice.locator('.q-slot')).toHaveCount(0)
})

test('mixed practice: an answer read as wrong may be counted as right from the report, and only then changes the record', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: mathPlainFirst() })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  const report = page.getByRole('button', { name: 'Report a problem' })
  // Nothing marked, nothing to overrule.
  await report.click()
  await expect(page.locator('#letter')).toBeVisible()
  await expect(button(page.locator('#letter'), 'Count it as right')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await practice.getByLabel('Your answer').fill('zzz')
  await button(practice, 'Check').click()
  await button(practice, 'Show the answer').click()
  await expect(practice).toContainText(/Wrong\.\s*You wrote.*Answer.*Again today until right, then tomorrow\./s)
  await page.waitForTimeout(1200)
  const wrong = await kept(page, MATH_PART.key)
  await report.click()
  await expect(page.locator('#letter')).toContainText('Yours: zzz')
  await button(page.locator('#letter'), 'Keep it as wrong').click()
  await expect(page.locator('#letter')).toBeHidden()
  await page.waitForTimeout(1200)
  expect(await kept(page, MATH_PART.key)).toEqual(wrong)
  await report.click()
  await button(page.locator('#letter'), 'Count it as right').click()
  await expect(practice).toContainText('Right, by your mark.')
  await page.waitForTimeout(1200)
  // The record is the one the same change of mark leaves anywhere else.
  const said = mathsStep(decodeArithmetic(wrong), { t: 'mix-change', problem: { id: wrong.mix.id, kind: wrong.mix.id.replace(/-p\d+$/, '') }, lost: null, day: studyDay(Date.now()) })
  expect(decodeArithmetic(await kept(page, MATH_PART.key))).toEqual(decodeArithmetic(said.record))
  // And it can be taken back.
  await lastPart(page)
  await button(practice, 'Change the last mark to Wrong').click()
  await expect(practice).toContainText(/Wrong\.\s*You wrote.*Answer.*Again today until right, then tomorrow\./s)
})

test('mixed practice: a typo typed right counts right', async ({ page }) => {
  const today = studyDay(Date.now())
  await withRecord(page, {
    [MATH_PART.key]: { retired: { 't1-k1': addDays(today, -5) }, draft: { 'miss:t1-k1-p01': '73 2466' } }
  })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  await expect(practice).toContainText('You wrote73 2466')
  await button(practice, 'I made a typo').click()
  await practice.getByLabel('Your answer, typed again').fill('73246')
  await button(practice, 'Check').click()
  await expect(practice).toContainText(/Right\. Back (tomorrow|in \d+ days)\./)
  await expect(button(practice, /Change the last mark/)).toHaveCount(0)
})

test('mixed practice before any facts sheet passes allows a calculator where the problem says yes', async ({
  page
}) => {
  // Whole-number classes: every problem of its one kind is marked yes; no facts record at all.
  await withRecord(page, { [MATH_PART.key]: { retired: { 't58-k1': addDays(studyDay(Date.now()), -5) } } })
  await page.goto(`${R}/mixed-practice`)
  await expect(page.locator('#ar-practice')).toContainText('Calculator: yes. Put your notes away.')
})

test('mixed practice before any kind is retired says where problems come from', async ({
  page
}) => {
  await page.goto(`${R}/mixed-practice`)
  await expect(page.locator('#ar-practice')).toContainText('Nothing to practise now.')
  await page.locator('#ar-practice').getByRole('link', { name: 'Arithmetic' }).click()
  await expect(page.locator('h1')).toHaveText('Arithmetic')
})

/** The answer to the fact on the card. @param {import('@playwright/test').Locator} facts */
async function factAnswer(facts) {
  const [, a = '0', op, b = '0'] = /(\d+)\s*(\D)\s*(\d+)/.exec((await facts.locator('.q-ask').textContent()) ?? '') ?? []
  const [x, y] = [Number(a), Number(b)]
  return String(op === '×' ? x * y : op === '+' ? x + y : op === '÷' ? x / y : x - y)
}

test('number facts: a timed sheet in hand goes on at its first blank, one fact at a time, and says its errors at the end', async ({
  page
}) => {
  test.slow()
  const sheet = factsSheet()
  // Three left: the last ones, a digit wrong in the fourth, and the rest right.
  sheet.sheet.answers = sheet.sheet.rows.slice(0, 118).map(([, a], i) => (i === 3 ? '7' : String(a)))
  sheet.sheet.page = 10
  await withRecord(page, { [MATH_PART.key]: mathRecord(), [FACTS_PART.key]: sheet })
  await page.goto(`${R}/number-facts`)
  const facts = page.locator('#ar-facts')
  await expect(facts.getByRole('heading', { name: 'Multiplication: timed sheet, 121 facts. Question 119 of 121' })).toBeAttached()
  await expect(page.locator('.bar')).toContainText('Question 119 of 121')
  await expect(facts.getByLabel('Your answer')).toHaveCount(1)
  // Nothing typed is nothing given.
  await button(facts, 'Next').click()
  await expect(page.locator('p[role=status].sr-only')).toHaveText('Type your answer first.')
  await facts.getByLabel('Your answer').fill(await factAnswer(facts))
  await facts.getByLabel('Your answer').press('Enter')
  await expect(page.locator('.bar')).toContainText('Question 120 of 121')
  await expect(facts.getByLabel('Your answer')).toBeFocused()
  await expect(facts).not.toContainText('Right.')
  await reloadKept(page)
  await expect(page.locator('.bar')).toContainText('Question 120 of 121')
  await button(facts, 'I do not know').click()
  await facts.getByLabel('Your answer').fill(await factAnswer(facts))
  await button(facts, 'Check').click()
  await expect(facts).toContainText('119 right.')
  await expect(facts).toContainText('2 wrong.')
  await expect(facts).toContainText('Time:')
  await expect(facts).toContainText('Rate:')
  await expect(facts).toContainText('you wrote 7')
  await expect(facts).toContainText('you wrote nothing')
  const { timed } = (await kept(page, FACTS_PART.key)).multiplication
  expect(timed.at(-1).errors).toBe(2)
  await facts.getByRole('link', { name: 'Finish' }).click()
  await expect.poll(async () => (await kept(page, FACTS_PART.key)).sheet ?? null).toBeNull()
})

test('number facts: an untimed sheet starts from the plan, says each verdict at once, and keeps its place', async ({ page }) => {
  await page.goto(`${R}/number-facts`)
  const facts = page.locator('#ar-facts')
  await button(facts, 'Start the untimed addition sheet').click()
  await expect(facts.getByRole('heading', { name: /^Addition: untimed sheet/ })).toBeAttached()
  await expect(facts.getByLabel('Your answer')).toBeFocused()
  // It does not say it sets the bar while it is worked.
  await expect(facts).toContainText('Get every fact right.')
  await expect(facts).not.toContainText('must take no longer')
  await facts.getByLabel('Your answer').fill(await factAnswer(facts))
  await button(facts, 'Check').click()
  await expect(facts).toContainText('Right.')
  await button(facts, 'Next').click()
  // A letter types nothing, and a wrong number is wrong.
  await facts.getByLabel('Your answer').pressSequentially('9o9')
  await expect(facts.getByLabel('Your answer')).toHaveValue('99')
  await facts.getByLabel('Your answer').press('Enter')
  await expect(facts).toContainText('Wrong.')
  await expect(facts.locator('.q-own')).toHaveText('99')
  await reloadKept(page)
  await expect(page.locator('.bar')).toContainText('Question 3 of 121')
})

test('number facts: a slip repeats only the facts missed, and the bar is named after the untimed sheet', async ({
  page
}) => {
  await withRecord(page, {
    [FACTS_PART.key]: {
      addition: { misses: ['2 + 3', '4 + 4'], missFrom: 'untimed', untimedSeconds: 300 }
    }
  })
  await page.goto(`${R}/number-facts`)
  const facts = page.locator('#ar-facts')
  await expect(facts.locator('ul.lrn-ss-plan li').first()).toContainText('2 facts you missed next.')
  await button(facts, 'Drill the addition facts you missed').click()
  await expect(facts.getByRole('heading', { name: 'Addition: the 2 facts you missed. Question 1 of 2' })).toBeAttached()
  await expect(facts).not.toContainText('must take no longer')
  for (let i = 0; i < 2; i++) {
    await facts.getByLabel('Your answer').fill(await factAnswer(facts))
    await facts.getByLabel('Your answer').press('Enter')
    await expect(facts).toContainText('Right.')
    await button(facts, 'Next').click()
  }
  await expect(facts).toContainText('2 right.')
  await expect(facts).not.toContainText('wrong.')
  await expect(facts).toContainText(
    'Next: the timed sheet. It must take no longer than your untimed sheet: 5 min 0 s.'
  )
  await button(facts, 'Go on').click()
  await expect(facts.locator('ul.lrn-ss-plan li').first()).toContainText(
    'Timed sheet next.'
  )
})

/** Each page, on a first visit and some way into the course. */
const PAGES = [
  ['number-facts', false],
  ['mixed-practice', false],
  ['place-value', false],
  ['order-and-addition', false],
  ['natural-numbers-from-the-axioms', false],
  ['number-facts', true],
  ['mixed-practice', true],
  ['order-and-multiplication', true],
  ['laws-of-addition-and-multiplication', true]
]

for (const [slug, held] of PAGES)
  test(`${slug}${held ? ' with a record' : ''} has no accessibility violation axe finds`, async ({
    page
  }) => {
    if (held)
      await withRecord(page, { [MATH_PART.key]: mathRecord(), [FACTS_PART.key]: factsSheet() })
    await page.goto(`${R}/${slug}`)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('main.study')).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })

test('the number facts stand first in All lessons and open their page', async ({ page }) => {
  await withRecord(page, mathDue(0))
  await page.goto(`${R}?view=all`)
  const parts = page.locator('.lessons details')
  await expect(parts.first()).toContainText('Number facts')
  await expect(parts.first().locator('a')).toHaveAttribute('href', new RegExp(`/${R}/number-facts$`))
})

test('the first visit begins with the first lesson', async ({ page }) => {
  await page.goto(R)
  await expect(page.locator('main .btn-primary')).toHaveCount(1)
  await expect(page.locator('main .btn-primary')).toHaveAttribute('href', /\/place-value$/)
})

test('number facts: a passed sheet with no dated line names no date, and a sheet with no time kept shows none', async ({
  page
}) => {
  const now = Date.now()
  const passed = { clean: 1, timed: [{ time: 2, errors: 0 }] }
  await withRecord(page, {
    [FACTS_PART.key]: {
      addition: passed,
      subtraction: { clean: 1 },
      sheet: {
        op: 'subtraction',
        timed: true,
        rows: factSet('subtraction'),
        answers: factSet('subtraction').map(([, a]) => String(a)),
        page: 0,
        elapsed: 50000,
        at: now,
        result: { errors: 0, seconds: 50, last: { time: 1, errors: 0 } }
      }
    }
  })
  await page.goto(`${R}/number-facts`)
  const facts = page.locator('#ar-facts')
  await expect(facts).toContainText('Time: 0 min 50 s.')
  await expect(facts).toContainText('Next: the timed sheet.')
  await expect(facts).not.toContainText('NaN')
  await expect(facts).not.toContainText('undefined')
  await expect(facts).not.toContainText('0 min 0 s')
  await button(facts, 'Go on').click()
  await expect(facts.locator('li', { hasText: 'Addition' })).toContainText('Passed.')
  await expect(facts).not.toContainText('Invalid Date')
})

test('mixed practice: a mark held with no dated line is not kept, so the problem is asked again with no Invalid Date', async ({
  page
}) => {
  const today = studyDay(Date.now())
  await withRecord(page, {
    [MATH_PART.key]: {
      retired: { 't1-k1': addDays(today, -5) },
      mix: { day: today, id: 't1-k1-p01', phase: 'right' }
    }
  })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  await expect(practice.getByRole('heading', { name: 'Question 1 of 1' })).toBeVisible()
  await expect(practice).not.toContainText('Invalid Date')
  await expect(button(practice, 'Check')).toBeVisible()
  await expect(button(practice, /Change the last mark/)).toHaveCount(0)
})

test('the end level opens line by line: Sums on the addition set, the rest waiting, the facts drilled first', async ({
  page
}) => {
  // Addition passed; multiplication still in drill, so its sheet takes the day's hour first.
  await withRecord(page, { [FACTS_PART.key]: factsRecord() })
  await page.goto(`${R}/end-level`)
  const main = page.locator('main')
  const row = (/** @type {string} */ name) => main.locator('li', { has: page.getByText(name, { exact: true }) })
  await expect(row('Sums')).toContainText('Untimed sheet next.')
  await expect(row('Facts')).toContainText('Opens once you pass the multiplication facts.')
  await expect(row('Primes')).toContainText('Opens once you pass every set of number facts and finish Number theory.')
  await expect(main).toContainText('The number facts come first today.')
  await expect(button(main, /^Start/)).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([])
})

/**
 * Whether the focused element stands inside the window.
 * @param {import('@playwright/test').Page} page
 */
test("mixed practice's last Next ends the day: focus is on what was right, the status line says it, and Finish leads Home", async ({
  page
}) => {
  await withRecord(page, { [MATH_PART.key]: mathPlainFirst(), [FACTS_PART.key]: factsRecord() })
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  const status = page.locator('p[role=status].sr-only')
  // 64 × 125, then counting 300 more from 72 946, each typed and checked right.
  await practice.getByLabel('Your answer').fill('8000')
  await practice.getByLabel('Your answer').press('Enter')
  await lastPart(page)
  await button(practice, /^Next$/).press('Enter')
  // A new problem says itself, never the last verdict.
  await expect(status).toHaveText('Question 2 of 2')
  await practice.getByLabel('Your answer').fill('73246')
  await practice.getByLabel('Your answer').press('Enter')
  await lastPart(page)
  await button(practice, /^Next$/).press('Enter')
  await expect(practice.getByRole('heading', { name: '2 right.' })).toBeFocused()
  await expect(status).toHaveText('2 right.')
  await expect(practice).not.toContainText('wrong.')
  await reloadKept(page)
  await expect(practice.getByRole('heading', { name: '2 right.' })).toBeVisible()
  // The day's end is a card: Finish, then Report, in its foot; the sign beside the words.
  const [card, words, sign, report] = await Promise.all(['.page-col', '.q-end h2', '.sign-big', '.report'].map(x => page.locator(`main ${x}`).boundingBox()))
  const finish = await practice.getByRole('link', { name: 'Finish' }).boundingBox()
  if (!card || !words || !sign || !report || !finish) throw new Error('no card, sign, Report or Finish')
  expect(sign.x).toBeGreaterThan(words.x + words.width)
  expect(sign.x + sign.width).toBeLessThan(card.x + card.width)
  expect(report.x + report.width).toBeLessThan(card.x + card.width)
  expect(report.y + report.height).toBeLessThan(card.y + card.height)
  expect(Math.abs(report.y + report.height / 2 - finish.y - finish.height / 2)).toBeLessThanOrEqual(1)
  await practice.getByRole('link', { name: 'Finish' }).click()
  await expect(page).toHaveURL(/\/eruko\/$/)
})

test('the day asks 20 questions, counted through a reload; what was wrong is asked again before it ends, and more only when asked for', async ({
  page
}) => {
  await withRecord(page, mathDue(40, 18))
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  const at = (/** @type {string} */ name) => expect(practice.getByRole('heading', { name, exact: true })).toBeVisible()
  await at('Question 19 of 20')
  await button(practice, 'I do not know').click()
  await expect(practice).toContainText('Again today until right, then tomorrow.')
  await at('Question 19 of 20')
  // The miss is in the record before Next is pressed, and the count with it.
  await reloadKept(page)
  await at('Question 19 of 20')
  await expect(practice).toContainText('Again today until right, then tomorrow.')
  await lastPart(page)
  await button(practice, /^Next$/).click()
  await at('Question 20 of 20')
  await reloadKept(page)
  await at('Question 20 of 20')
  await button(practice, 'I do not know').click()
  await lastPart(page)
  await button(practice, /^Next$/).click()
  // The 20 are asked: what was wrong comes again, and nothing new.
  await at('Asked again, 2 questions left')
  await page.goto(`${R}/mixed-practice`)
  await at('Asked again, 2 questions left')
})

test("the day's 20 done: the end says so, and Mixed practice beside Finish asks 20 more", async ({ page }) => {
  await withRecord(page, mathDue(45, 20))
  await page.goto(`${R}/mixed-practice`)
  const practice = page.locator('#ar-practice')
  await expect(practice.getByRole('heading', { name: '20 right.' })).toBeVisible()
  // No count of what waits, and the way on is the quiet one.
  await expect(practice).not.toContainText('25')
  await expect(page.locator('main .btn-primary:visible')).toHaveCount(1)
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([])
  await button(practice, 'Mixed practice').click()
  await expect(practice.getByRole('heading', { name: 'Question 1 of 20' })).toBeFocused()
})

for (const begun of [true, false])
  test(`the end of the number facts, ${begun ? 'a lesson done: Mixed practice beside Finish, whose way back names the course' : 'no lesson done: Finish alone'}`, async ({ page }) => {
    const passed = { clean: 1, timed: [{ time: 2, errors: 0 }] }
    const rows = factSet('addition')
    await withRecord(page, {
      ...(begun ? { [MATH_PART.key]: mathRecord() } : {}),
      [FACTS_PART.key]: {
        addition: passed,
        subtraction: passed,
        multiplication: passed,
        division: passed,
        sheet: { op: 'addition', timed: true, rows, answers: rows.map(([, a]) => String(a)), page: 0, elapsed: 50000, at: Date.now(), result: { errors: 0, seconds: 50 } }
      }
    })
    await page.goto(`${R}/number-facts`)
    const facts = page.locator('#ar-facts')
    await expect(facts.getByRole('link', { name: 'Finish' })).toHaveClass(/btn-primary/)
    await expect(page.locator('.bar-back')).toHaveText('Arithmetic')
    const more = facts.getByRole('link', { name: 'Mixed practice' })
    await expect(more).toHaveCount(begun ? 1 : 0)
    if (!begun) return
    await expect(more).not.toHaveClass(/btn-primary/)
    await more.click()
    await expect(page).toHaveURL(/\/arithmetic\/mixed-practice$/)
    await expect(page.locator('.bar-back')).toHaveText('Arithmetic')
  })


test('the end of a first day asks once when the learner studies next; Settings changes or deletes the answer', async ({ page }) => {
  await withRecord(page, mathDue(45, 20))
  await page.goto(`${R}/mixed-practice`)
  const next = page.getByRole('textbox', { name: 'When will you study next?' })
  await expect(page.locator('.plan')).toContainText('Stays on this device.')
  await next.fill('After lunch, I study.')
  // Finish keeps what is written: nothing else to press, and Home does not ask again.
  await expect(page.locator('.plan button')).toHaveCount(0)
  await page.getByRole('link', { name: 'Finish' }).click()
  await expect(page.locator('.st-act .btn')).toBeVisible()
  await expect(next).toHaveCount(0)
  const plan = page.getByRole('group', { name: 'Your plan' }).getByRole('textbox', { name: 'Your plan' })
  await page.goto('settings')
  await expect(plan).toHaveValue('After lunch, I study.')
  await plan.fill('')
  await plan.press('Tab')
  await reloadKept(page)
  await expect(plan).toHaveValue('')
})

test('the question on the next study may be left empty: Finish ends the day, and it is not asked again', async ({ page }) => {
  await withRecord(page, mathDue(45, 20))
  await page.goto(`${R}/mixed-practice`)
  await expect(page.locator('.plan')).toBeVisible()
  await page.getByRole('link', { name: 'Finish' }).click()
  await expect(page.locator('.st-act .btn')).toBeVisible()
  await expect(page.locator('.plan')).toHaveCount(0)
  await reloadKept(page)
  await page.goto(`${R}/mixed-practice`)
  await expect(page.getByRole('link', { name: 'Finish' })).toBeVisible()
  await expect(page.locator('.plan')).toHaveCount(0)
})

test('the plans an older Eruko kept, one a course, are each there under its name', async ({ page }) => {
  await withRecord(page, { 'aether-plans': { [R]: 'After lunch, I study.', [`${R}-gone`]: 'On Sundays.' } })
  await page.goto('settings')
  const plan = page.getByRole('group', { name: 'Your plan' })
  await expect(plan.getByRole('textbox', { name: 'Arithmetic' })).toHaveValue('After lunch, I study.')
  await expect(plan.getByRole('textbox', { name: 'Your plan' })).toHaveValue('On Sundays.')
})

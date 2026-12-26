// Every move a learner makes on Augustus's pages, and axe on each page and each state of the life's
// page. A record some way into the course is put in the browser's key store before the page opens
// (augustus-records.mjs); the app takes it over.
import { LIVES_PART } from '../src/units/augustus/core/entry.logic.js'
import { test, expect } from './test.mjs'
import AxeBuilder from '@axe-core/playwright'
import { RECORDS } from './augustus-records.mjs'

const R = 'explore/biography/augustus'
/** The page is named by where the item in hand stands, as the bar says it. */
const PLACE =
  /^(Lesson \d+, step \d+ of \d+|Tell the whole life|Question \d+ of \d+|End level|The next life|Compare two lives|Augustus)$/

const LIFE = `${R}/life`

/**
 * Open the app on a record of Augustus, before the page's own code runs.
 * @param {import('@playwright/test').Page} page
 * @param {keyof typeof RECORDS} name
 */
async function withRecord(page, name) {
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key ?? '', text ?? ''),
    [LIVES_PART.key, JSON.stringify(RECORDS[name]())]
  )
}

/**
 * The record as the page holds it (the store every screen reads and writes).
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<Record<string, any>>}
 */
async function stored(page) {
  return page.evaluate(async key => {
    const store = await import(new URL('record/store.js', document.baseURI).href)
    return store.persistedStore(key).get()
  }, LIVES_PART.key)
}

/**
 * The visible button of `name`.
 * @param {import('@playwright/test').Page | import('@playwright/test').Locator} scope
 * @param {string | RegExp} name
 */
const button = (scope, name) =>
  scope
    .getByRole('button', { name, exact: typeof name === 'string' })
    .locator('visible=true')
    .first()

/**
 * Press a locked button: it stays focusable and says why it is locked.
 * @param {import('@playwright/test').Page | import('@playwright/test').Locator} scope
 * @param {string} name
 */
const pressLocked = async (scope, name) => {
  // A forced click goes where the button was; wait until it stops moving (a heading taking focus
  // scrolls the page).
  await button(scope, name).scrollIntoViewIfNeeded()
  await button(scope, name).click({ force: true })
}

/** @param {import('@playwright/test').Page} page */
const status = page => page.locator('p[role=status].sr-only')

/**
 * Wait three frames: where focus goes after a press is settled two frames on.
 * @param {import('@playwright/test').Page} page
 */
const settled = page =>
  page.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))
      )
  )

/**
 * Turn through the lesson's screens to its last, with Next.
 * @param {import('@playwright/test').Page} page
 * @param {number} times
 */
async function next(page, times) {
  for (let i = 0; i < times; i++) await button(page, 'Next').click()
}

test('the life drops the sample items an older page put in the record', async ({ page }) => {
  await withRecord(page, 'sample.json')
  await page.goto(LIFE)
  await expect(page.locator('h1')).toHaveText(PLACE)
  const r = await stored(page)
  expect(r.sample).toBeUndefined()
  expect(r.recall?.augustus).toBeUndefined()
  expect(r.items.some((/** @type {{ id: string }} */ i) => i.id === 'sample-setback')).toBe(false)
})

/**
 * The first screens of the first lesson, paged with Enter, Next and Previous, to its question.
 * @param {import('@playwright/test').Page} page
 */
async function readToQuestion(page) {
  await page.goto(LIFE)
  // The first lesson at once: nothing is asked first.
  // The page and its section name the lesson in hand.
  await expect(page.locator('h1')).toHaveText(PLACE)
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 1' })).toBeVisible()
  await expect(page.locator('.lrn-bio-date')).toHaveText('63 BC · age 0')
  // Enter, with focus on the screen, presses its Next.
  await page.locator('.lrn-bio-date').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.lrn-bio-date')).toHaveText('59 BC · age 3–4')
  // Focus goes to the new screen's date line on every turn, so Enter after Enter turns on.
  await expect(page.locator('.lrn-bio-date')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.lrn-bio-date')).not.toHaveText('59 BC · age 3–4')
  await settled(page)
  await expect(page.locator('.lrn-bio-date')).toBeFocused()
  await button(page, 'Back').click()
  await expect(page.locator('.lrn-bio-date')).toHaveText('59 BC · age 3–4')
  // Next moves focus to the new screen's date line.
  await button(page, 'Next').click()
  await expect(page.locator('.lrn-bio-date')).toBeFocused()
  await button(page, 'Back').click()
  await expect(page.locator('.lrn-bio-date')).toHaveText('59 BC · age 3–4')
  await next(page, 7)
  // The question's Check waits for its fields: focus goes to the first.
  await expect(page.locator('#au-p')).toBeFocused()
}

/**
 * The question: Check waits for every field, and a chance the app cannot read is named on Check.
 * @param {import('@playwright/test').Page} page
 */
async function forecastFirst(page) {
  // The question: Check waits for every field; a probability out of form says so.
  const q = page.locator('form[aria-labelledby=au-question]')
  await expect(page.locator('#au-question')).toContainText('North Africa')
  await pressLocked(q, 'Check')
  await expect(q.locator('.why')).toHaveText('Fill in every field.')
  await expect(status(page)).toHaveText('Fill in every field.')
  // One question: did he, with the chance of yes, and why. No move to type.
  await expect(page.locator('#au-move')).toHaveCount(0)
  await expect(page.getByLabel('Did he? Your chance of yes, such as 85%')).toBeVisible()
  await expect(page.getByLabel('Why', { exact: true })).toBeVisible()
  // A chance is typed as people write it; one the app cannot read is named only on Check.
  await page.locator('#au-p').fill('2O')
  await expect(page.locator('#au-p')).not.toHaveAttribute('aria-invalid')
  await expect(page.locator('#au-p-note')).toHaveCount(0)
  await page.locator('#au-reason').fill('He is sickly.')
  await button(q, 'Check').click()
  await expect(page.locator('#au-p')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#au-p-note')).toHaveText(
    'Write the chance as a number from 0 to 100, such as 85%.'
  )
  await expect(status(page)).toHaveText('Write the chance as a number from 0 to 100, such as 85%.')
  await page.locator('#au-p').fill('20%')
  await expect(page.locator('#au-p-note')).toHaveCount(0)
  await page.locator('#au-p').fill('1.5.')
  // Pasting is allowed: a paste into a field goes through, with no note.
  const pasteBlocked = await page.locator('#au-reason').evaluate(el => {
    const data = new DataTransfer()
    data.setData('text/plain', 'pasted')
    return !el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
    )
  })
  expect(pasteBlocked).toBe(false)
  await expect(page.locator('main')).not.toContainText('Pasting is off')
  // What was typed stays when the learner pages back and returns.
  await button(q, 'Back').click()
  await expect(page.locator('.lrn-bio-date')).toBeVisible()
  await button(page, 'Next').click()
  await expect(page.locator('#au-reason')).toHaveValue('He is sickly.')
  await expect(page.locator('#au-p')).toHaveValue('1.5.')
  await page.locator('#au-p').fill('20%')
  await expect(page.locator('#au-p')).not.toHaveAttribute('aria-invalid')
  await button(q, 'Check').click()
}

/**
 * The outcome: the answer, the entry and its score; back to the situation, and a reload.
 * @param {import('@playwright/test').Page} page
 */
async function outcomeFirst(page) {
  // The outcome opens on the answer, the entry and its score, and the first score's note.
  await expect(status(page)).toHaveText('You locked the forecast.')
  // Focus goes to the step's primary, Next, so Enter turns on.
  await expect(button(page, 'Next')).toBeFocused()
  await expect(page.locator('.lrn-bio-claim')).toContainText('Your chance of yes: 20%.')
  await expect(page.locator('.lrn-bio-claim')).toContainText('Your reason: He is sickly.')
  await expect(page.locator('.lrn-bio-claim')).toContainText('0.08')
  await expect(page.locator('main')).toContainText('0 is best, 2 is worst')
  // Back from the outcome reads the situation again; the forecast stays locked.
  await button(page, 'Back').click()
  await expect(page.locator('.lrn-bio-q')).toHaveCount(0)
  await button(page, 'Next').click()
  await expect(page.locator('.lrn-bio-q')).toBeVisible()
  await expect(page.locator('#au-move')).toHaveCount(0)
  await page.waitForTimeout(800)
  await page.reload()
  await expect(page.locator('.lrn-bio-q')).toBeVisible()
  await button(page, 'Next').click()
}

/**
 * The setbacks: the fields, another, and removing it.
 * @param {import('@playwright/test').Page} page
 */
async function setbacksFirst(page) {
  // Setbacks: the fields, another, and removing it; no choice of the screen that tells it.
  await expect(page.getByRole('heading', { name: 'Setback in this stretch?' })).toBeVisible()
  // Done waits for the fields, so focus goes to the first; both locked buttons say why from the start.
  await expect(page.getByLabel('The setback')).toBeFocused()
  await expect(page.locator('.lrn-ss .why')).toHaveText([
    'Fill in every field.',
    'Fill in every field.'
  ])
  await page.getByLabel('The setback').fill('He fell ill.')
  await page.getByLabel('What it cost').fill('He stayed behind.')
  await page.getByLabel('The next move').fill('He followed later.')
  await expect(page.locator('main')).not.toContainText('The screen that tells it')
  await expect(page.locator('.lrn-ss details')).toHaveCount(0)
  await button(page, 'Add another').click()
  await expect(page.locator('fieldset.lrn-bio-entry')).toHaveCount(2)
  await expect(page.locator('fieldset.lrn-bio-entry legend').first()).toHaveText('Setback 1')
  await button(page, 'Remove setback 2').click()
  await expect(status(page)).toHaveText('You removed setback 2.')
  await expect(page.locator('fieldset.lrn-bio-entry')).toHaveCount(1)
  // Enter in a field presses Done.
  await page.getByLabel('The next move').press('Enter')
}

/**
 * The check: every sentence on one list, one chosen.
 * @param {import('@playwright/test').Page} page
 */
async function checkFirst(page) {
  // The check: every sentence of the lesson on one list, under each screen's date line, the
  // button to move on at its foot; a sentence chosen, then the shape.
  await expect(page.getByRole('heading', { name: 'Choose the claims' })).toBeVisible()
  // A sentence scholars dispute shows the account's note beside its choice.
  const disputed = page.locator('.lrn-bio-pick p.lrn-ss-note', { hasText: 'In dispute: ' }).first()
  await expect(disputed).toContainText('In dispute: ')
  const disputeId = (await disputed.getAttribute('id')) ?? ''
  await expect(page.locator(`.lrn-bio-pick input[aria-describedby~="${disputeId}"]`)).toHaveCount(1)
  // A sentence with evidence shows what the main account names, which the end level asks back.
  await expect(page.locator('.lrn-bio-pick p.lrn-ss-note').first()).toHaveText(
    /^The main account names: /
  )
  await expect(page.locator('fieldset.lrn-bio-pick')).toHaveCount(9)
  await expect(page.locator('fieldset.lrn-bio-pick legend').first()).toHaveText('63 BC · age 0')
  await expect(page.getByRole('navigation', { name: 'Screens' })).toHaveCount(0)
  await page.locator('.lrn-bio-pick label').first().click()
  await expect(page.locator('.lrn-bio-pick input').first()).toBeChecked()
  await button(page, 'Done').click()
  // The chosen claim on its own screen: no second account holds it, so it is contested, with no
  // choice; with no note written yet, a new one is the only choice, so no note is asked.
  await expect(
    page.getByRole('heading', { name: 'Each claim beside another account' })
  ).toBeVisible()
  await expect(page.locator('.lrn-bio-claim')).toContainText('No second account.')
  await expect(page.locator('.lrn-bio-claim')).toContainText(
    'Contested: no second account holds it.'
  )
  await button(page, 'Done').click()
}

/**
 * The record: the claim in the learner's words and the note, then recall.
 * @param {import('@playwright/test').Page} page
 */
async function recordFirst(page) {
  // The record: the claim in the learner's words and the note.
  await expect(page.getByRole('heading', { name: 'Write it in the record' })).toBeVisible()
  await expect(page.getByLabel('Claim 1 in your own words')).toBeFocused()
  await page.getByLabel('Claim 1 in your own words').fill('He set out after Caesar.')
  await page.getByLabel('The kind of problem').fill('A sick heir left behind by his patron.')
  await button(page, 'Done').click()
  await expect(status(page)).toHaveText('Lesson 1 of 56 is in the record.')

  // The life is in recall now, learned today; focus goes to the telling's primary.
  await expect(page.getByRole('heading', { level: 3, name: 'Tell the whole life' })).toBeVisible()
  await expect(button(page, 'Show the record')).toBeFocused()
  await expect(page.locator('main')).toContainText('It covers 1 of 56 lessons.')
  const r = await stored(page)
  expect(r.lives.augustus.lastLesson).toBe(0)
  expect(r.items.map((/** @type {{ kind: string }} */ i) => i.kind)).toEqual([
    'forecast',
    'setback',
    'claim',
    'shape'
  ])
  expect(r.items[0].p).toBe(20)
  expect(r.items[1].page).toBeUndefined()
  expect(r.items[1].next).toBe('He followed later.')
  expect(r.recall.augustus.entered).toBeTruthy()
}

test('a first lesson: read, forecast, outcome, setbacks, check and record, then a reload keeps the place', async ({
  page
}) => {
  await readToQuestion(page)
  await forecastFirst(page)
  await outcomeFirst(page)
  await setbacksFirst(page)
  await checkFirst(page)
  await recordFirst(page)
})

test('"I already know" and no setback or claim put the lesson in the record at once', async ({
  page
}) => {
  await page.goto(LIFE)
  await next(page, 8)
  await button(page, 'I already know this').click()
  await expect(status(page)).toHaveText('You read the decision with no score.')
  await expect(page.locator('.lrn-bio-claim')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('No.')
  await button(page, 'Next').click()
  await button(page, 'None').click()
  await button(page, 'Done').click()
  await expect(status(page)).toHaveText('Lesson 1 of 56 is in the record.')
  const r = await stored(page)
  expect(r.items).toHaveLength(1)
  expect(r.items[0].known).toBe(true)
})

test('"I do not know" reads the decision with no score, says so when it comes back, and survives a copy saved and brought back', async ({
  page
}) => {
  await page.goto(LIFE)
  await next(page, 8)
  // The four buttons stand in one line on a monitor.
  const tops = await page
    .locator('augustus-question .actions .btn')
    .evaluateAll(list => list.map(b => Math.round(b.getBoundingClientRect().top)))
  expect(tops).toHaveLength(4)
  expect(new Set(tops).size).toBe(1)
  await button(page, 'I do not know').click()
  await expect(status(page)).toHaveText('You read the decision with no score.')
  await expect(page.locator('.lrn-bio-claim')).toHaveCount(0)
  await button(page, 'Next').click()
  await button(page, 'None').click()
  await button(page, 'Done').click()
  await expect(status(page)).toHaveText('Lesson 1 of 56 is in the record.')
  const { items } = await stored(page)
  expect(items.map((/** @type {any} */ i) => [i.known, i.unsure])).toEqual([[true, true]])
  await page.goto('answers')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a copy' }).click()
  const file = test.info().outputPath('copy.json')
  await (await download).saveAs(file)
  await page.goto('answers')
  await page.getByText('Erase my answers').click()
  await page.getByRole('button', { name: 'Erase', exact: true }).click()
  await expect(page.locator('main')).toContainText('Nothing is kept here now.')
  await page.locator('input[type=file]').setInputFiles(file)
  await page
    .getByRole('button', { name: /^(Bring|Join)/ })
    .last()
    .click()
  await expect(page.locator('h1')).toBeFocused()
  expect((await stored(page)).items).toEqual(items)
})

/** The items of the record on the telling's list. @param {import('@playwright/test').Page} page */
const recordItems = page => page.locator('.lrn-bio-items > li')

/**
 * Mark each item of the round in turn, one item in view at a time: the first as given, every other Right.
 * @param {import('@playwright/test').Page} page
 * @param {'Wrong' | 'Right'} first
 * @returns {Promise<string[]>} the words of each item of the round
 */
async function markAll(page, first) {
  const item = recordItems(page)
  /** @type {string[]} */
  const seen = []
  for (let n = 1; ; n++) {
    await expect(item).toHaveCount(1)
    // Nothing is chosen before the learner presses.
    await expect(item.getByRole('radio', { checked: true })).toHaveCount(0)
    await item.getByLabel(n === 1 ? first : 'Right').check()
    seen.push((await item.textContent()) ?? '')
    if (!(await button(page, 'Next').count())) return seen
    await button(page, 'Next').click()
    await expect(page.locator('.bar-place')).toHaveText(new RegExp(`^Question ${n + 1} of`))
  }
}

/**
 * A telling typed, kept over a reload, and checked against the record, one item wrong.
 * @param {import('@playwright/test').Page} page
 */
async function tellAndCheck(page) {
  const items = recordItems(page)
  await withRecord(page, 'learning.json')
  await page.goto(LIFE)
  await expect(page.locator('h1')).toHaveText(PLACE)
  await expect(page.locator('main')).toContainText('Say "contested" for a contested claim.')
  await expect(page.locator('main')).toContainText(
    'A telling with misses counts once you have told the missed items right again. Then the next lesson opens. You have told it right 1 of 3 times.'
  )
  await expect(page.locator('main')).toContainText('Tell it aloud, on paper, or type it here.')
  // The telling asks only for what the marking checks: the decision and what he did.
  await expect(page.locator('main')).toContainText(
    'For each decision, say what it was and what Octavian did.'
  )
  await expect(page.locator('main')).not.toContainText('reason')
  await page.getByLabel('Your telling, if you type it').fill('He was born in 63 BC.')
  await page.waitForTimeout(800)
  await page.reload()
  await expect(page.getByLabel('Your telling, if you type it')).toHaveValue('He was born in 63 BC.')
  await button(page, 'Show the record').click()
  await expect(page.getByRole('heading', { name: 'Check it against the record' })).toBeFocused()
  await expect(page.locator('.lrn-bio-told')).toHaveText('He was born in 63 BC.')
  // One item a part, the telling beside it, and Done after the last.
  await expect(items).toHaveCount(1)
  await expect(page.locator('.bar-place')).toHaveText('Question 1 of 12')
  await expect(page.getByRole('region', { name: 'What you told' })).toBeVisible()
  await expect(page.locator('.lrn-bio-told-col')).toHaveCSS('position', 'sticky')
  await pressLocked(page, 'Next')
  await expect(page.locator('.lrn-ss .why')).toHaveText('Mark every item, from item 1.')
  // Mark the first item Wrong and every other Right; Previous leads back to a mark as it was set.
  const seen = await markAll(page, 'Wrong')
  expect(seen).toHaveLength(12)
  expect(seen.join(' ')).toContain('Claim · 44 BC · contested')
  await button(page, 'Back').click()
  await expect(items.getByLabel('Right')).toBeChecked()
  await button(page, 'Next').click()
  await button(page, 'Done').click()
}

/**
 * The wrong item told again, covered until Show, then the round counted.
 * @param {import('@playwright/test').Page} page
 */
async function tellAgain(page) {
  const items = recordItems(page)
  await expect(status(page)).toHaveText('1 wrong. Tell those again.')
  await expect(
    page.getByRole('heading', { name: 'Tell again only the items marked wrong' })
  ).toBeVisible()
  // Each item told again is covered until Show: no box, no answer, no mark yet.
  await expect(items).toHaveCount(1)
  await expect(items.getByRole('textbox')).toHaveCount(0)
  await expect(items.locator('.lrn-bio-say')).toHaveCount(0)
  await expect(items.getByLabel('Right')).toHaveCount(0)
  await expect(items).toContainText('Decision · 47 BC')
  await pressLocked(page, 'Done')
  await expect(page.locator('.lrn-ss .why')).toHaveText('Mark every item, from item 1.')
  await items.getByRole('button', { name: /^Show the item ?: Decision · 47 BC$/ }).click()
  await expect(items.locator('.lrn-ss-note').first()).toBeFocused()
  await expect(items.locator('.lrn-bio-say').first()).toBeVisible()
  await items.getByLabel('Right').check()
  await button(page, 'Done').click()
  // A short round opens the next telling at once, under the mark it set.
  await expect(status(page)).toHaveText('Every item right.')
  await expect(page.getByRole('heading', { level: 3, name: 'Tell the whole life' })).toBeVisible()
  await expect(page.locator('#au-today')).toContainText('Every item right.')
  await expect(page.locator('main')).toContainText('You have told it right 2 of 3 times.')
  await expect(page.getByLabel('Your telling, if you type it')).toHaveValue('')
  await expect(button(page, 'Show the record')).toBeFocused()
  expect((await stored(page)).recall.augustus.learning).toBe(2)
}

/**
 * The last mark changed: the round opens again with its marks, and its count is taken back.
 * @param {import('@playwright/test').Page} page
 */
async function changeMark(page) {
  const items = recordItems(page)
  await button(page, 'Change the last mark to Wrong').click()
  await expect(status(page)).toHaveText('Change the marks, then press Done.')
  await expect(
    page.getByRole('heading', { name: 'Tell again only the items marked wrong' })
  ).toBeVisible()
  await expect(items.getByLabel('Right')).toBeChecked()
  await expect(button(page, 'Change the last mark to Wrong')).toHaveCount(0)
  expect((await stored(page)).recall.augustus.learning).toBe(1)
  await items.getByLabel('Wrong').check()
  await button(page, 'Done').click()
  await expect(status(page)).toHaveText('1 still wrong. Tell those again.')
}

test('telling the life: told, checked on one list, the wrong ones again, then the round counts', async ({
  page
}) => {
  await tellAndCheck(page)
  await tellAgain(page)
  await changeMark(page)
})

test('the notes written before show on one list, and a note picked takes the decision', async ({
  page
}) => {
  await withRecord(page, 'check.json')
  await page.goto(LIFE)
  await button(page, 'Done').click()
  const shapes = page.locator('input[name=au-shape]')
  await expect(shapes).toHaveCount(8)
  // Done is gone, so focus goes to the first note, never to a Previous in its place: Enter by
  // habit says why Done waits and does not go back to the claims.
  await expect(shapes.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Choose the claims' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Note pages' })).toHaveCount(0)
  await pressLocked(page, 'Done')
  await expect(page.locator('.lrn-ss .why')).toHaveText('Choose a note, or write a new one.')
  await page.getByLabel('A legal claim that can only be enforced by force.').check()
  await button(page, 'Done').click()
  await expect(status(page)).toHaveText('Lesson 9 of 56 is in the record.')
  const r = await stored(page)
  const note = r.items.find((/** @type {{ id: string }} */ i) => i.id === 'n7')
  expect(note.decisions).toHaveLength(2)
})

test('a telling told aloud or on paper: the record shows with nothing typed', async ({ page }) => {
  await withRecord(page, 'learning.json')
  await page.goto(LIFE)
  await button(page, 'Show the record').click()
  await expect(page.getByRole('heading', { name: 'Check it against the record' })).toBeFocused()
  await expect(page.locator('main')).not.toContainText('What you told')
  await expect(page.locator('.lrn-bio-told')).toHaveCount(0)
  await expect(page.locator('.lrn-bio-items > li').first().getByLabel('Right')).toBeVisible()
})

test('a telling right on a day after it was learned opens the lesson at once, under the date it set', async ({
  page
}) => {
  await withRecord(page, 'due.json')
  await page.goto(LIFE)
  await button(page, 'Show the record').click()
  await markAll(page, 'Right')
  await button(page, 'Done').click()
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 9' })).toBeVisible()
  await expect(page.locator('#au-today')).toContainText(/Every item right\. It comes back on /)
  await expect(button(page, 'Next')).toBeFocused()
  // The mark stands until the lesson is answered; changed, the telling opens again.
  await button(page, 'Next').click()
  await button(page, 'Change the last mark to Wrong').click()
  await expect(page.getByRole('heading', { name: 'Check it against the record' })).toBeVisible()
  await expect(recordItems(page).first().getByLabel('Right')).toBeChecked()
})

test('a round an older page ended, waiting on Go on or Tell it again, opens what that press opened', async ({
  page
}) => {
  await withRecord(page, 'done-next.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 9' })).toBeVisible()
  await expect(page.locator('#au-today')).not.toContainText('Every item right')
})

test('a short round an older page ended opens the next telling', async ({ page }) => {
  await withRecord(page, 'done-learning.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { level: 3, name: 'Tell the whole life' })).toBeVisible()
  await expect(page.locator('main')).toContainText('You have told it right 2 of 3 times.')
})

test('the pair of lives: a life added, the cells and the rule, and a rule saved', async ({
  page
}) => {
  await withRecord(page, 'pair.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { level: 3, name: 'Compare two lives' })).toBeVisible()
  const cols = page.locator('.lrn-bio-pair > div')
  await expect(cols).toHaveCount(2)
  await expect(cols.nth(1).locator('.lrn-bio-who')).toHaveText('Julius Caesar')
  await expect(cols.nth(0)).toContainText('In the record, 47 BC:')
  for (const col of await cols.all())
    for (const label of ['The problem', 'What he knew', 'The decision', 'The outcome'])
      await col.getByLabel(label).fill('x')
  await pressLocked(page, 'Done')
  await expect(page.locator('.lrn-ss .why')).toHaveText('Fill in every cell and the rule.')
  await page.getByLabel('His great-uncle was Caesar.').check()
  // Enter in a field presses Done.
  await page.locator('#au-rule').fill('Wait for the mandate.')
  await page.locator('#au-rule').press('Enter')
  const r = await stored(page)
  const rule = r.items.find((/** @type {{ kind: string }} */ i) => i.kind === 'rule')
  expect(rule.text).toBe('Wait for the mandate.')
  expect(rule.restsOn).toEqual(['c1'])
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 9' })).toBeVisible()
  await expect(page.locator('h1')).toHaveText(PLACE)
})

test('a pair at the raised level pages its third life, and "no rule" closes it', async ({
  page
}) => {
  await withRecord(page, 'pair3.json')
  await page.goto(LIFE)
  const cols = page.locator('.lrn-bio-pair > div')
  await expect(cols).toHaveCount(2)
  // At the raised level, Augustus's column shows the era at each decision: before 43 BC from the
  // main account, and a map with the list of its places where one is drawn.
  await expect(cols.first()).toContainText('The era at this decision')
  await expect(cols.first()).toContainText('From the main account.')
  await expect(cols.first().locator('li').first()).toContainText('the first place named.')
  await expect(cols.first().locator('svg')).toHaveCount(1)
  await button(page, 'The third life').click()
  await expect(cols.nth(1).locator('.lrn-bio-who')).toHaveText('Julius Caesar')
  await button(page, 'The second life').click()
  await expect(cols.nth(1).locator('.lrn-bio-who')).toHaveText('Alexander')
  await button(page, 'No rule').click()
  const r = await stored(page)
  expect(r.items.at(-1).text).toBe('no rule')
})

test('at the lowered level, "no rule yet" adds a life before "no rule"', async ({ page }) => {
  await withRecord(page, 'pair-more.json')
  await page.goto(LIFE)
  const cols = page.locator('.lrn-bio-pair > div')
  await expect(cols).toHaveCount(2)
  await expect(button(page, 'The third life')).toHaveCount(0)
  await button(page, 'No rule yet: add a life').click()
  await expect(cols).toHaveCount(3)
  await expect(cols.nth(2).locator('.lrn-bio-who')).toHaveText('Julius Caesar')
  await button(page, 'No rule').click()
  const r = await stored(page)
  expect(r.items.at(-1).lives).toEqual(['augustus', 'alexander', 'caesar'])
})

test('the stuck path closes the life as stuck', async ({ page }) => {
  await withRecord(page, 'stuck.json')
  await page.goto(LIFE)
  await expect(
    page.getByRole('heading', { name: 'This book does not show the setbacks' })
  ).toBeVisible()
  // No built life of the same person: no "Another account".
  await expect(button(page, 'Another account')).toHaveCount(0)
  await button(page, 'End this life').click()
  // Ended as stuck, the life goes on to the next-life checklist, with no level check.
  await expect(page.getByRole('heading', { level: 3, name: 'The next life' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'How your forecasts went' })).toHaveCount(0)
  await expect(page.locator('h1')).toHaveText(PLACE)
  expect((await stored(page)).lives.augustus.stuck).toBeTruthy()
  // Until a built life opens, the life can be kept: it is the life in hand again.
  await button(page, 'Keep this life').click()
  await expect(
    page.getByRole('heading', { name: 'This book does not show the setbacks' })
  ).toBeVisible()
  expect((await stored(page)).lives.augustus.stuck).toBeUndefined()
})

test('the level check, then the next-life checklist, written and kept', async ({ page }) => {
  await withRecord(page, 'level.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { name: 'How your forecasts went' })).toBeVisible()
  await expect(page.locator('main')).toContainText(
    'Your average score is the mean of your forecast scores'
  )
  await expect(page.locator('main')).toContainText('This is the first life')
  // Plain words: no noise or p; the lean is named and defined where Judgment shows it.
  await expect(page.locator('main')).toContainText('Your average chance of yes')
  await expect(page.locator('main')).not.toContainText(/noise|p = /i)
  await expect(page.getByRole('heading', { name: 'Judgment' })).toBeVisible()
  await expect(page.locator('main')).toContainText('Judgment does not hold yet.')
  // The check is recorded on arrival, with no press: the next-life checklist stands under it.
  await expect(page.getByRole('heading', { level: 3, name: 'The next life' })).toBeVisible()
  await expect.poll(async () => (await stored(page)).level?.checks?.length).toBe(1)
  await expect(page.locator('main')).toContainText(
    'A young heir whose rival holds the money he is owed.'
  )
  // Every field is optional: with nothing typed the button is Skip, and it is never locked.
  await expect(page.locator('main')).toContainText('Every field is optional.')
  await expect(button(page, 'Skip')).toBeVisible()
  await expect(button(page, 'Skip')).not.toHaveAttribute('aria-disabled')
  await page.locator('#au-field').fill('Law')
  await page.locator('#au-rank').fill('Associate')
  await page.locator('#au-people').fill('Agrippa\n\nMaecenas')
  // Enter in a one-line field presses Done.
  await page.locator('#au-rank').press('Enter')
  // Two listed and another note unpaired: a yes or no for each on the next oldest note.
  await expect(page.locator('main')).toContainText('Person 1 of 2')
  await expect(page.locator('main')).toContainText(
    'An offer of help that would bind him to a faction.'
  )
  await button(page, 'No').click()
  await expect(page.locator('main')).toContainText('Does the life of Maecenas share this note too?')
  await button(page, 'Yes').click()
  await expect(page.locator('main')).toContainText('Nothing left. The next life is not built yet.')
  // Those who share it go first.
  await expect(page.locator('main')).toContainText(
    /Maecenas: shares your next note\.\s*Agrippa: does not share your next note\./
  )
  const r = await stored(page)
  expect(r.checklist.people).toEqual(['Agrippa', 'Maecenas'])
  expect(r.checklist.nextNote).toEqual({ note: 'n2', answers: [false, true] })
  expect(r.you).toEqual({ field: 'Law', rank: 'Associate' })
  await page.locator('.bar-back').click()
  await expect(page.locator('h1')).toHaveText('Augustus')
})

test('the next-life checklist skipped with nothing typed still closes it', async ({ page }) => {
  await withRecord(page, 'next-life.json')
  await page.goto(LIFE)
  await expect(button(page, 'Done')).toBeVisible()
  await page.locator('#au-field').fill('')
  await page.locator('#au-rank').fill('')
  await button(page, 'Skip').click()
  await expect(page.locator('main')).toContainText('Nothing left. The next life is not built yet.')
  const r = await stored(page)
  expect(r.checklist.people).toEqual([])
  expect(r.you).toEqual({ field: 'Law', rank: 'Associate' })
})

test('a record naming a life the course does not hold says so', async ({ page }) => {
  await withRecord(page, 'none.json')
  await page.goto(LIFE)
  await expect(page.locator('main')).toContainText('No life is in hand')
})

for (const [route, record] of /** @type {[string, keyof typeof RECORDS | null][]} */ ([
  [LIFE, null],
  ...Object.keys(RECORDS)
    .filter(k => k !== 'sample.json')
    .map(k => /** @type {[string, keyof typeof RECORDS]} */ ([LIFE, k]))
]))
  test(`${route}${record ? ` with ${record}` : ''} has no accessibility violation axe finds`, async ({
    page
  }) => {
    if (record) await withRecord(page, record)
    await page.goto(route)
    await expect(page.locator('main.study')).toBeVisible()
    await expect(page.locator('h1')).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })

test('the states behind a click have no accessibility violation axe finds', async ({ page }) => {
  /** @param {string} what */
  const axe = async what => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(v => `${what} ${v.id}: ${v.nodes.length}`)).toEqual([])
  }
  await withRecord(page, 'check-last.json')
  await page.goto(LIFE)
  await page.locator('.lrn-bio-pick label').first().click()
  await axe('check chosen')
  await button(page, 'Done').click()
  await axe('shape')
})

test('the question and the setbacks behind a click have no accessibility violation axe finds', async ({
  page
}) => {
  /** @param {string} what */
  const axe = async what => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(v => `${what} ${v.id}: ${v.nodes.length}`)).toEqual([])
  }
  await page.goto(LIFE)
  await next(page, 8)
  await pressLocked(page, 'Check')
  await axe('question with a locked button')
  await page.locator('#au-p').fill('x')
  await page.locator('#au-reason').fill('No army yet.')
  await button(page, 'Check').click()
  await expect(page.locator('#au-p-note')).toBeVisible()
  await axe('question with a chance it cannot read')
  await button(page, 'I already know this').click()
  await button(page, 'Next').click()
  await page.getByLabel('The setback').fill('He fell ill.')
  await axe('struggle with a setback typed')
})

// One address per test: a second load in the same page can meet the record still held by the first.
test('All lessons names the lessons done and the next, counts the rest, and tells no decision ahead', async ({
  page
}) => {
  await withRecord(page, 'mid.json')
  await page.goto(R)
  await expect(page.locator('.course-count')).toHaveText('8 of 56 lessons done')
  await expect(page.locator('.st-what')).toHaveText('Lesson 9')
  await expect(page.locator('main')).not.toContainText('Has Octavian')
  await page.goto(`${R}?view=all`)
  await expect(page.locator('h1')).toHaveText('All lessons')
  const rows = page.locator('.lessons-open li')
  await expect(rows.first()).toHaveText(/^Lesson 1 .* BC$/)
  await expect(rows.nth(8)).toHaveText('Lesson 9 Next')
  await expect(rows.nth(9)).toHaveText('47 more. Each opens after the one before.')
  await expect(rows.last()).toHaveText('End level opens after 56')
  await expect(page.locator('.lessons-open').getByRole('link')).toHaveCount(1)
  await expect(page.locator('main')).not.toContainText('Has Octavian')
})

test('the main button opens the lesson in hand on the life page', async ({ page }) => {
  await withRecord(page, 'mid.json')
  await page.goto(R)
  await page.locator('.st-act .btn').click()
  await expect(page.locator('h1')).toHaveText(PLACE)
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 9' })).toBeVisible()
})

test('a new learner has none of the 56 lessons done', async ({ page }) => {
  await page.goto(R)
  await expect(page.locator('.course-count')).toHaveText('0 of 56 lessons done')
})

/**
 * Reload once the write that follows a change has gone out.
 * @param {import('@playwright/test').Page} page
 */
async function reloadSaved(page) {
  await page.waitForTimeout(800)
  await page.reload()
}

test('a forecast being typed is kept over a reload', async ({ page }) => {
  await withRecord(page, 'question.json')
  await page.goto(LIFE)
  await page.locator('#au-p').fill('45%')
  await page.locator('#au-reason').fill('No army yet.')
  await reloadSaved(page)
  await expect(page.locator('#au-p')).toHaveValue('45%')
  await expect(page.locator('#au-reason')).toHaveValue('No army yet.')
})

test('setbacks being typed are kept over a reload', async ({ page }) => {
  await withRecord(page, 'struggle.json')
  await page.goto(LIFE)
  await page.getByLabel('The setback').fill('He fell ill.')
  await page.getByLabel('What it cost').fill('He stayed.')
  await page.getByLabel('The next move').fill('He followed.')
  await button(page, 'Add another').click()
  await reloadSaved(page)
  await expect(page.locator('fieldset.lrn-bio-entry')).toHaveCount(2)
  await expect(page.getByLabel('The setback').first()).toHaveValue('He fell ill.')
  await expect(page.getByLabel('The next move').first()).toHaveValue('He followed.')
})

test("the check's chosen sentences are kept over a reload", async ({ page }) => {
  await withRecord(page, 'check.json')
  await page.goto(LIFE)
  await page.locator('.lrn-bio-pick label').nth(1).click()
  await reloadSaved(page)
  await expect(page.locator('.lrn-bio-pick input').nth(1)).toBeChecked()
  await expect(page.locator('.lrn-bio-pick input:checked')).toHaveCount(1)
})

test("the record step's text is kept over a reload", async ({ page }) => {
  await withRecord(page, 'record.json')
  await page.goto(LIFE)
  await page.getByLabel('Claim 1 in your own words').fill('He waited.')
  await page.getByLabel('The kind of problem').fill('A heir with no army.')
  await reloadSaved(page)
  await expect(page.getByLabel('Claim 1 in your own words')).toHaveValue('He waited.')
  await expect(page.getByLabel('The kind of problem')).toHaveValue('A heir with no army.')
})

test("the pair's cells and rule are kept over a reload", async ({ page }) => {
  await withRecord(page, 'pair.json')
  await page.goto(LIFE)
  await page.getByLabel('The problem').first().fill('No money.')
  await page.getByLabel('The one rule both show, in your own words').fill('Pay first.')
  await reloadSaved(page)
  await expect(page.getByLabel('The problem').first()).toHaveValue('No money.')
  await expect(page.getByLabel('The one rule both show, in your own words')).toHaveValue(
    'Pay first.'
  )
})

test('an item told again, shown and marked, is kept over a reload', async ({ page }) => {
  await withRecord(page, 'retry.json')
  await page.goto(LIFE)
  const items = recordItems(page)
  await items.getByRole('button', { name: /^Show the item/ }).click()
  await items.getByLabel('Right').check()
  const said = await items.locator('.lrn-ss-note').first().textContent()
  await reloadSaved(page)
  // The round opens on the first item with no mark; the marked one stands behind Previous.
  await button(page, 'Back').click()
  await expect(items.locator('.lrn-ss-note').first()).toHaveText(said ?? '')
  await expect(items.getByLabel('Right')).toBeChecked()
})

test('the next-life checklist being typed is kept over a reload', async ({ page }) => {
  await withRecord(page, 'next-life.json')
  await page.goto(LIFE)
  await page.getByLabel('The office or rank you hold').fill('Partner')
  await page.locator('#au-people').fill('Agrippa')
  await reloadSaved(page)
  await expect(page.getByLabel('The office or rank you hold')).toHaveValue('Partner')
  await expect(page.locator('#au-people')).toHaveValue('Agrippa')
})

test('a round an older page ended with no next date opens the lesson', async ({ page }) => {
  await withRecord(page, 'done-no-next.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { level: 2, name: 'Lesson 9' })).toBeVisible()
})

test('in a pair, a life with no name is named so, never by its id', async ({ page }) => {
  await withRecord(page, 'pair-unnamed.json')
  await page.goto(LIFE)
  const names = page.locator('.lrn-bio-pair .lrn-bio-who')
  await expect(names).toHaveText(['Augustus', 'A life with no name'])
  await expect(page.locator('.lrn-bio-pair')).not.toContainText('nobody')
})

test('the end level: drawn the day after the life closed, one screen a part, the Reading paged, Done, then the keys and the line', async ({
  page
}) => {
  await withRecord(page, 'end.json')
  await page.goto(LIFE)
  await expect(page.getByRole('heading', { name: 'The end level' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Gaps' })).toBeVisible()
  await expect(page.locator('main li')).toHaveCount(7)
  await page.locator('#au-gap-0').fill('3')
  await reloadSaved(page)
  await expect(page.locator('#au-gap-0')).toHaveValue('3')
  await button(page, 'Next').click()
  await expect(page.getByRole('heading', { name: 'Witnesses' })).toBeVisible()
  await page.locator('#au-wit-0').selectOption('Appian')
  await button(page, 'Next').click()
  await expect(page.getByRole('heading', { name: 'Footing' })).toBeVisible()
  // Each turn puts focus on the level's heading, so Enter after Enter turns on.
  const head = page.getByRole('heading', { name: 'The end level', exact: true })
  await expect(head).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Reading' })).toBeVisible()
  await expect(page.locator('main')).toContainText('Passage 1 of 10')
  await settled(page)
  await expect(head).toBeFocused()
  const first = await page.locator('main').innerText()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).not.toHaveText(first)
  await settled(page)
  await expect(head).toBeFocused()
  // Through every passage and its list of ten to Done.
  while (!(await button(page, 'Done').isVisible())) await button(page, 'Next').click()
  await page.locator('main input[type=radio]').first().check()
  await button(page, 'Done').click()
  await expect(page.getByRole('heading', { name: 'The end level: the keys' })).toBeVisible()
  await expect(page.locator('main')).toContainText('Wrong. The round comes back on')
  const r = await stored(page)
  expect(r.lives.augustus.end.lines).toHaveLength(1)
  expect(r.lives.augustus.end.lines[0].right).toBe(false)
})

test('turning a screen focuses its date heading, and the status says where you are', async ({
  page
}) => {
  await page.goto(LIFE)
  await button(page, 'Next').click()
  await settled(page)
  const focused = page.locator(':focus')
  await expect(focused).toHaveText('59 BC · age 3–4')
  expect(await focused.evaluate(el => el.tagName)).toBe('H3')
  await expect(status(page)).toHaveText(/^Screen 2 of \d+\. 59 BC · age 3–4$/)
})

for (const id of ['#au-p', '#au-reason'])
  test(`on a phone with its keyboard open, the question stays in view with ${id}, and describes it`, async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 420 })
    await page.goto(LIFE)
    await next(page, 8)
    const field = page.locator(id)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await field.focus()
    await expect(field).toHaveAccessibleDescription(/North Africa/)
    // the question's first and last lines show, under the top bar and above the screen's foot
    const seen = await page.locator('#au-question').evaluate(el => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + 4, r.top + 4)
      const foot = document.elementFromPoint(r.left + 4, r.bottom - 4)
      return [el.contains(top), el.contains(foot)]
    })
    expect(seen).toEqual([true, true])
  })

test('each recall mark is named by its item', async ({ page }) => {
  await withRecord(page, 'judge.json')
  await page.goto(LIFE)
  const group = page.locator('fieldset.mark')
  await expect(group).toBeVisible()
  // the round opens on the third item, the first with no mark
  await button(page, 'Back').click()
  await button(page, 'Back').click()
  /** @type {string[]} */
  const names = []
  for (;;) {
    await expect(group).toHaveAccessibleDescription(/^Right when /)
    names.push(
      await group.evaluate(el =>
        (el.getAttribute('aria-labelledby') ?? '')
          .split(' ')
          .map(id => document.getElementById(id)?.textContent)
          .join(' ')
      )
    )
    await expect(group).toHaveAccessibleName(names.at(-1) ?? '')
    await group.getByLabel('Right').check()
    if (!(await button(page, 'Next').count())) break
    await button(page, 'Next').click()
  }
  expect(names.length).toBeGreaterThan(1)
  expect(new Set(names).size).toBe(names.length)
  expect(names.some(n => /47 BC/.test(n))).toBe(true)
})

test('an item told again is told aloud or on paper before it is shown', async ({ page }) => {
  await withRecord(page, 'retry.json')
  await page.goto(LIFE)
  await expect(page.locator('main')).toContainText('aloud or on paper, then show it')
})

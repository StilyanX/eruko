// Arithmetic's lessons, step by step as a learner takes them (parts/lesson.element.js): what a step shows
// and asks, what an answer does to the record, and that nothing is lost over a reload.
import { MATH_PART } from '../src/units/arithmetic/core/entry.logic.js'
import lines from '../src/units/arithmetic/content/topics/fractions-and-decimals-defined.js'
import value from '../src/units/arithmetic/content/topics/place-value.js'
import { mathRecord } from './arithmetic-records.mjs'
import { at, axe, body, field, kept, press, reloadKept, said, stageAt, today, withRecord } from './lesson-steps.mjs'
import { test, expect } from './test.mjs'

const AR = 'explore/mathematics/arithmetic'

test('an idea asks for its value, says right or wrong, and the ideas are kept over a reload', async ({ page }) => {
  await page.goto(`${AR}/place-value`)
  await expect(page.locator('h1')).toHaveText('Place value')
  await expect(at(page)).toHaveText('Place value, step 1 of 23')
  await press(page, 'Next')
  await expect(at(page)).toHaveText('Place value, step 2 of 23')
  await expect(field(page)).toBeFocused()
  // Nothing typed: nothing counts, and it says so.
  await press(page, 'Check')
  await expect(said(page)).toHaveText(/^Type your answer first\./)
  // The value of the sum's gap: 4 + 5 = 9.
  await field(page).fill('6')
  await page.keyboard.press('Enter')
  await expect(body(page)).toContainText('Wrong.')
  // Both values under the verdict, in no filled place; the rule waits for the next part.
  await expect(page.locator('.q-put')).toHaveText(['You wrote6', 'Answer5'])
  await expect(page.locator('.lesson-gave, .q-slot, s')).toHaveCount(0)
  await expect(page.locator('.lesson-rule')).toBeHidden()
  await press(page, 'Next')
  await expect(at(page)).toHaveText('Place value, step 2 of 23, part 2 of 2')
  await press(page, 'Next')
  await reloadKept(page)
  await expect(at(page)).toHaveText(/^Place value, step 3 of 23/)
  await press(page, 'Back')
  await expect(at(page)).toHaveText('Place value, step 2 of 23')
})

for (const [width, height] of /** @type {const} */ ([[1593, 793], [390, 844], [320, 640]]))
  test(`every word of every idea is shown, in order, at ${width} by ${height}, in pieces that fit`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    await withRecord(page, { [MATH_PART.key]: { gate: { 'fractions-and-decimals-defined': { tried: today } } } })
    await page.goto(`${AR}/fractions-and-decimals-defined`)
    await page.locator('.lesson-act').waitFor()
    let words = ''
    for (let step = 0; step < 150 && !(await page.locator('main[data-step=example]').count()); step++) {
      const show = page.locator('[data-act=other]')
      if ((await show.count()) && (await show.textContent()) === 'I do not know') await show.click()
      words += ` ${await page.locator('.lesson-page').evaluate(el => {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let out = ''
        while (walk.nextNode()) if (!walk.currentNode.parentElement?.closest('[hidden]')) out += walk.currentNode.nodeValue
        return out
      })}`
      // On the smallest phone a drawing with one long sentence may be taller than the card: it scrolls.
      // Up to 6 px is the empty space under the last line: no words are cut, and no mark is shown.
      const over = await body(page).evaluate(el => el.scrollHeight - el.clientHeight)
      const drawn = width === 320 && (await page.locator('.lesson-picture').count()) > 0
      if (drawn) await expect(page.locator('.lesson-page[data-more]')).toHaveCount(over > 6 ? 1 : 0)
      else expect(over, await at(page).innerText()).toBeLessThanOrEqual(1)
      await page.locator('[data-act=main]').click()
    }
    const plain = (/** @type {string} */ s) => s.replace(/\$[^$]*\$/g, ' ').replace(/\*\*/g, '').match(/[A-Za-z]{4,}/g) ?? []
    let from = 0
    for (const idea of lines.ideas)
      for (const word of plain([idea.concrete, idea.general, ...(idea.definitions ?? [])].join(' '))) {
        const found = words.indexOf(word, from)
        expect(found, `${word}, at ${width}`).toBeGreaterThanOrEqual(0)
        from = found
      }
  })

test('the problem to try first: typed and checked, then the ideas; its day is kept', async ({ page }) => {
  await page.goto(`${AR}/order-and-addition`)
  await expect(body(page)).toContainText('Try it first. A wrong answer is expected.')
  await field(page).fill('12001')
  await press(page, 'Check')
  await expect(body(page)).toContainText('Right.')
  await expect(said(page)).toHaveText(/^Right\. The worked example is open\./)
  await expect(page.locator('.q-got')).toHaveCount(1)
  expect((await kept(page, MATH_PART.key)).gate['order-and-addition'].tried).toBe(today)
  await press(page, 'Next')
  await expect(page.locator('main')).toHaveAttribute('data-step', 'idea')
})

test('a wrong try says the answer in words, with no TeX', async ({ page }) => {
  await page.goto(`${AR}/order-and-addition`)
  await field(page).fill('4873')
  await press(page, 'Check')
  await expect(said(page)).toHaveText(/^Wrong\. The answer is \S.*\. Read the solution\. The worked example is open\.\s?$/)
  await expect(said(page)).not.toHaveText(/[$\\]/)
})

test('an answer in the form of primes is set as maths, never as typed syntax', async ({ page }) => {
  await page.goto(`${AR}/fundamental-theorem-of-arithmetic`)
  const form = page.locator('.lesson-answer .lrn-ss-note')
  await expect(form.locator('math')).toHaveCount(1)
  await expect(form).not.toContainText('^')
  await press(page, 'I do not know')
  await expect(page.locator('.q-answer math')).not.toHaveCount(0)
})

test('a worked example: its reasons after they are asked for, then an exercise right, one wrong', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: stageAt('t1-k1', 1) })
  await page.goto(`${AR}/place-value`)
  await expect(page.locator('main')).toHaveAttribute('data-step', 'example')
  await expect(body(page)).toContainText('Say why each step is allowed.')
  await expect(page.locator('.lesson-why')).toHaveCount(0)
  await press(page, 'Show the reasons')
  await expect(page.locator('.lesson-why')).not.toHaveCount(0)
  await reloadKept(page)
  await expect(page.locator('.lesson-why')).not.toHaveCount(0)
  await press(page, 'Next')
  await field(page).fill('4 165 747')
  await page.keyboard.press('Enter')
  await expect(body(page)).toContainText('Right.')
  await expect(page.locator('[data-act=main]')).toHaveText('Next')
  await expect(page.locator('[data-act=main]')).toBeFocused()
  expect((await kept(page, MATH_PART.key)).stage['t1-k1'].stage).toBe(3)
  await press(page, 'Next')
  await field(page).fill('7')
  await press(page, 'Check')
  await expect(body(page)).toContainText('Wrong.')
  await expect(page.locator('.lesson-result .q-put')).toHaveText(['You wrote7', /^Answer/])
  // It fits, so it is no box that scrolls and takes no Tab stop.
  await expect(page.locator('.q-pair [tabindex]')).toHaveCount(0)
  // The working is the next part.
  await expect(page.locator('.lesson-lines')).toBeHidden()
  await press(page, 'Next')
  await expect(page.locator('.lesson-lines')).toBeVisible()
  await expect(page.locator('.lesson-result')).toBeHidden()
  // A wrong answer is kept at once: a reload cannot take it back.
  await reloadKept(page)
  await expect(body(page)).toContainText('Wrong.')
  await expect(field(page)).toHaveCount(0)
  await press(page, 'Next')
  await press(page, 'Next')
  expect((await kept(page, MATH_PART.key)).stage['t1-k1'].stage).toBe(4)
})

test('what is typed is kept over a reload until it is checked', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: stageAt('t1-k1', 2) })
  await page.goto(`${AR}/place-value`)
  await field(page).fill('4165')
  await reloadKept(page)
  await expect(field(page)).toHaveValue('4165')
  await press(page, 'Check')
  // Its working, then the next problem.
  await press(page, 'Next')
  await press(page, 'Next')
  await expect(field(page)).toHaveValue('')
})

test('a record made before this lesson opens at its place, with no field added', async ({ page }) => {
  const record = mathRecord()
  await withRecord(page, { [MATH_PART.key]: record })
  await page.goto(`${AR}/order-and-multiplication`)
  await expect(page.locator('main')).toHaveAttribute('data-step', 'exercise')
  const now = await kept(page, MATH_PART.key)
  for (const [key, was] of Object.entries(record)) expect(now[key], key).toEqual(was)
})

test('a run of ideas read before keeps its idea', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: { pages: { [`/${AR}/place-value#ideas`]: 3 } } })
  await page.goto(`${AR}/place-value`)
  await expect(at(page)).toHaveText('Place value, step 4 of 23')
})

test('a pause between two whole things, and going on', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: { pages: { [`/${AR}/place-value#ideas`]: value.ideas.length - 1 } } })
  await page.goto(`${AR}/place-value`)
  await press(page, 'I do not know')
  await press(page, 'Next')
  await expect(body(page)).toContainText('Your place is saved.')
  await press(page, 'Go on')
  await expect(page.locator('main')).toHaveAttribute('data-step', 'example')
})

test('a reading with a wrong reason makes the first check wrong', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: mathRecord() })
  await page.goto(`${AR}/laws-of-addition-and-multiplication?item=t2-p1#ar-proofs`)
  await expect(body(page)).toContainText('you gave the wrong reason for line 2.')
  await press(page, 'Show the idea and the reasons')
  await expect(page.locator('.lesson-act').getByRole('button', { name: 'Right', exact: true })).toHaveCount(0)
  await press(page, 'Done')
  await expect(body(page)).toContainText('Its next check is on')
})

test('a statement: the structure, a fix kept over a reload, and giving up shows the proof', async ({ page }) => {
  const record = mathRecord()
  const read = record.proofs['t3-p1']
  await withRecord(page, { [MATH_PART.key]: { ...record, proofs: { ...record.proofs, 't3-p2': read } } })
  await page.goto(`${AR}/order-and-addition`)
  await expect(page.locator('main')).toHaveAttribute('data-step', 'prove')
  await press(page, 'Done')
  await press(page, 'Wrong')
  await expect(body(page)).toContainText('Fix it on paper, then check it again.')
  await reloadKept(page)
  await expect(body(page)).toContainText('Fix it on paper, then check it again.')
  await press(page, 'Done')
  await press(page, 'Right')
  await expect(body(page)).toContainText('Compare your proof line by line')
  await press(page, 'Wrong')
  await press(page, 'I cannot fix it: show the proof')
  await expect(body(page)).toContainText('so you move on from this statement')
})

test('an idea stated in own words: the text stays after a Wrong', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: { pages: { [`/${AR}/natural-numbers-from-the-axioms#examples`]: 0 } } })
  await page.goto(`${AR}/natural-numbers-from-the-axioms`)
  const box = page.getByLabel('The idea and your example (optional)')
  await press(page, 'Show the check')
  await press(page, 'Wrong')
  await expect(body(page)).toContainText('Wrong. Read the idea again, then state it with another example of your own.')
  await box.fill('Every natural number has a successor; 3 follows 2.')
  await press(page, 'Show the check')
  await press(page, 'Wrong')
  await expect(box).toHaveValue('Every natural number has a successor; 3 follows 2.')
  await press(page, 'Show the check')
  await press(page, 'Right')
  expect((await kept(page, MATH_PART.key)).retired['t40-k1']).toBe(today)
})

/** The value of the first place problem, in units. */
const PLACE = (() => {
  const [n, d = '1'] = (lines.kinds.at(-1)?.forms[0]?.fade[0]?.answer ?? '0').split('/')
  return Number(n) / Number(d)
})()

test('a place on the line: by the keys, by a press, or typed; the mark is never a number', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: stageAt('t12-k6', 2) })
  await page.goto(`${AR}/fractions-and-decimals-defined?item=t12-k6`)
  const slider = body(page).getByRole('slider')
  await expect(slider).toHaveAttribute('aria-valuetext', 'No mark placed')
  await slider.focus()
  await page.keyboard.press('End')
  const to = Number(await slider.getAttribute('aria-valuemax'))
  await expect(slider).toHaveAttribute('aria-valuetext', `Your mark is at ${to}`)
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuenow', '0.01')
  await page.keyboard.press('PageUp')
  await expect(slider).toHaveAttribute('aria-valuenow', '0.11')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Your mark is between 0 and 1')
  expect(await axe(page)).toEqual([])
  // A press sets it too, and the field says the same place.
  const own = await page.locator('.draw-own').boundingBox()
  if (!own) throw new Error('the line is not drawn')
  await page.mouse.click(own.x + ((PLACE + 0.02) / to) * own.width, own.y + own.height / 2)
  await expect(field(page)).toHaveValue(String(Math.round((PLACE + 0.02) * 100) / 100))
  await slider.focus()
  await page.keyboard.press('Enter')
  await expect(body(page)).toContainText('Right.')
  await expect(page.locator('.lrn-line-cuts')).toHaveCount(1)
  await expect(page.locator('.draw-own span')).toHaveCount(1)
})

test('a place in another tenth is wrong, and the line shows the exact one', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: stageAt('t12-k6', 2) })
  await page.goto(`${AR}/fractions-and-decimals-defined?item=t12-k6`)
  await field(page).fill((PLACE + 0.4).toFixed(1))
  await press(page, 'Check')
  await expect(body(page)).toContainText('Wrong.')
  await expect(page.locator('.lrn-line-at').first()).toBeVisible()
})

test('the addends of a sum are laid in any order, by keys or by presses', async ({ page }) => {
  await page.goto(`${AR}/laws-of-addition-and-multiplication`)
  await press(page, 'I do not know')
  await press(page, 'Next')
  const row = page.locator('.rods-free .rod')
  await expect(row).toHaveText(['25', '55', '28', '32'])
  await row.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(row).toHaveText(['55', '25', '28', '32'])
  await row.first().click()
  await page.getByRole('button', { name: 'Put 55 after 32' }).click()
  await expect(row).toHaveText(['25', '28', '32', '55'])
  expect(await axe(page)).toEqual([])
})

test('Enter does the one thing to do, and the report says the step', async ({ page }) => {
  await page.goto(`${AR}/place-value`)
  await expect(at(page)).toHaveText('Place value, step 1 of 23')
  await page.keyboard.press('Enter')
  await expect(at(page)).toHaveText('Place value, step 2 of 23')
  await page.getByRole('button', { name: 'Report a problem' }).click()
  await expect(page.locator('.letter-text')).toContainText('Place value, step 2 of 23')
})

test('a finished lesson is looked through whole, and its end leads to the course', async ({ page }) => {
  const kinds = Object.fromEntries(value.kinds.map(k => [k.id, today]))
  await withRecord(page, { [MATH_PART.key]: { retired: kinds } })
  await page.goto(`${AR}/place-value`)
  await expect(at(page)).toHaveText('Place value, step 1 of 23')
  await expect(field(page)).toHaveCount(0)
  for (let i = 0; i < 40 && !(await page.getByRole('button', { name: 'Back to the course' }).count()); i++) {
    const was = await at(page).textContent()
    await press(page, 'Next')
    await expect(at(page)).not.toHaveText(was ?? '')
  }
  await expect(at(page)).toContainText('step 23 of 23')
  await press(page, 'Back to the course')
  await expect(page).toHaveURL(/\/arithmetic$/)
  expect((await kept(page, MATH_PART.key)).retired).toEqual(kinds)
})

test('a place typed or marked is kept over a reload; on a phone the line fills the column at body size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await withRecord(page, { [MATH_PART.key]: stageAt('t12-k6', 2) })
  await page.goto(`${AR}/fractions-and-decimals-defined?item=t12-k6`)
  const slider = body(page).getByRole('slider')
  await field(page).fill(PLACE.toFixed(1))
  await reloadKept(page)
  await expect(field(page)).toHaveValue(PLACE.toFixed(1))
  await expect(slider).toHaveAttribute('aria-valuenow', String(Number(PLACE.toFixed(1))))
  await slider.focus()
  await page.keyboard.press('End')
  await reloadKept(page)
  await expect(slider).toHaveAttribute('aria-valuenow', (await slider.getAttribute('aria-valuemax')) ?? '')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const [labels, words] = await page.evaluate(() => [
    Math.min(...[...document.querySelectorAll('.lesson-page .lrn-line-n')].map(e => parseFloat(getComputedStyle(e).fontSize))),
    parseFloat(getComputedStyle(document.body).fontSize)
  ])
  expect(labels).toBeGreaterThanOrEqual((words ?? 0) - 0.5)
})

test('in forced colours the line, its labels and the mark take the device text colour', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', "Safari's engine has no forced colours")
  await page.emulateMedia({ forcedColors: 'active' })
  await withRecord(page, { [MATH_PART.key]: stageAt('t12-k6', 2) })
  await page.goto(`${AR}/fractions-and-decimals-defined?item=t12-k6`)
  await body(page).getByRole('slider').focus()
  await page.keyboard.press('End')
  const got = await body(page).evaluate(el => {
    const of = (/** @type {string} */ s) => getComputedStyle(el.querySelector(s) ?? el)
    return { text: of('.lrn-line-n').color, line: of('.lrn-line-whole').stroke, mark: of('.draw-own span').borderTopColor, ground: getComputedStyle(document.body).backgroundColor }
  })
  expect(got.line).toBe(got.text)
  expect(got.mark).toBe(got.text)
  expect(got.text).not.toBe(got.ground)
})

test('from step to step the card is never empty, not for one frame', async ({ page }) => {
  await withRecord(page, { [MATH_PART.key]: { retired: Object.fromEntries(value.kinds.map(k => [k.id, today])) } })
  await page.goto(`${AR}/place-value`)
  await page.locator('.lesson-act').waitFor()
  await page.evaluate(() => {
    const seen = { frames: 0, empty: 0 }
    Object.assign(window, { seen })
    const look = () => {
      const words = [...document.querySelectorAll('.lesson-page :is(p, h2, h3, li)')].some(
        el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.textContent?.trim()
      )
      seen.frames++
      if (!words) seen.empty++
      requestAnimationFrame(look)
    }
    look()
  })
  for (let n = 0; n < 12; n++) {
    const before = await at(page).innerText()
    await page.locator('[data-act=main]').click()
    await expect(at(page)).not.toHaveText(before)
  }
  const seen = await page.evaluate(() => Reflect.get(window, 'seen'))
  expect(seen.frames).toBeGreaterThan(12)
  expect(seen.empty).toBe(0)
})

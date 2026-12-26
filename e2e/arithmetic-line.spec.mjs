// "Place it on the line" in mixed practice: the mark set by a press, Check, and the one verdict
// after it. The line in a lesson: arithmetic-lesson.spec.mjs.
import { MATH_PART } from '../src/units/arithmetic/core/entry.logic.js'
import bank from '../src/units/arithmetic/content/bank/fractions-and-decimals-defined.js'
import { test, expect } from './test.mjs'

/**
 * Press the line at a value.
 * @param {import('@playwright/test').Locator} place
 * @param {number} value
 */
async function pressAt(place, value) {
  await place.getByRole('slider').scrollIntoViewIfNeeded()
  const row = await place.locator('.lrn-place-marks').boundingBox()
  const line = await place.locator('.lrn-line-track').boundingBox()
  const label = await place.locator('.lrn-line-n').last().innerText()
  if (!row || !line) throw new Error('the line is not drawn')
  const x = row.x + (value / Number(label)) * row.width
  await place.page().mouse.click(x, line.y + line.height / 2)
}

test('in mixed practice a place problem is answered on the line, and its date comes after', async ({
  page
}) => {
  const problem = bank.find(p => p.kind === 't12-k6')
  const record = {
    retired: { 't12-k6': '2026-10-01' },
    list: { [problem?.id ?? '']: [{ date: '2026-10-20', right: false, next: '2026-10-21' }] }
  }
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key, text),
    /** @type {[string, string]} */ ([MATH_PART.key, JSON.stringify(record)])
  )
  await page.goto('explore/mathematics/arithmetic/mixed-practice')
  await expect(page.locator('main.study')).toBeVisible()
  const place = page.locator('arithmetic-place-line')
  await expect(place.getByRole('slider')).toBeVisible()
  await expect(page.getByText('Put your notes away.')).toBeVisible()
  // The problem's solution is not shown before the mark is given.
  await expect(page.locator('li.lrn-ss-line')).toHaveCount(0)
  const [n, d = '1'] = (problem?.answer ?? '0').split('/')
  await pressAt(place, Number(n) / Number(d))
  await place.getByRole('button', { name: 'Check' }).click()
  await expect(page.locator('main.study')).toContainText(/Right\. Back (tomorrow|in \d+ days)\./)
  await expect(
    page.locator('main.study p:not(.sr-only)', { hasText: /^(Right|Wrong)\./ })
  ).toHaveCount(1)
  await expect(page.locator('li.lrn-ss-line').first()).toBeVisible()
  // The app checked the place: the mark is its own, so nothing offers to change it, and focus is on Next.
  await expect(page.getByRole('button', { name: /Change the mark/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeFocused()
})

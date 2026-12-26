// Hides: how a browser test walks a lesson (parts/lesson.element.js): a record put in place, the
// buttons of its foot, what is said, and what the app wrote.
import AxeBuilder from '@axe-core/playwright'
import { studyDay } from '../src/kernel/days.logic.js'

export const today = studyDay(Date.now())
/** @typedef {import('@playwright/test').Page} Page */

/** Open the app on a record; a reload keeps what the app wrote since. @param {Page} page @param {Record<string, unknown>} parts */
export const withRecord = (page, parts) =>
  page.addInitScript(
    pairs => {
      if (sessionStorage.getItem('put')) return
      sessionStorage.setItem('put', '1')
      for (const [key, text] of pairs) localStorage.setItem(key, text)
    },
    Object.entries(parts).map(([key, v]) => /** @type {[string, string]} */ ([key, JSON.stringify(v)]))
  )

/** The record as written: a write follows a change within 400 ms. @param {Page} page @param {string} key */
export async function kept(page, key) {
  await page.waitForTimeout(900)
  return page.evaluate(async k => {
    const db = await import(`${location.origin}/eruko/record/index.js`)
    return JSON.parse(db.storedText(k) ?? '{}')
  }, key)
}
/** @param {Page} page */
export async function reloadKept(page) {
  await page.waitForTimeout(900)
  await page.reload()
}

export const press = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.locator('.lesson-act').getByRole('button', { name, exact: true }).click()
export const at = (/** @type {Page} */ page) => page.locator('.bar-place')
export const body = (/** @type {Page} */ page) => page.locator('.lesson-page')
export const field = (/** @type {Page} */ page) => page.locator('.lesson-field')
export const said = (/** @type {Page} */ page) => page.locator('main > p[role=status]')
export const axe = async (/** @type {Page} */ page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)

/** A kind of a unit's topic at a stage of its first form. @param {string} id @param {number} stage */
export const stageAt = (id, stage) => ({
  stage: { [id]: { form: 0, stage, next: stage - 1, line: 0, day: today, ...(stage > 1 ? { problem: `fade-0-${stage - 2}` } : {}) } }
})

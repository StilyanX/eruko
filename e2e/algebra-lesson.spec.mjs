// Algebra's lessons, step by step as a learner takes them (parts/lesson.element.js): what a step shows
// and asks, what an answer does to the record, and that nothing is lost over a reload.
import { readFileSync, readdirSync } from 'node:fs'
import { ALGEBRA_PART } from '../src/units/algebra/core/entry.logic.js'
import { body, field, kept, press, stageAt, today, withRecord } from './lesson-steps.mjs'
import { test, expect } from './test.mjs'

const AL = 'explore/mathematics/algebra'

test('Find the error: another line is wrong, the right one shows it written right, to be marked', async ({ page }) => {
  const { slug, id, answer } = findTheError()
  await withRecord(page, { [ALGEBRA_PART.key]: { gate: { [slug]: { tried: today } }, ...stageAt(id, 2) } })
  await page.goto(`${AL}/${slug}?item=${id}`)
  await expect(page.locator('.lesson-numbered li')).not.toHaveCount(0)
  await field(page).fill(String(answer))
  await press(page, 'Check')
  await expect(body(page)).toContainText('That is the wrong line. Its line written right is below.')
  await press(page, 'Right')
  expect((await kept(page, ALGEBRA_PART.key)).stage[id].stage).toBe(3)
})

/** The first Find the error kind of Algebra, read from the topic files' text. */
function findTheError() {
  const at = new URL('../src/units/algebra/content/topics/', import.meta.url)
  for (const file of readdirSync(at)) {
    const text = readFileSync(new URL(file, at), 'utf8')
    for (const kind of text.split(/(?="?id"?: ['"]t\d+-k\d+['"])/).slice(1)) {
      const first = /"?fade"?:[\s\S]*?"?answer"?: ['"]([^'"]*)/.exec(kind)?.[1]
      const line = /^Line (\d+):/.exec(first ?? '')?.[1]
      const id = /t\d+-k\d+/.exec(kind)?.[0]
      if (line && id) return { slug: file.replace('.js', ''), id, answer: Number(line) }
    }
  }
  throw new Error('Algebra has a Find the error kind')
}

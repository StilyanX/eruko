// A number line on an Arithmetic topic, under the shared figure rules (e2e/figures.mjs). The line
// is drawn with the proof line that first uses it, so the proof is read to that line.
import { MATH_PART } from '../src/units/arithmetic/core/entry.logic.js'
import topic from '../src/units/arithmetic/content/topics/adding-and-subtracting-rational-numbers.js'
import { expect } from './test.mjs'
import { figureTests } from './figures.mjs'
import { press, today, withRecord } from './lesson-steps.mjs'

const SLUG = 'adding-and-subtracting-rational-numbers'

figureTests('Arithmetic number line', async page => {
  const id = topic.proofs?.[0]?.id ?? ''
  await withRecord(page, {
    [MATH_PART.key]: { retired: Object.fromEntries(topic.kinds.map(k => [k.id, today])) }
  })
  await page.goto(`explore/mathematics/arithmetic/${SLUG}?item=${id}#ar-proofs`)
  await expect(page.locator('main')).toHaveAttribute('data-step', 'proof')
  await expect(page.locator('main .lesson-fig')).toHaveCount(0)
  await press(page, 'Show the reason')
  await press(page, 'Right')
})

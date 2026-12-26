import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wearsHat } from './hat.logic.js'

test('the hat is worn from 18 December to 1 January, both days in', () => {
  const on = (/** @type {number} */ m, /** @type {number} */ d, h = 12) => wearsHat(new Date(2026, m - 1, d, h))
  assert.deepEqual(
    [on(12, 17, 23), on(12, 18, 0), on(12, 25), on(12, 31, 23), on(1, 1, 23), on(1, 2, 0), on(11, 20)],
    [false, true, true, true, true, false, false]
  )
})

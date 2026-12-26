// The colours a worked example's quantities keep from line to line.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { linksOf } from './links.logic.js'

test('a common factor taken out: each number and what is left of it share a colour', () => {
  const got = linksOf('Write $\\frac{27}{126}$ in lowest terms.', ['$\\frac{27}{126}=\\frac{9 \\times 3}{9 \\times 14}$.'])
  assert.deepEqual(got, { words: true, tint: [['27', 1], ['3', 1], ['126', 2], ['14', 2]] })
})

test('what a line finds keeps its colour in a later line, and nothing else is coloured', () => {
  assert.deepEqual(linksOf('Find it.', ['$a = 12+30 = 42$.', '$b = 42 - 2 = 40$.']).tint, [['42', 1]])
  assert.deepEqual(linksOf('Find it.', ['$a = 5$.', 'Done.']).tint, [])
})

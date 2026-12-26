// What a step may show before its answer, and how its text is cut.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocksIn, casesIn, flat, keysFor, labelOf, makes, sentencesIn, sideOf } from './lesson-words.logic.js'

test('the left side stands beside the answer only where the question asks for it', () => {
  const form = 'Answer as a fraction in lowest terms.'
  assert.equal(labelOf({ prompt: 'Find $\\frac{1}{2}+\\frac{1}{4}$.', form, answer: '3/4' }), '\\frac{1}{2}+\\frac{1}{4}')
  assert.equal(labelOf({ prompt: 'Find $x$ and $y$.', form, answer: '3/4' }), null)
  assert.equal(labelOf({ prompt: 'Find $a$, rounded to one decimal place.', form, answer: '3' }), null)
  assert.equal(labelOf({ prompt: 'Is $4$ even?', form, answer: 'Yes' }), null)
  // The label never gives the answer away.
  assert.equal(labelOf({ prompt: 'Simplify $\\frac{3}{4}$.', form, answer: '3/4' }), null)
})

test('the same number is the same string, as TeX or as typed', () => {
  assert.equal(flat('\\dfrac{3}{14}'), flat('3/14'))
  assert.equal(flat('1\\,489'), '1489')
})

test('a wrong number says what it makes, where its side is plain arithmetic', () => {
  assert.equal(makes('Since $24=3\\times$⟦⟧.', '6'), '3 × 6 = 18')
  assert.equal(makes('Since $24=30-$⟦⟧.', '7'), '30 − 7 = 23')
  assert.equal(makes('Since $24=3\\times$⟦⟧.', 'x'), null)
  assert.equal(sideOf('Since $24=3\\times$⟦⟧.'), '24=3\\times')
})

test('a paragraph parts between sentences, never inside a formula or a bold term, and loses no word', () => {
  const text = 'For all $a$. The **trichotomy. Law** holds, e.g. Here. Then $b. C$ ends.'
  const parts = sentencesIn(text)
  assert.equal(parts.join(' '), text)
  assert.equal(parts[0], 'For all $a$.')
  assert.ok(parts.every(p => (p.match(/\$/g) ?? []).length % 2 === 0))
})

test('a table stands on its own line', () => {
  const blocks = blocksIn('Read it. $\\begin{array}{c}1\\end{array}$ Then stop.')
  assert.deepEqual(blocks.map(b => b.table), [false, true, false])
  assert.deepEqual(casesIn('One case. Two cases.'), ['One case.', 'Two cases.'])
})

test('a phone gets the signs its keyboard hides, and the letters of the question', () => {
  assert.deepEqual(keysFor({ prompt: 'Expand $x(x+y)$.', form: 'Answer as an expression.' }), ['x', 'y', '^', '√', '(', ')', '/'])
  assert.deepEqual(keysFor({ prompt: 'Is it?', form: 'Answer as Yes or No.' }), [])
})

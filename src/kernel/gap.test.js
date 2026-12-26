// The one value an idea's case asks for: found only where the case's own numbers settle it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gapOf, gapTexts, numberOf } from './gap.logic.js'

test('the value at the end of an equality is taken out of the text', () => {
  assert.deepEqual(gapOf('Since $24=3\\times8$, 3 divides 24.'), {
    text: 'Since $24=3\\times$⟦⟧, 3 divides 24.',
    value: '8'
  })
})

test('a case with no equality, or whose value is told elsewhere, asks nothing', () => {
  assert.equal(gapOf('The number $1\\,058$ is greater than $874$.'), null)
  assert.equal(gapOf('So $2+3=5$, and 2, 3 and 5 are prime.'), null)
  assert.equal(gapOf('A length $x$ with $x=y$.'), null)
  assert.equal(gapOf('$$2+3=5$$'), null)
})

test('an equality that is not true of its numbers asks nothing', () => {
  assert.equal(gapOf('It is false that $2+2=5$.'), null)
  assert.equal(gapOf('For some $x$, $x+1=7$.'), null)
})

test('a number reads as whole, decimal, fraction, mixed, percent or negative, and nothing else', () => {
  assert.equal(numberOf('−3'), -3)
  assert.equal(numberOf('5/4'), 1.25)
  assert.equal(numberOf('1 1/4'), 1.25)
  assert.equal(numberOf('25%'), 0.25)
  assert.ok(Number.isNaN(numberOf('')))
  assert.ok(Number.isNaN(numberOf('3x')))
})

test('the generator gets the text on each side of every gap', () => {
  const mod = { default: { ideas: [{ concrete: 'So $16=2\\times8$, and 16 is even.' }, { name: 'none' }] } }
  assert.deepEqual(gapTexts(mod), ['So $16=2\\times$', ', and 16 is even.'])
  assert.deepEqual(gapTexts(Object.assign(Object.create(null), mod)), gapTexts(mod), 'a module as import() gives it')
  assert.deepEqual(gapTexts({}), [])
})

test('a root, a letter under one, a function and pi are read as values', () => {
  const asks = { '\\sqrt{9}=3': '3', '\\sqrt x+\\sqrt x=2\\sqrt x': '2', '\\ln 1+4=4': '1', '\\pi+\\pi=2\\pi': '2' }
  for (const [tex, value] of Object.entries(asks)) assert.equal(gapOf(`$${tex}$`)?.value, value, tex)
})

test('a side that is not plain arithmetic is asked nothing', () => {
  const sides = ['(1+2]', '\\sqrt+', '2\\frac{1}{2}', '\\sqrt{-4}', '\\sin^2 x', '\\sin 0', '\\phi', 'f(2)']
  for (const side of sides) assert.equal(gapOf(`$${side} = 0$`), null, side)
})

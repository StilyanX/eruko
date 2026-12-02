import { test } from 'node:test'
import assert from 'node:assert/strict'
import temml from 'temml'
import { markIntervals } from '../scripts/lib/maths-intervals.mjs'

// An interval's MathML carries its MathML 4 intent, so MathCAT reads it as an interval; a round
// pair that may be a point or a gcd is left as Temml set it (scripts/lib/maths-intervals.mjs).

/** @param {string} tex */
const set = tex => markIntervals(temml.renderToString(tex))
/** @param {string} tex */
const intents = tex => [...set(tex).matchAll(/intent="([^"]+)"/g)].map(m => m[1])

test('each kind of interval is named by its brackets', () => {
  assert.deepEqual(intents('[-2,\\ 5)'), ['closed-open-interval($a,$b)'])
  assert.deepEqual(intents('[0,\\,1]'), ['closed-interval($a,$b)'])
  assert.deepEqual(intents('(-\\infty, 3] \\cup (5, \\infty)'), [
    'open-closed-interval($a,$b)',
    'open-interval($a,$b)'
  ])
  assert.deepEqual(intents('x \\in \\left[0, \\frac12\\right)'), ['closed-open-interval($a,$b)'])
  assert.deepEqual(intents('x \\in (2, 5)'), ['open-interval($a,$b)'])
})

test('the ends are the arguments, with the space outside them', () => {
  assert.equal(
    set('[-2,\\ 5)'),
    '<math><mrow><mrow intent="closed-open-interval($a,$b)"><mo form="prefix" stretchy="false">[</mo><mrow arg="a"><mo form="prefix" stretchy="false">−</mo><mn>2</mn></mrow><mo separator="true">,</mo><mtext> </mtext><mrow arg="b"><mn>5</mn></mrow><mo form="postfix" stretchy="false">)</mo></mrow></mrow></math>'
  )
})

test('a point, a gcd and a root are left as they are', () => {
  for (const tex of ['A(-1, -9)', '(-7, 3)', '\\gcd(12, 42)', '\\sqrt[3]{x}', '(k,j) \\ne (1,1)'])
    assert.equal(set(tex), temml.renderToString(tex), tex)
})

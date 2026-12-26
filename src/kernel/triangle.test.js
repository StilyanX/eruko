import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cornersOf, tiedTriangle } from './triangle.logic.js'

const SVG =
  '<svg viewBox="-34 -22 356 208"><g fill="none" stroke="currentColor"><path stroke-width="1.6" d="M0 153.1 288 153.1M288 153.1 172.2 0M172.2 0 0 153.1"/></g><g><text x="-15.3" y="167.5" text-anchor="end">A</text><text x="303.1" y="168.1">B</text><text x="176.7" y="-3.8">C</text><text x="244.8" y="76.9">10</text></g></svg>'
const ASK = 'Find the angle $B$, in degrees to one decimal place, in triangle $ABC$ with $a = 10$, $b = 12$ and $c = 15$.'

test('each corner is the one its letter stands by', () => {
  assert.deepEqual(cornersOf(SVG), { A: [0, 153.1], B: [288, 153.1], C: [172.2, 0] })
  assert.equal(cornersOf(SVG.replace('>C<', '>R<')), null)
  assert.equal(cornersOf(SVG.replace('172.2 0 0 153.1', '172.2 0 90 90')), null)
})

test('a side is drawn as its letter is marked, on the line the figure has, and stands opposite its capital', () => {
  const tied = tiedTriangle(SVG, ASK) ?? ''
  const ends = (/** @type {string} */ s) => (new RegExp(`q-side-${s}" d="M([-\\d.]+) ([-\\d.]+)L([-\\d.]+) ([-\\d.]+)`).exec(tied) ?? []).slice(1).map(Number)
  // From B to C, a little past each: the slope is the side's own.
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = ends('a')
  assert.ok(Math.abs((y2 - y1) / (x2 - x1) - 153.1 / 115.8) < 0.01)
  assert.ok(x1 > 288 && x2 < 172.2)
  assert.equal(ends('c')[1], 153.1)
  assert.match(tied, /class="q-angle"/)
  assert.match(tied, />10<\/text>/)
  const found = tiedTriangle(SVG, ASK, '52.9') ?? ''
  assert.match(found, /class="q-found"/)
  assert.match(found, />52\.9°<\/text>/)
  // An angle the drawing does not have is not written on it.
  assert.ok(!(tiedTriangle(SVG, ASK, '80.1') ?? '').includes('80.1'))
})

test('a side the question does not name stays plain, and a figure with nothing to tie is left alone', () => {
  const two = tiedTriangle(SVG, 'Find the area of triangle $ABC$, where $a = 9$ m, $b = 14$ m and $C = 27^\\circ$.') ?? ''
  assert.ok(!two.includes('q-side-c') && !two.includes('q-angle'))
  assert.match(two, /stroke-width="1.6" d="M0 153.1L288 153.1"/)
  assert.equal(tiedTriangle(SVG, 'Find the length of $AB$.'), null)
  assert.equal(tiedTriangle('<svg/>', ASK), null)
})

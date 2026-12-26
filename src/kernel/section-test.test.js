// The section test every unit with one keeps alike.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answerTest, drawTest, openTest, opensOn, testLeft, testRows, testsOf } from './section-test.logic.js'

/** Three sections: two done, the third not. */
const sections = [
  { done: '2026-11-01', kinds: [{ id: 'a', met: '2026-11-20' }, { id: 'b', met: '2026-11-03' }] },
  { done: '2026-11-28', kinds: [{ id: 'c', met: '2026-11-28' }, { id: 'd', met: '2026-11-27' }] },
  { done: '', kinds: [{ id: 'e', met: '' }] }
]

/** Each kind's items, two each; an item answered is no longer never-tried. */
const bank = { a: ['a1', 'a2'], b: ['b1', 'b2'], c: ['c1', 'c2'], d: ['d1', 'd2'], e: ['e1'] }
/** @param {Set<string>} tried @returns {import('./section-test.logic.js').Fresh} */
const freshFrom = tried => (kind, without) =>
  (bank[/** @type {keyof typeof bank} */ (kind)] ?? []).find(id => !tried.has(id) && !without.has(id))

test('a test opens seven days after its section is done', () => {
  assert.equal(opensOn('2026-11-28'), '2026-12-05')
  assert.equal(openTest(sections, {}, '2026-12-04'), 0)
  assert.equal(openTest(sections, { 0: { left: [], done: '2026-11-10' } }, '2026-12-04'), -1)
  assert.equal(openTest(sections, { 0: { left: [], done: '2026-11-10' } }, '2026-12-05'), 1)
})

test('the row says when it opens from the day the section is done, then opens, then is done', () => {
  const ends = testRows(sections, { 0: { left: [], done: '2026-11-10' } }, '2026-11-30', '/u/test')
  assert.deepEqual(Object.keys(ends), ['0', '1', '2'])
  assert.equal(ends[0]?.[0]?.done, true)
  assert.equal(ends[0]?.[0]?.to, undefined)
  assert.equal(ends[1]?.[0]?.to, undefined)
  assert.match(ends[1]?.[0]?.opens ?? '', /^opens on 5/)
  assert.equal(ends[2]?.[0]?.opens, 'opens 7 days after its last lesson')
  assert.equal(testRows(sections, {}, '2026-12-05', '/u/test')[1]?.[0]?.to, '/u/test')
})

test('the draw: one fresh item of each kind of the section, as many from earlier, the kind met longest ago first', () => {
  const items = drawTest(sections, 1, freshFrom(new Set(['b1'])))
  assert.deepEqual([...items].sort(), ['a1', 'b2', 'c1', 'd1'])
  // the same draw every time, until the first answer keeps it
  assert.deepEqual(drawTest(sections, 1, freshFrom(new Set(['b1']))), items)
  // a kind with nothing never-tried gives nothing; the next earlier kind stands in
  const short = drawTest(sections, 1, freshFrom(new Set(['b1', 'b2'])))
  assert.deepEqual([...short].sort(), ['a1', 'c1', 'd1'])
  assert.deepEqual(drawTest(sections, 0, freshFrom(new Set())).sort(), ['a1', 'b1'])
})

test('a miss comes back as a fresh item of its kind after the others, until one is right', () => {
  const left = ['c1', 'a1']
  const missed = answerTest(left, 'c1', false, 'c2', '2026-12-05')
  assert.deepEqual(missed, { left: ['a1', 'c2'] })
  const next = answerTest(missed.left, 'a1', true, undefined, '2026-12-05')
  assert.deepEqual(next, { left: ['c2'] })
  assert.deepEqual(answerTest(next.left, 'c2', true, undefined, '2026-12-06'), { left: [], done: '2026-12-06' })
  // kept, the test goes on from there
  assert.deepEqual(testLeft(sections, { 1: next }, 1, freshFrom(new Set())), ['c2'])
})

test('the tests as stored', () => {
  assert.deepEqual(testsOf({ 0: { left: ['a1', 3], done: '2026-12-05' }, 1: 'x' }), {
    0: { left: ['a1'], done: '2026-12-05' }
  })
  assert.equal(testsOf(null), undefined)
})


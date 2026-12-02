// Hides: what a test asks of the way on Arithmetic's unit page reads from its record (unit.logic.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays } from '../../../kernel/days.logic.js'
import { continueOf } from '../../../shell/unit-view.js'
import { UNIT } from './entry.logic.js'
import { LINES } from './end-lines.logic.js'
import { endGate, unit } from './unit.logic.js'
import { COURSE, decodeArithmetic } from './decode.logic.js'
import { BANK_KINDS } from './course.gen.js'

const today = '2026-11-07'
const tomorrow = addDays(today, 1)
const later = addDays(today, 5)
const right = [{ date: addDays(today, -1), right: true, next: later }]
const sheet = {
  clean: Date.parse(`${addDays(today, -12)}T11:00:00`),
  cleanSeconds: 300,
  timed: [{ time: Date.parse(`${addDays(today, -11)}T12:00:00`), seconds: 280, perMin: 26, errors: 0 }],
  returns: right
}

test("Continue says Nothing left while the open topic waits only for a proof check, and names the check's day", () => {
  // Place value finished; Laws of addition: every kind retired, its proof read with its check due
  // tomorrow, its statement proved. Every facts sheet passed, nothing due today.
  const kinds = ['t1-k1', 't1-k2', 't1-k3', 't2-k1', 't2-k2']
  const math = {
    retired: Object.fromEntries(kinds.map(k => [k, addDays(today, -3)])),
    list: Object.fromEntries(kinds.map(k => [k, right])),
    proofs: {
      't2-p1': { read: addDays(today, -1), checks: [{ date: addDays(today, -1), right: false, next: tomorrow }], known: false, wrong: [1] }
    },
    proved: { 't2-s1': { done: addDays(today, -2) } }
  }
  const facts = { addition: sheet, subtraction: sheet, multiplication: sheet, division: sheet }
  // The end level's Facts and Sums, open on their sets, stand passed.
  const line = { clean: 1, cleanMs: 0, timed: [{ time: 2, ms: 0, errors: 0, pass: true }], returns: right }
  const r = { math: { ...math, end: { lines: { facts: line, sums: line } } }, facts }
  assert.equal(unit.finished(r).has('laws-of-addition-and-multiplication'), false, 'the topic stays open')
  assert.equal(continueOf(unit, UNIT, r, today), null, 'Nothing left.')
  const back = unit
    .dated(r, today)
    .flatMap(g => g.dates)
    .filter(d => d > today)
    .sort()[0]
  assert.equal(back, tomorrow, 'the next item comes back tomorrow')
  // The day the check falls due, Continue names it, and the next topic still does not open.
  assert.match(continueOf(unit, UNIT, r, tomorrow)?.to ?? '', /\/laws-of-addition-and-multiplication\?item=t2-p1#/)
})

test('the end level: every section a line opens on is a section of the course', () => {
  const titles = new Set((UNIT.sections ?? []).map(s => s.title))
  for (const l of LINES) if ('section' in l.opens) assert.ok(titles.has(l.opens.section), l.id)
})

test('the end level on the dated list: its returns beside the number facts, its line in hand after mixed practice and held as it is', () => {
  const facts = { addition: sheet, subtraction: sheet, multiplication: sheet, division: sheet }
  const due = { clean: 1, cleanMs: 0, timed: [{ time: 2, ms: 0, errors: 0, pass: true }], returns: [{ date: addDays(today, -1), right: true, next: today }] }
  const r = { math: { end: { lines: { facts: due } } }, facts }
  const groups = unit.dated(r, today)
  assert.deepEqual(
    groups.slice(0, 4).map(g => [g.one, g.dates.length, g.fresh ?? 0, g.hold ?? false]),
    [
      ['number-facts sheet', 4, 0, false],
      ['end-level sheet', 1, 0, false],
      ['problem', 0, 0, true],
      ['end-level line', 0, 1, true]
    ]
  )
  assert.equal(endGate(r, today).left, 3600)
  // The Facts check due today comes first, before the open topic.
  assert.match(continueOf(unit, UNIT, r, today)?.to ?? '', /\/end-level$/)
})

test('a lesson done says Mastered once each kind is right at its last three reviews in a row, after the day it retired', () => {
  const kinds = ['t1-k1', 't1-k2', 't1-k3']
  /** @param {boolean[]} marks */
  const lines = marks => marks.map((ok, i) => ({ date: addDays(today, i - marks.length), right: ok, next: today }))
  /** @param {boolean[]} marks */
  const stateOf = marks => {
    const math = {
      retired: Object.fromEntries(kinds.map(k => [k, addDays(today, -20)])),
      list: Object.fromEntries(kinds.map(k => [k, lines(marks)]))
    }
    const row = unit.rows({ math }, '').items.find(i => i.key === 'place-value')
    assert.ok(row, 'Place value has a row')
    return row
  }
  assert.equal(stateOf([true, true, true]).state, 'Mastered')
  assert.equal(stateOf([false, true, true, true]).state, 'Mastered', 'three right after a miss')
  const done = stateOf([true, true])
  assert.equal(done.done, true)
  assert.equal(done.state, undefined, 'two reviews: still Done')
  assert.equal(stateOf([true, true, true, false]).state, undefined, 'a miss sends it back to Done')
})

test('a section done ends on its test: the day it opens, then open after the day the section was done plus seven, then one fresh problem of each of its kinds', () => {
  const held = COURSE.slice(0, 10)
  const done = addDays(today, -3)
  const kinds = held.flatMap(topic => topic.kinds.map(k => k.id))
  const math = {
    retired: Object.fromEntries(kinds.map(k => [k, done])),
    list: Object.fromEntries(kinds.map(k => [k, [{ date: done, right: true, next: addDays(today, 60) }]])),
    proofs: Object.fromEntries(
      held.flatMap(topic => topic.proofs.map(id => [id, { read: done, checks: [{ date: done, right: true, next: addDays(today, 60) }], known: true }]))
    ),
    proved: Object.fromEntries(held.flatMap(topic => topic.prove.map(s => [s.id, { done }])))
  }
  const row = unit.rows({ math }, today).ends?.[0]?.[0]
  assert.equal(row?.title, 'Section test')
  assert.equal(row?.to, undefined)
  assert.match(row?.opens ?? '', /^Opens on/)
  const opens = addDays(done, 7)
  assert.equal(unit.rows({ math }, opens).ends?.[0]?.[0]?.to, '/explore/mathematics/arithmetic/mixed-practice')
  assert.equal(unit.test(decodeArithmetic(math), addDays(opens, -1)), null)
  const test = unit.test(decodeArithmetic(math), opens)
  assert.equal(test?.section, 0)
  const drawn = new Set(test?.left.map(id => BANK_KINDS.find(([p]) => p === id)?.[1]))
  assert.equal(drawn.size, test?.left.length, 'one problem of each kind')
  assert.ok(test && test.left.length > 0)
  assert.equal(unit.rows({ math }, opens).ends?.[1], undefined, 'a section not done has no test row')
})

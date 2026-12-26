// A lesson's steps, and the step a record stands on: a record made before the lesson was one run
// opens at its place, and nothing of it is read that it did not hold before.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isBehind, shut, standsAt, stepOfItem, stepsOf } from './lesson.logic.js'
import { kindId, topicSlug } from './maths-decode.logic.js'
import { proofId, statementId } from './proofs-decode.logic.js'

const DAY = '2026-12-01'
const form = { example: { problem: 'p', lines: [{ step: 's', reason: 'r' }] }, fade: [] }
const kind = (/** @type {string} */ id, /** @type {number} */ forms) => ({ id: kindId(id), forms: Array.from({ length: forms }, () => form) })
const lesson = {
  slug: topicSlug('one'),
  bare: {},
  ideas: [{}, {}, {}],
  kinds: [kind('k1', 2), kind('k2', 0), kind('k3', 1)],
  proofs: [{ id: proofId('p1'), lines: [1, 2] }, { id: proofId('p2'), lines: [1] }],
  prove: [
    { id: statementId('s1'), statement: '', method: 'direct', check: { proof: [] } },
    { id: statementId('s2'), statement: '', method: 'direct', check: { proof: [] } },
    { id: statementId('s3'), statement: '', method: 'induction', check: { proof: [] } }
  ]
}
const steps = stepsOf(lesson)
const path = '/explore/one'
/** @param {import('./practice.logic.js').PracticeRecord} record @param {import('./proofs-decode.logic.js').ProofsRecord} [proofs] */
const at = (record, proofs = {}) => {
  const s = steps[standsAt(lesson, steps, { record, proofs, path })]
  return s && `${s.k} ${s.n} ${s.form} ${s.fade}`
}
const place = (/** @type {object} */ p) => ({ form: 0, stage: /** @type {const} */ (1), next: 0, line: 0, day: DAY, ...p })

test('one run: the problem to try, the ideas, each form with its three exercises, proofs, statements', () => {
  assert.deepEqual(steps.map(s => s.k[0]).join(''), 'tiii' + 'eeee' + 'eeee' + 's' + 'eeee' + 'pp' + 'ppp')
  assert.ok(steps.every((s, i) => !s.rest || steps[i + 1]?.k !== 'exercise'))
  assert.equal(steps.at(-1)?.rest, false)
  assert.ok(steps.some(s => s.rest))
})

test('a new learner starts at the problem to try, then the ideas, then the first example', () => {
  assert.equal(at({}), 'try 0 0 0')
  const gate = { [lesson.slug]: { tried: DAY } }
  assert.equal(at({ gate }), 'idea 0 0 0')
  assert.equal(at({ gate, pages: { [`${path}#ideas`]: 2 } }), 'idea 2 0 0')
  assert.equal(at({ gate, pages: { [`${path}#examples`]: 0 } }), 'example 0 0 0')
})

test('a record that turned the ideas and did not try the problem opens at its idea, the examples shut', () => {
  const record = { pages: { [`${path}#ideas`]: 1, [`${path}#examples`]: 2 } }
  assert.equal(at(record), 'idea 1 0 0')
  assert.equal(shut(lesson, record), true)
})

test('a kind begun opens at its form and stage; a retired one gives way to the next', () => {
  assert.equal(at({ stage: { [kindId('k1')]: place({ form: 1, stage: 3 }) } }), 'exercise 0 1 1')
  assert.equal(at({ retired: { [kindId('k1')]: DAY } }), 'state 1 0 0')
  assert.equal(at({ retired: { [kindId('k1')]: DAY, [kindId('k2')]: DAY }, stage: { [kindId('k3')]: place({ stage: 4 }) } }), 'exercise 2 0 2')
  // The kind in view, as the run of pages kept it, is the one in hand.
  assert.equal(at({ stage: { [kindId('k1')]: place({ stage: 2 }) }, pages: { [`${path}#examples`]: 2 } }), 'example 2 0 0')
})

test('every kind retired: the first proof not read, then a statement of each method, then nothing', () => {
  const retired = { [kindId('k1')]: DAY, [kindId('k2')]: DAY, [kindId('k3')]: DAY }
  const read = { read: DAY, checks: [], known: false, wrong: [] }
  assert.equal(at({ retired }), 'proof 0 0 0')
  assert.equal(at({ retired }, { proofs: { [proofId('p1')]: read, [proofId('p2')]: { reading: { line: 0, wrong: [] } } } }), 'proof 1 0 0')
  const proofs = { [proofId('p1')]: read, [proofId('p2')]: read }
  assert.equal(at({ retired }, { proofs }), 'prove 0 0 0')
  assert.equal(at({ retired }, { proofs, proved: { [statementId('s1')]: { done: DAY } } }), 'prove 2 0 0')
  assert.equal(at({ retired }, { proofs, proved: { [statementId('s1')]: { done: DAY }, [statementId('s3')]: { done: DAY } } }), undefined)
})

test('a step behind is read again whole; the step in hand is not', () => {
  const at = { record: { stage: { [kindId('k1')]: place({ form: 1, stage: 3 }) } }, proofs: {} }
  const behind = steps.filter(s => s.n === 0 && (s.k === 'example' || s.k === 'exercise')).map(s => isBehind(lesson, s, at))
  assert.deepEqual(behind, [true, true, true, true, true, true, false, false])
})

test('a link to one item opens its step', () => {
  const record = { stage: { [kindId('k3')]: place({ stage: 3 }) } }
  assert.equal(steps[stepOfItem(lesson, steps, 'k3', record)]?.fade, 1)
  assert.equal(steps[stepOfItem(lesson, steps, 'p2', record)]?.k, 'proof')
  assert.equal(stepOfItem(lesson, steps, 'nothing', record), -1)
})

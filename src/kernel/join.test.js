import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countAnswers, joinPart } from './join.logic.js'

const line = (/** @type {string} */ date, right = true) => ({ date, right, next: '2026-12-01' })

test('a joined record keeps every answer of both, each once and in order', () => {
  const here = {
    list: { a: [line('2026-10-02'), line('2026-10-09')], b: [line('2026-10-03')] },
    used: ['p1']
  }
  const copy = {
    list: { a: [line('2026-10-02'), line('2026-10-05', false)], c: [line('2026-10-04')] },
    used: ['p2', 'p1']
  }
  const joined = joinPart(here, copy)
  assert.deepEqual(joined.list, {
    a: [line('2026-10-02'), line('2026-10-05', false), line('2026-10-09')],
    b: [line('2026-10-03')],
    c: [line('2026-10-04')]
  })
  assert.deepEqual(joined.used, ['p1', 'p2'])
  assert.equal(countAnswers(joined), 5)
  assert.equal(countAnswers(here) + countAnswers(copy) - countAnswers(joined), 1)
})

test('a day kept as a tally counts every answer in it', () => {
  assert.equal(countAnswers({ recall: { lines: [{ date: '2026-10-02', right: 4, wrong: 1 }] }, list: { a: [line('2026-10-02')] } }), 6)
  assert.equal(countAnswers({ recall: { lines: [{ date: '2026-10-02', right: 0, wrong: 0 }] } }), 0)
})

test('a lesson half done in both is taken whole from the record changed last', () => {
  const here = { stage: { a: { stage: 1, line: 2, day: '2026-10-01' } }, at: 'A1' }
  const copy = {
    stage: {
      a: { stage: 3, line: 0, day: '2026-10-08' },
      b: { stage: 1, line: 0, day: '2026-10-02' }
    },
    at: 'A2'
  }
  assert.deepEqual(joinPart(here, copy), copy)
  assert.deepEqual(joinPart(copy, here), copy)
})

test('a record joined with itself, or with nothing, is unchanged', () => {
  const r = { list: { a: [line('2026-10-02')] }, sets: { 0: { test: 0 } }, start: 'some' }
  assert.deepEqual(joinPart(r, structuredClone(r)), r)
  assert.deepEqual(joinPart(r, {}), r)
  assert.deepEqual(joinPart({}, r), r)
})

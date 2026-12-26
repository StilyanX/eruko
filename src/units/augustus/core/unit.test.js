// What the app reads of the Augustus unit (src/units/augustus/core/unit.logic.js): the unit page's
// rows and the dated list.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unit } from './unit.logic.js'

test('the dated list counts the life learned today as due', () => {
  const lives = {
    lives: { augustus: { lastLesson: 0 } },
    recall: { augustus: { entered: '2026-10-01', learning: 0, next: null, lines: [], later: 0 } }
  }
  const row = unit.dated({ lives })[0]
  assert.ok(row)
  assert.deepEqual(row.dates, ['2026-10-01'])
})

test('the rows name each lesson done and the next, and only count the rest', () => {
  const fresh = unit.rows({ lives: {} })
  assert.deepEqual(fresh.items, [{ key: 'lesson-1', title: 'Lesson 1', done: false, to: '/explore/biography/augustus/life' }])
  assert.equal(fresh.later, 55)
  const some = unit.rows({ lives: { lives: { augustus: { lastLesson: 11 } } } })
  assert.equal(some.items.length, 13)
  assert.deepEqual(some.items[0], { key: 'lesson-1', title: 'Lesson 1', done: true, state: '47 BC' })
  assert.equal(some.items[12]?.done, false)
  assert.equal(some.later, 43)
  assert.deepEqual(some.sections, [{ title: 'The life of Augustus', first: 1, last: 13 }])
  const all = unit.rows({ lives: { lives: { augustus: { lastLesson: 55 } } } })
  assert.equal(all.items.length, 56)
  assert.ok(all.items.every(it => it.done))
  assert.equal(all.later, 0)
  assert.equal(all.after?.[0]?.to, '/explore/biography/augustus/life')
  assert.equal(
    unit.place({ lives: { lives: { augustus: { lastLesson: 11 } } } }),
    'Lesson 13 of 56.'
  )
})

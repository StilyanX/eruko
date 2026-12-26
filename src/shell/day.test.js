import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answeredToday, dayOf, firstReturn, lastDay, nextReturn, onDay } from './day.logic.js'

const today = '2026-10-15'
const view = {
  dated: (/** @type {any} */ r) => [
    {
      one: 'card',
      many: 'cards',
      dates: Object.values(r.a.list).flatMap(l => l.at(-1)?.next ?? [])
    }
  ]
}
const old = (/** @type {string} */ next) => ({ date: '2026-10-01', right: true, next })

test('what was answered today is read from the record, so it holds after a reload', () => {
  const records = {
    a: {
      list: {
        one: [old(today), { date: today, right: true, next: '2026-11-01' }],
        two: [old('2026-10-14'), { date: today, right: false, next: '2026-10-16' }],
        three: [old(today)],
        // Met first today: it did not wait this morning.
        four: [{ date: today, right: true, next: '2026-10-16' }]
      }
    }
  }
  assert.equal(answeredToday(view, records, today), 2)
  assert.equal(answeredToday(view, records, '2026-10-16'), 0)
})

test('a day asks 20 questions; the rest can wait', () => {
  assert.deepEqual(dayOf(14, 3), { now: 14, more: 0, done: 3 })
  assert.deepEqual(dayOf(83, 0), { now: 20, more: 63, done: 0 })
  assert.deepEqual(dayOf(70, 13), { now: 7, more: 63, done: 13 })
  assert.deepEqual(dayOf(63, 20), { now: 0, more: 63, done: 20 })
})

test('the next return names its day and its count', () => {
  const dated = [
    { one: 'a', many: 'as', dates: ['2026-10-16', '2026-10-16', '2026-10-20', today] },
    { one: 'b', many: 'bs', dates: ['2026-10-16'], away: 'In Anki' }
  ]
  assert.deepEqual(nextReturn(dated, today), { day: '2026-10-16', n: 2 })
  assert.equal(nextReturn([], today), null)
  assert.equal(onDay('2026-10-16', today), 'tomorrow')
  assert.equal(onDay('2026-10-19', today), 'on Monday')
  assert.equal(onDay('2026-11-19', today), 'on 19 Nov')
  assert.equal(lastDay({ a: ['2026-10-02', { b: '2026-12-01' }] }, today), '2026-10-02')
})

test('what comes back is the first to while the record of the course knows one day before this one', () => {
  const unit = { parts: [{ name: 'a', key: 'a', title: 'A' }] }
  const on = (/** @type {string[]} */ ...days) => firstReturn(unit, { a: { days }, b: { days: ['2026-01-01'] } }, '2026-10-03')
  assert.deepEqual([on('2026-10-02', '2026-10-02', '2026-10-03'), on('2026-10-03'), on('2026-10-01', '2026-10-02')], [true, false, false])
})

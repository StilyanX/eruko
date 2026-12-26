// What the unit page works out from a unit's rows, the same in every unit (src/shell/unit-view.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { besideLessons, continueOf, doneOf, dueToday, leastWork, lessonsOf, lockNote, nextWork, unitToday } from '../src/shell/unit-view.js'
import { pageBySlug } from '../src/shell/registry.js'

// A page of some unit, done every session: what waits there is named by its title.
const page = Object.values(pageBySlug).find(p => p.repeats)
assert.ok(page)

test('a row that opens nothing says the row it opens after, or the reason its unit gives', () => {
  assert.equal(lockNote({ key: 2, title: 'Two' }, 1), 'opens after 1')
  assert.equal(lockNote({ key: 1, title: 'One' }, 0), 'opens after Start')
  assert.equal(
    lockNote({ key: 3, title: 'Three', opens: 'Opens when picked' }, 2),
    'Opens when picked'
  )
  // A row that opens, or one done, needs no reason.
  assert.equal(lockNote({ key: 1, title: 'One', to: '/one' }, 0), '')
  assert.equal(lockNote({ key: 1, title: 'One', done: true }, 0), '')
})

test("a course's lessons are those it lists and those it keeps back; a lesson begun is not done", () => {
  const items = [
    { key: 1, title: 'One', done: true },
    { key: 2, title: 'Two', begun: true },
    { key: 3, title: 'Three' }
  ]
  assert.equal(doneOf(items), 1)
  assert.equal(lessonsOf({ items }), 3)
  assert.equal(lessonsOf({ items, later: 53 }), 56)
})

test('beside the lessons stand the number facts, first, and what ends the course, last, each with what waits there', () => {
  const pages = ['number-facts', 'mixed-practice', 'marks', 'end-level'].map(slug => ({ slug, title: slug, repeats: true }))
  const top = pages.map(p => ({ key: p.slug, title: p.title, to: `/u/${p.slug}` }))
  const rows = { top, items: [{ key: 1, title: 'One' }], after: [{ key: 9, title: 'End' }], later: 4 }
  const dated = [{ one: 'sheet', many: 'Sheets', to: '/u/number-facts', dates: [], fresh: 4 }]
  const { facts, last } = besideLessons(/** @type {*} */ ({ slug: 'u', pages }), rows, dated, '2026-12-25')
  assert.equal(facts?.state, '4 new')
  assert.deepEqual(
    last.map(it => [it.key, it.state]),
    [
      ['marks', ''],
      ['end-level', ''],
      [9, 'opens after 5']
    ]
  )
})

test('a set-up a course needs is reached from All lessons, and not where the course works without it', () => {
  const unit = /** @type {*} */ ({ slug: 'u', pages: [{ slug: 'start', title: 'Start', start: true }] })
  const at = (/** @type {{ missing?: string }} */ more) =>
    besideLessons(unit, { top: [], items: [], ...more }, [], '2026-12-25').last.map(it => it.to)
  assert.deepEqual([at({}), at({ missing: 'Not here yet.' })], [['/u/start'], []])
})

test('the way on is the work due today, else the first row that opens and is not done', () => {
  const today = '2026-10-15'
  const rows = {
    top: [{ key: 'number-facts', title: 'Number facts', to: '/facts' }],
    items: [
      { key: 1, title: 'One', to: '/one', done: true },
      { key: 2, title: 'Two', to: '/two' },
      { key: 3, title: 'Three' }
    ],
    ends: { 0: [{ key: 'test-1', title: 'Level test', to: '/test' }] }
  }
  const sections = [{ first: 1, last: 3 }]
  const repeats = (/** @type {string | number} */ k) => k === 'number-facts'
  const due = [
    {
      one: 'problem',
      many: 'problems',
      to: `/${page.slug}`,
      dates: [today],
      fresh: 2
    }
  ]
  assert.deepEqual(nextWork({ rows, sections, groups: due, today, repeats }), {
    to: `/${page.slug}`,
    title: page.title,
    lang: undefined,
    waits: '1 due, 2 new'
  })
  const nothing = [{ one: 'problem', many: 'problems', to: '/p', dates: [] }]
  // A page done every session is not the way on when nothing waits on it.
  assert.equal(nextWork({ rows, sections, groups: nothing, today, repeats })?.to, '/two')
  // A row that opens a look is never the way on.
  const looked = { ...rows, items: rows.items.map(it => (it.key === 2 ? { ...it, look: true } : it)) }
  assert.equal(nextWork({ rows: looked, sections, groups: nothing, today, repeats }), null)
  // A section's end counts once its own rows are done.
  const allDone = { ...rows, items: rows.items.map(it => ({ ...it, done: true })) }
  assert.equal(nextWork({ rows: allDone, sections, groups: nothing, today, repeats })?.to, '/test')
  const finished = { ...allDone, ends: { 0: [{ key: 'test-1', title: 'Level test', done: true }] } }
  assert.equal(nextWork({ rows: finished, sections, groups: nothing, today, repeats }), null)
})

test("a card elsewhere opens what the unit page's Continue card opens", () => {
  const today = '2026-10-15'
  const rows = {
    top: [{ key: 'number-facts', title: 'Number facts', to: '/facts' }],
    items: [{ key: 1, title: 'One', to: '/one' }]
  }
  const view = {
    rows: () => rows,
    dated: () => [{ one: 'problem', many: 'problems', to: '/p', dates: [] }]
  }
  const unit = { sections: [{ first: 1, last: 1 }], pages: [{ slug: 'number-facts', repeats: true }] }
  assert.deepEqual(continueOf(view, unit, {}, today), {
    to: '/one',
    title: 'One',
    lang: undefined,
    waits: ''
  })
})

test('what waits today names the page it opens on and the count, or nothing', () => {
  const today = '2026-10-15'
  const to = `/${page.slug}`
  const groups = [{ one: 'item', many: 'items', to, dates: ['2026-10-14', '2026-10-20'], fresh: 3 }]
  assert.deepEqual(dueToday(groups, today), {
    to,
    title: page.title,
    lang: undefined,
    waits: '1 due, 3 new'
  })
  assert.equal(dueToday([{ one: 'item', many: 'items', to, dates: [] }], today), null)
})

test('what waits today counts only the page it opens on, not the rest of the unit', () => {
  const today = '2026-10-15'
  const to = `/${page.slug}`
  const groups = [
    { one: 'item', many: 'items', to, dates: ['2026-10-14'], fresh: 2 },
    { one: 'proof', many: 'proofs', to: '/elsewhere', dates: ['2026-10-15'], fresh: 5 }
  ]
  assert.equal(dueToday(groups, today)?.waits, '1 due, 2 new')
})

test("a unit's day: begun or not, all its pages summed, and its way on", () => {
  const today = '2026-10-15'
  const to = `/${page.slug}`
  const row = { key: 1, title: 'One', to: '/one' }
  /** @param {boolean} done @param {import('../src/kernel/days.logic.js').DatedGroup[]} groups */
  const view = (done, groups) => ({
    rows: () => ({
      top: [],
      items: [{ ...row, done }]
    }),
    dated: () => groups
  })
  const unit = { sections: [{ first: 1, last: 1 }], pages: [] }
  const waits = [
    { one: 'item', many: 'items', to, dates: ['2026-10-14'], fresh: 2 },
    { one: 'proof', many: 'proofs', to: '/elsewhere', dates: ['2026-10-15'], fresh: 5 }
  ]
  const now = unitToday(view(true, waits), unit, {}, today)
  assert.deepEqual([now.begun, now.due, now.fresh, now.next?.to], [true, 2, 7, to])
  // New items alone begin nothing.
  const fresh = [{ one: 'item', many: 'items', to, dates: [], fresh: 3 }]
  assert.equal(unitToday(view(false, fresh), unit, {}, today).begun, false)
  // Nor does a page kept by another unit, whatever its dates: it begins the unit that keeps it.
  const pages = [
    { slug: 'topic', file: 'two/topic' },
    { slug: 'number-facts', file: 'one/number-facts', repeats: true }
  ]
  const facts = [{ one: 'sheet', many: 'sheets', to: '/a/number-facts', dates: ['2026-10-14'] }]
  assert.equal(unitToday(view(false, facts), { ...unit, pages }, {}, today).begun, false)
})

test('the day goes on with the begun unit that has the fewest due, new items only once nothing is due', () => {
  /** @param {string} id @param {number} due @param {number} fresh @param {boolean} [begun] */
  const u = (id, due, fresh, begun = true) => ({ id, due, fresh, begun, next: '/x' })
  const many = u('many', 785, 0)
  const fresh = u('fresh', 0, 4)
  const few = u('few', 2, 9)
  const fewer = u('fewer', 2, 4)
  assert.equal(leastWork([many, fresh, few, fewer, u('not begun', 1, 0, false)])?.id, 'fewer')
  assert.equal(leastWork([fresh, many])?.id, 'many')
  assert.equal(leastWork([u('new', 0, 6), fresh, u('same', 0, 4)])?.id, 'fresh')
  assert.equal(leastWork([u('done', 0, 0)]), null)
})

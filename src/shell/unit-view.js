// Hides: what a unit page and the explore page work out from a unit's rows and its dated list,
// the same for every unit: what waits today (the explore card), the way on (the Continue card),
// and why a row not reached opens nothing. Pure functions of plain data, tested in
// tests/unit-view.test.mjs. Each unit's own logic stays in its unit
// contract: this reads only what it gives (`rows`, `dated`).
import { pageBySlug } from './registry.js'
import { datedView, reviewRows, waiting, waitingShort } from '../kernel/days.logic.js'
import { t } from '../kernel/text.logic.js'

/**
 * What of a unit's dated list waits today, for its explore card: the page it opens on, by its
 * title, and how much waits on that page ("3 due, 4 new"). Null when nothing waits.
 * @param {import('../kernel/days.logic.js').DatedGroup[]} groups
 * @param {string} today
 * @returns {{ to: string, title: string, lang: string | undefined, waits: string } | null}
 */
export function dueToday(groups, today) {
  const { rows, first } = datedView(groups, today)
  if (!first) return null
  const page = (/** @type {string | undefined} */ to) => to?.split(/[?#]/)[0]
  // Only what waits on the page it opens: the rest of the unit waits on pages of its own.
  const here = rows.filter(r => page(r.to) === page(first))
  const slug = page(first)?.replace(/^\//, '') ?? ''
  const title = pageBySlug[slug]?.title ?? ''
  const count = (/** @type {'due' | 'fresh'} */ k) => here.reduce((n, r) => n + r[k], 0)
  return { to: first, title, lang: undefined, waits: waiting(count('due'), count('fresh')) }
}

/**
 * The way on, for the Continue card: the work that waits today, where the unit's dated list puts
 * it, else the first row in reading order that opens, is not done and is not a look. Pages done
 * every session (`repeats`) are left out of the second: what they hold today is on the dated list. A row that
 * ends a section (a level test) counts once the section's own rows are done. A first row `idle` (nothing to take there today) stops the way on
 * there, so no later row opens past it. Null once nothing is left.
 * @param {{
 *   rows: import('../kernel/pages.logic.js').Rows,
 *   sections: readonly { first: number, last: number }[],
 *   groups: import('../kernel/days.logic.js').DatedGroup[],
 *   today: string,
 *   repeats?: (key: string | number) => boolean
 * }} unit
 * @returns {{ to: string, title: string, lang: string | undefined, waits: string } | null}
 */
export function nextWork({ rows, sections, groups, today, repeats = () => false }) {
  const due = dueToday(groups, today)
  if (due) return due
  const { lead, top, items, after = [], ends = {} } = rows
  const ordered = [
    ...(lead ? [lead] : []),
    ...top.filter(it => !repeats(it.key)),
    ...sections.flatMap((s, i) => {
      const held = items.slice(s.first - 1, s.last)
      return held.every(it => it.done) ? [...held, ...(ends[i] ?? [])] : held
    }),
    ...after
  ]
  const row = ordered.find(it => it.to && !it.done && !it.look)
  return row?.to && !row.idle ? { to: row.to, title: row.title, lang: row.lang, waits: '' } : null
}

/**
 * A unit's way on, as its unit page's Continue card names it, for a card that shows it elsewhere
 * (the explore page): read from the unit's own rows and dated list.
 * @template R
 * @param {{
 *   rows: (r: R, today: string) => import('../kernel/pages.logic.js').Rows,
 *   dated: (r: R, today: string) => import('../kernel/days.logic.js').DatedGroup[]
 * }} view
 * @param {{ sections?: readonly { first: number, last: number, title?: string }[], pages: readonly { slug: string, repeats?: boolean }[] }} unit
 * @param {R} records
 * @param {string} today
 */
export function continueOf(view, unit, records, today) {
  const rows = view.rows(records, today)
  return nextWork({
    rows,
    sections: rows.sections ?? unit.sections ?? [],
    groups: view.dated(records, today),
    today,
    repeats: key => unit.pages.some(p => p.slug === key && p.repeats)
  })
}

/**
 * Where a unit stands today: whether it is begun, what waits on all its pages together, and where
 * its way on opens.
 * @template R
 * @param {{
 *   rows: (r: R, today: string) => import('../kernel/pages.logic.js').Rows,
 *   dated: (r: R, today: string) => import('../kernel/days.logic.js').DatedGroup[]
 * }} view
 * @param {{ sections?: readonly { first: number, last: number, title?: string }[], pages: readonly { slug: string, repeats?: boolean }[] }} unit
 * @param {R} records
 * @param {string} today
 */
export function unitToday(view, unit, records, today) {
  const dated = view.dated(records, today)
  const rows = view.rows(records, today)
  const { dueCount: due, freshCount: fresh } = datedView(dated, today)
  return {
    begun: begun(rows, dated, unit),
    dated,
    due,
    fresh,
    next: continueOf(view, unit, records, today),
    test: openTest(rows, rows.sections ?? unit.sections ?? [])
  }
}

/** The lessons done of a list. @param {readonly import('../kernel/pages.logic.js').Item[]} items */
export const doneOf = items => items.filter(it => it.done).length

/** How many lessons a course has, those it keeps back too. @param {Pick<import('../kernel/pages.logic.js').Rows, 'items' | 'later'>} rows */
export const lessonsOf = ({ items, later = 0 }) => items.length + later

/**
 * How a course's sign stands, on Home and on its page: one part of it for each lesson done
 * (parts/sign.dom.js). A course not whole yet never fills it, and one with no lessons fills it once
 * what it ends with is done.
 * @param {import('../kernel/pages.logic.js').Rows} rows
 */
export function lessonState(rows) {
  const n = lessonsOf(rows)
  if (!n) return rows.after?.every(it => it.done) ? 'd' : '.'
  const done = doneOf(rows.items)
  return 'd'.repeat(done) + '.'.repeat(n - done + (rows.missing ? 1 : 0))
}

/**
 * A section test's name: the test, then the section it tests.
 * @param {string} test
 * @param {string} title
 */
export const testName = (test, title) => t('{test}: {title}', { test, title }, 'a section test, then the section it tests')

/**
 * The section tests not sat, each named by its section, in the course's order.
 * @param {import('../kernel/pages.logic.js').Rows} rows
 * @param {readonly { title?: string }[]} sections
 */
const testsAhead = ({ ends = {} }, sections) =>
  Object.entries(ends).flatMap(([i, held]) => {
    const row = held.find(it => !it.done)
    const title = sections[Number(i)]?.title
    return row && title ? [{ ...row, title: testName(row.title, title) }] : []
  })

/**
 * The section test open and not sat, or null.
 * @param {import('../kernel/pages.logic.js').Rows} rows
 * @param {readonly { title?: string }[]} sections
 * @returns {{ to: string, title: string } | null}
 */
function openTest(rows, sections) {
  for (const { to, title } of testsAhead(rows, sections)) if (to) return { to, title }
  return null
}

/**
 * What a course has beside its lessons, for All lessons: `facts`, the number facts, a part of their
 * own; `last`, what ends the last part: its other pages, its set-up where it needs one, and the rows
 * after the course. Each says what waits there, or why it opens nothing yet. The page of the day's own work
 * (mixed practice, a work list) is not among them: the main button opens it while it holds anything.
 * @param {Pick<import('../kernel/pages.logic.js').Unit, 'pages' | 'slug'>} unit
 * @param {import('../kernel/pages.logic.js').Rows} rows
 * @param {import('../kernel/days.logic.js').DatedGroup[]} dated
 * @param {string} today
 */
export function besideLessons(unit, rows, dated, today) {
  const daily = unit.pages.filter(p => p.repeats)
  const waits = new Map(
    reviewRows(dated, today, daily.map(p => ({ title: p.title, to: `/${unit.slug}/${p.slug}` }))).map(r => [
      r.to,
      waitingShort(r.due, r.fresh)
    ])
  )
  const start = rows.missing ? undefined : unit.pages.find(p => p.start)
  const all = [
    ...rows.top.filter(it => !DAILY.has(it.key)),
    ...(start ? [{ key: start.slug, title: start.title, to: `/${unit.slug}/${start.slug}` }] : []),
    ...(rows.after ?? [])
  ].map(it => ({
    ...it,
    begun: Boolean(it.to),
    state: it.state || waits.get(it.to) || lockNote(it, lessonsOf(rows))
  }))
  return { facts: all.find(it => it.key === 'number-facts'), last: all.filter(it => it.key !== 'number-facts') }
}

/** The pages of the day's own work, by their address in a course. @type {Set<string | number>} */
const DAILY = new Set(['mixed-practice', 'work'])

/** Nothing due sorts after any count of items due. */
const NONE = Number.MAX_SAFE_INTEGER

/**
 * The unit the day goes on with, of the units begun with work waiting: the one with the fewest
 * items due, since what is due is being forgotten and a short task is done at once; a unit with
 * only new items comes after every unit with something due. On a tie the fewest new items, then
 * the first in the list's order.
 * @template {{ begun: boolean, due: number, fresh: number, next: unknown }} T
 * @param {readonly T[]} units
 * @returns {T | null}
 */
export const leastWork = units =>
  units
    .filter(u => u.begun && u.next && u.due + u.fresh > 0)
    .sort((a, b) => (a.due || NONE) - (b.due || NONE) || a.fresh - b.fresh)[0] ?? null

/**
 * True once a unit is begun: a row done, or anything of its own with a date. A page it shares with
 * another unit (Number facts, kept once for every unit that lists it) begins none.
 * @param {import('../kernel/pages.logic.js').Rows} rows
 * @param {readonly import('../kernel/days.logic.js').DatedGroup[]} dated
 * @param {{ pages: readonly { slug: string, file?: string, repeats?: boolean }[] }} unit
 */
export function begun(rows, dated, unit) {
  const folder = (/** @type {string | undefined} */ file) => file?.split('/')[0]
  const own = folder(unit.pages.find(p => !p.repeats)?.file)
  const shared = new Set(
    unit.pages.filter(p => own && folder(p.file) !== own).map(p => `/${p.slug}`)
  )
  return (
    rows.items.some(i => i.done) ||
    dated.some(
      g =>
        g.dates.length > 0 &&
        ![...shared].some(page => String(g.to).split(/[?#]/)[0]?.endsWith(page))
    )
  )
}

/**
 * Why a row opens nothing, shown on it and read with it: the unit's own reason where it gives
 * one, else the row it opens after, by number. `before` is the number of the row before it in
 * the unit's order (0 for the first, which opens after Start). A row done, or one that opens, needs none.
 * @param {import('../kernel/pages.logic.js').Item} item
 * @param {number} before
 */
export function lockNote(item, before) {
  if (item.to || item.done) return ''
  if (item.opens) return item.opens
  return before > 0 ? t('opens after {n}', { n: before }) : t('opens after Start')
}

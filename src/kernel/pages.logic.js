// Hides: the shape of a unit's entry in the app's list of units and pages, and the plain rules
// every unit's entry is built by: its Start page, which pages are its course, and
// where a page stands in that course. Each unit writes its own entry (core/entry.logic.js); the
// shell lists them (shell/registry.js).
import { t } from './text.logic.js'

/**
 * A page. `repeats` marks a page done again every session: the unit page lists it first, with no
 * number, and no done count includes it. `start` marks the unit's Start page, the last row of All lessons.
 * `file` names the unit and the page's loader in its manifest ("<unit folder>/topic").
 * @typedef {Readonly<{ title: string, slug: string, file: string, repeats?: boolean, start?: boolean }>} Page
 */
/**
 * A section of a unit's course on its unit page: a name and the first and last item it holds, by
 * the items' numbers (topics in course order, or texts by their number). `part` names the larger
 * part of the course it falls in, where the course has parts.
 * @typedef {Readonly<{ title: string, first: number, last: number, part?: string }>} Section
 */
/**
 * One part of a sign's small drawing: its outline, and what it is drawn as.
 * @typedef {Readonly<{
 *   d: string,
 *   as: 'body' | 'soft' | 'line' | 'grid' | 'black' | 'white'
 * }>} SignPart
 */
/**
 * A course's sign on a square of 240. `box` is the part of the square it is seen in, `pieces` its
 * outlines in reading order, each filled along the direction `turn` degrees round; `over` marks
 * pieces that lie over one another; `line`, `rule` and `grid` are drawn on and under it. `at`, where
 * the sign is a curve with an area, tells where on it a share of the area is reached.
 * @typedef {Readonly<{
 *   box: readonly number[],
 *   pieces: readonly Readonly<{ d: string, turn?: number }>[],
 *   line?: string,
 *   rule?: string,
 *   grid?: string,
 *   over?: boolean,
 *   at?: (share: number) => { x: number, y: number },
 *   small: Readonly<{ box: readonly number[], paths: readonly SignPart[] }>
 * }>} Sign
 */
/**
 * A discipline: the group Explore lists units under, by its address part and its name.
 * @typedef {Readonly<{ id: string, name: string }>} Discipline
 */
/**
 * A part of the learner's record: `name` is what the unit's plain functions call it in the
 * records they are given (`r.<name>`), `key` where it is stored, and `title` what a backup file
 * calls it. Two units may share one part (the number facts); it is then the same in both.
 * @typedef {Readonly<{ name: string, key: string, title: string }>} RecordPart
 */
/**
 * A unit. A unit's slug is its address, and a page's address is the unit's slug, a slash and the
 * page's slug. `className` marks every page of the unit for its own styles (study-page.css).
 * `discipline` is what Explore lists it under; `order` places it among the units (lower first).
 * `parts` are the parts of the record it reads, its own study record first. `hosts` are the
 * outside addresses it connects to (`connect`) and plays sound from (`media`), which the page's
 * Content-Security-Policy allows and nothing else.
 * `line` says in a few words what the course is, under its name on its card; `sign` is its sign;
 * `english` marks a course only English has; `note` is a line its course page must carry, and
 * `notice` marks a course whose content/NOTICE the licences show.
 * @typedef {Readonly<{
 *   title: string,
 *   slug: string,
 *   line: string,
 *   sign: Sign,
 *   english?: boolean,
 *   note?: string,
 *   notice?: boolean,
 *   discipline: Discipline,
 *   order: number,
 *   parts: readonly RecordPart[],
 *   hosts?: Readonly<{ connect?: readonly string[], media?: readonly string[] }>,
 *   className?: string,
 *   sources: readonly Readonly<{ title: string, author?: string, licence?: string }>[],
 *   pages: readonly Page[],
 *   sections?: readonly Section[]
 * }>} Unit
 */
/** A page by its full address, with its unit. @typedef {Page & { unit: Unit }} PageEntry */

/**
 * A row of a unit page, as a unit's `rows` gives it. `opens` says why a row not reached opens
 * nothing, where the unit has a reason of its own. `look` marks a row that opens a page to look
 * at before its turn, which keeps nothing and which Continue never names. `idle` marks the row
 * in hand with nothing to take today (a topic waiting for its proof checks): it opens, but the way on names nothing.
 * `begun` marks a row some of whose work is kept.
 * @typedef {Readonly<{
 *   key: string | number,
 *   title: string,
 *   to?: string | undefined,
 *   done?: boolean,
 *   begun?: boolean,
 *   lang?: string,
 *   opens?: string,
 *   state?: string,
 *   idle?: boolean,
 *   look?: boolean
 * }>} Item
 */
/**
 * A unit page's rows: the rows above the course, the course's rows, the rows after it, the
 * rows that end a section (by the section's index), and, for a course that grows with the
 * learner's record, its sections. `missing` says in one line what Eruko cannot do yet for a learner
 * who has not set the course up: its page says so, never shows the course as finished, and names no
 * set-up. `lead` is a page the course needs before its first lesson: the
 * first row of All lessons, counted as no lesson, and what Start opens until it is done. `later`
 * counts the lessons after `items` that a course does not name before they are reached; they count
 * among its lessons, and All lessons says how many there are.
 * @typedef {Readonly<{
 *   missing?: string | undefined,
 *   lead?: Item,
 *   later?: number,
 *   top: readonly Item[],
 *   items: readonly Item[],
 *   after?: readonly Item[],
 *   ends?: Readonly<Record<number, readonly Item[]>>,
 *   sections?: readonly Section[]
 * }>} Rows
 */
/**
 * Every part of the record as the units' plain functions are given it, by each part's `name`.
 * @typedef {{ readonly [name: string]: { [field: string]: unknown } | undefined }} UnitRecords
 */
/**
 * The unit contract: the plain functions of the records the app
 * reads of a unit. `place` is the place line, `finished` the pages done, `rows` the unit page's
 * rows on a study day, `dated` the dated list, kind by kind. `option`, where a unit has one, is a choice the course
 * offers as one box to tick: a field of the unit's own part, `true` when on and absent when off.
 * @typedef {{
 *   slug: string,
 *   place: (r: UnitRecords) => string,
 *   finished: (r: UnitRecords) => Set<string>,
 *   rows: (r: UnitRecords, today: string) => Rows,
 *   dated: (r: UnitRecords, today: string) => import('./days.logic.js').DatedGroup[],
 *   option?: Readonly<{ key: string, field: string, on: (r: UnitRecords) => boolean, title: string }>
 * }} View
 */
/**
 * A page's module: its element's tag and, where it loads data of its own, `warm(slug)`.
 * @typedef {{ TAG: string, warm?: (slug: string) => unknown }} PageModule
 */
/**
 * What a unit gives the app, through its manifest.js: its entry, the unit contract, and the
 * loader of each page's module by the page file's name.
 * @typedef {{ UNIT: Unit, view: View, PAGES: Record<string, () => Promise<PageModule>> }} Manifest
 */

/**
 * A unit's Start page: what the unit needs once, before its first session.
 * @param {string} folder
 * @returns {Page}
 */
export const startPage = folder => ({
  title: t('Start'),
  slug: 'start',
  file: `${folder}/start`,
  start: true
})

/**
 * A page of the unit's course: not Start, and not a page done every session.
 * @param {Page} p
 */
export const inCourse = p => !p.repeats && !p.start

/**
 * Where a page stands in its unit's course, `{ course, at }`, when the unit's sections number
 * exactly the course pages (a maths unit's topics); otherwise null.
 * @param {Unit} unit
 * @param {string} slug
 * @returns {{ course: Page[], at: number } | null}
 */
export function courseSlot(unit, slug) {
  const course = unit.pages.filter(inCourse)
  const at = course.findIndex(p => `${unit.slug}/${p.slug}` === slug)
  return at >= 0 && unit.sections?.at(-1)?.last === course.length ? { course, at } : null
}

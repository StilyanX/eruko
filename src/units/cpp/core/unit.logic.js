// Hides: what the app around the C++ unit reads of it, as plain
// functions of the learner's records: the place line, the pages done, the unit page's rows and
// the dated list. `r` is every unit's record at once, each part by its name
// (kernel/pages.logic.js UnitRecords).
import { t } from '../../../kernel/text.logic.js'
import { UNIT } from './entry.logic.js'
import { KINDS, SECTIONS } from './course.gen.js'
import { READING, READING_GAPS, STAGES, TRACK } from './track.gen.js'
import { courseFrom } from './decode.logic.js'
import {
  NO_PROGRAMS,
  contestToday,
  courseRows,
  datesOf,
  place as placeLine,
  readsOnly,
  testSections,
  trackRows,
  waitingToday
} from './next.logic.js'
import { kindLine, recordOf } from './record.logic.js'
import { testRows } from '../../../kernel/section-test.logic.js'

const BASE = `/${UNIT.slug}`

const slug = UNIT.slug

const COURSE = courseFrom(SECTIONS, KINDS, TRACK, STAGES, READING, READING_GAPS)

/**
 * The C++ part of every unit's record, decoded.
 * @param {import('../../../kernel/pages.logic.js').UnitRecords} r
 */
const cppOf = r => recordOf(r.cpp, COURSE)

/** @param {import('../../../kernel/pages.logic.js').UnitRecords} r */
const place = r => placeLine(COURSE, cppOf(r))

/**
 * The pages done, by slug: Start, once Setup is stored and the filled trace read.
 * @param {import('../../../kernel/pages.logic.js').UnitRecords} r
 * @returns {Set<string>}
 */
const finished = r => {
  const record = cppOf(r)
  const [first] = COURSE.kinds
  const line = first && kindLine(record, first.id)
  // a first kind retired is past its filled trace, whatever its part says
  const read = line && (line.part !== 'start' || Boolean(line.retired))
  return new Set(record.runtime && record.server && read ? ['start'] : [])
}

/**
 * The unit page's rows: the work list, then the kinds in their sections, each ending on its
 * test once done, then the track's.
 * Half set up, the open kind opens Start, where the rest of Setup and its filled trace wait, so
 * Continue never names a work list that holds nothing yet.
 * @param {import('../../../kernel/pages.logic.js').UnitRecords} r
 * @param {string} today
 * @returns {import('../../../kernel/pages.logic.js').Rows}
 */
function rows(r, today) {
  const done = finished(r)
  const reads = readsOnly(cppOf(r))
  const work = reads || done.has('start') ? `${BASE}/work` : `${BASE}/start`
  /** @param {import('../../../kernel/pages.logic.js').Page} p */
  const page = p => ({
    key: p.slug,
    title: p.title,
    to: `${BASE}/${p.slug}`,
    done: done.has(p.slug)
  })
  return {
    missing: reads ? NO_PROGRAMS : undefined,
    top: UNIT.pages.filter(p => p.repeats).map(page),
    items: [...courseRows(COURSE, cppOf(r), work), ...trackRows(COURSE, cppOf(r), `${BASE}/work`)],
    ends: testRows(testSections(COURSE, cppOf(r)), cppOf(r).tests, today, work)
  }
}

/**
 * The unit's dated list: the kinds, problems, trace items and bug items with a date, and the steps with no date
 * that wait today on the work list; none while Setup is half done.
 * @param {import('../../../kernel/pages.logic.js').UnitRecords} r
 * @param {string} today
 * @returns {import('../../../kernel/days.logic.js').DatedGroup[]}
 */
function dated(r, today) {
  const record = cppOf(r)
  // on the contest day what is due stays due, unnamed: the contest is the whole plan
  const contest = contestToday(COURSE, record, today)
  return [
    {
      one: t('item'),
      many: t('items'),
      to: `${BASE}/work`,
      dates: datesOf(COURSE, record, today).filter(d => !contest || d > today),
      fresh: readsOnly(record) || finished(r).has('start') ? waitingToday(COURSE, record, today) : 0
    }
  ]
}

/** What the unit page and the explore page read of the unit. */
export const unit = { slug, place, finished, rows, dated }

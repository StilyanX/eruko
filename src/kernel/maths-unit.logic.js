// Hides: what the app around a maths unit reads of it, as plain functions of the learner's
// records, for the parts every maths unit shares: the place line, the pages done, the unit page's
// rows and the dated list's first two rows. Each unit adds its own `dated` list. `r` holds every
// part of the record by its name; `recordOf` reads this unit's own part from it.
import { MASTERED, mastered } from './days.logic.js'
import { inCourse } from './pages.logic.js'
import { FACT_KEYS, allFactsPassed, decodeFacts, drillToday, factNext } from './facts.logic.js'
import { askedOn, kindLines, lessonPlace, neverTried, returns } from './practice.logic.js'
import { openTest, testLeft, testRows } from './section-test.logic.js'
import { t } from './text.logic.js'

/**
 * @param {string | undefined} d
 * @returns {d is string}
 */
const isDate = d => Boolean(d)

/**
 * A maths unit's course as the shared rows read it: its entry, its own part of the record, its
 * topics, every bank problem's id and kind, a topic's state, the lost questions a record holds
 * (a marked question, which returns on lines of its own). A unit with section tests gives
 * the day a topic was finished (`doneDay`) and the id of its topic page's worked examples
 * (`examples`), which a test's miss links.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @typedef {Readonly<{
 *   unit: import('./pages.logic.js').Unit,
 *   recordOf: (r: import('./pages.logic.js').UnitRecords) => R,
 *   topics: readonly T[],
 *   bank: readonly import('./practice.logic.js').Practised[],
 *   topicState: (topic: T, record: R) => { finished: boolean, waits?: boolean },
 *   lost?: (record: R) => readonly import('./practice.logic.js').Practised[],
 *   mastered?: boolean,
 *   doneDay?: (topic: T, record: R) => string,
 *   examples?: string
 * }>} MathsCourse
 */

/**
 * The unit page's rows: the pages used every session, then the topics in course order. The
 * open topic that waits only for proof checks (`waits`) is `idle`: the way on names nothing there.
 * A topic done whose every kind is mastered (`mastered`) says Mastered in place of Done.
 * @param {import('./pages.logic.js').Unit} unit
 * @param {Set<string>} done
 * @param {Set<string>} waits
 * @param {Set<string>} [mastered]
 * @param {Set<string>} [begun]
 * @returns {import('./pages.logic.js').Rows}
 */
function rowsOf(unit, done, waits, mastered = new Set(), begun = done) {
  /** @param {import('./pages.logic.js').Page} p */
  const row = p => ({
    key: p.slug,
    title: p.title,
    to: `/${unit.slug}/${p.slug}`,
    done: done.has(p.slug),
    ...(done.has(p.slug) && mastered.has(p.slug) ? { state: MASTERED() } : {})
  })
  return {
    top: unit.pages.filter(p => p.repeats).map(row),
    items: unit.pages.filter(inCourse).map(p => ({
      ...row(p),
      ...(waits.has(p.slug) ? { idle: true } : {}),
      ...(begun.has(p.slug) ? { begun: true } : {})
    }))
  }
}

/**
 * The dated list's two shared rows: the passed number-facts sheets, then mixed practice's returns,
 * each retired kind and each lost question with the day it is next due, counted from the course
 * file, so the unit page loads no bank. Mixed practice has no new count: a kind draws a fresh
 * problem when it is due.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @param {MathsCourse<R, T>} course
 * @param {import('./pages.logic.js').UnitRecords} r
 * @param {string} today
 * @returns {import('./days.logic.js').DatedGroup[]}
 */
function datedOf({ unit, recordOf, bank, lost }, r, today) {
  const math = recordOf(r)
  const facts = decodeFacts(r.facts ?? {})
  const base = `/${unit.slug}`
  return [
    {
      one: t('number-facts sheet'),
      many: t('number-facts sheets'),
      to: `${base}/number-facts`,
      dates: FACT_KEYS.map(op => factNext(facts[op])).filter(isDate),
      fresh: drillToday(facts, today)
    },
    {
      one: t('problem'),
      many: t('problems'),
      to: `${base}/mixed-practice`,
      dates: returns(bank, math, lost?.(math)).map(x => askedOn(math, x, today))
    }
  ]
}

/**
 * The unit's sections as the section test reads them: each
 * section's kinds, each met last on its newest line, and the day the section was done, the last
 * day one of its topics was finished.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @param {MathsCourse<R, T>} course
 * @param {(topic: T, record: R) => string} doneDay
 * @param {R} record
 * @returns {import('./section-test.logic.js').TestSection[]}
 */
const testSectionsOf = ({ unit, topics }, doneDay, record) =>
  (unit.sections ?? []).map(s => {
    const held = topics.slice(s.first - 1, s.last)
    const days = held.map(topic => doneDay(topic, record))
    return {
      done: held.length && days.every(Boolean) ? days.reduce((a, b) => (b > a ? b : a), '') : '',
      kinds: held.flatMap(topic =>
        topic.kinds.map(k => ({
          id: String(k.id),
          met: kindLines(record, k.id).at(-1)?.date ?? ''
        }))
      )
    }
  })

/**
 * A never-tried bank problem of a kind, none of `without`.
 * @param {readonly import('./practice.logic.js').Practised[]} bank
 * @param {import('./practice.logic.js').PracticeRecord} record
 * @returns {import('./section-test.logic.js').Fresh}
 */
const freshOf = (bank, record) => (kind, without) =>
  bank.find(p => p.kind === kind && neverTried(p, record) && !without.has(p.id))?.id

/**
 * The section test of a maths unit that has one (`doneDay`): the test in hand and where each kind
 * is taught, which its mixed practice reads.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @param {MathsCourse<R, T>} course
 */
function testsOf(course) {
  const { unit, topics, doneDay } = course
  /** @param {string} slug */
  const titleOf = slug => unit.pages.find(p => p.slug === slug)?.title ?? slug
  return {
    /**
     * The section test in hand today, once one is open and until it is sat: its section's index
     * and its items left, in order; null for none.
     * @param {R} record
     * @param {string} today
     */
    test: (record, today) => {
      if (!doneDay) return null
      const sections = testSectionsOf(course, doneDay, record)
      const section = openTest(sections, record.tests, today)
      if (section < 0) return null
      const left = testLeft(sections, record.tests, section, freshOf(course.bank, record))
      return left.length ? { section, left } : null
    },
    /**
     * Where a kind is taught: its topic page's worked examples, with the topic's title.
     * @param {string} kind
     */
    taught: kind => {
      const topic = topics.find(x => x.kinds.some(k => k.id === kind))
      return (
        topic && {
          to: `/${unit.slug}/${topic.slug}${course.examples ? `#${course.examples}` : ''}`,
          title: titleOf(topic.slug)
        }
      )
    }
  }
}

/**
 * The topics' slugs by state, as `rowsOf` takes them: done, waiting, mastered (a unit that shows
 * it) and begun.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @param {MathsCourse<R, T>} course
 * @param {R} record
 * @param {Set<string>} done
 * @returns {[Set<string>, Set<string>, Set<string> | undefined, Set<string>]}
 */
function setsOf({ topics, topicState, mastered: shows }, record, done) {
  /** @param {(t: T) => unknown} is */
  const those = is => new Set(topics.filter(is).map(t => t.slug))
  return [
    done,
    those(t => topicState(t, record).waits),
    shows
      ? those(t => t.kinds.length && t.kinds.every(k => mastered(record.list?.[k.id], record.retired?.[k.id])))
      : undefined,
    those(t => done.has(t.slug) || record.gate?.[t.slug] || t.kinds.some(k => record.stage?.[k.id] || record.retired?.[k.id]))
  ]
}

/**
 * The shared plain functions of a maths unit: its address, a topic's title, the place line, the
 * pages done, the unit page's rows, the dated list's shared rows, and the section test in hand
 * with where each kind is taught.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @template {import('./practice.logic.js').PracticeTopic} T
 * @param {MathsCourse<R, T>} course
 */
export function mathsUnit(course) {
  const { unit, recordOf, topics, topicState, doneDay } = course
  /** @param {string} slug */
  const titleOf = slug => unit.pages.find(p => p.slug === slug)?.title ?? slug
  /**
   * The pages done, by slug: each finished topic, and number-facts once every sheet passes.
   * @param {import('./pages.logic.js').UnitRecords} r
   */
  function finished(r) {
    const record = recordOf(r)
    /** @type {Set<string>} */
    const done = new Set(topics.filter(t => topicState(t, record).finished).map(t => t.slug))
    if (allFactsPassed(decodeFacts(r.facts ?? {}))) done.add('number-facts')
    return done
  }
  return {
    slug: unit.slug,
    base: `/${unit.slug}`,
    titleOf,
    /** @param {import('./pages.logic.js').UnitRecords} r */
    place: r => {
      const record = recordOf(r)
      return lessonPlace(topics, t => topicState(t, record).finished, titleOf)
    },
    finished,
    /**
     * @param {import('./pages.logic.js').UnitRecords} r
     * @param {string} today
     */
    rows: (r, today) => {
      const record = recordOf(r)
      const [done, waits, held, begun] = setsOf(course, record, finished(r))
      const rows = rowsOf(unit, done, waits, held, begun)
      return doneDay
        ? {
            ...rows,
            ends: testRows(
              testSectionsOf(course, doneDay, record),
              record.tests,
              today,
              `/${unit.slug}/mixed-practice`
            )
          }
        : rows
    },
    ...testsOf(course),
    /**
     * @param {import('./pages.logic.js').UnitRecords} r
     * @param {string} today
     */
    dated: (r, today) => datedOf(course, r, today)
  }
}

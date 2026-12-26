// Hides: the section test every unit with one keeps alike:
// the day a section's test opens, its row at the section's end, the items it draws, and what an
// answer leaves of it. A unit gives its sections as the day each was done and its kinds, each kind
// with the day it was met last, and a never-tried item of a kind; it keeps the tests in its own
// part as `tests`, by the section's index. Pure functions, tested beside.
import { addDays, dayName } from './days.logic.js'
import { isRecord } from './decode.logic.js'
import { t } from './text.logic.js'

/** The days from the day a section is done to the day its test opens. */
const WAIT = 7

/**
 * A section as its test reads it: the day it was done ('' while it is not), and its kinds, each
 * with the day it was met last.
 * @typedef {Readonly<{ done: string, kinds: readonly Readonly<{ id: string, met: string }>[] }>} TestSection
 */
/** A test begun: the items left to answer, in order, and the day it was finished. @typedef {Readonly<{ left: readonly string[], done?: string }>} SectionTest */
/** The tests begun, by the section's index. @typedef {Readonly<Partial<Record<string, SectionTest>>>} SectionTests */
/** A never-tried item of a kind, none of `without`; undefined when the kind holds none. @typedef {(kind: string, without: ReadonlySet<string>) => string | undefined} Fresh */

/**
 * The tests as stored: a test that is not of its shape reads as not begun.
 * @param {unknown} v
 * @returns {SectionTests | undefined}
 */
export function testsOf(v) {
  if (!isRecord(v)) return undefined
  /** @type {Partial<Record<string, SectionTest>>} */
  const out = {}
  for (const [k, x] of Object.entries(v)) {
    if (!isRecord(x) || !Array.isArray(x.left)) continue
    const left = x.left.filter(id => typeof id === 'string')
    out[k] = typeof x.done === 'string' ? { left, done: x.done } : { left }
  }
  return out
}

/**
 * The day a section's test opens: seven days after the section is done.
 * @param {string} done
 */
export const opensOn = done => addDays(done, WAIT)

/**
 * Whether a section's test is open today and not sat.
 * @param {TestSection} s
 * @param {SectionTests | undefined} tests
 * @param {number} i
 * @param {string} today
 */
const open = (s, tests, i, today) =>
  s.done !== '' && s.kinds.length > 0 && opensOn(s.done) <= today && !tests?.[i]?.done

/**
 * The test the work list gives next: the first open and not sat, by its section's index; -1 for none.
 * @param {readonly TestSection[]} sections
 * @param {SectionTests | undefined} tests
 * @param {string} today
 */
export const openTest = (sections, tests, today) =>
  sections.findIndex((s, i) => open(s, tests, i, today))

/**
 * The rows that end the sections on the unit page, by the section's index: for each section with
 * kinds its test, unnumbered, which says the rule while the section is not done, then the day it
 * opens, then opens `to`, and is done once sat.
 * @param {readonly TestSection[]} sections
 * @param {SectionTests | undefined} tests
 * @param {string} today
 * @param {string} to
 * @returns {Record<number, import('./pages.logic.js').Item[]>}
 */
export function testRows(sections, tests, today, to) {
  /** @type {Record<number, import('./pages.logic.js').Item[]>} */
  const ends = {}
  sections.forEach((s, i) => {
    if (!s.kinds.length) return
    const done = Boolean(tests?.[i]?.done)
    const row = { key: `section-test-${i + 1}`, title: t('Section test'), done }
    ends[i] = [
      done || open(s, tests, i, today)
        ? { ...row, ...(done ? {} : { to }) }
        : {
            ...row,
            opens: s.done
              ? t('opens on {day}', { day: dayName(opensOn(s.done)) })
              : t('opens {n} days after its last lesson', { n: WAIT })
          }
    ]
  })
  return ends
}

/**
 * A whole number from a text, the same for the same text (FNV-1a): a test's order is its items
 * sorted by it, so the same draw comes in the same order every time.
 * @param {string} text
 */
function hash(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

/**
 * A test's items: one never-tried item of each kind of the section, and as many again from the
 * kinds of the sections before it, the kind met longest ago first, all shuffled. A kind with no
 * never-tried item left gives none.
 * @param {readonly TestSection[]} sections
 * @param {number} i
 * @param {Fresh} fresh
 * @returns {string[]}
 */
export function drawTest(sections, i, fresh) {
  /** @type {Set<string>} */
  const taken = new Set()
  /** @param {string} kind */
  const take = kind => {
    const id = fresh(kind, taken)
    if (id !== undefined) taken.add(id)
    return id
  }
  const own = (sections[i]?.kinds ?? []).flatMap(k => take(k.id) ?? [])
  const earlier = sections
    .slice(0, i)
    .flatMap(s => s.kinds)
    .sort((a, b) => (a.met < b.met ? -1 : a.met > b.met ? 1 : 0))
  /** @type {string[]} */
  const more = []
  for (const k of earlier) {
    if (more.length >= own.length) break
    const id = take(k.id)
    if (id !== undefined) more.push(id)
  }
  return [...own, ...more].sort((a, b) => hash(`${i} ${a}`) - hash(`${i} ${b}`))
}

/**
 * The items a test has left: as kept once begun, else its draw.
 * @param {readonly TestSection[]} sections
 * @param {SectionTests | undefined} tests
 * @param {number} i
 * @param {Fresh} fresh
 */
export const testLeft = (sections, tests, i, fresh) => tests?.[i]?.left ?? drawTest(sections, i, fresh)

/**
 * A test after an item is answered: the item leaves it; a miss adds a never-tried item of the same
 * kind (`retry`) after the others, until one is right. Nothing left, it is sat today.
 * @param {readonly string[]} left
 * @param {string} id
 * @param {boolean} right
 * @param {string | undefined} retry
 * @param {string} day
 * @returns {SectionTest}
 */
export function answerTest(left, id, right, retry, day) {
  const rest = left.filter(x => x !== id)
  if (!right && retry !== undefined) rest.push(retry)
  return rest.length ? { left: rest } : { left: rest, done: day }
}

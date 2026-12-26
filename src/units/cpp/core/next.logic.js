// Hides: the C++ unit's one next action: a pure function of the course,
// the record and the day, which returns the first case that applies: 1 the contest record, once
// the start gate is open and the contest day has passed, then the next contest's start; 2 what is
// due, oldest date first, kinds and problems before trace and bug items, then course order, a due
// kind giving one problem by Kind's return, a due trace one program by Trace per kind and a due bug
// item one by Bug per kind, then an open section test's items; 3 the practice submission; 4 mixed practice, every other turn a bug
// item, and 5 the open kind's first run (its changed example after the trace, and after gate 3 the
// retired kind's bug item before the next kind opens), taking turns. After them, nothing left.
// A learner who has set nothing up (`readsOnly`) reads: the traces due, then each kind's first run
// up to its changed example, since a program is judged only through the runner; the next kind opens
// then, and none retires. Half set up, Setup comes first. Gate 1 dates an answer, gate 3 retires a kind and opens the next, and
// the start gate opens the rated contests.
import { assert, unreachable } from '../../../kernel/invariant.logic.js'
import {
  MASTERED,
  askAgain,
  askedAgain,
  mastered,
  nextOf,
  writeLine
} from '../../../kernel/days.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { bugKey, deviceDayOf, isBug, isTrace, itemId, kindKey, problemId } from './decode.logic.js'
import { questionPlace, testPlace } from '../../../kernel/practice.logic.js'
import { answerTest, openTest, testLeft } from '../../../kernel/section-test.logic.js'
import { kindLine, withKind } from './record.logic.js'
import {
  openTrackKind,
  sideToday,
  trackAction,
  trackDates,
  trackFirst,
  trackMixed
} from './track.logic.js'
import { unitKey, unitsHeld } from './track-decode.logic.js'

/**
 * The steps the next action names that the record does not hold open.
 * @typedef {Readonly<{ n: 0, step: 'setup' }>} Setup Before the first session: the runner and the server
 * @typedef {Readonly<{ n: 1, step: 'record' }>} RecordStep Paste the contest record
 * @typedef {Readonly<{ n: 1, step: 'next-contest' }>} NextContest Type the next contest's date and start time
 * @typedef {Readonly<{ n: 3, step: 'practice' }>} Practice The practice submission, "Accepted"
 * @typedef {Readonly<{ n: 5, step: 'start', kind: import('./decode.logic.js').KindId }>} Start The first kind's filled trace, read once
 * @typedef {Readonly<{ n: 5, step: 'example', kind: import('./decode.logic.js').KindId }>} Example The open kind's worked example
 * @typedef {Readonly<{ n: 5, step: 'change', kind: import('./decode.logic.js').KindId }>} ChangeStep The open kind's changed example
 * @typedef {Readonly<{ n: 6, step: 'nothing' }>} Nothing
 * @typedef {Start | Example | import('./decode.logic.js').TraceStep | ChangeStep | import('./decode.logic.js').ParsonsStep | import('./decode.logic.js').Alone | import('./decode.logic.js').BugStep} FirstRunPart
 * @typedef {import('./track-decode.logic.js').TrackAsked | import('./track-decode.logic.js').TrackExample | import('./track-decode.logic.js').TrackWaits | import('./track-decode.logic.js').TrackSetup} TrackStep
 * @typedef {import('./decode.logic.js').Open | import('./decode.logic.js').Asked | Setup | RecordStep | NextContest | Practice | Start | Example | ChangeStep | Nothing | TrackStep} Action
 */

/**
 * Whole programs: the course's first section, the twelve kinds Eruko built.
 * @param {import('./decode.logic.js').Course} course
 */
const firstKinds = course => {
  const [first] = course.sections
  return first ? course.kinds.slice(first.first - 1, first.last) : course.kinds
}

/**
 * Every first kind retired: the practice submission comes next.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course'>} record
 */
export const firstKindsRetired = (course, record) =>
  firstKinds(course).every(k => Boolean(kindLine(record, k.id)?.retired))

/**
 * The start gate: every first kind retired, and the practice submission accepted.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'practice'>} record
 */
export const startGate = (course, record) =>
  firstKindsRetired(course, record) && Boolean(record.practice)

/**
 * Neither the runner nor the server is stored: the course goes on with what is read and traced.
 * @param {Pick<import('./decode.logic.js').CppRecord, 'runtime' | 'server'>} record
 */
export const readsOnly = record => !record.runtime && !record.server

/** What the course says of the programs it leaves out. */
export const NO_PROGRAMS = t('Writing programs is not here yet.')

/** The parts of a first run that no program is written in. @type {ReadonlySet<string | undefined>} */
const READ = new Set(['start', 'example', 'trace', 'change'])

/**
 * The open kind: the first in course order not retired, since gate 3 opens the kinds in order; for
 * a learner who only reads, the first whose reading is left.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'runtime' | 'server'>} record
 */
export const openKind = (course, record) =>
  course.kinds.find(k => {
    const line = kindLine(record, k.id)
    return !line?.retired && (!readsOnly(record) || READ.has(line?.part))
  })

/**
 * The kind that holds a problem, a trace item or a bug item, or whose key on the dated list this is.
 * @param {import('./decode.logic.js').Course} course
 * @param {string} id
 */
export function kindOf(course, id) {
  const kind = course.kinds.find(
    k =>
      k.trace === id ||
      kindKey(k.id) === id ||
      bugKey(k.id) === id ||
      k.problems.some(p => p === id) ||
      k.bugs.some(b => b === id)
  )
  assert(kind, `An item of the record is of a kind the course holds: ${id}`)
  return kind.id
}

/**
 * A problem last answered wrong: its newest line is wrong, and no check after that day passed
 * every test. A problem right at a later check writes no line of its own; its submit says so.
 * @param {Pick<import('./decode.logic.js').CppRecord, 'recall' | 'runs'>} record
 * @param {string} id
 */
const wrongNow = (record, id) => {
  const last = record.recall[id]?.at(-1)
  return (
    last?.right === false &&
    !record.runs.some(r => r.id === id && r.date > last.date && r.total > 0 && r.passed === r.total)
  )
}

/**
 * The course's items on the dated list, each with its next date and its place in the course
 * order (kinds and problems kind by kind, then the traces and bug items): a retired kind, due by
 * its own line and the day after one of its problems is answered wrong; a problem of a kind in
 * its first run, last answered wrong, which comes back alone; a kind's trace; a kind's bug item.
 * A problem refused under the runtime is left out: it is not used, and its dated lines stay.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'recall' | 'runs' | 'runtime'>} record
 */
function dated(course, record) {
  const refused = refusedOf(record)
  const n = course.kinds.length
  return course.kinds.flatMap((kind, k) => {
    const wrong = kind.problems.flatMap((id, i) =>
      !refused.has(id) && wrongNow(record, id)
        ? [{ key: String(id), next: nextOf(record.recall[id]) ?? '', at: k * 1000 + i + 1 }]
        : []
    )
    const own = nextOf(record.recall[kindKey(kind.id)])
    const [next] = [...(own ? [own] : []), ...wrong.map(w => w.next)].sort()
    const items = kindLine(record, kind.id)?.retired
      ? [{ key: kindKey(kind.id), next: next ?? '', at: k * 1000 }]
      : wrong
    const trace = nextOf(record.recall[kind.trace]) ?? ''
    const bug = nextOf(record.recall[bugKey(kind.id)]) ?? ''
    return [
      ...items,
      { key: String(kind.trace), next: trace, at: n * 1000 + 2 * k },
      { key: bugKey(kind.id), next: bug, at: n * 1000 + 2 * k + 1 }
    ].filter(x => x.next)
  })
}

/**
 * What is due today, by its key on the dated list: the oldest date first; on one date, kinds and
 * problems before trace items, and within each the one earlier in the course order. After them,
 * each item asked again today, in course order.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'recall' | 'runs' | 'runtime' | 'again'>} record
 * @param {string} day
 * @returns {string[]}
 */
export function dueToday(course, record, day) {
  const all = dated(course, record)
  const due = all
    .filter(x => x.next <= day)
    .sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : a.at - b.at))
  const again = all
    .filter(x => x.next > day && askedAgain(record.again, x.key, day))
    .sort((a, b) => a.at - b.at)
  return [...due, ...again].map(x => x.key)
}

/**
 * Every next date on the dated list: the course's items, then what the track brings back. With
 * `today`, an item asked again today counts as due today.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} [today]
 * @returns {string[]}
 */
export const datesOf = (course, record, today = '') => [
  ...dated(course, record).map(x =>
    today && askedAgain(record.again, x.key, today) ? today : x.next
  ),
  ...trackDates(course.track, record, today)
]

/**
 * The newest day a problem was seen: its first try, a dated line, a submit, or its bug item.
 * @param {Pick<import('./decode.logic.js').CppRecord, 'recall' | 'runs' | 'tries' | 'bugs'>} record
 * @param {string} id
 */
const seenOf = (record, id) =>
  [
    ...record.tries.filter(x => x.id === id).map(x => x.date),
    ...(record.recall[id] ?? []).map(l => l.date),
    ...record.runs.filter(r => r.id === id).map(r => r.date),
    ...record.bugs.filter(b => b.id === `B${id}`).map(b => b.date)
  ]
    .sort()
    .at(-1) ?? ''

/**
 * Kind's return: the one problem a due kind gives: its own problem last answered wrong (the one
 * answered wrong last); else a never-tried problem; else, until Eruko adds one, the problem seen
 * longest ago; on a tie, the one earlier in the course. None when the kind has no problem in use.
 * @param {import('./decode.logic.js').Kind} kind
 * @param {Pick<import('./decode.logic.js').CppRecord, 'recall' | 'runs' | 'tries' | 'runtime' | 'bugs'>} record
 * @returns {import('./decode.logic.js').ProblemId | undefined}
 */
export function kindGives(kind, record) {
  const refused = refusedOf(record)
  const used = kind.problems.filter(id => !refused.has(id))
  const lastLine = (/** @type {string} */ id) => record.recall[id]?.at(-1)?.date ?? ''
  const wrong = used.filter(id => wrongNow(record, id))
  if (wrong.length) return wrong.reduce((a, b) => (lastLine(b) > lastLine(a) ? b : a))
  const [fresh] = untried(kind, record)
  if (fresh !== undefined) return fresh
  const [first, ...rest] = used
  if (first === undefined) return undefined
  return rest.reduce((a, b) => (seenOf(record, b) < seenOf(record, a) ? b : a), first)
}

/**
 * Trace per kind: the program a kind's trace is asked on. The first run asks the kind's own
 * trace; each right answer on an earlier day moves it on to the next returning trace not yet
 * traced, and once each has been traced, round again, so the next is the one traced longest ago.
 * A wrong answer keeps the program, so a trace answered wrong comes back as itself.
 * ponytail: a returning trace added later is met in its turn of the round, not at once.
 * @param {Pick<import('./decode.logic.js').KindContent, 'trace' | 'traces'>} content
 * @param {readonly import('../../../kernel/days.logic.js').Line[] | undefined} lines the trace's lines
 * @param {string} day
 * @returns {import('./decode.logic.js').Trace}
 */
export function traceOn(content, lines, day) {
  const programs = [content.trace, ...content.traces]
  const right = (lines ?? []).filter(l => l.right && l.date < day).length
  return programs[right % programs.length] ?? content.trace
}

/**
 * A kind's bug items in use: none made from a problem refused under the runtime.
 * @param {import('./decode.logic.js').Kind} kind
 * @param {Pick<import('./decode.logic.js').CppRecord, 'runtime'>} record
 */
const bugsInUse = (kind, record) => {
  const refused = refusedOf(record)
  return kind.bugs.filter(id => !refused.has(problemId(id.slice(1))))
}

/**
 * A kind's bug item not yet answered: one whose problem is already tried first, since its
 * reference solution has been shown, else the first in course order; undefined when each has
 * been answered.
 * @param {import('./decode.logic.js').Kind} kind
 * @param {Pick<import('./decode.logic.js').CppRecord, 'bugs' | 'tries' | 'runtime'>} record
 */
function freshBug(kind, record) {
  const answered = new Set(record.bugs.map(b => b.id))
  const tried = new Set(record.tries.map(x => x.id))
  const fresh = bugsInUse(kind, record).filter(id => !answered.has(id))
  return fresh.find(id => tried.has(problemId(id.slice(1)))) ?? fresh[0]
}

/**
 * Bug per kind: the bug item a kind's bug gives when it is asked: the one answered last, when it
 * was answered wrong, so it comes back as itself; else one not yet answered; else the one
 * answered longest ago. Undefined for a kind with no bug item.
 * @param {import('./decode.logic.js').Kind} kind
 * @param {Pick<import('./decode.logic.js').CppRecord, 'bugs' | 'tries' | 'runtime'>} record
 * @returns {import('./decode.logic.js').BugId | undefined}
 */
export function bugGives(kind, record) {
  const used = bugsInUse(kind, record)
  const own = record.bugs.filter(b => used.includes(b.id))
  const last = own.at(-1)
  if (last && !last.right) return last.id
  const fresh = freshBug(kind, record)
  if (fresh !== undefined) return fresh
  const answered = (/** @type {string} */ id) => own.filter(b => b.id === id).at(-1)?.date ?? ''
  const [first, ...rest] = used
  if (first === undefined) return undefined
  return rest.reduce((a, b) => (answered(b) < answered(a) ? b : a), first)
}

/**
 * Mixed practice's bug item, every other turn of step 3: a bug item not yet answered of the
 * retired kind whose bug item was answered longest ago (a kind none of whose bug items was
 * answered first); on a tie, the kind earlier in the course. A kind whose first bug item still
 * waits in its first run is not drawn. Null when no retired kind has one left.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'bugs' | 'tries' | 'runtime'>} record
 * @returns {import('./decode.logic.js').Mixed | null}
 */
export function bugDraw(course, record) {
  /** @type {{ at: string, id: import('./decode.logic.js').BugId, kind: import('./decode.logic.js').KindId } | null} */
  let best = null
  for (const kind of course.kinds) {
    const line = kindLine(record, kind.id)
    const id = freshBug(kind, record)
    if (!line?.retired || line.part === 'bug' || id === undefined) continue
    const last = record.bugs.filter(b => kind.bugs.includes(b.id)).at(-1)
    // a kind's bug item answered wrong comes back as itself first: no other of the kind before it
    if (last?.right === false) continue
    const at = last?.date ?? ''
    if (!best || at < best.at) best = { at, id, kind: kind.id }
  }
  return best ? { n: 4, step: 'mixed', id: best.id, kind: best.kind } : null
}

/**
 * Step 3's draw: a never-tried problem, and every other turn a bug item in its place; when one
 * has nothing, the other.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'tries' | 'runtime' | 'bugs' | 'bugTurn'>} record
 */
const step3 = (course, record) =>
  record.bugTurn
    ? (bugDraw(course, record) ?? mixedDraw(course, record))
    : (mixedDraw(course, record) ?? bugDraw(course, record))

/**
 * The problems whose reference solution failed its tests under the runtime stored: not used.
 * @param {Pick<import('./decode.logic.js').CppRecord, 'runtime'>} record
 * @returns {ReadonlySet<string>}
 */
const refusedOf = record => new Set(record.runtime?.refused ?? [])

/**
 * A kind's never-tried problems, in course order, none refused under the runtime. A problem whose
 * bug item was answered is none of them: its reference solution has been on the page.
 * @param {import('./decode.logic.js').Kind} kind
 * @param {Pick<import('./decode.logic.js').CppRecord, 'tries' | 'runtime' | 'bugs'>} record
 */
export const untried = (kind, record) => {
  const left = new Set([
    ...record.tries.map(x => x.id),
    ...record.bugs.map(b => problemId(b.id.slice(1))),
    ...refusedOf(record)
  ])
  return kind.problems.filter(id => !left.has(id))
}

/**
 * Mixed practice's draw: a never-tried problem of the retired kind whose newest first try is the
 * oldest; on a tie, the kind earlier in the course. A kind with no never-tried problem left is
 * not drawn (Eruko adds problems to it before the next session), and with none in any retired
 * kind the case has nothing.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'tries' | 'runtime' | 'bugs'>} record
 * @returns {import('./decode.logic.js').Mixed | null}
 */
export function mixedDraw(course, record) {
  const newest = new Map()
  record.tries.forEach((x, i) => newest.set(kindOf(course, x.id), i))
  let best = null
  for (const kind of course.kinds) {
    const [first] = untried(kind, record)
    if (!kindLine(record, kind.id)?.retired || first === undefined) continue
    const at = newest.get(kind.id) ?? -1
    if (!best || at < best.at) best = { at, id: first, kind: kind.id }
  }
  return best ? { n: 4, step: 'mixed', id: best.id, kind: best.kind } : null
}

/**
 * The open kind's first run at its next part: the filled trace (the first kind only), the worked
 * example, the trace item, the changed example, the Parsons problem cut from a never-tried
 * problem, then a never-tried problem alone; before it, the bug item of the kind just retired.
 * Null when every kind is retired, or the part needs a never-tried problem and the kind holds none.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'tries' | 'runtime' | 'server' | 'bugs'>} record
 * @returns {FirstRunPart | null}
 */
export function firstRunPart(course, record) {
  const retired = course.kinds.find(k => kindLine(record, k.id)?.part === 'bug')
  const bug = retired && bugGives(retired, record)
  if (retired && bug !== undefined) return { n: 5, step: 'bug', id: bug, kind: retired.id }
  const kind = openKind(course, record)
  const line = kind && kindLine(record, kind.id)
  if (!kind || !line) return null
  const [left] = untried(kind, record)
  switch (line.part) {
    case 'start':
      return { n: 5, step: 'start', kind: kind.id }
    case 'example':
      return { n: 5, step: 'example', kind: kind.id }
    case 'trace':
      return { n: 5, step: 'trace', id: kind.trace, kind: kind.id }
    case 'change':
      return { n: 5, step: 'change', kind: kind.id }
    case 'parsons':
      return left === undefined ? null : { n: 5, step: 'parsons', id: left, kind: kind.id }
    case 'alone':
    case 'bug':
      return left === undefined ? null : { n: 5, step: 'alone', id: left, kind: kind.id }
    default:
      return unreachable(line.part)
  }
}

/**
 * Case 1: once the start gate is open, the next contest's start while none is typed; then, once
 * that contest's day has passed, the record to paste, and once pasted, the next contest's start.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 * @returns {RecordStep | NextContest | null}
 */
export function contestStep(course, record, day) {
  if (!record.server || !startGate(course, record)) return null
  const contestDay = record.server.next.slice(0, 10)
  if (!contestDay) return { n: 1, step: 'next-contest' }
  if (day <= contestDay) return null
  return record.position.pasted > contestDay
    ? { n: 1, step: 'next-contest' }
    : { n: 1, step: 'record' }
}

/**
 * The contest day: the start gate is open and the next contest starts today. `day` is the
 * device's study day, which every caller holds; the contest's start is moved into it from the
 * stored zone, so the work list, the unit page and the course's turn agree. The contest is
 * Programming's whole plan that day: steps 1, 3 and 4 do not run, and what is due stays due.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'practice' | 'server'>} record
 * @param {string} day
 */
export const contestToday = (course, record, day) =>
  Boolean(record.server?.next) &&
  deviceDayOf(record.server?.next ?? '', record.server?.zone ?? '') === day &&
  startGate(course, record)

/**
 * The first date after today on which an item comes back, or '' for none.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 */
export const laterDate = (course, record, day) =>
  datesOf(course, record)
    .filter(next => next > day)
    .sort()[0] ?? ''

/**
 * The one next action: what is open first, so a session reopens where it stopped; then what is
 * read, for a learner who only reads, or Setup, half done; then the first case of the paper's list that applies. Cases 4 and 5 take
 * turns by `turn`: the case it does not name goes next, case 4 first when it is empty, and when
 * one has nothing the other takes every turn.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 * @param {string} [zoned] the study day in the stored time zone, in which the contest's day is typed
 * @returns {Action}
 */
export function nextAction(course, record, day, zoned = day) {
  if (record.position.open) return record.position.open
  if (readsOnly(record)) return courseAction(course, record, day)
  if (!record.runtime || !record.server) return { n: 0, step: 'setup' }
  const contest = contestStep(course, record, zoned)
  if (contest) return contest
  const open = trackOpen(course, record)
  /** @type {TrackStep | null} */
  const track = !open
    ? null
    : record.pin
      ? trackAction(course.track, record, day, course.reading)
      : { n: 'C', step: 'track-setup' }
  const side = sideToday(record, { open, contest: contestToday(course, record, day) }, day)
  if (side === 'track' && track && track.step !== 'track-waits') return track
  const mine = courseAction(course, record, day)
  // a drop at gate 2 gives every session to the course, even one with nothing to take
  const held = record.readings.at(-1)?.state === 'held'
  return mine.step === 'nothing' && track && !held ? track : mine
}

/**
 * The language track is open: every one of the twelve whole-program kinds is retired. The practice
 * contest and the start gate are not asked of it.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course'>} record
 */
export const trackOpen = (course, record) =>
  course.track.length > 0 && firstKindsRetired(course, record)

/**
 * The course's sections as the section test reads them:
 * each section's kinds, each met last on its newest line, and the day the section was done, the
 * day its last kind retired. The language track's sections have no test.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'recall'>} record
 * @returns {import('../../../kernel/section-test.logic.js').TestSection[]}
 */
export function testSections(course, record) {
  return course.sections.map(s => {
    const kinds = course.kinds.slice(s.first - 1, s.last)
    const retired = kinds.map(k => kindLine(record, k.id)?.retired ?? '')
    return {
      done:
        kinds.length && retired.every(Boolean) ? retired.reduce((a, b) => (b > a ? b : a), '') : '',
      kinds: kinds.map((k, i) => ({
        id: String(k.id),
        met: record.recall[kindKey(k.id)]?.at(-1)?.date ?? retired[i] ?? ''
      }))
    }
  })
}

/**
 * A never-tried problem of a kind, by the kind's id as the section test names it.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'tries' | 'runtime' | 'bugs'>} record
 * @returns {import('../../../kernel/section-test.logic.js').Fresh}
 */
const freshOf = (course, record) => (kind, without) => {
  const held = course.kinds.find(k => String(k.id) === kind)
  return held ? untried(held, record).find(id => !without.has(id)) : undefined
}

/**
 * The section test's next item, once a test is open and until it is sat; its items left are kept
 * from the first answer, so a test stopped goes on from there.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 * @returns {import('./decode.logic.js').TestItem | null}
 */
export function testItem(course, record, day) {
  const sections = testSections(course, record)
  const section = openTest(sections, record.tests, day)
  if (section < 0) return null
  const [id] = testLeft(sections, record.tests, section, freshOf(course, record))
  return id === undefined
    ? null
    : { n: 2, step: 'test', id: problemId(id), kind: kindOf(course, id), section }
}

/**
 * A section test's item answered: it writes a line of its own only when wrong, and its kind is
 * then due the next day; its first try is kept; a miss adds a never-tried problem of its kind
 * after the others, until one is right.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').TestItem} item
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
function tested(course, record, item, right, day) {
  const sections = testSections(course, record)
  const fresh = freshOf(course, record)
  const left = testLeft(sections, record.tests, item.section, fresh)
  const retry = right ? undefined : fresh(String(item.kind), new Set([...left, item.id]))
  const first = record.tries.some(x => x.id === item.id)
    ? record
    : tried(record, item.id, right, true, day)
  return {
    ...studied(right ? first : withLine(first, item.id, false, day), day),
    tests: { ...record.tests, [item.section]: answerTest(left, item.id, right, retry, day) }
  }
}

/**
 * The course's own next action in a course session: what is due, the practice submission, then
 * mixed practice and the first run taking turns.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 * @returns {Action}
 */
function courseAction(course, record, day) {
  for (const key of dueToday(course, record, day)) {
    const kind = course.kinds.find(k => k.id === kindOf(course, key))
    const id = !kind
      ? undefined
      : key === kindKey(kind.id)
        ? kindGives(kind, record)
        : key === bugKey(kind.id)
          ? bugGives(kind, record)
          : itemId(key)
    if (kind && id !== undefined) return { n: 2, step: 'recall', id, kind: kind.id }
  }
  const test = testItem(course, record, day)
  if (test) return test
  if (firstKindsRetired(course, record) && !record.practice) return { n: 3, step: 'practice' }
  const mixed = step3(course, record)
  const part = firstRunPart(course, record)
  const [first, second] = record.turn === 4 ? [part, mixed] : [mixed, part]
  return first ?? second ?? { n: 6, step: 'nothing' }
}

/**
 * Where the learner stands, as one plain line: the open kind by its place among the kinds the
 * course holds, and its name.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'runtime' | 'server' | 'track'>} record
 */
export function place(course, record) {
  const kind = openKind(course, record)
  if (!kind && readsOnly(record)) return NO_PROGRAMS
  const line = kind
    ? t('Kind {n} of {total}: {name}.', {
        n: course.kinds.indexOf(kind) + 1,
        total: course.kinds.length,
        name: kind.name
      })
    : t('All {total} kinds done.', { total: course.kinds.length })
  if (!trackOpen(course, record)) return line
  const now = openTrackKind(course.track, record)
  const track = now
    ? t('Track kind {n} of {total}: {name}.', {
        n: course.track.indexOf(now) + 1,
        total: course.track.length,
        name: now.name
      })
    : t('All {total} track kinds done.', { total: course.track.length })
  // two whole lines, one after the other
  return `${line} ${track}`
}

/**
 * The course's rows on the unit page: the kinds in course order. The open kind opens the work
 * list; a kind retired is done; a kind not reached opens nothing, and its row says the kind it
 * opens after (shell/unit-view.js). The open kind that waits for new problems, and one read whose
 * programs cannot be written yet, open nothing, and say so.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'tries' | 'runtime' | 'server' | 'recall' | 'bugs'>} record
 * @param {string} work the work list's address
 * @returns {import('../../../kernel/pages.logic.js').Item[]}
 */
export function courseRows(course, record, work) {
  const open = openKind(course, record)
  const waits = waitsForProblems(course, record)
  const read = (/** @type {import('./decode.logic.js').Kind} */ k) =>
    readsOnly(record) && !READ.has(kindLine(record, k.id)?.part)
  return course.kinds.map(k => ({
    key: k.id,
    title: k.name,
    to: k === open && !waits ? work : undefined,
    done: Boolean(kindLine(record, k.id)?.retired),
    ...(mastered(record.recall[kindKey(k.id)], kindLine(record, k.id)?.retired)
      ? { state: MASTERED() }
      : {}),
    ...(k === waits ? { opens: WAITS_ROW } : read(k) ? { opens: NO_PROGRAMS, begun: true } : {})
  }))
}

/**
 * The language track's rows on the unit page, after the course's: the open track kind opens the
 * work list once the track is open; a kind retired is done; the first says when the track opens.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} work
 * @returns {import('../../../kernel/pages.logic.js').Item[]}
 */
export function trackRows(course, record, work) {
  const open = trackOpen(course, record)
  const now = openTrackKind(course.track, record)
  return course.track.map((k, i) => ({
    key: `t${k.id}`,
    title: k.name,
    to: open && k === now ? work : undefined,
    done: Boolean(record.track.find(x => x.kind === k.id)?.retired),
    ...(trackMastered(k, record) ? { state: MASTERED() } : {}),
    ...(i === 0 && !open ? { opens: TRACK_OPENS } : {})
  }))
}

/**
 * Whether a retired track kind is mastered: each unit it holds mastered.
 * @param {import('./track-decode.logic.js').TrackKind} k
 * @param {import('./decode.logic.js').CppRecord} record
 */
function trackMastered(k, record) {
  const retired = record.track.find(x => x.kind === k.id)?.retired
  const units = unitsHeld(k)
  return units.length > 0 && units.every(u => mastered(record.recall[unitKey(k.id, u)], retired))
}

/** The first track kind's row before the track opens. */
const TRACK_OPENS = t('Opens once the twelve whole-program kinds are retired.')

/** The open kind's row while it waits for new problems. */
const WAITS_ROW = t('Opens again once Eruko adds new problems to it.')

/**
 * The open kind, when its first run needs a never-tried problem and it holds none: case 5 has
 * nothing, and case 4 takes every turn, until Eruko adds problems to it.
 * @param {import('./decode.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').CppRecord, 'course' | 'tries' | 'runtime' | 'server' | 'bugs'>} record
 */
export function waitsForProblems(course, record) {
  const kind = openKind(course, record)
  const part = kind && kindLine(record, kind.id)?.part
  if (!kind || (part !== 'parsons' && part !== 'alone')) return null
  return untried(kind, record).length === 0 ? kind : null
}

/**
 * How many steps with no date wait today, for the unit's dated list: the contest step, the
 * practice submission, mixed practice and the first run, each one or none. On the contest day
 * the contest is the whole plan: one.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 */
export const waitingToday = (course, record, day) =>
  contestToday(course, record, day)
    ? 1
    : [
        record.runtime && record.server && contestStep(course, record, day),
        firstKindsRetired(course, record) && !record.practice,
        step3(course, record),
        firstRunPart(course, record),
        trackOpen(course, record) && trackMixed(course.track, record),
        trackOpen(course, record) &&
          trackFirst(course.track, record, course.reading)?.step !== 'track-waits' &&
          trackFirst(course.track, record, course.reading)
      ].filter(Boolean).length

/**
 * The day studied, kept once.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
const studied = (record, day) =>
  record.sessions.includes(day) ? record : { ...record, sessions: [...record.sessions, day] }

/**
 * A part of the open kind's first run done: its next part, the turn passed to case 4, the day studied.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {Partial<Omit<import('./decode.logic.js').KindLine, 'kind'>>} change
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
const partDone = (record, kind, change, day) => ({
  ...studied(withKind(record, kind, change), day),
  turn: 5
})

/**
 * The filled trace of the Start screen read, once: the first kind's first run began today, and
 * goes on to its worked example.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 */
export function startRead(course, record, day) {
  const [first] = course.kinds
  assert(
    first && kindLine(record, first.id)?.part === 'start',
    'The filled trace is read once, at the start'
  )
  return partDone(record, first.id, { opened: day, part: 'example' }, day)
}

/**
 * "I already know this" on the open kind's worked example: a never-tried problem written alone in
 * place of its first run, judged by gate 3.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 */
export function knownStart(course, record, kind, day) {
  assert(
    openKind(course, record)?.id === kind && kindLine(record, kind)?.part === 'example',
    `"I already know this" is on the open kind's worked example: ${kind}`
  )
  return readOn(course, partDone(record, kind, { part: 'alone', known: 'alone' }, day), kind, day)
}

/**
 * The open kind's worked example read: the kind goes on to its trace item.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 */
export function exampleRead(course, record, kind, day) {
  assert(
    openKind(course, record)?.id === kind,
    `A worked example read is of the open kind: ${kind}`
  )
  return partDone(record, kind, { part: 'trace' }, day)
}

/**
 * The open kind's changed example done: the kind goes on to its Parsons problem. It writes no line.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 */
export function changeRead(course, record, kind, day) {
  assert(
    openKind(course, record)?.id === kind && kindLine(record, kind)?.part === 'change',
    `A changed example done is the open kind's: ${kind}`
  )
  return readOn(course, partDone(record, kind, { part: 'parsons' }, day), kind, day)
}

/**
 * For a learner who only reads, the next kind opened once this one's reading is done.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 */
const readOn = (course, record, kind, day) =>
  readsOnly(record) && !READ.has(kindLine(record, kind)?.part) ? opensAfter(course, record, kind, day) : record

/**
 * The next kind of the course opened today at its worked example, once the kind before it is done;
 * one opened before, by its reading, stays where it stands.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind the kind before it
 * @param {string} day
 */
const opensAfter = (course, record, kind, day) => {
  const after = course.kinds[course.kinds.findIndex(k => k.id === kind) + 1]
  return after && !kindLine(record, after.id)?.opened
    ? withKind(record, after.id, { opened: day, part: 'example' })
    : record
}

/**
 * Gate 3, asked after the problem written alone: right, the kind is retired today, its first line
 * written that day, right; its bug item follows where it has one, and then the next kind of the
 * course opens at its worked example; wrong, its reference solution is read and the kind goes
 * back to a fresh Parsons problem.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @param {boolean} right
 * @param {string} day
 */
function gate3(course, record, kind, right, day) {
  const alone = kindLine(record, kind)?.known === 'alone'
  // Wrong alone, its reference solution read: the first run begins as usual, at the worked example.
  if (!right)
    return partDone(
      record,
      kind,
      alone ? { part: 'example', known: 'again' } : { part: 'parsons' },
      day
    )
  const bugs = (course.kinds.find(k => k.id === kind)?.bugs.length ?? 0) > 0
  const change = {
    retired: day,
    ...(alone ? { known: /** @type {const} */ ('retired') } : {}),
    ...(bugs ? { part: /** @type {const} */ ('bug') } : {})
  }
  const retired = withLine(partDone(record, kind, change, day), kindKey(kind), true, day)
  return bugs ? retired : opensAfter(course, retired, kind, day)
}

/**
 * A bug item answered: kept, one row a day; a retry the same day writes nothing new.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').BugId} id
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
const bugTried = (record, id, right, day) =>
  record.bugs.some(b => b.id === id && b.date === day)
    ? record
    : { ...record, bugs: [...record.bugs, { id, date: day, right }] }

/**
 * A problem's first try, kept: a Parsons problem's source problem counts as tried.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').ProblemId} id
 * @param {boolean} right
 * @param {boolean} mixed
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
const tried = (record, id, right, mixed, day) => ({
  ...record,
  tries: [...record.tries, { id, date: day, right, mixed }]
})

/**
 * The item's line on the dated list, written from the day's first answer (kernel writeLine).
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} id
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
const withLine = (record, id, right, day) => ({
  ...record,
  recall: { ...record.recall, [id]: writeLine(record.recall[id], right, day) }
})

/**
 * Gate 1 and what follows it for each item answered: a trace item and a bug item write their
 * kind's line (a bug item in mixed practice only as its first, when wrong, or once due); a problem
 * writes one of its own only when wrong, wherever it is answered, and its kind is then due the
 * next day; a Parsons problem writes none. A first try is kept for every never-tried problem.
 * The open kind's part moves on, and the turn passes.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').Asked} item
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
function gate1(course, record, item, right, day) {
  switch (item.step) {
    case 'recall':
      return studied(recalled(record, item, right, day), day)
    case 'trace': {
      const change = course.kinds.find(k => k.id === item.kind)?.change
      const done = partDone(
        withLine(record, item.id, right, day),
        item.kind,
        { part: change ? 'change' : 'parsons' },
        day
      )
      return readOn(course, done, item.kind, day)
    }
    case 'bug': {
      // the kind's first bug item writes its first line; then the next kind opens
      const first = bugTried(withLine(record, bugKey(item.kind), right, day), item.id, right, day)
      return opensAfter(course, partDone(first, item.kind, { part: 'alone' }, day), item.kind, day)
    }
    case 'parsons':
      return partDone(tried(record, item.id, right, false, day), item.kind, { part: 'alone' }, day)
    case 'alone': {
      const first = tried(record, item.id, right, false, day)
      return gate3(
        course,
        right ? first : withLine(first, item.id, false, day),
        item.kind,
        right,
        day
      )
    }
    case 'mixed': {
      if (isBug(item.id)) {
        // a bug item before its kind's bug is due writes a line only as its first, or when wrong
        const key = bugKey(item.kind)
        const lines = record.recall[key]
        const dated = !lines?.length || !right || (nextOf(lines) ?? '') <= day
        const kept = bugTried(
          dated ? withLine(record, key, right, day) : record,
          item.id,
          right,
          day
        )
        return { ...studied(kept, day), turn: 4, bugTurn: false }
      }
      const first = tried(record, item.id, right, true, day)
      return {
        ...studied(right ? first : withLine(first, item.id, false, day), day),
        turn: 4,
        bugTurn: true
      }
    }
    case 'test':
      return tested(course, record, item, right, day)
    default:
      return unreachable(item)
  }
}

/**
 * A due item answered: a trace writes its line. A problem writes its own line only when wrong;
 * given by a retired kind, it writes the kind's line from this answer, and a never-tried one is a
 * first try of mixed practice, counted in the solving share. A problem of a kind in its first run
 * comes back alone and writes no kind's line. Wrong, the item is asked again later today; the
 * answer to an item asked again is a retry, which writes nothing but whether it is still asked
 *.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').Recall} item
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
function recalled(record, item, right, day) {
  const retired = Boolean(kindLine(record, item.kind)?.retired)
  const { id } = item
  // the item's key on the dated list: a trace's own, a kind's bug's, a retired kind's, else the problem's own
  const key = isTrace(id) ? id : isBug(id) ? bugKey(item.kind) : retired ? kindKey(item.kind) : id
  const again = askAgain(record.again, key, !right, day)
  if (askedAgain(record.again, key, day)) return { ...record, again }
  if (isTrace(id)) return { ...withLine(record, id, right, day), again }
  if (isBug(id)) return { ...bugTried(withLine(record, key, right, day), id, right, day), again }
  const fresh = !record.tries.some(x => x.id === id)
  const own = right ? record : withLine(record, id, false, day)
  const first = fresh ? tried(own, id, right, true, day) : own
  const next = retired
    ? reopened(withLine(first, kindKey(item.kind), right, day), item.kind)
    : first
  return { ...next, again }
}

/**
 * A kind "I already know this" retired, wrong at its first return (its second line, after the
 * one written the day it retired): its first run opens again at its worked example, ahead of the
 * kinds after it, and its dated list starts afresh at its next retirement.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').KindId} kind
 * @returns {import('./decode.logic.js').CppRecord}
 */
function reopened(record, kind) {
  const key = kindKey(kind)
  const lines = record.recall[key]
  if (kindLine(record, kind)?.known !== 'retired' || lines?.length !== 2 || lines[1]?.right)
    return record
  const { [key]: _, ...recall } = record.recall
  return withKind({ ...record, recall }, kind, { retired: '', part: 'example', known: 'again' })
}

/**
 * A submit kept on the record, and the program of every older submit of the item dropped once a
 * later dated line stands.
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {import('./decode.logic.js').ProblemId} id
 * @param {string} code
 * @param {import('./decode.logic.js').Verdict} verdict
 * @param {string} day
 * @returns {import('./decode.logic.js').CppRecord}
 */
function withRun(record, id, code, verdict, day) {
  const latest = record.recall[id]?.at(-1)?.date ?? ''
  const runs = [
    ...record.runs,
    { id, date: day, passed: verdict.passed, total: verdict.total, code }
  ]
  return {
    ...record,
    runs: runs.map(r => {
      if (r.id !== id || r.date >= latest) return r
      const { code: _, ...kept } = r
      return kept
    })
  }
}

/**
 * An item answered: judged by gate 1 (and gate 3 for the problem alone), its submit kept, and
 * the item left open with its verdict until "Next". `verdict` is null after "No further step",
 * which counts as wrong and submits nothing.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {Readonly<{ item: import('./decode.logic.js').Asked, right: boolean, code: string, verdict: import('./decode.logic.js').Verdict | null, day: string }>} answer
 * @returns {import('./decode.logic.js').CppRecord}
 */
export function answered(course, record, { item, right, code, verdict, day }) {
  const judged = gate1(course, record, item, right, day)
  const { id } = item
  const kept =
    verdict && !isTrace(id) && !isBug(id) ? withRun(judged, id, code, verdict, day) : judged
  return { ...kept, position: { ...kept.position, open: { ...item, code, right, verdict } } }
}

/** The steps of a kind's first run, in order; the course's first kind is read a filled trace before them. */
const STEPS = ['example', 'trace', 'change', 'parsons', 'alone']

/**
 * The due items answered first today, retries left out: a retired kind, a trace or a bug item by its
 * line of today after an earlier one, and a problem of a kind in its first run by that or by its run.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {string} day
 */
const dueDone = (course, record, day) => {
  const retired = new Set(course.kinds.flatMap(k => (kindLine(record, k.id)?.retired ? k.problems.map(String) : [])))
  return Object.entries(record.recall).filter(([id, lines]) => {
    const last = lines?.at(-1)
    if (!last || retired.has(id) || id.startsWith('t')) return false
    if (last.date === day) return (lines?.length ?? 0) > 1
    return !last.right && record.runs.some(r => r.id === id && r.date === day && r.passed === r.total)
  }).length
}

/**
 * Where an item stands, in the bar and to who hears the page: a kind's name with the step of its
 * first run, "Question 2 of 5" in a review, or the screen's own name. Mixed practice draws until
 * nothing is left, so it has no count, and it never names the kind, which is what it asks.
 * @param {import('./decode.logic.js').Course} course
 * @param {import('./decode.logic.js').CppRecord} record
 * @param {Action} item
 * @param {string} day
 */
export function itemPlace(course, record, item, day) {
  const marked = 'right' in item
  switch (item.step) {
    case 'recall': {
      const due = dueToday(course, record, day)
      const again = due.filter(k => askedAgain(record.again, k, day)).length
      const retry = !marked && again === due.length
      return questionPlace({ done: dueDone(course, record, day), left: due.length - again, again, marked, retry })
    }
    case 'test':
      return testPlace(testLeft(testSections(course, record), record.tests, item.section, freshOf(course, record)).length)
    case 'start':
    case 'example':
    case 'trace':
    case 'change':
    case 'parsons':
    case 'alone': {
      const at = course.kinds.findIndex(k => k.id === item.kind)
      const steps = [...(at === 0 ? ['start'] : []), ...STEPS.slice(0, readsOnly(record) ? 3 : 5)]
      const n = steps.indexOf(item.step) + 1
      const title = course.kinds[at]?.name ?? ''
      return n ? t('{title}, step {n} of {total}', { title, n, total: steps.length }) : title
    }
    // the bug item after the first run, which has no step of its own in it
    case 'bug':
      return course.kinds.find(k => k.id === item.kind)?.name ?? ''
    case 'mixed':
      return t('Mixed practice')
    case 'track':
    case 'track-example':
    case 'track-waits':
      return ([...course.track, ...course.reading].find(k => k.id === item.kind)?.name ?? '').replaceAll('`', '')
    case 'practice':
      return t('Practice contest')
    case 'record':
    case 'next-contest':
      return t('Contest')
    case 'setup':
    case 'track-setup':
    case 'reading':
    case 'nothing':
      return ''
    default:
      return unreachable(item)
  }
}

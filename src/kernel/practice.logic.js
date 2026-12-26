// Hides: the part of the record every maths unit keeps the same way, and mixed practice over it
// (Mathematics, "The checks"): its fields as stored, read once into their types (`decodePractice`),
// and the day's order of problems, the one copy every maths unit runs. Pure functions over plain
// data, tested in tests/study-practice.test.mjs.
import { DAY, addDays, againOf, askedAgain, nextOf } from './days.logic.js'
import { isRecord } from './decode.logic.js'
import { assert } from './invariant.logic.js'
import { kindId, problemId, topicSlug } from './maths-decode.logic.js'
import { t, tn } from './text.logic.js'
import { testsOf } from './section-test.logic.js'

/**
 * Where a kind stands in its worked example and its fading: the form, the stage (1 the worked
 * example, 2 and 3 fading, 4 alone), the count of fading problems taken, the line shown, the
 * problem a stage runs on, the streak of alone-solves right in a row, whether a wrong answer's
 * solution is shown (kept in the record by a unit that keeps it there), whether the line's reason or
 * the problem's answer is shown (`open`, until the next move), whether it runs "I already know
 * this" (`alone`: one problem alone for each form, before the worked example), and the day it was
 * last met.
 * @typedef {Readonly<{
 *   form: number,
 *   stage: 1 | 2 | 3 | 4,
 *   next: number,
 *   line: number,
 *   problem?: import('./maths-decode.logic.js').ProblemId | null,
 *   streak?: number,
 *   shown?: boolean,
 *   open?: boolean,
 *   alone?: boolean,
 *   day: string
 * }>} StagePlace
 */
/**
 * A kind met with no place kept, as a retired kind or an idea marked wrong: its day, and whether
 * "I already know this" retired it (`known`), so a wrong first return opens its first run again.
 * @typedef {Readonly<{ day: string, known?: boolean }>} StageMet
 */
/** @typedef {StagePlace | StageMet} StageEntry */

/** Where a mixed-practice problem in hand stands: marked right or wrong, its proof shown, or its answer shown and the mark asked. @typedef {'right' | 'wrong' | 'proof' | 'shown'} MixPhase */
/** The problem in hand in mixed practice: its day, its id, its phase, whether it was asked again (`again`), so its mark is a retry, and whether it is an item of a section test (`test`). @typedef {Readonly<{ day: string, id: import('./maths-decode.logic.js').ProblemId, phase: MixPhase, again?: true, test?: true }>} Mix */

/**
 * The record every mathematics unit keeps: the dated lines of each retired kind (after its first,
 * which is read from `retired`) and of each problem answered wrong or of a lost question, the
 * problems used in fading, tried first or answered right the first time, where each kind stands,
 * each topic's try-first day, the retired kinds with their day, the kind answered last today, the
 * problem in hand in mixed practice, the item in view of each run of pages, and the retired kinds
 * with no never-tried problem left (`short`, for the material's author), what is typed in an
 * answer field not yet checked or marked (`draft`), by the kind or problem it answers, and the
 * items asked again today (`again`), and the section tests begun (`tests`, kernel/section-test.logic.js).
 * A unit's own fields sit beside these in its part. An older Review page
 * put sample items in the record and named them in `sample`: they are read as not there, and the
 * next write drops them and the name.
 * @typedef {Readonly<{
 *   list?: Readonly<Partial<Record<import('./maths-decode.logic.js').ProblemId | import('./maths-decode.logic.js').KindId, readonly import('./days.logic.js').Line[]>>> | undefined,
 *   used?: readonly import('./maths-decode.logic.js').ProblemId[] | undefined,
 *   stage?: Readonly<Partial<Record<import('./maths-decode.logic.js').KindId, StageEntry>>> | undefined,
 *   gate?: Readonly<Partial<Record<import('./maths-decode.logic.js').TopicSlug, Readonly<{ tried: string }>>>> | undefined,
 *   retired?: Readonly<Partial<Record<import('./maths-decode.logic.js').KindId, string>>> | undefined,
 *   lastKind?: Readonly<{ day: string, kind: import('./maths-decode.logic.js').KindId }> | undefined,
 *   mix?: Mix | null | undefined,
 *   pages?: Readonly<Partial<Record<string, number>>> | undefined,
 *   short?: readonly import('./maths-decode.logic.js').KindId[] | undefined,
 *   draft?: Readonly<Partial<Record<string, string>>> | undefined,
 *   again?: import('./days.logic.js').Again | undefined,
 *   tests?: import('./section-test.logic.js').SectionTests | undefined,
 *   sample?: undefined
 * }>} PracticeRecord
 */

/** A problem as mixed practice orders it. @typedef {Readonly<{ id: import('./maths-decode.logic.js').ProblemId, kind: import('./maths-decode.logic.js').KindId, answer?: unknown }>} Practised */

/**
 * A marked question that lost marks, as it returns in mixed practice: the title of its piece of
 * marked work, its label, the marks it got of how many, and whether the module's computer marked it.
 * `official` is the address of the published solution a question is checked against, where it has one.
 * @typedef {Readonly<{
 *   id: import('./maths-decode.logic.js').ProblemId,
 *   kind: import('./maths-decode.logic.js').KindId,
 *   piece: string,
 *   typed: boolean,
 *   official?: string,
 *   label: string,
 *   got: number,
 *   of: number
 * }>} LostQuestion
 */

/** A topic as mixed practice reads it: its slug and its kinds. @typedef {Readonly<{ slug: import('./maths-decode.logic.js').TopicSlug, kinds: readonly Readonly<{ id: import('./maths-decode.logic.js').KindId }>[] }>} PracticeTopic */

/**
 * @param {unknown} v
 * @returns {v is import('./days.logic.js').Line}
 */
const isLine = v =>
  isRecord(v) &&
  typeof v.date === 'string' &&
  typeof v.right === 'boolean' &&
  typeof v.next === 'string'

/**
 * The entries of a stored map whose values read, under keys made by `key`, but for the keys in
 * `drop`; nothing when it is not a map.
 * @template {string} K, V
 * @param {unknown} v
 * @param {(k: string) => K} key
 * @param {(x: unknown) => V | undefined} read
 * @param {ReadonlySet<string>} [drop]
 * @returns {Readonly<Partial<Record<K, V>>> | undefined}
 */
export function mapOf(v, key, read, drop) {
  if (!isRecord(v)) return undefined
  /** @type {Partial<Record<K, V>>} */
  const out = {}
  for (const [k, x] of Object.entries(v)) {
    if (drop?.has(k)) continue
    const value = read(x)
    if (value !== undefined) out[key(k)] = value
  }
  return out
}

/**
 * @param {unknown} v
 * @returns {readonly import('./days.logic.js').Line[] | undefined}
 */
export const linesOf = v => (Array.isArray(v) ? v.filter(isLine) : undefined)

/**
 * The strings of a stored list, each made by `id`.
 * @template {string} T
 * @param {unknown} v
 * @param {(s: string) => T} id
 * @returns {readonly T[] | undefined}
 */
const idsOf = (v, id) =>
  Array.isArray(v) ? v.filter(x => typeof x === 'string').map(id) : undefined

/**
 * @param {unknown} v
 * @returns {StageEntry | undefined}
 */
function stageOf(v) {
  if (!isRecord(v)) return undefined
  const day = typeof v.day === 'string' ? v.day : ''
  const { form, stage, next, line } = v
  if (
    typeof form === 'number' &&
    (stage === 1 || stage === 2 || stage === 3 || stage === 4) &&
    typeof next === 'number' &&
    typeof line === 'number'
  ) {
    /** @type {StagePlace} */
    const place = {
      form,
      stage,
      next,
      line,
      day,
      ...(typeof v.problem === 'string' ? { problem: problemId(v.problem) } : {}),
      ...(v.problem === null ? { problem: null } : {}),
      ...(typeof v.streak === 'number' ? { streak: v.streak } : {}),
      ...(typeof v.shown === 'boolean' ? { shown: v.shown } : {}),
      ...(v.open === true ? { open: true } : {}),
      ...(v.alone === true ? { alone: true } : {})
    }
    return place
  }
  return day ? { day, ...(v.known === true ? { known: true } : {}) } : undefined
}

/**
 * @param {unknown} v
 * @returns {PracticeRecord['mix']}
 */
function mixOf(v) {
  if (v === null) return null
  if (!isRecord(v) || typeof v.day !== 'string' || typeof v.id !== 'string') return undefined
  const { phase } = v
  return phase === 'right' || phase === 'wrong' || phase === 'proof' || phase === 'shown'
    ? {
        day: v.day,
        id: problemId(v.id),
        phase,
        ...(v.again === true ? { again: /** @type {const} */ (true) } : {}),
        ...(v.test === true ? { test: /** @type {const} */ (true) } : {})
      }
    : undefined
}

/**
 * The ids an older Review page's sample put in one field of the part (`sample.list`, `sample.proofs`).
 * @param {import('./decode.logic.js').JsonRecord} json
 * @param {string} field
 * @returns {ReadonlySet<string>}
 */
export const sampled = (json, field) =>
  new Set(isRecord(json.sample) ? (idsOf(json.sample[field], String) ?? []) : [])

/**
 * The fields every maths unit keeps, as stored, read into their types: a field that is missing or
 * not of its shape reads as not there, and an entry not of its shape is left out, so a damaged
 * field reads as not done. The part's other fields are kept as they are, for the unit's own decoder.
 * @param {import('./decode.logic.js').JsonRecord} json
 * @returns {PracticeRecord}
 */
export function decodePractice(json) {
  const { lastKind } = json
  return {
    list: mapOf(json.list, problemId, linesOf, sampled(json, 'list')),
    used: idsOf(json.used, problemId),
    stage: mapOf(json.stage, kindId, stageOf),
    gate: mapOf(json.gate, topicSlug, g =>
      isRecord(g) && typeof g.tried === 'string' ? { tried: g.tried } : undefined
    ),
    retired: mapOf(json.retired, kindId, d => (typeof d === 'string' ? d : undefined)),
    lastKind:
      isRecord(lastKind) && typeof lastKind.day === 'string' && typeof lastKind.kind === 'string'
        ? { day: lastKind.day, kind: kindId(lastKind.kind) }
        : undefined,
    mix: mixOf(json.mix),
    pages: mapOf(json.pages, k => k, n => (typeof n === 'number' ? n : undefined)),
    short: idsOf(json.short, kindId),
    draft: mapOf(json.draft, k => k, t => (typeof t === 'string' ? t : undefined)),
    again: againOf(json.again),
    tests: testsOf(json.tests),
    sample: undefined
  }
}

/**
 * A kind not yet begun: the first form's worked example, its first line.
 * @type {StagePlace}
 */
export const START = { form: 0, stage: 1, next: 0, line: 0, day: '' }

/**
 * Where a kind stands: its place, or the start when none is kept.
 * @param {PracticeRecord} record
 * @param {import('./maths-decode.logic.js').KindId} kind
 * @returns {StagePlace}
 */
export function placeOf(record, kind) {
  const entry = record.stage?.[kind]
  return entry && 'form' in entry ? entry : START
}

/**
 * A problem never tried: it has no line on the dated list and was never used in fading or tried first.
 * @param {Readonly<{ id: import('./maths-decode.logic.js').ProblemId }>} p
 * @param {PracticeRecord} record
 */
export const neverTried = (p, record) => !record.list?.[p.id]?.length && !record.used?.includes(p.id)

/**
 * A kind whose bank answers are all Yes or No (Mathematics, "Gate 2"): a guess is right half the
 * time, so it retires only after two fresh alone-solves right in a row.
 * @param {import('./maths-decode.logic.js').KindId} kind
 * @param {readonly Practised[]} bank
 */
export const yesNoKind = (kind, bank) => {
  const own = bank.filter(p => p.kind === kind)
  return own.length > 0 && own.every(p => p.answer === 'Yes' || p.answer === 'No')
}

/**
 * The items in an order drawn with `random`, a number from 0 up to 1 each time (Fisher-Yates).
 * @template {{}} T
 * @param {readonly T[]} items
 * @param {() => number} random
 * @returns {T[]}
 */
export function shuffle(items, random) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const a = out[i]
    const b = out[j]
    assert(a !== undefined && b !== undefined, 'a shuffle swaps two places inside the list')
    out[i] = b
    out[j] = a
  }
  return out
}

/**
 * The dated lines of a retired kind: its first, read from the day it retired (right, back the next
 * day), then the lines stored under its id. A kind not retired has only its stored lines.
 * @param {PracticeRecord} record
 * @param {import('./maths-decode.logic.js').KindId} kind
 * @returns {readonly import('./days.logic.js').Line[]}
 */
export function kindLines(record, kind) {
  const retired = record.retired?.[kind]
  const stored = record.list?.[kind] ?? []
  return retired ? [{ date: retired, right: true, next: addDays(retired, 1) }, ...stored] : stored
}

/**
 * What mixed practice brings back, with the day each is next due: every retired kind that has a
 * problem in the bank (`kind`), and every lost question that keeps lines of its own (`problem`).
 * A kind retired and never drawn has only its first line, so it falls due the day after it
 * retired. A bank problem keeps its lines but brings back nothing of itself: it returns through
 * its kind.
 * @template {Practised} P
 * @template {Practised} Q
 * @param {readonly P[]} bank
 * @param {PracticeRecord} record
 * @param {readonly Q[]} [lost]
 * @returns {{ id: string, on: string, kind?: import('./maths-decode.logic.js').KindId, problem?: Q }[]}
 */
export function returns(bank, record, lost = []) {
  const retired = [...new Set(bank.map(p => p.kind))].filter(k => record.retired?.[k])
  return [
    ...retired.map(kind => ({ id: kind, on: nextOf(kindLines(record, kind)) ?? '', kind })),
    ...lost
      .filter(p => record.list?.[p.id]?.length)
      .map(problem => ({ id: problem.id, on: nextOf(record.list?.[problem.id]) ?? '', problem }))
  ]
}

/**
 * The item of `items` whose `date` is earliest, the first of them on a tie.
 * @template T
 * @param {readonly T[]} items
 * @param {(item: T) => string} date
 * @returns {T | undefined}
 */
function earliest(items, date) {
  /** @type {T | undefined} */
  let best
  for (const item of items) if (best === undefined || date(item) < date(best)) best = item
  return best
}

/**
 * The problem a due kind draws: its own problem last answered wrong, the one wrong longest ago
 * where it has several; else a never-tried problem; else the problem seen longest ago, one with
 * no line of its own counting as seen before any other.
 * @template {Practised} P
 * @param {readonly P[]} bank
 * @param {PracticeRecord} record
 * @param {import('./maths-decode.logic.js').KindId} kind
 * @returns {P | undefined}
 */
export function draw(bank, record, kind) {
  const own = bank.filter(p => p.kind === kind)
  /** @param {P} p */
  const last = p => record.list?.[p.id]?.at(-1)
  return (
    earliest(
      own.filter(p => last(p)?.right === false),
      p => last(p)?.date ?? ''
    ) ??
    own.find(p => neverTried(p, record)) ??
    earliest(own, p => last(p)?.date ?? '')
  )
}

/**
 * Ids compared part by part, numbers as numbers: t2-k1 before t10-k1.
 * @param {string} a
 * @param {string} b
 */
const byId = (a, b) => a.localeCompare(b, 'en', { numeric: true })

/**
 * The day an item of `returns` is next asked: today while it is asked again, else its date.
 * @param {PracticeRecord} record
 * @param {{ id: string, on: string }} x
 * @param {string} today
 */
export const askedOn = (record, x, today) => (askedAgain(record.again, x.id, today) ? today : x.on)

/**
 * The day's problems: one for each kind due today, and each lost question due, the date furthest
 * past first and ties by id; then each one asked again today, by id. Nothing is drawn for a kind not due.
 * @template {Practised} P
 * @template {Practised} Q
 * @param {readonly P[]} bank
 * @param {PracticeRecord} record
 * @param {string} today
 * @param {readonly Q[]} [lost]
 * @returns {(P | Q)[]}
 */
export function practiceOrder(bank, record, today, lost = []) {
  const all = returns(bank, record, lost)
  const due = all
    .filter(x => x.on <= today)
    .sort((a, b) => (a.on === b.on ? byId(a.id, b.id) : a.on < b.on ? -1 : 1))
  const again = all
    .filter(x => x.on > today && askedAgain(record.again, x.id, today))
    .sort((a, b) => byId(a.id, b.id))
  return [...due, ...again]
    .flatMap(x => {
      const p = x.problem ?? (x.kind && draw(bank, record, x.kind))
      return p ? [p] : []
    })
}

/**
 * The problem in hand in mixed practice today, of those `known`: answered and its mark shown, or
 * its proof or its answer shown. A mark with no line of today on its problem or its kind was never kept, so its
 * problem is not in hand; a section test's item right writes no line, and stays in hand.
 * @param {PracticeRecord} record
 * @param {string} day
 * @param {(id: import('./maths-decode.logic.js').ProblemId) => Practised | undefined} known
 */
export function inHand(record, day, known) {
  const mix = record.mix
  const problem = mix && mix.day === day ? known(mix.id) : undefined
  if (!mix || !problem) return null
  const kept = [record.list?.[problem.id], record.list?.[problem.kind]].some(
    lines => lines?.at(-1)?.date === day
  )
  return mix.phase === 'proof' || mix.phase === 'shown' || mix.test || kept ? mix : null
}

/**
 * The kind answered last, when it was answered today.
 * @param {PracticeRecord} record
 * @param {string} day
 */
export const lastKind = (record, day) => (record.lastKind?.day === day ? record.lastKind.kind : undefined)

/**
 * Where the learner stands, in one line: the open topic's place in the course, followed by its
 * title when `titleOf(slug)` gives one. `finished(topic)` says whether a topic is done.
 * @template {Readonly<{ slug: string }>} T
 * @param {readonly T[]} topics
 * @param {(topic: T) => boolean} finished
 * @param {(slug: string) => string | undefined} [titleOf]
 */
export function lessonPlace(topics, finished, titleOf = () => '') {
  const i = topics.findIndex(topic => !finished(topic))
  const open = topics[i]
  if (!open) return t('All {n} lessons done.', { n: topics.length })
  const title = titleOf(open.slug)
  const gaps = { n: i + 1, total: topics.length }
  return title
    ? t('Lesson {n} of {total}: {title}.', { ...gaps, title })
    : t('Lesson {n} of {total}.', gaps)
}

/**
 * The next problem: the first in the day's order whose kind differs from the kind answered last
 * today. A kind follows itself only when every problem left is of that kind.
 * @template {Practised} P
 * @param {readonly P[]} order
 * @param {import('./maths-decode.logic.js').KindId | undefined} last
 * @returns {P | null}
 */
export function nextProblem(order, last) {
  return order.find(p => p.kind !== last) ?? order[0] ?? null
}

/**
 * What mixed practice asked today, read from the dated lines alone, so it stays right after the app
 * is closed: each kind with a line of today, its own or one of its problems', and each lost question
 * answered today (its first line is the day its marks were entered), with today's mark.
 * @param {readonly Practised[]} bank
 * @param {PracticeRecord} record
 * @param {string} day
 * @param {readonly Practised[]} [lost]
 * @returns {{ id: string, right: boolean, kind?: import('./maths-decode.logic.js').KindId }[]}
 */
export function asked(bank, record, day, lost = []) {
  /** @param {import('./maths-decode.logic.js').ProblemId | import('./maths-decode.logic.js').KindId} id */
  const today = id => {
    const line = record.list?.[id]?.at(-1)
    return line?.date === day ? line : undefined
  }
  /** @type {Map<import('./maths-decode.logic.js').KindId, boolean>} */
  const kinds = new Map()
  for (const p of bank) {
    const line = today(p.kind) ?? today(p.id)
    if (line) kinds.set(p.kind, line.right)
  }
  return [
    ...[...kinds].map(([kind, right]) => ({ id: kind, kind, right })),
    ...lost.flatMap(p => {
      const line = (record.list?.[p.id]?.length ?? 0) > 1 ? today(p.id) : undefined
      return line ? [{ id: p.id, right: line.right }] : []
    })
  ]
}

/**
 * Where the day's questions stand, `done` answered and `left` waiting. A day asks 20 at a time:
 * question `n` of `of`, the next one or, `marked`, the one just answered. `rest` is true when 20
 * are answered and more wait: the day may end there.
 * @param {number} done
 * @param {number} left
 * @param {boolean} [marked]
 */
export function dayPlace(done, left, marked = false) {
  const before = (done - Number(marked)) % DAY
  return {
    n: before + 1,
    of: Math.min(DAY, before + Number(marked) + left),
    rest: done > 0 && done % DAY === 0 && left > 0
  }
}

/**
 * Where a review's question stands, in the bar and to who hears the page: its number of the day's,
 * or what is left of what is asked again. `done` were answered first today and `left` wait, `again`
 * wait asked again; `marked`, the question is one just answered, and `retry`, one asked again.
 * @param {Readonly<{ done: number, left: number, again: number, marked?: boolean, retry?: boolean }>} p
 */
export function questionPlace({ done, left, again, marked = false, retry = false }) {
  if (retry)
    return again
      ? tn('Asked again, {n} question left', 'Asked again, {n} questions left', { n: again })
      : t('Asked again')
  const { n, of } = dayPlace(done, left, marked)
  return t('Question {n} of {total}', { n, total: of })
}

/**
 * Where a section test's question stands: how many are left.
 * @param {number} n
 */
export const testPlace = n => tn('Section test, {n} question left', 'Section test, {n} questions left', { n })

/**
 * Retired kinds with no never-tried problem left. They give no new problems until the owner builds more.
 * @param {readonly Practised[]} bank
 * @param {PracticeRecord} record
 */
export const shortKinds = (bank, record) =>
  Object.keys(record.retired ?? {})
    .map(kindId)
    .filter(k => !bank.some(p => p.kind === k && neverTried(p, record)))

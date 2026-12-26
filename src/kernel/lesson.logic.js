// Hides: what a lesson's steps are and which one the learner's record stands on. A lesson is one run
// of steps: the problem to try first, each idea, each form's worked example with its three
// exercises, each proof and each statement. The record keeps no step of its own: the step is
// derived from the fields it had before (`pages`, `stage`, `retired`, `gate`, the proofs), so a
// record made before the lesson was one run opens at its place. Pure functions, tested in
// lesson.test.js.
import { unreachable } from './invariant.logic.js'
import { isDone, isRead, isSeen, methodsLeft, proofLines } from './proofs.logic.js'
import { placeOf } from './practice.logic.js'

/**
 * A step: what it is, its place in its own run (`n`: the idea, the kind, the proof or the
 * statement), a kind's form and the place of an exercise among the form's three (`fade`), and
 * whether the lesson may be left after it (`rest`).
 * @typedef {Readonly<{
 *   k: 'try' | 'idea' | 'example' | 'exercise' | 'state' | 'proof' | 'prove',
 *   n: number, form: number, fade: number, rest: boolean }>} Step
 */
/**
 * What the steps are made from.
 * @typedef {Readonly<{
 *   slug: import('./maths-decode.logic.js').TopicSlug,
 *   bare?: unknown,
 *   ideas?: readonly unknown[],
 *   kinds: readonly import('./maths-decode.logic.js').Kind[],
 *   proofs?: readonly Readonly<{ id: import('./proofs-decode.logic.js').ProofId, lines: readonly unknown[] }>[],
 *   prove?: readonly import('./proofs-decode.logic.js').Statement[]
 * }>} Lesson
 */

/** A form's exercises: the last line hidden, the last two, every line. */
const FADES = [0, 1, 2]
/** A pause is offered once this many steps are behind, or when the next group would pass NINE. */
const SEVEN = 7
const NINE = 9

/**
 * The lesson's steps in order. A pause is offered only between two whole things: after an idea, a
 * form with its exercises, a proof or a statement.
 * @param {Lesson} lesson
 * @returns {readonly Step[]}
 */
export function stepsOf({ bare, ideas = [], kinds, proofs = [], prove = [] }) {
  /** @type {(k: Step['k'], n: number, form?: number, fade?: number) => Omit<Step, 'rest'>} */
  const step = (k, n, form = 0, fade = 0) => ({ k, n, form, fade })
  const groups = [
    ...(bare ? [[step('try', 0)]] : []),
    ...ideas.map((_, n) => [step('idea', n)]),
    ...kinds.flatMap((kind, n) =>
      kind.forms.length
        ? kind.forms.map((_, form) => [
            step('example', n, form),
            ...FADES.map(fade => step('exercise', n, form, fade))
          ])
        : [[step('state', n)]]
    ),
    ...proofs.map((_, n) => [step('proof', n)]),
    ...prove.map((_, n) => [step('prove', n)])
  ]
  let since = 0
  return groups.flatMap((group, g) => {
    since += group.length
    const next = groups[g + 1]
    const rest = next !== undefined && (since >= SEVEN || since + next.length > NINE)
    if (rest) since = 0
    return group.map((s, i) => ({ ...s, rest: rest && i === group.length - 1 }))
  })
}

/** The record's keys for a lesson's runs of items. @param {string} path */
export const runKeys = path => ({
  ideas: `${path}#ideas`,
  examples: `${path}#examples`,
  proofs: `${path}#proofs`,
  prove: `${path}#prove`
})

/** @param {import('./maths-decode.logic.js').Kind} kind @param {import('./practice.logic.js').PracticeRecord} record */
const begun = (kind, record) =>
  record.stage?.[kind.id] !== undefined || record.retired?.[kind.id] !== undefined

/** Whether the exercises are begun: a kind met, or their run turned to once it was open. @param {Lesson} lesson @param {import('./practice.logic.js').PracticeRecord} record @param {string} path */
function inExamples(lesson, record, path) {
  if (lesson.kinds.some(k => begun(k, record))) return true
  return shut(lesson, record) ? false : record.pages?.[runKeys(path).examples] !== undefined
}

/** Whether the worked examples wait for the problem to try first. @param {Lesson} lesson @param {import('./practice.logic.js').PracticeRecord} record */
export const shut = (lesson, record) =>
  Boolean(lesson.bare) &&
  !record.gate?.[lesson.slug] &&
  !lesson.kinds.some(k => begun(k, record))

/** The first of a run from `from` on, then from its start, that `open` holds for; -1 for none. @param {number} count @param {number} from @param {(n: number) => boolean} open */
function onFrom(count, from, open) {
  for (let i = 0; i < count; i++) if (open((from + i) % count)) return (from + i) % count
  return -1
}

/** The kind in hand, or -1 once every kind is retired. @param {Lesson} lesson @param {import('./practice.logic.js').PracticeRecord} record @param {string} path */
function kindInHand({ kinds }, record, path) {
  const first = kinds.findIndex(k => begun(k, record))
  const from = record.pages?.[runKeys(path).examples] ?? Math.max(0, first)
  return onFrom(kinds.length, Math.min(from, kinds.length - 1), n => {
    const kind = kinds[n]
    return kind !== undefined && record.retired?.[kind.id] === undefined
  })
}

/** Whether a proof asks for something today: it is not read, or its check is due. @param {import('./proofs-decode.logic.js').ProofsRecord} proofs @param {import('./proofs-decode.logic.js').ProofId} id @param {string} day */
export function proofWaits(proofs, id, day) {
  const rec = proofs.proofs?.[id]
  return !isRead(rec) || (proofLines(rec).at(-1)?.next ?? '') <= day
}

/** The statement in hand while a method still needs one, or -1. @param {Lesson} lesson @param {import('./proofs-decode.logic.js').ProofsRecord} proofs @param {number} from */
function statementInHand({ prove = [] }, proofs, from) {
  if (!methodsLeft(prove, proofs.proved)) return -1
  return onFrom(prove.length, Math.min(from, prove.length - 1), n => {
    const s = prove[n]
    if (!s) return false
    const rec = proofs.proved?.[s.id]
    if (isDone(rec) || isSeen(rec)) return false
    // A statement of a method already proved is optional: it is passed.
    return !prove.some(o => o.method === s.method && isDone(proofs.proved?.[o.id]))
  })
}

/**
 * The step the record stands on, or -1 once the lesson has nothing left to do.
 * @param {Lesson} lesson
 * @param {readonly Step[]} steps
 * @param {{ record: import('./practice.logic.js').PracticeRecord, proofs: import('./proofs-decode.logic.js').ProofsRecord, path: string }} at
 * @returns {number}
 */
export function standsAt(lesson, steps, { record, proofs, path }) {
  const keys = runKeys(path)
  const of = (/** @type {Step['k'][]} */ ks, /** @type {(s: Step) => boolean} */ is) =>
    steps.findIndex(s => ks.includes(s.k) && is(s))
  const ideas = lesson.ideas?.length ?? 0
  const idea = record.pages?.[keys.ideas]
  if (!inExamples(lesson, record, path)) {
    if (idea === undefined && shut(lesson, record)) return of(['try'], () => true)
    if (ideas) return of(['idea'], s => s.n === Math.min(idea ?? 0, ideas - 1))
    if (shut(lesson, record)) return of(['try'], () => true)
  }
  const n = kindInHand(lesson, record, path)
  const kind = lesson.kinds[n]
  if (kind) {
    if (!kind.forms.length) return of(['state'], s => s.n === n)
    const place = placeOf(record, kind.id)
    return of([place.stage === 1 ? 'example' : 'exercise'], s =>
      s.n === n && s.form === place.form && (place.stage === 1 || s.fade === place.stage - 2))
  }
  const proof = (lesson.proofs ?? []).findIndex(p => !isRead(proofs.proofs?.[p.id]))
  if (proof >= 0) return of(['proof'], s => s.n === proof)
  const statement = statementInHand(lesson, proofs, record.pages?.[keys.prove] ?? 0)
  return statement >= 0 ? of(['prove'], s => s.n === statement) : -1
}

/**
 * Whether a step is behind the learner, so it is read again with everything shown.
 * @param {Lesson} lesson
 * @param {Step} step
 * @param {{ record: import('./practice.logic.js').PracticeRecord, proofs: import('./proofs-decode.logic.js').ProofsRecord }} at
 */
export function isBehind(lesson, step, { record, proofs }) {
  const kind = lesson.kinds[step.n]
  switch (step.k) {
    case 'try':
      return record.gate?.[lesson.slug] !== undefined
    case 'example':
    case 'exercise':
    case 'state': {
      if (!kind) return false
      if (record.retired?.[kind.id]) return true
      if (!record.stage?.[kind.id] || step.k === 'state') return false
      const at = placeOf(record, kind.id)
      const stage = step.k === 'example' ? 1 : step.fade + 2
      return step.form < at.form || (step.form === at.form && stage < at.stage)
    }
    case 'proof': {
      const id = lesson.proofs?.[step.n]?.id
      return id !== undefined && isRead(proofs.proofs?.[id])
    }
    case 'prove': {
      const id = lesson.prove?.[step.n]?.id
      const rec = id === undefined ? undefined : proofs.proved?.[id]
      return isDone(rec) || isSeen(rec)
    }
    case 'idea':
      return false
    default:
      return unreachable(step.k)
  }
}

/**
 * The step of one item, for a link to it (?item=<its id>), or -1.
 * @param {Lesson} lesson
 * @param {readonly Step[]} steps
 * @param {string} id
 * @param {import('./practice.logic.js').PracticeRecord} record
 */
export function stepOfItem(lesson, steps, id, record) {
  const kind = lesson.kinds.findIndex(k => k.id === id)
  const held = lesson.kinds[kind]
  if (held) {
    const at = placeOf(record, held.id)
    const own = steps.findIndex(s => s.n === kind && s.form === at.form &&
      (at.stage === 1 ? s.k === 'example' : s.k === 'exercise' && s.fade === at.stage - 2))
    return own >= 0 ? own : steps.findIndex(s => s.n === kind && (s.k === 'state' || s.k === 'example'))
  }
  const proof = (lesson.proofs ?? []).findIndex(p => p.id === id)
  if (proof >= 0) return steps.findIndex(s => s.k === 'proof' && s.n === proof)
  const statement = (lesson.prove ?? []).findIndex(p => p.id === id)
  return statement >= 0 ? steps.findIndex(s => s.k === 'prove' && s.n === statement) : -1
}

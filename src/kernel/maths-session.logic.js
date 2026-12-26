// Hides: what each move on the steps every maths unit shares does to the record, as one pure step: the try-first problem, a kind's worked example and its
// fading, "I already know this", an idea stated, mixed practice, and the item in view of a run of pages. Each unit's
// core/session.logic.js hands these moves here and its core/session.dom.js runs what comes back:
// the record to write, and the effects as data. Pure functions, tested in
// tests/study-session.test.mjs.
import { askAgain, askedAgain, retried, writeLine } from './days.logic.js'
import { unreachable } from './invariant.logic.js'
import { START, kindLines, placeOf } from './practice.logic.js'
import { afterAnswer, freshProblem } from './steps.logic.js'
import { answerTest } from './section-test.logic.js'
import { t } from './text.logic.js'

/**
 * What a move asks of the world beyond the record: a line for the screen reader (`say`), and the
 * verdict the screen that made the move keeps on its page (`show`, empty to clear it).
 * @typedef {Readonly<{ t: 'say', text: string } | { t: 'show', text: string }>} Effect
 */

/**
 * Where a marked question that lost marks is checked: the returned script with the tutor's notes,
 * the module's own feedback, or the published official solution; null for a problem of the course.
 * @typedef {'script' | 'feedback' | 'official' | null} Lost
 */

/** A problem of mixed practice, as a move names it. @typedef {Readonly<{ id: import('./maths-decode.logic.js').ProblemId, kind: import('./maths-decode.logic.js').KindId }>} Picked */

/**
 * A learner's move on a shared maths step. A worked example's moves carry the kind's facts
 * (`kind`) and whether the unit keeps a wrong answer's solution shown in the record (`inRecord`).
 * A section test's answer carries the test's items left as shown, and on a miss a never-tried
 * problem of the same kind to ask after the others (`retry`).
 * @typedef {Readonly<
 *   | { t: 'example-line', kind: import('./steps.logic.js').KindFacts, day: string }
 *   | { t: 'example-done', kind: import('./steps.logic.js').KindFacts, inRecord: boolean, day: string }
 *   | { t: 'known-start', kind: import('./steps.logic.js').KindFacts, inRecord: boolean, day: string }
 *   | { t: 'stage-answer', kind: import('./steps.logic.js').KindFacts, inRecord: boolean, right: boolean, day: string, topic?: import('./maths-decode.logic.js').TopicSlug }
 *   | { t: 'stage-wrong', kind: import('./maths-decode.logic.js').KindId, day: string }
 *   | { t: 'stage-open', kind: import('./maths-decode.logic.js').KindId, day: string }
 *   | { t: 'idea-wrong', kind: import('./maths-decode.logic.js').KindId, day: string }
 *   | { t: 'idea-right', kind: import('./maths-decode.logic.js').KindId, day: string }
 *   | { t: 'tried', topic: import('./maths-decode.logic.js').TopicSlug, right: boolean, day: string }
 *   | { t: 'turn', key: string, at: number }
 *   | { t: 'mix-answer', problem: Picked, lost: Lost, right: boolean, day: string }
 *   | { t: 'mix-change', problem: Picked, lost: Lost, day: string }
 *   | { t: 'mix-show', id: import('./maths-decode.logic.js').ProblemId, phase: import('./practice.logic.js').MixPhase, day: string, test?: boolean }
 *   | { t: 'test-answer', problem: Picked, right: boolean, day: string, section: number, left: readonly string[], retry?: import('./maths-decode.logic.js').ProblemId }
 *   | { t: 'mix-next' }
 *   | { t: 'short', kinds: readonly import('./maths-decode.logic.js').KindId[] }
 *   | { t: 'draft', id: string, text: string }
 * >} MathsEvent
 */

/**
 * The record and the effects a move leaves.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @typedef {Readonly<{ record: R, effects: readonly Effect[] }>} Moved
 */

/** @param {string} text @returns {Effect} */
const say = text => ({ t: 'say', text })
/** @param {string} text @returns {Effect} */
const show = text => ({ t: 'show', text })

/**
 * The record with a kind's place changed by `patch`, met on `day`; `used` adds a problem to those used.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {import('./maths-decode.logic.js').KindId} kind
 * @param {Partial<import('./practice.logic.js').StagePlace>} patch
 * @param {string} day
 * @param {import('./maths-decode.logic.js').ProblemId} [used]
 * @returns {R}
 */
function placed(record, kind, patch, day, used) {
  // What was shown on the line or problem in hand closes with any move but the one that opens it.
  const { open: _, ...at } = placeOf(record, kind)
  return {
    ...record,
    used: used && !record.used?.includes(used) ? [...(record.used ?? []), used] : record.used,
    stage: { ...record.stage, [kind]: { ...at, ...patch, day } }
  }
}

/**
 * The record with a fresh problem at a stage, with `extra` kept in the kind's place.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Readonly<{ kind: import('./steps.logic.js').KindFacts, inRecord: boolean, day: string }>} move
 * @param {Partial<import('./practice.logic.js').StagePlace>} extra
 * @returns {R}
 */
function fresh(record, { kind, inRecord, day }, extra) {
  const f = freshProblem(kind, placeOf(record, kind.id), record)
  return placed(
    record,
    kind.id,
    { problem: f.id, next: f.next, ...(inRecord ? { shown: false } : {}), ...extra },
    day,
    f.used
  )
}

/**
 * The words that follow a right answer at stages 2 to 4, by what comes next.
 * @param {ReturnType<typeof afterAnswer>} then
 */
const nextWords = then =>
  then.t === 'form'
    ? t('The next form of this kind opens with its worked example.')
    : then.t === 'stage' && then.stage === 3
      ? t('The next problem hides the last two lines.')
      : then.t === 'stage' && then.streak
        ? t(
            "Solve one more fresh problem alone, so that this kind's problems come in mixed practice."
          )
        : t('The next problem hides every line. Solve it alone.')

/**
 * The record with a kind at a form's problem alone in "I already know this", fresh from the form's
 * fading problems on (`next`), then its never-tried bank problems.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Readonly<{ kind: import('./steps.logic.js').KindFacts, inRecord: boolean, day: string }>} move
 * @param {Readonly<{ form: number, next: number, streak: number }>} at
 * @returns {R}
 */
function alone(record, { kind, inRecord, day }, { form, next, streak }) {
  const f = freshProblem(kind, { form, next }, record)
  const place = {
    form,
    stage: /** @type {const} */ (4),
    next: f.next,
    line: 0,
    problem: f.id,
    streak,
    alone: true
  }
  return {
    ...record,
    used: f.used && !record.used?.includes(f.used) ? [...(record.used ?? []), f.used] : record.used,
    stage: { ...record.stage, [kind.id]: { ...place, ...(inRecord ? { shown: false } : {}), day } }
  }
}

/**
 * An answer in "I already know this". Right: the next form's
 * problem alone, a Yes/No kind's second, or the kind retired as step 1 retires it, marked `known`.
 * Wrong, its solution read: step 1 starts at that form's worked example, and the answer counts as
 * the topic's try-first problem.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'stage-answer' }>} move
 * @param {import('./practice.logic.js').StagePlace} st
 * @returns {Moved<R>}
 */
function aloneAnswered(record, move, st) {
  const { kind, right, day, inRecord, topic } = move
  if (!right) {
    const place = {
      form: st.form,
      stage: /** @type {const} */ (1),
      next: st.next,
      line: 0,
      problem: null
    }
    return {
      record: {
        ...record,
        stage: {
          ...record.stage,
          [kind.id]: { ...place, ...(inRecord ? { shown: false } : {}), day }
        },
        gate:
          topic && !record.gate?.[topic] ? { ...record.gate, [topic]: { tried: day } } : record.gate
      },
      effects: [say(t('The worked example is open.')), show('')]
    }
  }
  if (st.form + 1 < kind.fades.length) {
    const said = t("Solve the next form's problem alone.")
    return {
      record: alone(record, move, { form: st.form + 1, next: 0, streak: 0 }),
      effects: [say(`${t('Right.')} ${said}`), show(said)]
    }
  }
  if (kind.twice && !st.streak) {
    const said = t('Solve one more fresh problem alone.')
    return {
      record: alone(record, move, { form: st.form, next: st.next, streak: 1 }),
      effects: [say(`${t('Right.')} ${said}`), show(said)]
    }
  }
  return {
    record: {
      ...record,
      stage: { ...record.stage, [kind.id]: { day, known: true } },
      retired: { ...record.retired, [kind.id]: day }
    },
    effects: [
      say(
        t("Right. You skip this kind's worked example. Its problems now come in mixed practice.")
      ),
      show('')
    ]
  }
}

/**
 * What follows an answer at stages 2 to 4: the kind retired, its next form, or a fresh problem.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'stage-answer' }>} move
 * @returns {Moved<R>}
 */
function answered(record, move) {
  const { kind, right, day, inRecord } = move
  const st = placeOf(record, kind.id)
  if (st.alone) return aloneAnswered(record, move, st)
  const then = afterAnswer(st, right, kind.fades.length, kind.twice)
  if (then.t === 'retire')
    return {
      // The place keeps only its day: a kind retired today counts as a part of its topic taken today.
      record: {
        ...record,
        stage: { ...record.stage, [kind.id]: { day } },
        retired: { ...record.retired, [kind.id]: day }
      },
      effects: [
        say(
          t(
            'Right. This kind has no more worked examples. Its problems now come in mixed practice.'
          )
        ),
        show('')
      ]
    }
  const said = right ? nextWords(then) : ''
  const effects = right ? [say(`${t('Right.')} ${said}`), show(said)] : [show('')]
  if (then.t === 'form')
    return {
      record: placed(
        record,
        kind.id,
        { ...START, form: then.form, problem: null, ...(inRecord ? { shown: false } : {}) },
        day
      ),
      effects
    }
  return { record: fresh(record, move, { stage: then.stage, streak: then.streak }), effects }
}

/**
 * What a marked question that lost marks is checked against, in words.
 * @param {'script' | 'feedback' | 'official'} lost
 */
export const sourceOf = lost =>
  lost === 'official'
    ? 'the official solution'
    : lost === 'feedback'
      ? "the module's feedback on it"
      : "the returned script and your tutor's notes on it"

/**
 * What to read after a wrong answer: the solution, or for a lost question what it is checked against.
 * @param {Lost} lost
 */
export const readAgain = lost =>
  lost === 'official'
    ? t('Read the official solution again.')
    : lost === 'feedback'
      ? t("Read the module's feedback on it again.")
      : lost
        ? t("Read the returned script and your tutor's notes on it again.")
        : t('Read the solution.')

/**
 * The lines without today's, when the last is today's: a mark about to be written again.
 * @param {readonly import('./days.logic.js').Line[] | undefined} lines
 * @param {string} day
 */
const untilToday = (lines, day) => (lines?.at(-1)?.date === day ? lines.slice(0, -1) : lines)

/**
 * The record after a problem of mixed practice is marked on `day`. A lost question keeps lines of
 * its own. Any other problem returns through its kind: the kind gets the day's line, and the
 * problem gets one when it was answered wrong or was tried before, so it is no longer the one
 * last answered wrong; a never-tried problem answered right goes into `used` and gets none. A
 * second answer the same day writes nothing; `again` is a mark changed, written over today's.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Picked} problem
 * @param {boolean} lost
 * @param {boolean} right
 * @param {string} day
 * @param {boolean} again
 * @returns {R}
 */
function marked(record, problem, lost, right, day, again) {
  const kept = [record.list?.[problem.id], lost ? undefined : record.list?.[problem.kind]]
  if (!again && kept.some(lines => lines?.at(-1)?.date === day)) return record
  const list = { ...record.list }
  const own = again ? untilToday(record.list?.[problem.id], day) : record.list?.[problem.id]
  let { used } = record
  if (!lost && right && !own?.length && !used?.includes(problem.id)) {
    used = [...(used ?? []), problem.id]
    if (own?.length) list[problem.id] = own
    else delete list[problem.id]
  } else {
    list[problem.id] = writeLine(own, right, day)
    // A mark changed to wrong takes the problem out of `used` where the right mark put it.
    if (again && !right && !own?.length) used = used?.filter(id => id !== problem.id)
  }
  if (!lost) {
    const lines = kindLines(record, problem.kind)
    const written = writeLine(again ? untilToday(lines, day) : lines, right, day)
    list[problem.kind] = record.retired?.[problem.kind] ? written.slice(1) : written
  }
  return { ...record, list, used }
}

/**
 * A dated list without one key's lines.
 * @param {import('./practice.logic.js').PracticeRecord['list']} list
 * @param {import('./maths-decode.logic.js').KindId} key
 */
function withoutKey(list, key) {
  const { [key]: _, ...rest } = list ?? {}
  return rest
}

/**
 * The record after a kind's return was marked: a kind "I already know this" retired whose first
 * return is wrong opens its first run again, with no line kept, so its next retirement starts its
 * dated list afresh. Any other kind is left as it is.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Picked} problem
 * @param {boolean} lost
 * @param {string} day
 * @returns {R}
 */
function reopened(record, problem, lost, day) {
  const kind = problem.kind
  const met = record.stage?.[kind]
  const first = record.list?.[kind]
  if (lost || !met || !('known' in met) || first?.length !== 1 || first[0]?.right !== false)
    return record
  const { [kind]: _r, ...retired } = record.retired ?? {}
  return { ...record, retired, list: withoutKey(record.list, kind), stage: { ...record.stage, [kind]: { ...START, day } } }
}

/**
 * The key a problem's return keeps its lines under: a lost question's own, else its kind's.
 * @param {Picked} problem
 * @param {Lost} lost
 */
const keyOf = (problem, lost) => (lost === null ? problem.kind : problem.id)

/**
 * An answer in mixed practice: its dated lines, the kind answered last, and the problem held in
 * hand. A due problem answered wrong is asked again later the same session, and the answer to a
 * problem asked again is a retry: it writes no line, and a right one ends the asking for today
 *.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'mix-answer' }>} move
 * @returns {Moved<R>}
 */
function mixAnswered(record, { problem, lost, right, day }) {
  const key = keyOf(problem, lost)
  const retry = askedAgain(record.again, key, day)
  const kept = retry ? record : marked(record, problem, lost !== null, right, day, false)
  const after = retry ? record : reopened(kept, problem, lost !== null, day)
  const asked = retry || kept !== record ? askAgain(record.again, key, !right, day) : record.again
  const again = retry && asked ? retried(asked, right) : asked
  return {
    record: {
      ...after,
      ...(again ? { again } : {}),
      lastKind: { day, kind: problem.kind },
      mix: { day, id: problem.id, phase: right ? 'right' : 'wrong', ...(retry ? { again: /** @type {const} */ (true) } : {}) }
    },
    effects: [
      say(right ? t('Right.') : wrongWords(t('Wrong.'), lost, opensAgain(record, after, problem)))
    ]
  }
}

/**
 * An answer to an item of a section test. Right, it writes
 * no line: the problem only stops being never-tried. Wrong, the problem and its kind get the
 * day's line, wrong, so the kind is due the next day, and a fresh problem of the kind comes after
 * the others. The problem stays in hand with its mark until Next.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'test-answer' }>} move
 * @returns {Moved<R>}
 */
function testAnswered(record, { problem, right, day, section, left, retry }) {
  const kept = !right
    ? marked(record, problem, false, false, day, false)
    : record.used?.includes(problem.id)
      ? record
      : { ...record, used: [...(record.used ?? []), problem.id] }
  return {
    record: {
      ...kept,
      tests: { ...record.tests, [section]: answerTest(left, problem.id, right, retry, day) },
      lastKind: { day, kind: problem.kind },
      mix: { day, id: problem.id, phase: right ? 'right' : 'wrong', test: true }
    },
    effects: [say(right ? t('Right.') : t('Wrong. Read the solution.'))]
  }
}

/**
 * The words a reopened kind adds to its wrong verdict.
 * @param {import('./practice.logic.js').PracticeRecord} before
 * @param {import('./practice.logic.js').PracticeRecord} after
 * @param {Picked} problem
 */
const opensAgain = (before, after, problem) =>
  before.retired?.[problem.kind] && !after.retired?.[problem.kind]
    ? t("This kind's worked example is open again.")
    : ''

/**
 * A wrong verdict in whole sentences: the verdict, what to read again, and a kind opened again.
 * @param {string} verdict
 * @param {Lost} lost
 * @param {string} opens
 */
const wrongWords = (verdict, lost, opens) =>
  [verdict, readAgain(lost), opens].filter(Boolean).join(' ')

/**
 * The mark just given, pressed by mistake, changed before the next problem: today's lines are
 * written again, or written when none was kept, and the screen shows the other verdict.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'mix-change' }>} move
 * @returns {Moved<R>}
 */
function mixChanged(record, { problem, lost, day }) {
  const mix = record.mix?.day === day && record.mix.id === problem.id ? record.mix : null
  const right = mix?.phase !== 'right'
  // Wrong, the problem is asked again later today; right, it is not.
  const again = askAgain(record.again, keyOf(problem, lost), !right, day)
  // A retry's mark changed changes only that.
  if (mix?.again) {
    return {
      // the retry's count stays; only its right count follows the changed mark
      record: { ...record, again: { ...again, right: Math.max(0, (again.right ?? 0) + (right ? 1 : -1)) }, mix: { ...mix, phase: right ? 'right' : 'wrong' } },
      effects: [say(right ? t('The mark is now right.') : wrongWords(t('The mark is now wrong.'), lost, ''))]
    }
  }
  // A kind its wrong first return opened again stays open, the mark changed or not: its first
  // run is owed, and it keeps no kind's line until it retires again.
  const open = lost === null && record.stage?.[problem.kind] && !record.retired?.[problem.kind]
  const changed = marked(record, problem, lost !== null, right, day, true)
  const after = open
    ? { ...changed, list: withoutKey(changed.list, problem.kind) }
    : reopened(changed, problem, lost !== null, day)
  return {
    record: { ...after, again, mix: { day, id: problem.id, phase: right ? 'right' : 'wrong' } },
    effects: [
      say(
        right
          ? t('The mark is now right.')
          : wrongWords(t('The mark is now wrong.'), lost, opensAgain(record, after, problem))
      )
    ]
  }
}

/**
 * The moves of a worked example: a line read, the example done, a stage's answer, and "I already
 * know this" begun.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'example-line' | 'example-done' | 'stage-answer' | 'stage-wrong' | 'stage-open' | 'known-start' }>} move
 * @returns {Moved<R>}
 */
function workedStep(record, move) {
  switch (move.t) {
    case 'example-line': {
      const line = placeOf(record, move.kind.id).line + 1
      return { record: placed(record, move.kind.id, { line }, move.day), effects: [] }
    }
    case 'example-done':
      return { record: fresh(record, move, { stage: 2, line: 0 }), effects: [show('')] }
    case 'stage-answer':
      return answered(record, move)
    case 'stage-wrong':
      // Kept in the record, a wrong answer cannot be taken back by a reload.
      return {
        record: placed(record, move.kind, { shown: true }, move.day),
        effects: [say(t('Wrong. Read the solution.'))]
      }
    case 'stage-open':
      return { record: placed(record, move.kind, { open: true }, move.day), effects: [] }
    case 'known-start':
      return { record: alone(record, move, { form: 0, next: 0, streak: 0 }), effects: [show('')] }
    default:
      return unreachable(move)
  }
}

/**
 * The typed answers with one set to `text`, or dropped when it is empty; none left, no field.
 * @param {import('./practice.logic.js').PracticeRecord['draft']} draft
 * @param {string} id
 * @param {string} text
 */
function drafted(draft, id, text) {
  const { [id]: _, ...rest } = draft ?? {}
  const left = text ? { ...rest, [id]: text } : rest
  return Object.keys(left).length ? left : undefined
}

/** What an idea marked wrong asks next. */
export const TRY_AGAIN = t('Read the idea again, then state it with another example of your own.')

/**
 * An idea marked wrong, also a right mark changed to wrong: the kind it retired comes back.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {Extract<MathsEvent, { t: 'idea-wrong' }>} move
 * @returns {Moved<R>}
 */
function ideaWrong(record, move) {
  const { [move.kind]: _, ...retired } = record.retired ?? {}
  return {
    record: { ...record, retired, stage: { ...record.stage, [move.kind]: { day: move.day } } },
    effects: [say(TRY_AGAIN)]
  }
}

/**
 * One move on a shared maths step: the record it leaves and its effects.
 * @template {import('./practice.logic.js').PracticeRecord} R
 * @param {R} record
 * @param {MathsEvent} move
 * @returns {Moved<R>}
 */
export function mathsStep(record, move) {
  switch (move.t) {
    case 'example-line':
    case 'example-done':
    case 'stage-answer':
    case 'stage-wrong':
    case 'stage-open':
    case 'known-start':
      return workedStep(record, move)
    case 'idea-wrong':
      return ideaWrong(record, move)
    case 'idea-right':
      return {
        record: {
          ...record,
          retired: { ...record.retired, [move.kind]: move.day },
          stage: { ...record.stage, [move.kind]: { day: move.day } },
          draft: drafted(record.draft, move.kind, '')
        },
        effects: [say(t('Right. Problems on this idea now come in mixed practice.'))]
      }
    case 'tried':
      return {
        record: { ...record, gate: { ...record.gate, [move.topic]: { tried: move.day } } },
        effects: [
          say(
            move.right
              ? t('Right. The worked example is open.')
              : t('Wrong. Read the solution. The worked example is open.')
          )
        ]
      }
    case 'turn':
      return { record: { ...record, pages: { ...record.pages, [move.key]: move.at } }, effects: [] }
    case 'mix-answer':
      return mixAnswered(record, move)
    case 'mix-change':
      return mixChanged(record, move)
    case 'mix-show':
      return {
        record: { ...record, mix: { day: move.day, id: move.id, phase: move.phase, ...(move.test ? { test: /** @type {const} */ (true) } : {}) } },
        effects: []
      }
    case 'test-answer':
      return testAnswered(record, move)
    case 'mix-next':
      return { record: { ...record, mix: null }, effects: [] }
    case 'short':
      return { record: { ...record, short: move.kinds }, effects: [] }
    case 'draft':
      return (record.draft?.[move.id] ?? '') === move.text
        ? { record, effects: [] }
        : { record: { ...record, draft: drafted(record.draft, move.id, move.text) }, effects: [] }
    default:
      return unreachable(move)
  }
}

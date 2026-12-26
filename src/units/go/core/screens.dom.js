// Hides: the pieces every Go screen shares and the one way a screen reads the Go record (it
// writes it only by sending an event, session.dom.js): a problem as it is asked, its solution, a field with its label, the line saying why an
// answer was refused or what is being waited on, the buttons that answer, and the engine's pass in
// words. Each keeps no state of its own, so each is a function, and its nodes sit among their
// siblings.
import { GO_PART } from './entry.logic.js'
import { persistedStore } from '../../../record/store.js'
import { dayName, returns } from '../../../kernel/days.logic.js'
import { kindKey, ownOf, readMove } from './decode.logic.js'
import { pointLack } from './next.logic.js'
import { courseOf } from './own.logic.js'
import { REASONS } from './reasons.logic.js'
import { recordOf } from './record.logic.js'
import { passAt } from './review.logic.js'
import { SITE } from './server.dom.js'
import { unit } from './unit.logic.js'
import { linkTo } from '../../../parts/links.dom.js'
import { outcome } from '../../../parts/outcome.dom.js'
import { TRY_FIRST, actions, actionsAs, choice } from '../../../parts/study.dom.js'
import { h, fill } from '../../../parts/view.dom.js'
import { t, tn } from '../../../kernel/text.logic.js'
import { board } from './board.dom.js'

/** A side as the screens name it, by its letter or its colour. @type {Readonly<Record<string, string>>} */
export const SIDE = { B: t('Black'), W: t('White'), black: t('Black'), white: t('White') }
const CLAUSE = Object.fromEntries(REASONS)
/** A result word as the screens show it; the record and the answer keep the English word. @type {Readonly<Record<string, string>>} */
const RESULT_SHOWN = { lives: t('lives'), dies: t('dies'), ko: t('ko'), seki: t('seki') }

/**
 * Points joined by "or": "D4 or E5".
 * @param {readonly string[]} points
 */
const orList = points => points.reduce((a, b) => t('{a} or {b}', { a, b }))
export const HOME = `/${unit.slug}`
export const POINT_WHY = t('Type the move as a letter and a number, such as D4. There is no column I.')
export const READING_SERVER = t('Eruko is reading the server.')

/** The Go record's store: one copy in memory for every screen. */
export const goStore = () => persistedStore(GO_PART.key)

/**
 * The record as the unit's functions read it (decode.logic.js), with the course it runs on.
 * @returns {{ record: import('./decode.logic.js').GoRecord, course: import('./own.logic.js').Course }}
 */
export function goView() {
  const raw = goStore().get()
  const course = courseOf(ownOf(raw))
  const record = recordOf(raw, course)
  return { course, record }
}

/**
 * The task: the side, then the group by its stone on the highest row, the leftmost of those, never the aim.
 * @param {import('./decode.logic.js').Problem} p
 */
const taskOf = p =>
  p.group.colour === 'black'
    ? t('{side} plays first. What happens to the black group that includes {at}?', { side: SIDE[p.toMove] ?? '', at: p.group.at })
    : t('{side} plays first. What happens to the white group that includes {at}?', { side: SIDE[p.toMove] ?? '', at: p.group.at })

/** The id of the question an answer field is asked by: its fields' description (`field`). */
export const QUESTION = 'go-q'

/**
 * A problem's task and its ko field.
 * @param {import('./decode.logic.js').Problem} problem
 */
export const task = problem =>
  h(
    'div',
    { id: QUESTION },
    h('p', { class: 'lrn-ask' }, taskOf(problem)),
    h('p', { class: 'lrn-ss-note' }, problem.ko)
  )

/**
 * A problem as it is asked: the task, then the diagram, which may take a click (`pick`:
 * board.dom.js's `onPoint` and `chosen`). Once it is answered the task stands alone (`task`): the
 * solution's first board begins at the same position.
 * @param {import('./decode.logic.js').Problem} problem
 * @param {{ onPoint?: (at: string) => void, chosen?: readonly string[] }} [pick]
 */
export const asked = (problem, pick = {}) => [
  task(problem),
  board({ diagram: problem, plays: t('{side} plays first.', { side: SIDE[problem.toMove] ?? '' }), ...pick })
]

/**
 * A field taking focus keeps the question above it in view: its scroll margin reaches up to the
 * question's top, measured now, and the field and the question are brought into view together, or
 * as much of what stands between them as a small screen holds.
 * @param {FocusEvent} e
 */
const withQuestion = e => {
  const q = document.getElementById(QUESTION)
  if (!q || !(e.target instanceof HTMLElement)) return
  const above = e.target.getBoundingClientRect().top - q.getBoundingClientRect().top
  e.target.style.scrollMarginTop = `${Math.min(above, innerHeight * 0.6)}px`
  e.target.scrollIntoView({ block: 'nearest' })
}

/**
 * The points a typed answer names, each on the diagram: what the board rings.
 * @param {string} text
 * @param {import('./diagram.logic.js').StoredDiagram} diagram
 */
export const named = (text, diagram) =>
  text
    .toUpperCase()
    .split(/[\s,;.]+/)
    .filter(w => readMove(w) && !pointLack({ ...diagram, black: [], white: [] }, w))

/**
 * A point clicked, added to a typed list of points or taken out of it.
 * @param {string} text
 * @param {string} at
 */
export const toggled = (text, at) => {
  const words = text
    .toUpperCase()
    .split(/[\s,;.]+/)
    .filter(w => w && w !== 'NONE')
  return (words.includes(at) ? words.filter(w => w !== at) : [...words, at]).join(' ')
}

/**
 * One move of a line with its reason: "2. White C1. Takes the last space."; a pass: "3. White passes. Every move would do worse."
 * @param {import('./decode.logic.js').SolutionMove} m
 * @param {number} n
 */
export const moveLine = (m, n) => {
  const gaps = { n, side: SIDE[m.side] ?? '', at: m.at ?? '', reason: CLAUSE[m.reason] ?? '' }
  return m.at ? t('{n}. {side} {at}. {reason}.', gaps) : t('{n}. {side} passes. {reason}.', gaps)
}

// The four results and the ko field, each explained once, where it first appears: under the
// first worked example the learner reads, whichever kind it is.
export const RESULTS = [
  t('Lives: with best play, the other side cannot capture the group.'),
  t('Dies: with best play, the other side captures the group.'),
  t('Ko: best play ends in a ko that the stated ko threats do not settle.'),
  t("Seki: neither side can capture the other side's group, and both groups stay on the board."),
  t('Ko threat: a move elsewhere that the other side must answer, or lose more than the ko is worth.'),
  t('A side uses each of its threats once. The side with a threat left when the other has none wins the ko.')
]

/**
 * A variation of a line: where it parts from the line, its first move and reason, then its moves.
 * @param {import('./decode.logic.js').SolutionVariation} v
 */
function variation(v) {
  const [first, ...rest] = v.moves
  if (!first) return null
  return h(
    'p',
    { key: `${v.at}${first.at}` },
    first.at
      ? t('Variation: at move {n}, {side} {at}. {reason}.', { n: v.at, side: SIDE[first.side] ?? '', at: first.at, reason: CLAUSE[first.reason] ?? '' })
      : t('Variation: at move {n}, {side} passes. {reason}.', { n: v.at, side: SIDE[first.side] ?? '', reason: CLAUSE[first.reason] ?? '' }),
    ' ',
    rest.map((m, i) => moveLine(m, v.at + 1 + i)).join(' ')
  )
}

/**
 * One best first move's line of best play as pages, one move to a numbered line with its
 * reason, and its variations.
 * @param {import('./decode.logic.js').Problem} problem
 * @param {import('./decode.logic.js').SolutionLine} line
 */
const lineOf = (problem, line) =>
  h(
    'div',
    { key: line.first, class: 'go-line-of' },
    h('go-line-pages', {
      key: `${problem.id} ${line.first}`,
      '.position': problem,
      '.moves': line.moves,
      '.lines': line.moves.map((m, i) => moveLine(m, i + 1))
    }),
    line.variations.map(variation)
  )

/**
 * The solution, in its fixed order: every best first move with its line, then the first moves,
 * the result, the ko counts at which the result changes, and the kind's name last.
 * @param {import('./decode.logic.js').Problem} problem
 * @param {import('./own.logic.js').Course} course
 */
export function solution(problem, course, first = true) {
  const kind = course.kinds.find(k => k.id === problem.kind)
  const { lines, changes } = problem.solution
  return [
    lines.map(line => lineOf(problem, line)),
    h(
      'p',
      { key: 'first' },
      first && [firstMoves(problem), ' '],
      changes.map(c => `${threatsLine(c)} `).join(''),
      // every problem the bank or the learner's games hold is of a kind of the course
      t('Kind: {kind}.', { kind: kind?.name ?? '' })
    )
  ]
}

/** A problem's answer as it is typed: "Q1 or Q3, dies". @param {Pick<import('./decode.logic.js').Problem, 'answers' | 'result'>} problem */
export const answerOf = problem => `${orList(problem.answers)}, ${RESULT_SHOWN[problem.result] ?? problem.result}`

/**
 * A problem's answer in one sentence: its best first moves and its result.
 * @param {Pick<import('./decode.logic.js').Problem, 'answers' | 'result'>} problem
 */
export const firstMoves = problem =>
  tn('First move: {moves}. Result: {result}.', 'First moves: {moves}. Result: {result}.', {
    n: problem.answers.length,
    moves: orList(problem.answers),
    result: RESULT_SHOWN[problem.result] ?? problem.result
  })

/**
 * The result at one count of ko threats, a sentence for each side that has none.
 * @param {{ black: number, white: number, result: string }} c
 */
function threatsLine(c) {
  const gaps = { black: c.black, white: c.white, result: RESULT_SHOWN[c.result] ?? c.result }
  if (!c.black && !c.white) return t('With ko threats elsewhere Black none, White none: {result}.', gaps)
  if (!c.black) return t('With ko threats elsewhere Black none, White {white}: {result}.', gaps)
  if (!c.white) return t('With ko threats elsewhere Black {black}, White none: {result}.', gaps)
  return t('With ko threats elsewhere Black {black}, White {white}: {result}.', gaps)
}

/**
 * A field with its label above it. `asked` names a field the question above it describes
 * (`QUESTION`); `autocomplete` names the input's purpose.
 * @param {{ id: string, label: string, value: string, onChange: (v: string) => void, why: string, whyId?: string, capitals?: boolean, asked?: boolean, autocomplete?: string }} p
 */
export const field = ({ id, label, value, onChange, why, whyId = 'go-why', capitals = false, asked = false, autocomplete = 'off' }) =>
  h(
    'div',
    null,
    h('label', { class: 'label', for: id }, label),
    h('input', {
      id,
      class: 'field',
      '.value': value,
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLInputElement) onChange(e.target.value)
      },
      onfocus: asked ? withQuestion : undefined,
      autocomplete,
      autocapitalize: capitals ? 'characters' : 'none',
      spellcheck: 'false',
      'aria-describedby': [asked && QUESTION, why && whyId].filter(Boolean).join(' ') || undefined
    })
  )

/**
 * Why an answer was refused, said at once; nothing when there is no reason.
 * @param {import('../../../parts/view.dom.js').Child} children
 * @param {string} [id]
 */
export const why = (children, id = 'go-why') =>
  children ? h('p', { class: 'why', id, role: 'alert' }, children) : null

/**
 * What is being waited on, in words, for as long as the wait lasts.
 * @param {import('../../../parts/view.dom.js').Child} children
 */
export const busy = children =>
  children ? h('p', { class: 'lrn-ss-note', role: 'status' }, children) : null

/** The server's name, a link to it. */
// Kept: a name
export const ogs = () => h('a', { href: SITE, target: '_blank', rel: 'noreferrer' }, 'OGS')

/**
 * What is expected of the first item, said once: before any answer is on the record.
 * @param {import('./decode.logic.js').GoRecord} record
 */
export const tryFirst = record =>
  Object.keys(record.recall).length
    ? null
    : h('p', { class: 'q-first' }, TRY_FIRST)

/**
 * The one way on: Next.
 * @param {() => void} onPress
 */
export const next = onPress => actionsAs('next', choice({ primary: true, label: t('Next'), onPress }))

/**
 * What stands after a problem or a rules item: the learner's own, the verdict, the answer, its return.
 * @param {import('./decode.logic.js').Judged} item
 * @param {string} answer
 * @param {string} day
 * @param {string} [reason] why it is wrong, in one sentence
 */
export const judged = (item, answer, day, reason = '') =>
  outcome({
    right: item.right || (item.given ? false : null),
    wrote: item.given,
    answer: item.right ? item.given : answer,
    reason: item.given && !item.right ? reason : '',
    when: returns(goView().record, [String(item.id), ...(item.kind ? [kindKey(item.kind)] : [])], day)
  })

/** Why Check is locked while a field is empty. */
const FILL = t('Fill in every field.')

/**
 * Check, locked until every field is filled.
 * @param {boolean} filled
 */
export const check = filled => choice({ primary: true, type: 'submit', disabled: !filled, why: FILL, label: t('Check') })

/**
 * The two ways to answer a problem or a rules item.
 * @param {() => void} onNone
 * @param {boolean} filled
 */
export const answering = (onNone, filled) =>
  actions(choice({ label: t('I do not know'), onPress: onNone }), check(filled))

/**
 * The course's problems by id, with the ones built from the learner's own games.
 * @param {Readonly<Record<string, import('./decode.logic.js').Problem>>} problems
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {Readonly<Record<string, import('./decode.logic.js').Problem>>}
 */
export const bankOf = (problems, record) => ({
  ...problems,
  ...Object.fromEntries(record.own.problems.map(p => [p.id, p]))
})

/** The one line a study screen says while the engine does not answer, with the way to the Start page. */
const engineWaits = () =>
  fill(t('Game review is waiting for the engine. Start it from the {start}.'), {
    start: h('a', { href: linkTo(`${HOME}/start`) }, t('Start page'))
  })

/**
 * Where the engine stands, in one plain line, while a game waits on it.
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {boolean} stalled
 */
export function passLine(record, stalled) {
  const now = record.engine ? passAt(record) : undefined
  if (!now) return null
  return h(
    'p',
    { class: 'lrn-ss-note', key: 'pass' },
    stalled
      ? engineWaits()
      : t('The engine is reading your game of {day}. The review opens when the engine is done.', { day: dayName(now.game.date) })
  )
}

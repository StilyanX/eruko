// Hides: the Go unit's one next action: a pure function of the record, the course and the day, which
// returns the first case that applies. 1 what is due, oldest date first, then an open section
// test's items; 2 the next position of
// a game to review; 3 the game; 4 mixed practice; 5 new material: a kind begun ahead, then a
// rules item while a rules part is open, else the open kind's first run; 6 nothing left. A kind
// opens once the first three rules parts and the kinds it uses are done. Gate 1 judges an answer,
// gate 3 retires a kind, and the start gate opens rated games. A retired kind is the dated item,
// as in Mathematics, and gives one problem when due (A kind's return); a rules item gives one of
// its cases. A due item answered wrong is asked again after the other due items until a retry
// of it is right, and a retry writes no line.
// Tested in tests/go-next.test.mjs.
import { assert, unreachable } from '../../../kernel/invariant.logic.js'
import { addDays, askAgain, askedAgain, nextOf, writeLine } from '../../../kernel/days.logic.js'
import { draw, kindLines, questionPlace, testPlace } from '../../../kernel/practice.logic.js'
import { kindId as mathsKind, problemId } from '../../../kernel/maths-decode.logic.js'
import { isRulesItem, itemId, kindKey, problemId as goProblem } from './decode.logic.js'
import { answerTest, openTest, testLeft } from '../../../kernel/section-test.logic.js'
import { oldestFirst } from './game.logic.js'
import { kindLine, withKind, withPart } from './record.logic.js'
import { sectionsOf, untried } from './own.logic.js'
import { viewOf } from './diagram.logic.js'
import { parseCoord } from './rules.logic.js'
import { t } from '../../../kernel/text.logic.js'

/** The words an answer may be, by their stored English, in the chosen language. */
const WORDS = {
  lives: t('lives'),
  dies: t('dies'),
  ko: t('ko'),
  seki: t('seki'),
  yes: t('yes'),
  no: t('no'),
  none: t('none')
}

/**
 * A typed answer word as it is stored: the chosen language's word for it read as the English; any other text as typed.
 * @param {string} typed
 */
export const typedWord = typed => {
  const word = typed.trim().toLowerCase()
  return Object.entries(WORDS).find(([, own]) => own.toLowerCase() === word)?.[0] ?? typed.trim()
}

/** The four results, the only words an answer's second part may be. @type {readonly import('./solve.logic.js').Fate[]} */
export const RESULT_WORDS = ['lives', 'dies', 'ko', 'seki']

/**
 * Gate 1 for a problem: the first move one of the best first moves, and the result right.
 * @param {Pick<import('./decode.logic.js').Problem, 'answers' | 'result'>} problem
 * @param {string} move
 * @param {string} result
 */
export const isRight = (problem, move, result) =>
  problem.answers.includes(move) && problem.result === result

/**
 * A typed answer as gate 1 compares it: its words in capitals, points in one order.
 * @param {string} text
 */
const plain = text =>
  text
    .toUpperCase()
    .split(/[\s,;.]+/)
    .filter(Boolean)
    .sort()
    .join(' ')

/**
 * Gate 1 for a rules item: the typed answer is exactly the stored answer.
 * @param {string} typed
 * @param {string} answer
 */
export const sameAnswer = (typed, answer) => plain(typedWord(typed)) === plain(answer)

/**
 * What a rules item's typed answer lacks in form, as one sentence, or '' when it has the form
 * its question asks for: a number, yes or no, or points. An answer of another form is refused,
 * never judged.
 * @param {string} typed
 * @param {string} answer
 */
export function formLack(typed, answer) {
  const typedNow = typedWord(typed)
  if (/^\d+$/.test(answer)) return /^\d+$/.test(typedNow) ? '' : t('Type a number, in digits.')
  if (answer === 'yes' || answer === 'no')
    return /^(yes|no)$/i.test(typedNow) ? '' : t('Type yes or no.')
  const words = typedNow.split(/[\s,;.]+/).filter(Boolean)
  return /^none$/i.test(typedNow) || (words.length && words.every(w => parseCoord(w)))
    ? ''
    : t(
        'Type the points, each a letter and a number such as D4 with a space between them, or type none.'
      )
}

/**
 * What a typed first move (read by decode.logic.js `readMove`) lacks on a problem's diagram, as
 * one sentence, or '' when it is an empty point of the diagram. Such a move is refused, never judged.
 * @param {Pick<import('./diagram.logic.js').StoredDiagram, 'view' | 'black' | 'white'>} diagram
 * @param {string} move
 */
export function pointLack(diagram, move) {
  const point = parseCoord(move)
  assert(point, `A move read from the field is a point: ${move}`)
  const [x, y] = point
  const [ox, oy, w, h] = viewOf(diagram.view)
  if (x < ox || x >= ox + w || y < oy || y >= oy + h) return t('That point is not on this diagram.')
  if (diagram.black.includes(move) || diagram.white.includes(move))
    return t('A stone stands on that point.')
  return ''
}

/**
 * The id of the kind that holds a problem.
 * @param {import('./own.logic.js').Course} course
 * @param {string} id
 */
export const kindOf = (course, id) => course.kinds.find(k => k.problems.some(p => p === id))?.id

/**
 * The rules part still open: the first with an item never answered.
 * @param {import('./own.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').GoRecord, 'recall'>} record
 */
export const openPart = (course, record) =>
  course.parts.find(p => p.items.some(id => !record.recall[id]))

/**
 * How many rules parts come before any kind: the board and turns, liberties and capture, and ko,
 * since every problem's answer may name ko.
 */
const PARTS_FIRST = 3

/**
 * @param {import('./own.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').GoRecord, 'recall'>} record
 */
const firstPartsDone = (course, record) =>
  course.parts.slice(0, PARTS_FIRST).every(p => p.items.every(id => record.recall[id]))

/**
 * Whether the work list may suggest a kind: the first three rules parts done, and every kind its
 * answers use (`after`) retired. The order is a suggestion, never a lock: the learner may begin any
 * kind from its row.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').Kind} kind
 */
export const kindReady = (course, record, kind) =>
  firstPartsDone(course, record) && kind.after.every(id => Boolean(kindLine(record, id)?.retired))

/**
 * True until the learner begins a kind: the first worked example read, whichever kind it is,
 * carries the lines that explain the four results and ko threats.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 */
export const noKindBegun = (course, record) =>
  !course.kinds.some(k => kindLine(record, k.id)?.opened)

/**
 * The kind in hand: the first, in course order, whose first run began and has not ended. A
 * kind is begun from the work list or from its row on the unit page.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 */
const inHand = (course, record) =>
  course.kinds.find(k => {
    const line = kindLine(record, k.id)
    return line?.opened && !line.retired
  })

/**
 * The open kind: the kind in hand; else, once no rules part is open, the first kind not
 * retired that may open. A reading never holds it.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 */
export function openKind(course, record) {
  const hand = inHand(course, record)
  if (hand) return hand
  if (openPart(course, record)) return undefined
  return course.kinds.find(k => !kindLine(record, k.id)?.retired && kindReady(course, record, k))
}

/**
 * The problems a kind's return may give: every problem but its first, which is shown solved, and
 * that one too in a kind of one problem.
 * @param {import('./decode.logic.js').Kind} kind
 */
const askable = kind => (kind.problems.length === 1 ? kind.problems : kind.problems.slice(1))

/**
 * A kind as Mathematics' practice code reads one (kernel/practice.logic.js): its lines kept under
 * its key, its first read from `retired`, and its problems' lines. A problem right at its first
 * try has no line of its own; its `tries` row is read in its place, so the problem seen longest ago is
 * read from its newest line or its `tries` row.
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').Kind} kind
 */
function practiceOf(record, kind) {
  const key = kindKey(kind.id)
  const retired = kindLine(record, kind.id)?.retired
  const tried = new Map(record.tries.map(t => [t.id, t.date]))
  /** @type {Record<string, readonly import('../../../kernel/days.logic.js').Line[]>} */
  const list = { [key]: record.recall[key] ?? [] }
  for (const id of askable(kind)) {
    const date = tried.get(id)
    const lines = record.recall[id] ?? (date ? [{ date, right: true, next: '' }] : undefined)
    if (lines) list[id] = lines
  }
  /** @type {import('../../../kernel/practice.logic.js').PracticeRecord} */
  const practice = { list, retired: retired ? { [key]: retired } : {} }
  const bank = askable(kind).map(id => ({ id: problemId(id), kind: mathsKind(key) }))
  return { practice, bank, key: mathsKind(key) }
}

/**
 * The problems of a kind whose newest line is wrong, each with the day it comes back.
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').Kind} kind
 */
const wrongOf = (record, kind) =>
  askable(kind).flatMap(id => {
    const last = record.recall[id]?.at(-1)
    return last && !last.right ? [{ id, next: last.next }] : []
  })

/**
 * Every item with a date: each rules item met; each retired kind, due on its own date or the day
 * after one of its problems was answered wrong, whichever is first, and never twice in a day; and,
 * in a kind still in its first run, each problem answered wrong, which comes back alone.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {{ id: string, next: string, kind: import('./decode.logic.js').Kind | null }[]}
 */
function dated(course, record) {
  const rules = course.parts.flatMap(p =>
    p.items.flatMap(id => {
      const next = nextOf(record.recall[id])
      return next ? [{ id: String(id), next, kind: null }] : []
    })
  )
  const kinds = course.kinds.flatMap(kind => {
    const wrong = wrongOf(record, kind)
    /** @type {{ id: string, next: string, kind: import('./decode.logic.js').Kind | null }[]} */
    const alone = wrong.map(w => ({ ...w, kind: null }))
    if (!kindLine(record, kind.id)?.retired) return alone
    const { practice, key } = practiceOf(record, kind)
    const lines = kindLines(practice, key)
    const last = lines.at(-1)
    assert(last, `A retired kind has its first line: ${kind.id}`)
    // a kind gives one problem a day: a problem left wrong brings it back the day after its last line
    const after = addDays(last.date, 1)
    const next = wrong.reduce((a, w) => {
      const back = w.next < after ? after : w.next
      return back < a ? back : a
    }, last.next)
    return [{ id: kindKey(kind.id), next, kind }]
  })
  return [...rules, ...kinds]
}

/**
 * The case a due rules item asks: the one answered wrong last, when its newest line is wrong;
 * else the first not yet asked; else the one asked longest ago.
 * @param {readonly import('./decode.logic.js').GoLine[]} lines
 * @param {number} cases
 */
export function caseOf(lines, cases) {
  const last = lines.at(-1)
  if (last && !last.right) return last.case ?? 0
  /** @type {string[]} */
  const asked = Array.from({ length: cases }, () => '')
  for (const l of lines) asked[l.case ?? 0] = l.date
  const never = asked.indexOf('')
  if (never >= 0) return never
  return asked.reduce((best, d, i) => (d < (asked[best] ?? '') ? i : best), 0)
}

/**
 * How many cases a rules item holds.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').RuleId} id
 */
const casesOf = (course, id) => {
  const part = course.parts.find(p => p.items.includes(id))
  return part?.cases?.[part.items.indexOf(id)] ?? 1
}

/**
 * @param {{ id: string, next: string }} a
 * @param {{ id: string, next: string }} b
 */
const oldest = (a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : a.id < b.id ? -1 : 1)

/**
 * What is due today, the oldest date first, then each item asked again today in the same order,
 * each as step 1 asks it: a due kind gives one problem by A kind's return, through Mathematics'
 * draw (its problem last answered wrong, else a never-tried one in the order its problems
 * entered, else the one seen longest ago); a rules item one case, the one answered wrong when
 * its newest line is wrong; a problem of a kind in its first run itself.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 * @returns {import('./decode.logic.js').Recall[]}
 */
export function dueToday(course, record, day) {
  const all = dated(course, record)
  const due = all.filter(x => x.next <= day).sort(oldest)
  const again = all.filter(x => x.next > day && askedAgain(record.again, x.id, day)).sort(oldest)
  return [...due, ...again]
    .map(({ id, kind }) => {
      if (kind) {
        const { practice, bank, key } = practiceOf(record, kind)
        const problem = draw(bank, practice, key)
        assert(problem, `A kind holds a problem to give: ${kind.id}`)
        return { n: 1, step: 'recall', id: itemId(problem.id), kind: kind.id }
      }
      const item = itemId(id)
      if (isRulesItem(item))
        return {
          n: 1,
          step: 'recall',
          id: item,
          kind: null,
          case: caseOf(record.recall[item] ?? [], casesOf(course, item))
        }
      return { n: 1, step: 'recall', id: item, kind: kindOf(course, id) ?? null }
    })
}

/**
 * The days the start gate's conditions were met: the practice game counted, right or wrong, and each rules
 * item's first right answer on a day after its first; null while any is not met.
 * @param {import('./own.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').GoRecord, 'recall' | 'start'>} record
 */
function gateDays(course, record) {
  if (!record.start.counted) return null
  const days = course.parts.flatMap(p =>
    p.items.map(id => record.recall[id]?.slice(1).find(l => l.right)?.date)
  )
  return days.every(d => d !== undefined) ? [record.start.counted, ...days] : null
}

/**
 * The start gate: every rules item right on a day after its first, and one practice game counted.
 * @param {import('./own.logic.js').Course} course
 * @param {Pick<import('./decode.logic.js').GoRecord, 'recall' | 'start'>} record
 */
export const startGate = (course, record) => gateDays(course, record) !== null

/**
 * A whole number from a text, the same for the same text: the day's order of a draw.
 * @param {string} text
 */
function hash(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

/**
 * Mixed practice today: the retired kinds that hold a never-tried problem and have had none
 * today, in mixed practice or in a first run, in the day's shuffled order, the kind just answered
 * last; each with its first never-tried problem.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 */
function mixedToday(course, record, day) {
  const had = new Set(record.tries.filter(t => t.date === day).map(t => kindOf(course, t.id)))
  const owed = course.kinds.flatMap(k => {
    const retired = kindLine(record, k.id)?.retired
    // A kind of one problem was read solved the day it retired: its problem is asked on a later day.
    const ready = retired && (k.problems.length > 1 || retired < day)
    const [first] = untried(k, record)
    return ready && !had.has(k.id) && first !== undefined ? [{ kind: k, first }] : []
  })
  owed.sort((a, b) => hash(`${day} ${a.kind.id}`) - hash(`${day} ${b.kind.id}`))
  const last = record.position.last
  return [...owed.filter(x => x.kind.id !== last), ...owed.filter(x => x.kind.id === last)]
}

/**
 * The oldest game whose pass is done and whose review list holds a position not yet answered.
 * @param {Pick<import('./decode.logic.js').GoRecord, 'games'>} record
 */
function toReview(record) {
  for (const game of [...record.games].sort(oldestFirst)) {
    if (game.reviewed || !game.list) continue
    const index = game.list.findIndex(x => !x.typed)
    if (index >= 0) return { game: game.id, index }
  }
  return null
}

/**
 * How many review positions wait, over every game whose review list is not done: the one count
 * the course page shows.
 * @param {Pick<import('./decode.logic.js').GoRecord, 'games'>} record
 */
export const positionsLeft = record =>
  record.games
    .filter(g => g.list && !g.reviewed)
    .reduce((n, g) => n + (g.list ?? []).filter(x => !x.typed).length, 0)

/**
 * The game step today: `{ practice }` when a game is to be posted, with `waiting` true when
 * today's challenge is posted and no one has ended a game; null when no game is owed today.
 * Nothing is owed once a game was played today, once "Skip the game today" was pressed today,
 * or while the start gate is closed with a practice game already counted; and none is owed a learner
 * who has set nothing up (`noGames`). Half set up, the first game is still owed: its screen asks for
 * the rest (`setUpLack`).
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 */
export function gameToday(course, record, day) {
  if (noGames(record) || record.games.some(g => g.date === day) || record.position.skipped === day) return null
  const waiting = record.position.posted === day
  if (!record.start.counted) return { practice: true, waiting }
  // rated games from the session after the one in which the gate opened: the last of its days
  const opened = gateDays(course, record)
    ?.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .at(-1)
  return opened && opened < day ? { practice: false, waiting } : null
}

/**
 * New material: a kind begun ahead of the rules parts left finishes its first run first, then
 * the next rules item never met, then the open kind's worked example and its first run.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {import('./decode.logic.js').Item | null}
 */
function newMaterial(course, record) {
  const hand = inHand(course, record)
  const [handFirst] = hand ? untried(hand, record) : []
  if (hand && handFirst !== undefined) return { n: 5, step: 'new', id: handFirst, kind: hand.id }
  const rule = openPart(course, record)?.items.find(id => !record.recall[id])
  if (rule !== undefined) return { n: 5, step: 'rules', id: rule, kind: null }
  const open = openKind(course, record)
  if (!open) return null
  const [example] = open.problems
  if (!kindLine(record, open.id)?.opened && example !== undefined)
    return { n: 5, step: 'example', id: example, kind: open.id }
  const [left] = untried(open, record)
  return left !== undefined ? { n: 5, step: 'new', id: left, kind: open.id } : null
}

/**
 * The unit page's sections as the section test reads them:
 * each section's kinds, each met last on its newest line or the day it retired, and the day the
 * section was done, the day its last kind retired. The rules parts hold no kind, so no test.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {import('../../../kernel/section-test.logic.js').TestSection[]}
 */
export function testSections(course, record) {
  const parts = course.parts.length
  return sectionsOf(record.own).map(s => {
    const kinds = course.kinds.slice(Math.max(s.first - 1 - parts, 0), Math.max(s.last - parts, 0))
    const retired = kinds.map(k => kindLine(record, k.id)?.retired ?? '')
    return {
      done: retired.every(Boolean) ? retired.reduce((a, b) => (b > a ? b : a), '') : '',
      kinds: kinds.map((k, i) => ({
        id: String(k.id),
        met: record.recall[kindKey(k.id)]?.at(-1)?.date ?? retired[i] ?? ''
      }))
    }
  })
}

/**
 * A never-tried problem of a kind, by the kind's id as the section test names it.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {import('../../../kernel/section-test.logic.js').Fresh}
 */
const freshOf = (course, record) => (kind, without) => {
  const held = course.kinds.find(k => String(k.id) === kind)
  return held ? untried(held, record).find(id => !without.has(id)) : undefined
}

/**
 * The section test's next item, once a test is open and until it is sat: its items left, in
 * order, kept from the first answer, so a test stopped goes on from there.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 * @returns {import('./decode.logic.js').Test | null}
 */
export function testItem(course, record, day) {
  const sections = testSections(course, record)
  const section = openTest(sections, record.tests, day)
  if (section < 0) return null
  const [id] = testLeft(sections, record.tests, section, freshOf(course, record))
  const kind = id === undefined ? undefined : kindOf(course, id)
  return id === undefined || kind === undefined ? null : { n: 1, step: 'test', id: goProblem(id), kind, section }
}

/**
 * The test after one of its items is answered: a miss adds a never-tried problem of its kind
 * after the others, until one is right.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record the record before the answer
 * @param {import('./decode.logic.js').Test} item
 * @param {boolean} right
 * @param {string} day
 * @returns {import('./decode.logic.js').GoRecord['tests']}
 */
function testAnswered(course, record, item, right, day) {
  const sections = testSections(course, record)
  const fresh = freshOf(course, record)
  const left = testLeft(sections, record.tests, item.section, fresh)
  const retry = right ? undefined : fresh(String(item.kind), new Set([...left, item.id]))
  return { ...record.tests, [item.section]: answerTest(left, item.id, right, retry, day) }
}

/**
 * The next item of the part or the kind the learner opened from its row, whatever comes before it
 * in the course; null once it has none left.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').WorkAddress} from
 * @returns {import('./decode.logic.js').Item | null}
 */
function chosenItem(course, record, from) {
  if (from.t === 'part') {
    const rule = course.parts.find(p => p.n === from.n)?.items.find(id => !record.recall[id])
    return rule === undefined ? null : { n: 5, step: 'rules', id: rule, kind: null }
  }
  const kind = from.t === 'begun' ? course.kinds.find(k => k.id === from.id) : undefined
  const line = kind ? kindLine(record, kind.id) : undefined
  const [left] = kind && line?.opened && !line.retired ? untried(kind, record) : []
  return kind && left !== undefined ? { n: 5, step: 'new', id: left, kind: kind.id } : null
}

/**
 * The one next action, `n` the case's number in the paper's list: 'recall' (a problem or rules
 * item due), 'review' (a position of a game), 'game', 'mixed', 'rules' (a rules item never met),
 * 'example' (the open kind's first problem, shown solved), 'new' (its next problem), or
 * 'nothing'. What is open comes back first, so a session reopens where it stopped.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 * @param {import('./decode.logic.js').WorkAddress} [from] the part or the kind opened from its row, ahead of all but what is open
 * @returns {import('./decode.logic.js').Item}
 */
export function nextAction(course, record, day, from) {
  if (record.position.open) return record.position.open
  const chosen = from && chosenItem(course, record, from)
  if (chosen) return chosen
  const [due] = dueToday(course, record, day)
  if (due !== undefined) return due
  // the section test, once open, comes first after the due items until it is sat
  const test = testItem(course, record, day)
  if (test) return test
  const review = record.engine && toReview(record)
  if (review) return { n: 2, step: 'review', ...review }
  const game = gameToday(course, record, day)
  // A posted challenge no one has accepted does not stop the list: the next item runs.
  if (game && !game.waiting) return { n: 3, step: 'game', practice: game.practice }
  const [mixed] = mixedToday(course, record, day)
  if (mixed) return { n: 4, step: 'mixed', id: mixed.first, kind: mixed.kind.id }
  return newMaterial(course, record) ?? { n: 6, step: 'nothing' }
}

/**
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {Partial<import('./decode.logic.js').Position>} change
 * @returns {import('./decode.logic.js').GoRecord}
 */
const withPosition = (record, change) => ({
  ...record,
  position: { ...record.position, ...change }
})

/**
 * The worked example read: the kind's first run began today. A kind with one problem retires
 * when its first run ends, and mixed practice then draws that problem once.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const exampleRead = (course, kind, day) => record => {
  const held = course.kinds.find(k => k.id === kind)
  assert(held, `A worked example read is of a kind the course holds: ${kind}`)
  const alone = held.problems.length === 1
  return withKind(record, kind, { opened: day, ...(alone ? { retired: day } : {}) })
}

/**
 * Gate 3 for the open kind's first run: the kind retires at a right answer, or when no untried
 * problem is left; and a rules part is done once each of its items has been answered.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').Asked} item
 * @param {boolean} right
 * @param {string} day
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
const gates = (course, item, right, day) => record => {
  if (item.step === 'new') {
    const kind = course.kinds.find(k => k.id === item.kind)
    assert(kind, `A first run's problem is of a kind the course holds: ${item.kind}`)
    const alone = kindLine(record, kind.id)?.known === 'alone'
    if (right && alone) return withKind(record, kind.id, { retired: day, known: 'retired' })
    if (right || !untried(kind, record).length) return withKind(record, kind.id, { retired: day })
    // Wrong alone, its solution shown: the first run begins as usual, at the worked example.
    return alone ? withKind(record, kind.id, { opened: '', known: 'again' }) : record
  }
  if (item.step === 'rules') {
    const part = course.parts.find(p => p.items.includes(item.id))
    assert(part, `A rules item answered is of a part the course holds: ${item.id}`)
    return part.items.every(id => record.recall[id])
      ? withPart(record, part.n, { done: day })
      : record
  }
  return record
}

/**
 * The lines gate 1 writes, each from the day's first answer. A rules item's line names the case
 * asked. A problem writes a line of its own when answered wrong, and from then on at each answer;
 * a never-tried problem answered right writes none. A retired kind's problem in step 1 writes the
 * kind's line too, after the first read from `retired`, as Mathematics writes it.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').Asked} item
 * @param {boolean} right
 * @param {string} day
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {import('./decode.logic.js').GoRecord['recall']}
 */
function linesWritten(course, item, right, day, record) {
  const { id } = item
  const had = record.recall[id]
  if (isRulesItem(id)) {
    const lines = writeLine(had, right, day)
    const line = lines.at(-1)
    if (lines === had || !line) return record.recall
    const asked = item.step === 'recall' ? (item.case ?? 0) : 0
    return { ...record.recall, [id]: [...lines.slice(0, -1), { ...line, case: asked }] }
  }
  /** @type {Record<string, readonly import('./decode.logic.js').GoLine[]>} */
  const recall = { ...record.recall }
  if (had?.length || !right) recall[id] = writeLine(had, right, day)
  const kind = item.kind === null ? undefined : course.kinds.find(k => k.id === item.kind)
  if (item.step === 'recall' && kind && kindLine(record, kind.id)?.retired) {
    const { practice, key } = practiceOf(record, kind)
    recall[kindKey(kind.id)] = writeLine(kindLines(practice, key), right, day).slice(1)
  }
  return recall
}

/**
 * A kind "I already know this" retired, wrong at its first return (its first line after the one
 * read from `retired`): its first run opens again, ahead of the next kind, and its dated list
 * starts afresh at its next retirement. Any other answer leaves the record as it is.
 * @param {import('./decode.logic.js').Asked} item
 * @param {boolean} right
 * @param {import('./decode.logic.js').GoRecord} record
 * @returns {import('./decode.logic.js').GoRecord}
 */
function reopened(item, right, record) {
  if (right || item.step !== 'recall' || item.kind === null) return record
  const key = kindKey(item.kind)
  if (kindLine(record, item.kind)?.known !== 'retired' || record.recall[key]?.length !== 1)
    return record
  const { [key]: _, ...recall } = record.recall
  return withKind({ ...record, recall }, item.kind, { opened: '', retired: '', known: 'again' })
}

/**
 * "I already know this", before a kind's worked example: its first run begins with one
 * never-tried problem asked alone, and the example waits on that answer.
 * @param {import('./decode.logic.js').KindId} kind
 * @param {string} day
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const knownStart = (kind, day) => record =>
  withKind(record, kind, { opened: day, known: 'alone' })

/**
 * The key on the dated list of the item step 1 asked, or null for any other step: a retired
 * kind's for its problem, else the item's own.
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').Asked} item
 */
const dueKey = (record, item) =>
  item.step !== 'recall'
    ? null
    : item.kind !== null && kindLine(record, item.kind)?.retired
      ? kindKey(item.kind)
      : String(item.id)

/**
 * An answer judged by gate 1: its lines on the dated list; a problem's first try, mixed when a
 * due kind gave it; gate 3 for a first run, and a rules part done. A due item's first answer
 * today, wrong, asks it again later today, unless it opened its kind's first run again; the
 * answer to an item asked again is a retry: it writes nothing but whether it is still asked
 * again. The item stays open with its verdict until `closeItem`.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').Asked} item
 * @param {boolean} right
 * @param {string} day
 * @param {string} [given]
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const answerItem =
  (course, item, right, day, given = '') =>
  record => {
    const open = { open: { ...item, right, given }, last: item.kind ?? record.position.last }
    const key = dueKey(record, item)
    if (key !== null && askedAgain(record.again, key, day))
      return withPosition({ ...record, again: askAgain(record.again, key, !right, day) }, open)
    const first = key !== null && record.recall[key]?.at(-1)?.date !== day
    /** @type {import('./decode.logic.js').GoRecord} */
    let next = { ...record, recall: linesWritten(course, item, right, day, record) }
    const { id } = item
    const fresh = !isRulesItem(id) && !record.tries.some(t => t.id === id)
    if (fresh && item.step !== 'rules')
      next = {
        ...next,
        tries: [...next.tries, { id, date: day, right, mixed: item.step !== 'new' }]
      }
    next = reopened(item, right, gates(course, item, right, day)(next))
    if (item.step === 'test') next = { ...next, tests: testAnswered(course, record, item, right, day) }
    if (key !== null && first)
      next = { ...next, again: askAgain(record.again, key, !right && dueKey(next, item) === key, day) }
    return withPosition(next, open)
  }

/**
 * "Next" after a verdict, a review position or a reading: nothing is open.
 * @param {import('./decode.logic.js').GoRecord} record
 */
export const closeItem = record => withPosition(record, { open: null })

/**
 * The item open is kept, so a session reopens where it stopped.
 * @param {import('./decode.logic.js').Item} item
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const openItem = item => record => withPosition(record, { open: item })

/**
 * The rating and deviation read from the server today, shown with the game's rank range.
 * @param {string} day
 * @param {{ rating: number, deviation: number }} read
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const serverRead =
  (day, { rating, deviation }) =>
  record =>
    withPosition(record, { read: { day, rating, deviation } })

/**
 * Set-up comes once, when the first game comes: the game waits on the engine and the user name.
 * @param {import('./decode.logic.js').GoRecord} record
 */
export const setUpLack = record => !record.engine || !record.server

/**
 * Nothing was ever set up, neither the engine nor the user name: the course goes on without games,
 * which Eruko cannot yet play by itself. A set-up cleared to be done again is no such record.
 * @param {Pick<import('./decode.logic.js').GoRecord, 'engine' | 'server' | 'games' | 'position'>} record
 */
export const noGames = ({ engine, server, games, position }) =>
  !engine && !server && !games.length && position.was === undefined

/** What the course says of the games it leaves out. */
export const NO_GAMES = t('Playing games is not here yet.')

/**
 * "Skip the game today": no game today, and the list moves on.
 * @param {string} day
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const skipGame = day => record => withPosition(record, { skipped: day, posted: '' })

/**
 * The challenge is posted: the list goes on while no one has accepted.
 * @param {string} day
 * @returns {(record: import('./decode.logic.js').GoRecord) => import('./decode.logic.js').GoRecord}
 */
export const postGame = day => record => withPosition(record, { posted: day })

/**
 * Each dated item's next date, for the unit's dated list: today for one asked again today.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} today
 */
export const datesOf = (course, record, today) =>
  dated(course, record).map(x => (askedAgain(record.again, x.id, today) ? today : x.next))

/**
 * Why nothing is left, for the screen that says so: `later`, the day the next dated item comes
 * back ('' when none has a date).
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 */
export function restOf(course, record, day) {
  const later =
    datesOf(course, record, day)
      .filter(next => next > day)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))[0] ?? ''
  return { later }
}

/**
 * A name as a row or the place line shows it, with a capital.
 * @param {string} name
 */
export const titled = name => `${name.charAt(0).toUpperCase()}${name.slice(1)}`

/**
 * Where the learner stands, as one plain line, in the unit's own words: the open rules part, then
 * the open kind of problem, each by its place among its own and by its name.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 */
export function place(course, record) {
  const part = openPart(course, record)
  const parts = course.parts.length
  const kinds = course.kinds.length
  if (part)
    return t('Rules part {n} of {total}: {name}.', {
      n: part.n,
      total: parts,
      name: titled(part.name)
    })
  const n = course.kinds.findIndex(k => !kindLine(record, k.id)?.retired)
  const kind = course.kinds[n]
  if (!kind) return t('All {parts} rules parts and {kinds} kinds done.', { parts, kinds })
  return t('Kind {n} of {total}: {name}.', { n: n + 1, total: kinds, name: titled(kind.name) })
}

/**
 * How many items with no date yet wait today: mixed practice's, the rules items never met, and the open kind's.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 */
export function freshToday(course, record, day) {
  const part = openPart(course, record)
  const open = openKind(course, record)
  return (
    mixedToday(course, record, day).length +
    (part ? part.items.filter(id => !record.recall[id]).length : 0) +
    (open ? untried(open, record).length : 0)
  )
}

/**
 * The due items answered first today, retries left out: a retired kind by its line of today, and a
 * rules item or a problem of a kind in its first run by its line of today after an earlier one.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {string} day
 */
const dueDone = (course, record, day) => {
  const kinds = course.kinds.map(k => ({ k, key: kindKey(k.id), retired: Boolean(kindLine(record, k.id)?.retired) }))
  const keys = new Set(kinds.map(x => x.key))
  const own = new Set(kinds.flatMap(x => (x.retired ? x.k.problems.map(String) : [])))
  return Object.entries(record.recall).filter(
    ([id, lines]) => !own.has(id) && lines?.at(-1)?.date === day && (keys.has(id) || lines.length > 1)
  ).length
}

/**
 * Where an item stands, in the bar and to who hears the page: a rules part with its step, a kind's
 * name in its first run, "Question 2 of 5" in a review, or what the screen is. A first run goes on
 * until an answer is right, so it has no count; mixed practice neither, and it never names the
 * kind, which is what it asks.
 * @param {import('./own.logic.js').Course} course
 * @param {import('./decode.logic.js').GoRecord} record
 * @param {import('./decode.logic.js').Item} item
 * @param {string} day
 */
export function itemPlace(course, record, item, day) {
  const marked = 'right' in item
  const title = 'kind' in item ? titled(course.kinds.find(k => k.id === item.kind)?.name ?? '') : ''
  switch (item.step) {
    case 'recall': {
      const due = dueToday(course, record, day)
      const again = due.filter(x => askedAgain(record.again, dueKey(record, x) ?? '', day)).length
      const retry = !marked && again === due.length
      return questionPlace({ done: dueDone(course, record, day), left: due.length - again, again, marked, retry })
    }
    case 'test':
      return testPlace(testLeft(testSections(course, record), record.tests, item.section, freshOf(course, record)).length)
    case 'rules': {
      const part = course.parts.find(p => p.items.includes(item.id))
      return part
        ? t('{title}, step {n} of {total}', { title: titled(part.name), n: part.items.indexOf(item.id) + 1, total: part.items.length })
        : ''
    }
    case 'review': {
      const total = record.games.find(g => g.id === item.game)?.list?.length ?? 0
      return t('{title}, step {n} of {total}', { title: t('Your game'), n: item.index + 1, total })
    }
    case 'game':
    case 'count':
      return t('Your game')
    case 'mixed':
      return t('Mixed practice')
    case 'example':
    case 'new':
      return title
    case 'note':
    case 'reading':
    case 'nothing':
      return ''
    default:
      return unreachable(item)
  }
}

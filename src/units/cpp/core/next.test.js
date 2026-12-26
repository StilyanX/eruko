// The C++ unit's one next action: Setup, the five cases in order, the first
// run's parts, gate 1's dating, gate 3, the turns of cases 4 and 5, the start gate, the place
// line and the course's rows; the changed example and the bug item.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  answered,
  bugDraw,
  bugGives,
  changeRead,
  contestStep,
  contestToday,
  courseRows,
  datesOf,
  dueToday,
  exampleRead,
  firstKindsRetired,
  firstRunPart,
  itemPlace,
  kindGives,
  kindOf,
  knownStart,
  laterDate,
  traceOn,
  waitsForProblems,
  mixedDraw,
  nextAction,
  openKind,
  place,
  startGate,
  startRead,
  testItem,
  testSections,
  untried,
  waitingToday
} from './next.logic.js'
import { courseFrom, itemId, kindId, problemId } from './decode.logic.js'
import { testRows } from '../../../kernel/section-test.logic.js'
import {
  kindLine,
  nextTyped,
  practiceAccepted,
  recordOf,
  runtimeChecked,
  setupStored,
  withKind
} from './record.logic.js'

/**
 * @template T
 * @param {unknown} value
 * @returns {T}
 */
const typed = value => /** @type {T} */ (value)

const day = '2026-10-08'
const course = courseFrom(
  [
    { title: 'Whole programs', first: 1, last: 2 },
    { title: 'Kinds after', first: 3, last: 3 }
  ],
  [
    {
      id: 1,
      name: 'Compute and print a value',
      after: [],
      plan: ['Print the value.'],
      problems: ['1.01', '1.02', '1.03', '1.04', '1.05'],
      trace: 'T1'
    },
    {
      id: 2,
      name: 'Add up a sequence',
      after: [1],
      plan: ['Add each number.'],
      problems: ['2.01', '2.02', '2.03'],
      trace: 'T2'
    },
    {
      id: 3,
      name: 'Count the items that pass a test',
      after: [2],
      plan: ['Count.'],
      problems: ['3.01', '3.02', '3.03'],
      trace: 'T3'
    }
  ]
)
const about = { compiler: 'g++', version: 'g++ (GCC) 16.1.0', standard: 'c++23' }
const setUp = () =>
  setupStored(recordOf({}, course), {
    user: 'learner',
    series: 'abc',
    zone: 'Europe/Copenhagen',
    day: '2026-10-01'
  })
const pass = { passed: 3, total: 3, failed: null, error: '' }
const fail = {
  passed: 1,
  total: 3,
  failed: { input: '1\n', expected: '1\n', given: '2\n', error: '' },
  error: ''
}

/**
 * Answer the next action as `right` says and close it; the reads need no answer.
 * @param {import('./decode.logic.js').CppRecord} r
 * @param {string} on
 * @param {boolean} right
 */
function work(r, on, right) {
  const item = nextAction(course, r, on)
  if (item.step === 'start') return startRead(course, r, on)
  if (item.step === 'example') return exampleRead(course, r, item.kind, on)
  assert.ok('id' in item && !('code' in item), `an item to answer, not ${item.step}`)
  /** @type {import('./decode.logic.js').Asked} */
  const asked = typed(item)
  const verdict =
    asked.step === 'trace' || String(asked.id).startsWith('T') ? null : right ? pass : fail
  const done = answered(course, r, { item: asked, right, code: 'int main() {}', verdict, day: on })
  return { ...done, position: { ...done.position, open: null } }
}

/**
 * The record with every kind up to `n` retired, from a first run each problem alone right.
 * @param {number} n
 */
const retiredTo = n => retiredFrom(setUp(), n)

/**
 * @param {import('./decode.logic.js').CppRecord} from
 * @param {number} n
 */
function retiredFrom(from, n) {
  let r = from
  for (let i = 0; i < 40 && kindLine(r, kindId(n))?.retired === ''; i++) r = work(r, day, true)
  return r
}

test('with nothing set up: the reading of each kind in turn, none retired, and once set up its programs in order', () => {
  let r = recordOf({}, course)
  /** @type {string[]} */
  const steps = []
  for (let i = 0; i < 20; i++) {
    const item = nextAction(course, r, day)
    if (item.step === 'nothing') break
    steps.push(`${'kind' in item ? item.kind : ''} ${item.step}`)
    r = work(r, day, true)
  }
  assert.deepEqual(steps, ['1 start', '1 example', '1 trace', '2 example', '2 trace', '3 example', '3 trace'])
  assert.equal(place(course, r), 'Writing programs is not here yet.')
  assert.ok(r.course.every(c => !c.retired && c.part === 'parsons'))
  const known = knownStart(course, startRead(course, recordOf({}, course), day), /** @type {import('./decode.logic.js').KindId} */ (kindId(1)), day)
  assert.deepEqual([kindLine(known, kindId(1))?.part, openKind(course, known)?.id], ['alone', 2])
  // the traces come back like any other, and nothing of the reading is asked again after Setup
  assert.equal(nextAction(course, r, '2026-10-09').step, 'recall')
  const full = { ...r, runtime: setUp().runtime, server: setUp().server }
  assert.deepEqual(nextAction(course, full, day), { n: 5, step: 'parsons', id: '1.01', kind: 1 })
  assert.equal(kindLine(retiredFrom(full, 1), kindId(2))?.part, 'parsons')
})

test('half set up the next action is Setup; set up, the first kind starts at its filled trace', () => {
  assert.deepEqual(nextAction(course, { ...recordOf({}, course), runtime: setUp().runtime }, day), { n: 0, step: 'setup' })
  const r = setUp()
  assert.deepEqual(r.server, {
    name: 'AtCoder',
    language: 'C++23 (GCC 15.2.0)',
    user: 'learner',
    series: 'abc',
    zone: 'Europe/Copenhagen',
    next: '',
    from: '2026-10-01'
  })
  assert.deepEqual(nextAction(course, r, day), { n: 5, step: 'start', kind: 1 })
  assert.equal(place(course, r), 'Kind 1 of 3: Compute and print a value.')
})

test("the first run's parts in order: start, example, trace, parsons, alone; each part moves the kind on", () => {
  let r = setUp()
  const steps = []
  for (let i = 0; i < 5; i++) {
    steps.push(nextAction(course, r, day).step)
    r = work(r, day, true)
  }
  assert.deepEqual(steps, ['start', 'example', 'trace', 'parsons', 'alone'])
  assert.deepEqual(kindLine(r, kindId(1)), { kind: 1, opened: day, retired: day, part: 'alone' })
  // gate 3 yes: the next kind opens today at its worked example
  assert.deepEqual(kindLine(r, kindId(2)), { kind: 2, opened: day, retired: '', part: 'example' })
  assert.equal(place(course, r), 'Kind 2 of 3: Add up a sequence.')
  assert.deepEqual(r.sessions, [day])
  assert.equal(r.turn, 5)
  // the Parsons problem's source counts as tried, mixed false; the problem alone as well
  assert.deepEqual(r.tries, [
    { id: '1.01', date: day, right: true, mixed: false },
    { id: '1.02', date: day, right: true, mixed: false }
  ])
})

test('gate 1: the trace item writes a line, the problem alone one only when wrong, the Parsons problem none', () => {
  let r = setUp()
  for (let i = 0; i < 5; i++) r = work(r, day, false)
  assert.deepEqual(Object.keys(r.recall).sort(), ['1.02', 'T1'])
  assert.equal(r.recall.T1?.[0]?.right, false)
  assert.equal(r.recall['1.02']?.[0]?.next, '2026-10-09')
  // gate 3 no: back to a fresh Parsons problem, then a fresh problem alone
  assert.equal(kindLine(r, kindId(1))?.part, 'parsons')
  assert.deepEqual(nextAction(course, r, day), { n: 5, step: 'parsons', id: '1.03', kind: 1 })
  r = work(r, day, false)
  assert.deepEqual(nextAction(course, r, day), { n: 5, step: 'alone', id: '1.04', kind: 1 })
  // the problem alone right writes none of its own; the kind retires, its first line that day, right
  r = work(r, day, true)
  assert.equal(r.recall['1.04'], undefined)
  assert.equal(kindLine(r, kindId(1))?.retired, day)
  assert.deepEqual(r.recall.K1, [{ date: day, right: true, next: '2026-10-09' }])
})

test('an answer is held open with its verdict until Next; the submit is kept with its program', () => {
  let r = work(work(work(setUp(), day, true), day, true), day, true)
  const item = nextAction(course, r, day)
  assert.equal(item.step, 'parsons')
  r = answered(course, r, { item: typed(item), right: false, code: 'x', verdict: fail, day })
  assert.deepEqual(nextAction(course, r, day), { ...item, code: 'x', right: false, verdict: fail })
  assert.deepEqual(r.runs, [{ id: '1.01', date: day, passed: 1, total: 3, code: 'x' }])
  // "No further step" submits nothing
  const none = answered(course, r, {
    item: typed(item),
    right: false,
    code: 'y',
    verdict: null,
    day
  })
  assert.equal(none.runs.length, 1)
})

test("a submit older than the item's latest dated line drops its program", () => {
  let r = retiredTo(1)
  const [on, after] = ['2026-10-09', '2026-10-10']
  /** @type {import('./decode.logic.js').Asked} */
  const recall = { n: 2, step: 'recall', id: itemId('1.03'), kind: kindId(1) }
  assert.deepEqual(nextAction(course, r, on), recall)
  r = answered(course, r, { item: recall, right: false, code: 'first', verdict: fail, day: on })
  r = answered(course, r, { item: recall, right: false, code: 'later', verdict: fail, day: after })
  assert.deepEqual(
    r.runs.filter(x => x.id === '1.03'),
    [
      { id: '1.03', date: on, passed: 1, total: 3 },
      { id: '1.03', date: after, passed: 1, total: 3, code: 'later' }
    ]
  )
})

test("Kind's return: a retired kind is due, not its problem; it gives a never-tried problem, a first try of mixed practice, and right writes the kind's line alone", () => {
  let r = retiredTo(1)
  const on = '2026-10-09'
  // the kind and its trace are due the next day, the kind first; the problem alone is not
  assert.deepEqual(dueToday(course, r, on), ['K1', 'T1'])
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), r), '1.03')
  r = work(r, on, true)
  assert.deepEqual(r.recall.K1?.at(-1), { date: on, right: true, next: r.recall.K1?.at(-1)?.next })
  assert.ok((r.recall.K1?.at(-1)?.next ?? '') > on, 'the kind comes back by the return rule')
  assert.equal(r.recall['1.03'], undefined, 'a never-tried problem right writes no line of its own')
  assert.deepEqual(r.tries.at(-1), { id: '1.03', date: on, right: true, mixed: true })
  // the problem itself does not come back: the kind's next return gives a fresh one
  assert.deepEqual(dueToday(course, r, on), ['T1'])
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), r), '1.04')
})

test("Kind's return wrong: the problem and its kind come back the next day, the kind giving that problem; right, the kind moves on", () => {
  let r = work(retiredTo(1), '2026-10-09', false)
  assert.equal(r.recall['1.03']?.at(-1)?.next, '2026-10-10')
  assert.equal(r.recall.K1?.at(-1)?.next, '2026-10-10')
  // the trace, due since the day before, comes first
  assert.deepEqual(dueToday(course, r, '2026-10-10'), ['T1', 'K1'])
  r = work(r, '2026-10-10', true)
  assert.deepEqual(nextAction(course, r, '2026-10-10'), {
    n: 2,
    step: 'recall',
    id: '1.03',
    kind: 1
  })
  r = work(r, '2026-10-10', true)
  assert.equal(r.recall['1.03']?.length, 1, 'right writes no line of its own')
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), r), '1.04')
  assert.ok(!dueToday(course, r, '2026-10-11').includes('1.03'))
})

test('Asked again: a due item missed is asked again after the other due items, a retry writes no line, until it is right once; the next day it is due as before', () => {
  const on = '2026-10-09'
  let r = work(retiredTo(1), on, false)
  // the kind, missed on its due day, comes after the trace due today
  assert.deepEqual(dueToday(course, r, on), ['T1', 'K1'])
  assert.ok(datesOf(course, r, on).includes(on), 'counted as due today on the Review card')
  assert.equal(laterDate(course, r, on), '2026-10-10', 'its own date stays the next day')
  r = work(r, on, true)
  assert.deepEqual(nextAction(course, r, on), { n: 2, step: 'recall', id: '1.03', kind: 1 })
  const missed = r
  // a wrong retry writes no line and no try, and keeps the kind asked
  r = work(r, on, false)
  assert.deepEqual(r.recall, missed.recall)
  assert.deepEqual(r.tries, missed.tries)
  assert.deepEqual(dueToday(course, r, on), ['K1'])
  // a right retry writes no line either, and ends the asking for today
  r = work(r, on, true)
  assert.deepEqual(r.recall, missed.recall)
  assert.deepEqual(dueToday(course, r, on), [])
  assert.ok(!datesOf(course, r, on).includes(on))
  // the next day the kind is due on its wrong line, giving the problem it missed
  assert.deepEqual(dueToday(course, r, '2026-10-10'), ['K1'])
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), r), '1.03')
})

test('Asked again: a trace and a problem of a kind in its first run are asked by their own keys; first-run steps and mixed practice never are', () => {
  let r = setUp()
  for (let i = 0; i < 5; i++) r = work(r, day, i < 4)
  const on = '2026-10-09'
  r = work(r, on, false)
  assert.deepEqual(r.again, { day: on, ids: ['1.02'] })
  assert.deepEqual(dueToday(course, r, on), ['T1', '1.02'])
  r = work(r, on, false)
  assert.deepEqual(r.again, { day: on, ids: ['1.02', 'T1'] })
  assert.equal(r.recall.T1?.at(-1)?.date, on, "the trace's first answer today writes its line")
  const lines = r.recall
  r = work(work(r, on, true), on, true)
  assert.deepEqual(r.recall, lines)
  assert.deepEqual(r.again?.ids, [])
  // the first run's trace, Parsons problem and problem alone, each wrong, are not asked again
  let first = setUp()
  for (let i = 0; i < 5; i++) first = work(first, day, i < 2)
  assert.equal(first.again, undefined)
  assert.deepEqual(dueToday(course, first, day), [])
  const mixed = withKind(setUp(), kindId(1), { retired: day })
  const item = mixedDraw(course, mixed) ?? assert.fail()
  const wrong = answered(course, mixed, { item, right: false, code: '', verdict: fail, day })
  assert.equal(wrong.again, undefined)
})

test('a problem answered wrong in mixed practice makes its retired kind due the next day, before its own date', () => {
  const r = retiredTo(2)
  const kind1 = {
    ...r,
    recall: { ...r.recall, K1: [{ date: day, right: true, next: '2026-11-01' }] }
  }
  /** @type {import('./decode.logic.js').Mixed} */
  const item = { n: 4, step: 'mixed', id: problemId('1.03'), kind: kindId(1) }
  const wrong = answered(course, kind1, { item, right: false, code: '', verdict: fail, day })
  assert.equal(wrong.recall.K1?.length, 1, "mixed practice writes no kind's line")
  assert.ok(dueToday(course, wrong, '2026-10-09').includes('K1'))
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), wrong), '1.03')
})

test('while its first run is open, a problem answered wrong comes back alone; right, it writes nothing and is not due again', () => {
  let r = setUp()
  for (let i = 0; i < 5; i++) r = work(r, day, i < 4)
  assert.equal(kindLine(r, kindId(1))?.retired, '')
  const on = '2026-10-09'
  assert.deepEqual(dueToday(course, r, on), ['1.02', 'T1'])
  r = work(r, on, true)
  assert.equal(r.recall['1.02']?.length, 1)
  assert.equal(r.recall.K1, undefined)
  assert.deepEqual(dueToday(course, r, on), ['T1'])
})

test("Kind's return with every problem tried: the one seen longest ago, a tie to the earlier", () => {
  const kind = course.kinds[1] ?? assert.fail()
  const tries = [
    { id: '2.01', date: '2026-10-03', right: true, mixed: true },
    { id: '2.02', date: '2026-10-01', right: true, mixed: true },
    { id: '2.03', date: '2026-10-01', right: true, mixed: true }
  ]
  const r = recordOf({ tries }, course)
  assert.equal(kindGives(kind, r), '2.02')
  const runs = [{ id: '2.02', date: '2026-10-05', passed: 3, total: 3 }]
  assert.equal(kindGives(kind, recordOf({ tries, runs }, course)), '2.03')
})

test("Trace per kind: the first run on the kind's trace; right on an earlier day, the next program, round again; wrong, the same", () => {
  const trace = (/** @type {string} */ id) => typed({ id, lines: [id] })
  /** @type {import('./decode.logic.js').KindContent} */
  const content = typed({ trace: trace('own'), traces: [trace('a'), trace('b')] })
  const at = (/** @type {boolean[]} */ ...rights) =>
    traceOn(
      content,
      rights.map((right, i) => ({ date: `2026-10-0${i + 1}`, right, next: '' })),
      day
    ).lines[0]
  assert.equal(at(), 'own')
  assert.equal(at(true), 'a')
  assert.equal(at(true, false), 'a')
  assert.equal(at(true, false, true), 'b')
  assert.equal(at(true, true, true), 'own')
  // the day's own answer does not move it, so the judged trace is the one answered
  assert.equal(traceOn(content, [{ date: day, right: true, next: '' }], day).lines[0], 'own')
  assert.equal(
    traceOn(
      { trace: trace('own'), traces: [] },
      [{ date: '2026-10-01', right: true, next: '' }],
      day
    ).lines[0],
    'own'
  )
})

test('case 2: due items oldest date first; on one date problems before trace items, then course order', () => {
  const lines = (/** @type {string} */ next) => [{ date: '2026-10-01', right: false, next }]
  const r = recordOf(
    {
      recall: {
        T1: lines('2026-10-05'),
        2.01: lines('2026-10-05'),
        1.02: lines('2026-10-05'),
        T2: lines('2026-10-03'),
        1.01: lines('2026-10-09')
      }
    },
    course
  )
  assert.deepEqual(dueToday(course, r, day), ['T2', '1.02', '2.01', 'T1'])
  const s = setupStored(r, { user: 'learner', series: 'abc', zone: 'UTC', day })
  assert.deepEqual(nextAction(course, s, day), { n: 2, step: 'recall', id: 'T2', kind: 2 })
  assert.equal(kindOf(course, problemId('3.02')), 3)
  assert.throws(() => kindOf(course, problemId('9.01')), /a kind the course holds/)
})

test('case 4: mixed practice draws the retired kind whose newest first try is oldest, a tie to the earlier kind', () => {
  const r = withKind(withKind(setUp(), kindId(1), { retired: day }), kindId(2), { retired: day })
  // no tries at all: a tie, so the earlier kind
  assert.deepEqual(mixedDraw(course, r), { n: 4, step: 'mixed', id: '1.01', kind: 1 })
  /** @type {import('./decode.logic.js').CppRecord} */
  const tried = {
    ...r,
    tries: typed([
      { id: '2.01', date: day, right: true, mixed: true },
      { id: '1.01', date: day, right: true, mixed: true }
    ])
  }
  // kind 1 was tried last, the same day: kind 2's newest try is older
  assert.deepEqual(mixedDraw(course, tried), { n: 4, step: 'mixed', id: '2.02', kind: 2 })
  // a kind with no never-tried problem left is not drawn; none left anywhere: nothing
  const used = {
    ...tried,
    tries: [
      ...tried.tries,
      ...['2.02', '2.03'].map(id => ({ id: problemId(id), date: day, right: true, mixed: true }))
    ]
  }
  assert.deepEqual(mixedDraw(course, used), { n: 4, step: 'mixed', id: '1.02', kind: 1 })
  const none = {
    ...used,
    tries: [
      ...used.tries,
      ...['1.02', '1.03', '1.04', '1.05'].map(id => ({
        id: problemId(id),
        date: day,
        right: true,
        mixed: true
      }))
    ]
  }
  assert.equal(mixedDraw(course, none), null)
  assert.deepEqual(untried(course.kinds[2] ?? assert.fail(), none), ['3.01', '3.02', '3.03'])
})

test('gate 1 in mixed practice: right at the first try writes no line, wrong writes one; the try is mixed', () => {
  const r = withKind(setUp(), kindId(1), { retired: day })
  const item = mixedDraw(course, r)
  assert.ok(item)
  const right = answered(course, r, { item, right: true, code: '', verdict: pass, day })
  assert.deepEqual(right.recall, {})
  assert.deepEqual(right.tries, [{ id: '1.01', date: day, right: true, mixed: true }])
  assert.equal(right.turn, 4)
  const wrong = answered(course, r, { item, right: false, code: '', verdict: fail, day })
  assert.equal(wrong.recall['1.01']?.[0]?.right, false)
})

test('cases 4 and 5 take turns by `turn`: case 4 first when empty, and one with nothing gives the other every turn', () => {
  const r = withKind(withKind(setUp(), kindId(1), { opened: day, retired: day }), kindId(2), {
    opened: day
  })
  /** @param {string[]} ids */
  const triedAll = ids =>
    ids.map(id => ({ id: problemId(id), date: day, right: false, mixed: false }))
  assert.equal(r.turn, null)
  assert.equal(nextAction(course, r, day).step, 'mixed')
  assert.equal(nextAction(course, { ...r, turn: 5 }, day).step, 'mixed')
  assert.deepEqual(nextAction(course, { ...r, turn: 4 }, day), { n: 5, step: 'example', kind: 2 })
  // the open kind needs a never-tried problem it does not hold: case 4 takes the turn
  const stuck = withKind({ ...r, turn: /** @type {const} */ (4) }, kindId(2), { part: 'alone' })
  const empty = { ...stuck, tries: triedAll(['2.01', '2.02', '2.03']) }
  assert.equal(firstRunPart(course, empty), null)
  assert.equal(nextAction(course, empty, day).step, 'mixed')
  assert.equal(firstRunPart(course, withKind(empty, kindId(2), { part: 'parsons' })), null)
  // with neither, nothing is left
  const used = {
    ...empty,
    tries: [...empty.tries, ...triedAll(['1.01', '1.02', '1.03', '1.04', '1.05'])]
  }
  assert.deepEqual(nextAction(course, used, day), { n: 6, step: 'nothing' })
})

test('case 3 and the start gate: the practice submission once every first kind is retired; then the next contest', () => {
  // nothing due, so that the cases after case 2 show
  /** @type {import('./decode.logic.js').CppRecord} */
  let r = { ...retiredTo(2), recall: {}, tests: { 0: { left: [], done: day } } }
  assert.equal(firstKindsRetired(course, r), true, 'the first section holds kinds 1 and 2 only')
  assert.equal(startGate(course, r), false)
  assert.equal(openKind(course, r)?.id, 3)
  const later = '2026-12-01'
  assert.deepEqual(nextAction(course, r, later), { n: 3, step: 'practice' })
  assert.equal(
    waitingToday(course, r, later),
    3,
    'the practice submission, mixed practice and the open kind'
  )
  r = practiceAccepted(r, later)
  assert.equal(startGate(course, r), true)
  // the start gate open: the next contest's start comes first
  assert.deepEqual(nextAction(course, r, later), { n: 1, step: 'next-contest' })
  r = nextTyped(r, '2026-12-05T13:00')
  assert.equal(contestStep(course, r, '2026-12-05'), null, 'the contest day itself')
  assert.notEqual(nextAction(course, r, '2026-12-05').n, 1)
  assert.deepEqual(nextAction(course, r, '2026-12-06'), { n: 1, step: 'record' })
  // once pasted, the next contest's start
  const pasted = { ...r, position: { ...r.position, pasted: '2026-12-06' } }
  assert.deepEqual(nextAction(course, pasted, '2026-12-06'), { n: 1, step: 'next-contest' })
  assert.equal(waitingToday(course, pasted, '2026-12-06'), 3)
})

test('the start read and a worked example read only where they stand', () => {
  const r = setUp()
  assert.throws(() => exampleRead(course, r, kindId(2), day), /the open kind/)
  const once = startRead(course, r, day)
  assert.throws(() => startRead(course, once, day), /read once/)
})

test('the place line, and the rows: the open kind opens the work list, a kind retired is done, one not reached opens nothing', () => {
  const r = retiredTo(1)
  assert.deepEqual(courseRows(course, r, '/w'), [
    { key: 1, title: 'Compute and print a value', to: undefined, done: true },
    { key: 2, title: 'Add up a sequence', to: '/w', done: false },
    { key: 3, title: 'Count the items that pass a test', to: undefined, done: false }
  ])
  const all = r.course.reduce((x, c) => withKind(x, c.kind, { retired: day }), r)
  assert.equal(place(course, all), `All ${course.kinds.length} kinds done.`)
  assert.equal(courseRows(course, all, '/w').filter(x => x.to).length, 0)
  assert.equal(firstRunPart(course, all), null)
})

test('a problem refused under the runtime is not used: not drawn, not due, its dated lines kept', () => {
  const lines = [{ date: '2026-10-01', right: false, next: '2026-10-05' }]
  const s = withKind(recordOf({ recall: { 1.01: lines, 1.02: lines } }, course), kindId(1), {
    retired: day
  })
  const r = runtimeChecked(
    setupStored(s, { user: 'learner', series: 'abc', zone: 'UTC', day }),
    about,
    [problemId('1.01')]
  )
  assert.deepEqual(dueToday(course, r, day), ['K1'])
  assert.equal(kindGives(course.kinds[0] ?? assert.fail(), r), '1.02')
  assert.deepEqual(untried(course.kinds[0] ?? assert.fail(), r), ['1.02', '1.03', '1.04', '1.05'])
  assert.deepEqual(mixedDraw(course, r), { n: 4, step: 'mixed', id: '1.02', kind: 1 })
  assert.deepEqual(r.recall['1.01'], lines)
})

test('the contest day, once the start gate is open; the first date an item comes back after today', () => {
  const retired = withKind(withKind(setUp(), kindId(1), { retired: day }), kindId(2), {
    retired: day
  })
  const typedNext = nextTyped(practiceAccepted(retired, day), '2026-10-10T13:00')
  assert.equal(contestToday(course, typedNext, '2026-10-10'), true)
  assert.equal(contestToday(course, typedNext, '2026-10-09'), false)
  assert.equal(contestToday(course, nextTyped(retired, '2026-10-10T13:00'), '2026-10-10'), false)
  assert.equal(contestToday(course, setUp(), '2026-10-10'), false)
  // on it the contest is all that waits today
  assert.equal(waitingToday(course, typedNext, '2026-10-10'), 1)
  // the contest's day is read in the stored zone: past there, though not yet on the device
  assert.deepEqual(nextAction(course, typedNext, '2026-10-10', '2026-10-11'), {
    n: 1,
    step: 'record'
  })
  assert.notDeepEqual(nextAction(course, typedNext, '2026-10-10'), { n: 1, step: 'record' })
  const lines = (/** @type {string} */ next) => [{ date: '2026-10-01', right: true, next }]
  const r = recordOf(
    { recall: { 1.01: lines('2026-10-12'), T1: lines('2026-10-09'), 1.02: lines(day) } },
    course
  )
  assert.equal(laterDate(course, r, day), '2026-10-09')
  assert.equal(laterDate(course, r, '2026-10-12'), '')
})

test('an open kind with no never-tried problem left waits for new problems: case 5 has nothing, case 4 takes the turn, its row says so', () => {
  const at = withKind(withKind(setUp(), kindId(1), { retired: day }), kindId(2), {
    opened: day,
    part: 'parsons'
  })
  const tried = (/** @type {string[]} */ ids) =>
    ids.map(id => ({ id: problemId(id), date: day, right: false, mixed: false }))
  const empty = { ...at, tries: tried(['2.01', '2.02', '2.03']), turn: /** @type {const} */ (4) }
  assert.equal(waitsForProblems(course, empty)?.id, 2)
  assert.equal(waitsForProblems(course, at), null)
  assert.equal(waitsForProblems(course, withKind(empty, kindId(2), { part: 'example' })), null)
  assert.deepEqual(nextAction(course, empty, day), { n: 4, step: 'mixed', id: '1.01', kind: 1 })
  const row = courseRows(course, empty, '/work').find(r => r.key === 2)
  assert.equal(row?.to, undefined)
  assert.equal(row?.opens, 'Opens again once Eruko adds new problems to it.')
})

test('I already know this: a never-tried problem alone in place of the first run; right retires the kind, marked known', () => {
  const r = knownStart(course, work(setUp(), day, true), kindId(1), day)
  assert.deepEqual(nextAction(course, r, day), { n: 5, step: 'alone', id: '1.01', kind: 1 })
  const right = work(r, day, true)
  assert.deepEqual(kindLine(right, kindId(1)), {
    kind: 1,
    opened: day,
    retired: day,
    part: 'alone',
    known: 'retired'
  })
  assert.deepEqual(right.recall.K1, [{ date: day, right: true, next: '2026-10-09' }])
  assert.deepEqual(kindLine(right, kindId(2)), {
    kind: 2,
    opened: day,
    retired: '',
    part: 'example'
  })
  // The flag survives a store and a read.
  assert.equal(
    kindLine(recordOf(JSON.parse(JSON.stringify(right)), course), kindId(1))?.known,
    'retired'
  )
  // Only on the open kind's worked example.
  assert.throws(() => knownStart(course, right, kindId(1), day))
})

test('I already know this, wrong: the reference solution, then the first run as usual from its worked example', () => {
  const r = knownStart(course, work(setUp(), day, true), kindId(1), day)
  let wrong = work(r, day, false)
  assert.deepEqual(kindLine(wrong, kindId(1)), {
    kind: 1,
    opened: day,
    retired: '',
    part: 'example',
    known: 'again'
  })
  assert.equal(wrong.recall['1.01']?.[0]?.right, false)
  assert.deepEqual(nextAction(course, wrong, day), { n: 5, step: 'example', kind: 1 })
  wrong = work(work(wrong, day, true), day, true)
  assert.deepEqual(nextAction(course, wrong, day), { n: 5, step: 'parsons', id: '1.02', kind: 1 })
})

test('a kind I already know this retired, wrong at its first return, opens its first run again ahead of the next kind', () => {
  const known = work(knownStart(course, work(setUp(), day, true), kindId(1), day), day, true)
  const on = '2026-10-09'
  const wrong = work(known, on, false)
  assert.deepEqual(kindLine(wrong, kindId(1)), {
    kind: 1,
    opened: day,
    retired: '',
    part: 'example',
    known: 'again'
  })
  assert.equal(wrong.recall.K1, undefined)
  assert.equal(openKind(course, wrong)?.id, 1)
  // Right at its first return it stays retired; a usual retirement never reopens.
  assert.equal(kindLine(work(known, on, true), kindId(1))?.retired, day)
  assert.equal(kindLine(work(retiredTo(1), on, false), kindId(1))?.retired, day)
})

// The changed example and the bug item, on a course whose kinds hold them.
const withBugs = courseFrom(
  // a third kind, never retired here, keeps the practice submission away
  [{ title: 'Whole programs', first: 1, last: 3 }],
  [
    {
      id: 1,
      name: 'Compute and print a value',
      after: [],
      plan: ['Print the value.'],
      problems: ['1.01', '1.02', '1.03', '1.04', '1.05'],
      trace: 'T1',
      bugs: ['B1.01', 'B1.03', 'B1.04'],
      change: true
    },
    {
      id: 2,
      name: 'Add up a sequence',
      after: [1],
      plan: ['Add each number.'],
      problems: ['2.01', '2.02', '2.03'],
      trace: 'T2',
      bugs: ['B2.01', 'B2.02'],
      change: false
    },
    { id: 3, name: 'Count', after: [2], plan: ['Count.'], problems: ['3.01'], trace: 'T3' }
  ]
)
const bugsSetUp = () =>
  setupStored(recordOf({}, withBugs), {
    user: 'learner',
    series: 'abc',
    zone: 'Europe/Copenhagen',
    day: '2026-10-01'
  })

/**
 * Answer the next action of the course with bugs as `right` says and close it.
 * @param {import('./decode.logic.js').CppRecord} r
 * @param {string} on
 * @param {boolean} right
 */
function workBugs(r, on, right) {
  const item = nextAction(withBugs, r, on)
  if (item.step === 'start') return startRead(withBugs, r, on)
  if (item.step === 'example') return exampleRead(withBugs, r, item.kind, on)
  if (item.step === 'change') return changeRead(withBugs, r, item.kind, on)
  assert.ok('id' in item && !('code' in item), `an item to answer, not ${item.step}`)
  /** @type {import('./decode.logic.js').Asked} */
  const asked = typed(item)
  const verdict = asked.step === 'trace' ? null : right ? pass : fail
  const done = answered(withBugs, r, { item: asked, right, code: '{}', verdict, day: on })
  return { ...done, position: { ...done.position, open: null } }
}

test('the first run with a changed example after the trace; after gate 3, the bug item before the next kind opens', () => {
  let r = bugsSetUp()
  const steps = []
  // the first run's parts only: step 4 takes every turn
  for (let i = 0; i < 7; i++) {
    steps.push(nextAction(withBugs, { ...r, turn: 4 }, day).step)
    r = workBugs({ ...r, turn: 4 }, day, true)
  }
  assert.deepEqual(steps, ['start', 'example', 'trace', 'change', 'parsons', 'alone', 'bug'])
  // the parsons source 1.01 and the problem alone 1.02 are tried: the bug item on 1.01 comes first
  assert.deepEqual(r.bugs, [{ id: 'B1.01', date: day, right: true }])
  // the bug item writes the kind's bug line, its first; then the next kind opens, with no changed example
  assert.deepEqual(r.recall.B1, [{ date: day, right: true, next: '2026-10-09' }])
  assert.deepEqual(kindLine(r, kindId(2)), { kind: 2, opened: day, retired: '', part: 'example' })
  assert.equal(kindLine(r, kindId(1))?.part, 'alone')
  r = workBugs({ ...workBugs({ ...r, turn: 4 }, day, true), turn: 4 }, day, true)
  assert.equal(kindLine(r, kindId(2))?.part, 'parsons')
})

test('gate 3 holds the next kind closed while the bug item waits; the item is asked before any other first-run part', () => {
  let r = bugsSetUp()
  for (let i = 0; i < 6; i++) r = workBugs(r, day, true)
  assert.equal(kindLine(r, kindId(1))?.part, 'bug')
  assert.equal(kindLine(r, kindId(2))?.opened, '')
  assert.deepEqual(nextAction(withBugs, { ...r, turn: 4 }, day), {
    n: 5,
    step: 'bug',
    id: 'B1.01',
    kind: 1
  })
  // its kind is not drawn by mixed practice while its first bug item waits
  assert.equal(bugDraw(withBugs, r), null)
  // wrong: the line says so, and the same item comes back the next day
  const wrong = workBugs({ ...r, turn: 4 }, day, false)
  assert.equal(wrong.recall.B1?.[0]?.next, '2026-10-09')
  assert.equal(bugGives(withBugs.kinds[0] ?? assert.fail(), wrong), 'B1.01')
})

test('Bug per kind: right on its day, the next bug item; once each is answered, the one answered longest ago', () => {
  const kind = withBugs.kinds[0] ?? assert.fail()
  const r = withKind(bugsSetUp(), kindId(1), { retired: day })
  assert.equal(bugGives(kind, r), 'B1.01')
  /** @param {[string, string, boolean][]} rows */
  const answeredAs = rows => ({
    ...r,
    bugs: typed(rows.map(([id, date, right]) => ({ id, date, right })))
  })
  assert.equal(bugGives(kind, answeredAs([['B1.01', day, true]])), 'B1.03')
  const all = answeredAs([
    ['B1.03', '2026-10-01', true],
    ['B1.01', '2026-10-02', true],
    ['B1.04', '2026-10-03', true]
  ])
  assert.equal(bugGives(kind, all), 'B1.03')
  // a due bug is asked through case 2 and writes the kind's bug line
  const due = { ...all, recall: { B1: [{ date: '2026-10-01', right: true, next: day }] } }
  const item = nextAction(withBugs, due, day)
  assert.deepEqual(item, { n: 2, step: 'recall', id: 'B1.03', kind: 1 })
  const done = answered(withBugs, due, {
    item: typed(item),
    right: true,
    code: '{}',
    verdict: pass,
    day
  })
  assert.equal(done.recall.B1?.length, 2)
  assert.deepEqual(done.bugs.at(-1), { id: 'B1.03', date: day, right: true })
  assert.deepEqual(done.runs, [])
})

test('mixed practice: every other turn of step 3 a never-tried bug item of the kind answered longest ago; never counted as a try', () => {
  const r = withKind(withKind(bugsSetUp(), kindId(1), { retired: day }), kindId(2), {
    retired: day
  })
  assert.equal(nextAction(withBugs, r, day).step, 'mixed')
  // the first turn takes a problem, and passes the next to a bug item
  const p = nextAction(withBugs, r, day)
  assert.deepEqual(p, { n: 4, step: 'mixed', id: '1.01', kind: 1 })
  const afterProblem = answered(withBugs, r, {
    item: typed(p),
    right: true,
    code: '',
    verdict: pass,
    day
  })
  assert.equal(afterProblem.bugTurn, true)
  // step 3's next turn, after a part of step 4
  const b = nextAction(
    withBugs,
    { ...afterProblem, turn: 5, position: { ...afterProblem.position, open: null } },
    day
  )
  assert.deepEqual(b, { n: 4, step: 'mixed', id: 'B1.01', kind: 1 })
  const afterBug = answered(withBugs, afterProblem, {
    item: typed(b),
    right: true,
    code: '{}',
    verdict: pass,
    day
  })
  assert.equal(afterBug.bugTurn, false)
  assert.equal(afterBug.tries.length, 1)
  // its first answer writes its kind's first bug line; kind 1's bug was answered, so kind 2's is drawn next
  assert.equal(afterBug.recall.B1?.length, 1)
  assert.deepEqual(bugDraw(withBugs, afterBug), { n: 4, step: 'mixed', id: 'B2.01', kind: 2 })
  // right before its kind's bug is due writes no line; wrong writes one
  const later = '2026-10-03'
  const early = answered(withBugs, afterBug, {
    item: typed({ ...b, id: 'B1.03' }),
    right: true,
    code: '{}',
    verdict: pass,
    day: later
  })
  assert.equal(early.recall.B1?.length, 1)
  const missed = answered(withBugs, afterBug, {
    item: typed({ ...b, id: 'B1.03' }),
    right: false,
    code: '{}',
    verdict: fail,
    day: later
  })
  assert.equal(missed.recall.B1?.at(-1)?.next, '2026-10-04')
})

test('a bug item answered wrong in the first run: no other of its kind in mixed practice, and it comes back the next day', () => {
  const kind = withBugs.kinds[0] ?? assert.fail()
  let r = bugsSetUp()
  for (let i = 0; i < 6; i++) r = workBugs(r, day, true)
  const wrong = workBugs({ ...r, turn: 4 }, day, false)
  assert.equal(bugDraw(withBugs, wrong), null)
  assert.equal(bugGives(kind, wrong), 'B1.01')
})

test('the section test: seven days after a section is done, after what is due; a miss writes its line, comes back fresh after the others, and its kind is due the next day', () => {
  const retired = retiredTo(2)
  // two never-tried problems left in each kind, so a miss has a fresh one to come back as
  const done = {
    ...retired,
    tries: retired.tries.filter(x => ['1.01', '1.02', '2.01'].includes(x.id))
  }
  // the kinds' returns set far off, so nothing is due when the test opens
  const far = [{ date: day, right: true, next: '2027-06-01' }]
  /** @type {import('./decode.logic.js').CppRecord} */
  let r = { ...done, recall: { ...done.recall, K1: far, K2: far, T1: far, T2: far } }
  assert.equal(testItem(course, r, '2026-10-14'), null)
  const item = testItem(course, r, '2026-10-15')
  assert.ok(item && item.section === 0)
  assert.deepEqual(nextAction(course, r, '2026-10-15'), item)
  const asked = { n: 2, step: 'test', id: item.id, kind: item.kind, section: 0 }
  /** @param {import('./decode.logic.js').CppRecord} x @param {boolean} right */
  const answer = (x, right) => {
    const at = testItem(course, x, '2026-10-15') ?? assert.fail('a test item')
    const out = answered(course, x, {
      item: at,
      right,
      code: '',
      verdict: right ? pass : fail,
      day: '2026-10-15'
    })
    return { ...out, position: { ...out.position, open: null } }
  }
  assert.deepEqual(testItem(course, r, '2026-10-15'), asked)
  r = answer(r, false)
  assert.equal(r.recall[item.id]?.at(-1)?.next, '2026-10-16')
  assert.ok(dueToday(course, r, '2026-10-16').includes(`K${item.kind}`))
  const left = r.tests?.[0]?.left ?? []
  assert.equal(left.length, 2)
  assert.ok(course.kinds.find(k => k.id === item.kind)?.problems.some(id => id === left.at(-1)))
  while (r.tests?.[0]?.left.length) r = answer(r, true)
  assert.equal(r.tests?.[0]?.done, '2026-10-15')
  assert.equal(testItem(course, r, '2026-10-16'), null)
  // its row on the unit page: the date it opens, then open, then done
  assert.match(
    testRows(testSections(course, done), {}, '2026-10-09', '/w')[0]?.[0]?.opens ?? '',
    /^opens on 15/
  )
})

test('where an item stands: a kind with its step, a question of the day counted, a miss asked again, mixed practice with no kind named', () => {
  const at = (/** @type {import('./decode.logic.js').CppRecord} */ r, on = day) => itemPlace(course, r, nextAction(course, r, on), on)
  let r = setUp()
  assert.equal(at(r), 'Compute and print a value, step 1 of 6')
  r = work(r, day, true)
  assert.equal(at(r), 'Compute and print a value, step 2 of 6')
  assert.equal(at(recordOf({}, course)), 'Compute and print a value, step 1 of 4')
  assert.equal(at(retiredTo(1)), 'Mixed practice')
  r = retiredTo(2)
  const later = '2027-06-01'
  const due = dueToday(course, r, later).length
  assert.ok(due > 2)
  assert.equal(at(r, later), `Question 1 of ${due}`)
  // the answer keeps the question's number; the next is one on, right or wrong
  const item = nextAction(course, r, later)
  const judged = answered(course, r, { item: typed(item), right: false, code: '', verdict: null, day: later })
  assert.equal(at(judged, later), `Question 1 of ${due}`)
  r = work(r, later, false)
  for (let n = 2; n <= due; n++) {
    assert.equal(at(r, later), `Question ${n} of ${due}`)
    r = work(r, later, true)
  }
  assert.equal(at(r, later), 'Asked again, 1 question left')
})

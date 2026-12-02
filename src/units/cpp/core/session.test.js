// The C++ session step (src/units/cpp/core/session.logic.js): what each move and each reply does
// to the record and which effects it asks for; a reply after its item was stopped changes
// nothing; and one stored log of events (Setup, the first kind's first run with a submit stopped,
// a Parsons problem, a stale reply, "No further step") replayed to its stored record, byte for byte.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RUNNER_DOWN, step } from './session.logic.js'
import { courseFrom, kindId } from './decode.logic.js'
import { recordOf, withKind } from './record.logic.js'
import { nextAction } from './next.logic.js'

/**
 * @template T
 * @param {unknown} value
 * @returns {T}
 */
const typed = value => /** @type {T} */ (value)

const course = courseFrom(
  [{ title: 'Whole programs', first: 1, last: 1 }],
  [
    {
      id: 1,
      name: 'Compute and print a value',
      after: [],
      plan: ['Print the value.'],
      problems: ['1.01', '1.02', '1.03', '1.04'],
      trace: 'T1'
    },
    {
      id: 2,
      name: 'Read a line of input and print a result',
      after: [1],
      plan: ['Print the length.'],
      problems: ['2.01'],
      trace: 'T2'
    }
  ]
)
const day = '2026-10-08'
const fresh = () => recordOf({}, course)
const tests = [
  { input: '2 3\n', output: '6\n' },
  { input: '4 5\n', output: '20\n' }
]
/** @param {string[]} outputs */
const reply = outputs => ({
  compiled: /** @type {const} */ (true),
  runs: outputs.map(stdout => ({ stdout, stderr: '', exit: 0, signal: null, finished: true }))
})
/** @type {import('./decode.logic.js').Asked} */
const alone = typed({ n: 5, step: 'alone', id: '1.02', kind: 1 })

/**
 * The record after a list of events, from `r`.
 * @param {readonly import('./session.logic.js').Event[]} events
 * @param {import('./decode.logic.js').CppRecord} [r]
 */
const after = (events, r = fresh()) => events.reduce((x, e) => step(course, x, e).state, r)

/** @type {readonly import('./session.logic.js').Event[]} */
const LOG = typed([
  {
    t: 'setup-stored',
    user: 'learner',
    series: 'abc',
    zone: 'Europe/Copenhagen',
    day: '2026-10-07'
  },
  { t: 'start-read', day },
  { t: 'example-read', kind: 1, day },
  {
    t: 'trace-answered',
    item: { n: 5, step: 'trace', id: 'T1', kind: 1 },
    trace: {
      id: 'T1',
      lines: [],
      columns: ['a'],
      inputs: ['2\n', '3\n'],
      rows: [{ line: 5, values: ['2'] }],
      output: '9\n'
    },
    cells: [['5', ' 2 ']],
    output: '9',
    day
  },
  { t: 'next' },
  { t: 'submit', item: { n: 5, step: 'parsons', id: '1.01', kind: 1 }, code: 'parsons', tests },
  {
    t: 'submitted',
    item: { n: 5, step: 'parsons', id: '1.01', kind: 1 },
    code: 'parsons',
    tests,
    reply: reply(['6\n', '21\n']),
    day
  },
  { t: 'next' },
  { t: 'code-kept', item: alone, code: 'int main() {' },
  { t: 'run-examples', item: alone, code: 'int main() {}', tests: tests.slice(0, 1) },
  {
    t: 'examples-ran',
    item: alone,
    reply: { compiled: false, error: "main.cpp:1:13: error: expected '}'" }
  },
  { t: 'submit', item: alone, code: 'int main() { loop(); }', tests },
  { t: 'stop', item: alone, total: 2, day },
  {
    t: 'submitted',
    item: alone,
    code: 'int main() { loop(); }',
    tests,
    reply: reply(['6\n', '20\n']),
    day
  },
  { t: 'next' },
  {
    t: 'no-further-step',
    item: { n: 5, step: 'parsons', id: '1.03', kind: 1 },
    code: '',
    day: '2026-10-09'
  }
])

const STATE = `{
 "runtime": {
  "language": "C++23",
  "name": "g++",
  "version": "g++ (GCC) 16.2.0",
  "refused": []
 },
 "server": {
  "name": "AtCoder",
  "language": "C++23 (GCC 15.2.0)",
  "user": "learner",
  "series": "abc",
  "zone": "Europe/Copenhagen",
  "next": "",
  "from": "2026-10-07"
 },
 "course": [
  {
   "kind": 1,
   "opened": "2026-10-08",
   "retired": "",
   "part": "alone"
  },
  {
   "kind": 2,
   "opened": "",
   "retired": "",
   "part": "example"
  }
 ],
 "recall": {
  "T1": [
   {
    "date": "2026-10-08",
    "right": true,
    "next": "2026-10-09"
   }
  ],
  "1.02": [
   {
    "date": "2026-10-08",
    "right": false,
    "next": "2026-10-09"
   }
  ]
 },
 "tries": [
  {
   "id": "1.01",
   "date": "2026-10-08",
   "right": false,
   "mixed": false
  },
  {
   "id": "1.02",
   "date": "2026-10-08",
   "right": false,
   "mixed": false
  },
  {
   "id": "1.03",
   "date": "2026-10-09",
   "right": false,
   "mixed": false
  }
 ],
 "bugs": [],
 "bugTurn": false,
 "runs": [
  {
   "id": "1.01",
   "date": "2026-10-08",
   "passed": 1,
   "total": 2,
   "code": "parsons"
  },
  {
   "id": "1.02",
   "date": "2026-10-08",
   "passed": 0,
   "total": 2,
   "code": "int main() { loop(); }"
  }
 ],
 "contests": [],
 "practice": "",
 "readings": [],
 "position": {
  "open": {
   "n": 5,
   "step": "parsons",
   "id": "1.03",
   "kind": 1,
   "code": "",
   "right": false,
   "verdict": null
  },
  "pasted": "",
  "shown": 1
 },
 "sessions": [
  "2026-10-08",
  "2026-10-09"
 ],
 "turn": 5,
 "track": [],
 "trackTries": [],
 "trackTurn": null,
 "side": {
  "day": "2026-10-09",
  "side": "course"
 },
 "pin": null,
 "trackReading": {
  "round": 0,
  "task": 0,
  "at": 0,
  "wrong": [],
  "done": "",
  "reopened": []
 }
}
`

test('a stored log of events replays to its stored record, byte for byte', () => {
  const state = after(LOG)
  assert.equal(`${JSON.stringify(state, null, 1)}\n`, STATE)
})

test('a run begun asks the runner, and its reply comes back to the item still running it', () => {
  const run = step(course, fresh(), { t: 'submit', item: alone, code: 'x', tests })
  assert.deepEqual(run.effects, [
    { t: 'run', item: alone, code: 'x', program: 'x', tests, why: 'submit' }
  ])
  assert.deepEqual(run.state.position.open, { ...alone, code: 'x', running: 'submit', ran: null })
  const right = step(course, run.state, {
    t: 'submitted',
    item: alone,
    code: 'x',
    tests,
    reply: reply(['6\n', '20 \n']),
    day
  })
  assert.deepEqual(right.effects, [{ t: 'say', text: 'Right.' }])
  assert.deepEqual(right.state.position.open, {
    ...alone,
    code: 'x',
    right: true,
    verdict: { passed: 2, total: 2, failed: null, error: '' }
  })
  // a reply to an item no longer running changes nothing
  assert.deepEqual(
    step(course, right.state, {
      t: 'submitted',
      item: alone,
      code: 'x',
      tests,
      reply: reply([]),
      day
    }),
    { state: right.state, effects: [] }
  )
  assert.deepEqual(step(course, fresh(), { t: 'examples-ran', item: alone, reply: reply([]) }), {
    state: fresh(),
    effects: []
  })
  const examples = step(course, fresh(), { t: 'run-examples', item: alone, code: 'y', tests })
  assert.equal(examples.effects[0]?.t === 'run' && examples.effects[0].why, 'examples')
  const ran = step(course, examples.state, {
    t: 'examples-ran',
    item: alone,
    reply: reply(['6\n'])
  }).state
  assert.deepEqual(ran.position.open, { ...alone, code: 'y', running: null, ran: reply(['6\n']) })
})

test("a due kind's problem checked: the kind's line from its answer, the problem's own only when wrong, a never-tried one a mixed first try", () => {
  const on = '2026-10-09'
  /** @type {import('./decode.logic.js').CppRecord} */
  const due = typed({
    ...withKind(fresh(), kindId(1), { retired: day }),
    recall: { K1: [{ date: day, right: true, next: on }] },
    tries: [{ id: '1.01', date: day, right: true, mixed: false }]
  })
  const setUp = step(course, due, {
    t: 'setup-stored',
    user: 'learner',
    series: 'abc',
    zone: 'UTC',
    day
  }).state
  const ready = {
    ...setUp,
    runtime: { language: 'C++23', name: 'g++', version: '16', refused: [] }
  }
  /** @type {import('./decode.logic.js').Asked} */
  const item = typed({ n: 2, step: 'recall', id: '1.02', kind: 1 })
  assert.deepEqual(nextAction(course, ready, on), item)
  const checked = (/** @type {string[]} */ outputs) =>
    after(
      [
        { t: 'submit', item, code: 'x', tests },
        { t: 'submitted', item, code: 'x', tests, reply: reply(outputs), day: on }
      ],
      ready
    )
  const right = checked(['6\n', '20\n'])
  assert.equal(right.recall.K1?.at(-1)?.right, true)
  assert.equal(right.recall['1.02'], undefined)
  assert.deepEqual(right.tries.at(-1), { id: '1.02', date: on, right: true, mixed: true })
  const wrong = checked(['6\n', '21\n'])
  assert.deepEqual(
    [wrong.recall.K1?.at(-1)?.next, wrong.recall['1.02']?.at(-1)?.next],
    ['2026-10-10', '2026-10-10']
  )
})

test('"Stop" counts a submit running as wrong, and only stops a run on the examples', () => {
  const running = step(course, fresh(), { t: 'submit', item: alone, code: 'x', tests }).state
  const stopped = step(course, running, { t: 'stop', item: alone, total: 2, day })
  assert.deepEqual(stopped.effects, [{ t: 'stop' }, { t: 'say', text: 'Wrong.' }])
  assert.deepEqual(stopped.state.runs, [{ id: '1.02', date: day, passed: 0, total: 2, code: 'x' }])
  const examples = step(course, fresh(), { t: 'run-examples', item: alone, code: 'y', tests }).state
  const off = step(course, examples, { t: 'stop', item: alone, total: 2, day })
  assert.deepEqual(off.effects, [{ t: 'stop' }])
  assert.equal(
    off.state.position.open &&
      'running' in off.state.position.open &&
      off.state.position.open.running,
    null
  )
  assert.deepEqual(step(course, fresh(), { t: 'stop', item: alone, total: 2, day }), {
    state: fresh(),
    effects: [{ t: 'stop' }]
  })
})

test('the runner not answering says so, and the item waits with its program', () => {
  const running = step(course, fresh(), { t: 'submit', item: alone, code: 'x', tests }).state
  const down = step(course, running, { t: 'runner-down', item: alone })
  assert.deepEqual(down.effects, [{ t: 'say', text: RUNNER_DOWN }])
  assert.deepEqual(down.state.position.open, { ...alone, code: 'x', running: null, ran: null })
  assert.equal(nextAction(course, down.state, day), down.state.position.open)
})

test('the contest record pasted opens the reading screen before the first reading; practice comes after the whole-program kinds', () => {
  assert.throws(
    () => step(course, fresh(), { t: 'practice-accepted', day }),
    /every first kind is retired/
  )
  assert.throws(
    () => step(course, fresh(), { t: 'record-pasted', rows: [], day }),
    /start gate is open/
  )
  const set = after([
    {
      t: 'setup-stored',
      user: 'learner',
      series: 'abc',
      zone: 'UTC',
      day
    }
  ])
  const retired = withKind(set, kindId(1), { retired: day })
  const open = after(
    [
      { t: 'practice-accepted', day: '2026-12-01' },
      { t: 'next-typed', next: '2026-12-05T13:00' }
    ],
    retired
  )
  assert.equal(open.practice, '2026-12-01')
  assert.equal(open.server?.next, '2026-12-05T13:00')
  const rows = [
    { contest: 'ABC 430', date: '2026-11-28', performance: 900 },
    { contest: 'ABC 431', date: '2026-12-05', performance: 712 }
  ]
  const pasted = after(
    [
      { t: 'record-pasted', rows, day: '2026-12-06' },
      { t: 'record-pasted', rows, day: '2026-12-06' }
    ],
    open
  )
  assert.deepEqual(
    pasted.contests,
    [rows[1]],
    'a contest before the start gate opened is not kept, and none twice'
  )
  assert.deepEqual(pasted.position, {
    open: { n: 1, step: 'reading' },
    pasted: '2026-12-06',
    shown: 1
  })
  const typedNext = after(
    [{ t: 'next' }, { t: 'series-typed', series: 'arc', day: '2026-12-06' }],
    pasted
  )
  assert.equal(typedNext.server?.from, '2026-12-06')
  assert.deepEqual(nextAction(course, typedNext, '2026-12-06'), { n: 1, step: 'next-contest' })
})

test('the runtime change step stores the new runtime and the problems it refuses', () => {
  const set = after(LOG.slice(0, 1))
  const about = { compiler: 'g++', version: 'g++ (GCC) 17.1.0', standard: 'c++23' }
  const checked = step(course, set, { t: 'runtime-checked', about, refused: typed(['1.01']) })
  assert.deepEqual(checked.effects, [])
  assert.deepEqual(checked.state.runtime?.refused, ['1.01'])
  assert.equal(checked.state.runtime?.version, 'g++ (GCC) 17.1.0')
})

test('a trace item answered keeps what was typed with its verdict', () => {
  const trace = typed({
    id: 'T1',
    lines: [],
    columns: ['a'],
    inputs: ['2\n', '3\n'],
    rows: [{ line: 5, values: ['2'] }],
    output: '9\n'
  })
  const item = typed({ n: 2, step: 'recall', id: 'T1', kind: 1 })
  const r = step(course, fresh(), {
    t: 'trace-answered',
    item,
    trace,
    cells: [['5', '2']],
    output: '9',
    day
  })
  const open = r.state.position.open
  assert.equal(open && 'code' in open ? open.code : '', '{"cells":[["5","2"]],"output":"9"}')
})

test('a run no page waits on any more is let go, its program kept; with nothing running it changes nothing', () => {
  const running = step(course, fresh(), { t: 'submit', item: alone, code: 'x', tests }).state
  const lost = step(course, running, { t: 'run-lost', item: alone })
  assert.deepEqual(lost, {
    state: {
      ...running,
      position: { ...running.position, open: { ...alone, code: 'x', running: null, ran: null } }
    },
    effects: []
  })
  assert.deepEqual(step(course, fresh(), { t: 'run-lost', item: alone }), {
    state: fresh(),
    effects: []
  })
})

test('Change set-up stores the user name and time zone again, and keeps the rest of the record', () => {
  const r = after(LOG)
  const changed = step(course, r, {
    t: 'setup-changed',
    user: 'other',
    zone: 'Asia/Tokyo'
  })
  assert.deepEqual(changed.effects, [])
  assert.deepEqual(changed.state, {
    ...r,
    server: r.server && { ...r.server, user: 'other', zone: 'Asia/Tokyo' }
  })
  assert.throws(
    () => step(course, fresh(), { t: 'setup-changed', user: 'x', zone: 'UTC' }),
    /server is stored/
  )
})

test('each "Next" on the filled trace shows one more row, kept in the record so a reload keeps it', () => {
  const r = after([{ t: 'start-row' }, { t: 'start-row' }])
  assert.equal(r.position.shown, 3)
  assert.equal(recordOf(JSON.parse(JSON.stringify(r)), course).position.shown, 3)
  assert.equal(recordOf({ position: { shown: 'x' } }, course).position.shown, 1)
})

test('a contest day takes no turn: an answer that day keeps the side of the session before it', () => {
  /** @type {import('./decode.logic.js').CppRecord} */
  const r = typed({
    ...fresh(),
    course: course.kinds.map(k => ({ ...fresh().course[0], kind: k.id, retired: '2026-10-01' })),
    practice: '2026-10-02',
    server: {
      name: 'AtCoder',
      user: 'u',
      series: 'abc',
      language: 'C++23',
      zone: 'UTC',
      next: `${day}T12:00`,
      from: ''
    },
    side: { day: '2026-10-07', side: 'track' }
  })
  const s = step(course, r, { t: 'start-read', day }).state
  assert.deepEqual(s.side, { day: '2026-10-07', side: 'track' })
})

test('a bug item runs the program in its editor; right only with its line and its cause right at the first press and every test passed', () => {
  /** @type {import('./decode.logic.js').Asked} */
  const item = typed({ n: 5, step: 'bug', id: 'B1.01', kind: 1 })
  /** @type {import('./decode.logic.js').Bug} */
  const bug = typed({
    id: 'B1.01',
    problem: '1.01',
    line: 4,
    wrong: '    int a {1};',
    cause: 'start',
    causes: ['bound', 'start', 'negate', 'step'],
    test: { input: '2 3\n', expected: '6\n', given: '7\n' }
  })
  const r = withKind(fresh(), kindId(1), { retired: day, part: 'bug' })
  /** @param {number} line @param {number} cause */
  const code = (line, cause) => JSON.stringify({ line, cause, program: 'fixed' })
  const run = step(course, r, { t: 'submit', item, code: code(4, 1), tests, bug })
  assert.deepEqual(run.effects, [
    { t: 'run', item, code: code(4, 1), program: 'fixed', tests, why: 'submit', bug }
  ])
  /** @param {string} c */
  const judgedAs = c =>
    step(course, step(course, r, { t: 'submit', item, code: c, tests, bug }).state, {
      t: 'submitted',
      item,
      code: c,
      tests,
      reply: reply(['6\n', '20\n']),
      day,
      bug
    }).state
  const right = judgedAs(code(4, 1))
  assert.equal(
    right.position.open && 'right' in right.position.open && right.position.open.right,
    true
  )
  // the kind's bug line, its first; the item answered; no submit kept as a problem's
  assert.deepEqual(right.recall.B1, [{ date: day, right: true, next: '2026-10-09' }])
  assert.deepEqual(right.bugs, [{ id: 'B1.01', date: day, right: true }])
  assert.deepEqual(right.runs, [])
  const wrongCause = judgedAs(code(4, 0))
  assert.equal(wrongCause.recall.B1?.[0]?.right, false)
  const wrongLine = judgedAs(code(5, 1))
  assert.equal(wrongLine.recall.B1?.[0]?.right, false)
})

test('the changed example done moves the open kind to its Parsons problem and writes no line', () => {
  const r = withKind(fresh(), kindId(1), { opened: day, part: 'change' })
  const done = step(course, r, { t: 'change-read', kind: kindId(1), day }).state
  assert.equal(done.course[0]?.part, 'parsons')
  assert.deepEqual(done.recall, {})
})

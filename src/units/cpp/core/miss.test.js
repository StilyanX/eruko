import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorLine, notesOf, stepsOf } from './miss.logic.js'

const trace = /** @type {import('./decode.logic.js').Trace} */ (
  /** @type {unknown} */ ({
    id: 'T1',
    lines: ['int first {0};', 'int second {0};', 'std::cin >> first >> second;', 'std::println("{}", first + second);'],
    columns: ['first', 'second'],
    inputs: ['-5 6\n', '1 2\n'],
    rows: [
      { line: 1, values: ['0', ''] },
      { line: 2, values: ['0', '0'] },
      { line: 3, values: ['-5', '6'] },
      { line: 4, values: ['-5', '6'] }
    ],
    output: '3\n'
  })
)
const right = [['1', '0', ''], ['2', '0', '0'], ['3', '-5', '6'], ['4', '-5', '6']]

test('a right table has nothing to read; after "I do not know" every row is read, with what it leaves', () => {
  assert.deepEqual(stepsOf(trace, right), [])
  assert.deepEqual(
    stepsOf(trace, []).map(s => [s.at, s.holds, s.wrote]),
    [[0, 'first 0', undefined], [1, 'second 0', undefined], [2, 'first -5, second 6', undefined], [3, 'first -5, second 6', undefined]]
  )
})

test('a wrong cell is told as written and as it is, on its own row alone', () => {
  const cells = right.map((r, i) => (i === 2 ? ['3', '-5', ''] : r))
  assert.deepEqual(stepsOf(trace, cells), [
    { at: 2, before: 1, holds: 'first -5, second 6', wrote: 'second empty', answer: 'second 6' }
  ])
})

test('a wrong line is told as the program reads, and every row after it is read', () => {
  const steps = stepsOf(trace, right.map((r, i) => (i === 1 ? ['3', '-5', '6'] : r)))
  assert.deepEqual(steps[0], {
    at: 1, before: 0, holds: 'second 0', next: true, wrote: 'std::cin >> first >> second;', answer: 'int second {0};'
  })
  assert.deepEqual(steps.slice(1).map(s => [s.at, s.wrote]), [[2, undefined], [3, undefined]])
})

test('the labels over one line are one note, with the lines up to the next or the frame', () => {
  const code = {
    lines: ['int main()', '{', 'int a {0};', '', 'std::cin >> a;', 'std::println("{}", a);', '}'],
    frame: [0, 1, 6],
    labels: /** @type {const} */ ([
      { at: 2, level: 1, text: 'Read.' },
      { at: 2, level: 2, text: 'With cin.' },
      { at: 5, level: 1, text: 'Print.' }
    ]),
    blanks: []
  }
  assert.deepEqual(notesOf(code), [
    { texts: ['Read.', 'With cin.'], lines: [2, 4] },
    { texts: ['Print.'], lines: [5] }
  ])
})

test("the line of the learner's file a compiler or a sanitizer names, never a header's", () => {
  assert.equal(errorLine("main.cpp: In function 'int main()':\nmain.cpp:7:13: error: expected ';'"), 6)
  assert.equal(errorLine('main.cpp:4:12: runtime error: shift exponent'), 3)
  assert.equal(errorLine('/usr/include/x.h:1:1: error: z'), null)
  assert.equal(errorLine('terminate called'), null)
})

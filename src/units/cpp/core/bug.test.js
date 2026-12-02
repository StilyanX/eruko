// The bug item and the changed example once built: each cause's words, the faulty program, when a
// bug item is right, the worked example's group a line stands in, and a prediction set line by
// line against what the program prints.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CAUSES,
  bugRight,
  causeWords,
  faultyLines,
  groupAt,
  groupOf,
  linesCompared,
  shownTest
} from './bug.logic.js'

/**
 * @template T
 * @param {unknown} value
 * @returns {T}
 */
const typed = value => /** @type {T} */ (value)

/** @type {import('./decode.logic.js').Code} */
const solution = typed({
  lines: [
    '#include <iostream>',
    'int main()',
    '{',
    '    int count {0};',
    '    for (int i {0}; i < 3; ++i) {',
    '        ++count;',
    '    }',
    '    std::cout << count;',
    '}'
  ],
  frame: [0, 1, 2, 8],
  labels: [
    { at: 3, level: 1, text: 'Start the count at zero.' },
    { at: 4, level: 1, text: 'Count each number.' },
    { at: 5, level: 2, text: 'Add one.' },
    { at: 7, level: 1, text: 'Print the count.' }
  ],
  blanks: []
})
/** @type {import('./decode.logic.js').Bug} */
const bug = typed({
  id: 'B7.01',
  problem: '7.01',
  line: 3,
  wrong: '    int count {1};',
  cause: 'start',
  causes: ['bound', 'start', 'negate', 'step'],
  test: { input: '', expected: '3', given: '4' }
})
const pass = { passed: 2, total: 2, failed: null, error: '' }
const fail = { passed: 1, total: 2, failed: null, error: '' }

test('each cause has its own words', () => {
  const words = CAUSES.map(causeWords)
  assert.equal(new Set(words).size, CAUSES.length)
  assert.equal(causeWords('start'), 'It starts at the wrong value.')
})

test('the faulty program is the reference with the one line at fault', () => {
  const lines = faultyLines(typed({ solution }), bug)
  assert.equal(lines[3], '    int count {1};')
  assert.deepEqual(
    lines.filter((l, i) => l !== solution.lines[i]),
    ['    int count {1};']
  )
})

test('a bug item is right when the line, the cause and the fix are all right at the first try', () => {
  const form = { line: 3, cause: 1, program: '' }
  assert.equal(bugRight(bug, form, pass), true)
  assert.equal(bugRight(bug, { ...form, line: 4 }, pass), false)
  assert.equal(bugRight(bug, { ...form, cause: 0 }, pass), false)
  assert.equal(bugRight(bug, { ...form, cause: null }, pass), false)
  assert.equal(bugRight(bug, form, fail), false)
})

test("a line's first-level group, and that group's label and lines up to the next group or the frame", () => {
  assert.equal(groupAt(solution, 5), 1)
  assert.equal(groupAt(solution, 2), -1)
  assert.deepEqual(groupOf(solution, 1), {
    label: { at: 4, level: 1, text: 'Count each number.' },
    lines: ['    for (int i {0}; i < 3; ++i) {', '        ++count;', '    }']
  })
  assert.deepEqual(groupOf(solution, 2)?.lines, ['    std::cout << count;'])
  assert.equal(groupOf(solution, 5), null)
})

test('a prediction against what the program prints: the same by the test rule, else the lines that differ', () => {
  assert.deepEqual(linesCompared('12\n3  \n', '12\n3\n\n'), {
    same: true,
    differ: [],
    lines: [
      ['12', '12'],
      ['3  ', '3']
    ]
  })
  assert.deepEqual(linesCompared('12\n4', '12\n3').differ, [2])
  assert.deepEqual(linesCompared('12', '12\n3').differ, [2])
  assert.deepEqual(linesCompared('1\n2\n3', '1').differ, [2, 3])
  assert.equal(linesCompared('12', '13').same, false)
})

test("a call that must throw is said again in the page's words; any other test is shown as kept", () => {
  const throws = {
    input: 'f(0)',
    expected: 'throws domain_error',
    given: 'throws no such exception'
  }
  assert.deepEqual(shownTest(throws), throws)
  const plain = { input: '1', expected: '2', given: '3' }
  assert.deepEqual(shownTest(plain), plain)
})

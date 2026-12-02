// The faults and changes scripts/lib/cpp-mutate.mjs proposes for one line of C++, the parts of the
// language a fault adds, and the Bug entry rule read from outcomes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bugEnters,
  callChangesIn,
  changesIn,
  codeOf,
  faultsIn,
  partsUsed
} from '../scripts/lib/cpp-mutate.mjs'

/** @param {string} line */
const byCause = line => Object.fromEntries(faultsIn(line).map(f => [f.cause, f.text.trim()]))

test('a loop header takes a start value, a bound, a test turned or facing the other way, and an update', () => {
  assert.deepEqual(byCause('    for (int index {0}; index < n; ++index) {'), {
    start: 'for (int index {1}; index < n; ++index) {',
    bound: 'for (int index {0}; index <= n; ++index) {',
    negate: 'for (int index {0}; index >= n; ++index) {',
    side: 'for (int index {0}; index > n; ++index) {',
    direction: 'for (int index {0}; index < n; --index) {',
    step: 'for (int index {0}; index < n; index += 2) {',
    variable: 'for (int index {0}; index < n; ++n) {',
    negative: 'for (unsigned index {0}; index < n; ++index) {',
    small: 'for (char index {0}; index < n; ++index) {'
  })
})

test('a test against a number or a character takes the wrong value; two tests take the wrong join', () => {
  assert.equal(byCause('        if (number < 0) {').value, 'if (number < 1) {')
  const f = byCause("    if (c >= 'a' && c <= 'z') {")
  assert.equal(f.value, "if (c >= 'b' && c <= 'z') {")
  assert.equal(f.join, "if (c >= 'a' || c <= 'z') {")
  // a test with no comparison is turned around whole
  assert.equal(byCause('        if (seen.contains(letter)) {').negate, 'if (!seen.contains(letter)) {')
  assert.equal(byCause("        if (character == ' ') {").value, "if (character == '_') {")
  // a string or a character a variable starts at
  assert.equal(byCause('    std::string result {""};').start, 'std::string result {" "};')
})

test('an update the other way, set in place of updated, and a step one more', () => {
  assert.deepEqual(byCause('        total += number;'), {
    direction: 'total -= number;',
    replace: 'total = number;',
    variable: 'total += total;'
  })
  assert.deepEqual(byCause('    count += 1;'), {
    direction: 'count -= 1;',
    replace: 'count = 1;',
    step: 'count += 2;'
  })
})

test('a calculation takes another operator, its values the other way round, a number or a name', () => {
  assert.deepEqual(byCause('    std::println("{}", hours * 60 + minutes);'), {
    operator: 'std::println("{}", hours + 60 + minutes);',
    constant: 'std::println("{}", hours * 61 + minutes);',
    omit: 'std::println("{}", hours * 60);',
    variable: 'std::println("{}", hours * 60 + hours);'
  })
  assert.deepEqual(byCause('    std::println("{}", first % second);'), {
    operator: 'std::println("{}", first / second);',
    order: 'std::println("{}", second % first);',
    omit: 'std::println("{}", first);',
    variable: 'std::println("{}", first % first);'
  })
})

test('nothing is put in a string, a comment, an include, a brace or a template', () => {
  // the values printed, never what the string holds
  assert.deepEqual(byCause('    std::println("{} < {}", a, b);'), {
    variable: 'std::println("{} < {}", a, a);'
  })
  assert.deepEqual(faultsIn('#include <vector>'), [])
  assert.deepEqual(faultsIn('    }'), [])
  assert.deepEqual(faultsIn('    std::vector<int> out {};'), [])
  assert.equal(codeOf('x = "a < b"; // c > d'), `x = "     ";${' '.repeat(9)}`)
})

test('the parts a fault adds wait for the worked examples that use them', () => {
  const parts = partsUsed(['    for (int i {0}; i < n; ++i) {', '        total += x;'])
  assert.deepEqual([...parts].sort(), ['!', '++', '+=', '<', 'int'])
  const loop = faultsIn('    for (int index {0}; index < n; ++index) {')
  const allowed = loop.filter(f => f.adds.every(p => parts.has(p))).map(f => f.cause)
  assert.deepEqual(allowed, ['start', 'step', 'variable'])
})

test('a changed example doubles what is added first, then moves a number; a call changes one literal', () => {
  assert.equal(changesIn('        total += number;')[0], '        total += 2 * number;')
  assert.ok(changesIn('    int limit {10};').includes('    int limit {11};'))
  assert.deepEqual(callChangesIn('std::println("{}", tag::wrap("hi", 3));'), [
    'std::println("{}", tag::wrap("hj", 3));',
    'std::println("{}", tag::wrap("h1", 3));',
    'std::println("{}", tag::wrap("hia", 3));',
    'std::println("{}", tag::wrap("hi", 4));'
  ])
})

test('Bug entry: the reference passes, the fault fails a test, and each other cause differs from the fault', () => {
  const expected = ['3', '0']
  assert.equal(bugEnters(expected, ['3', '0'], ['4', '0'], [['2', '0'], ['3', '1'], ['9', '9']]), true)
  // the reference fails a test
  assert.equal(bugEnters(expected, ['3', '1'], ['4', '0'], [['2', '0'], ['3', '1'], ['9', '9']]), false)
  // the fault passes every test
  assert.equal(bugEnters(expected, ['3', '0'], ['3', '0'], [['2', '0'], ['3', '1'], ['9', '9']]), false)
  // another cause gives the faulty program's outcomes: it could not be told from the right one
  assert.equal(bugEnters(expected, ['3', '0'], ['4', '0'], [['4', '0'], ['3', '1'], ['9', '9']]), false)
  // another cause that does not compile, or fewer than three
  assert.equal(bugEnters(expected, ['3', '0'], ['4', '0'], [null, ['3', '1'], ['9', '9']]), false)
  assert.equal(bugEnters(expected, ['3', '0'], ['4', '0'], [['3', '1'], ['9', '9']]), false)
})

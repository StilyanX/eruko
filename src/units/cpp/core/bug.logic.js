// Hides: the bug item and the changed example once built: the causes a fault can have and the words each is shown in, the faulty
// program a bug item shows, when a bug item is right, the labelled group of the worked example a
// line belongs to, and what you typed for a changed example set line by line against what it prints.
import { unreachable } from '../../../kernel/invariant.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { allPassed, samePrint } from './judge.logic.js'

/** Each cause of a fault (decode.logic.js Cause). @type {readonly import('./decode.logic.js').Cause[]} */
export const CAUSES = /** @type {const} */ ([
  'start',
  'bound',
  'negate',
  'side',
  'value',
  'join',
  'direction',
  'replace',
  'step',
  'fraction',
  'small',
  'negative',
  'character',
  'operator',
  'order',
  'constant',
  'variable',
  'omit'
])

/**
 * A cause in the words a bug item shows it in.
 * @param {import('./decode.logic.js').Cause} cause
 */
export function causeWords(cause) {
  switch (cause) {
    case 'start':
      return t('It starts at the wrong value.')
    case 'bound':
      return t('Its bound is off by one.')
    case 'negate':
      return t('Its test is the opposite of the one needed.')
    case 'side':
      return t('Its comparison faces the wrong way.')
    case 'value':
      return t('It compares with the wrong value.')
    case 'join':
      return t('It joins its tests with the wrong one of `&&` and `||`.')
    case 'direction':
      return t('It changes the value the wrong way.')
    case 'replace':
      return t('It sets the value in place of updating it.')
    case 'step':
      return t('It steps by the wrong amount.')
    case 'fraction':
      return t('Its type drops the fraction.')
    case 'small':
      return t('Its type is too small for the value.')
    case 'negative':
      return t('Its type cannot hold a negative value.')
    case 'character':
      return t('Its type holds a character as a number.')
    case 'operator':
      return t('It calculates with the wrong operator.')
    case 'order':
      return t('Its values are the wrong way round.')
    case 'constant':
      return t('It calculates with the wrong number.')
    case 'variable':
      return t('It uses the wrong variable.')
    case 'omit':
      return t('It leaves out part of the calculation.')
    default:
      return unreachable(cause)
  }
}

/**
 * The program a bug item shows: its problem's reference solution with the one line at fault.
 * @param {import('./decode.logic.js').Problem} problem
 * @param {import('./decode.logic.js').Bug} bug
 */
export const faultyLines = (problem, bug) =>
  problem.solution.lines.map((l, i) => (i === bug.line ? bug.wrong : l))

/**
 * A bug item's failing test as shown. The course file keeps the words of a call that must throw in
 * English, so they are said again in the page's language.
 * @param {import('./decode.logic.js').Bug['test']} test
 */
export function shownTest(test) {
  const throws = /^throws (.+)$/.exec(test.expected)
  return {
    ...test,
    expected: throws ? t('throws {exception}', { exception: throws[1] ?? '' }) : test.expected,
    given: test.given === 'throws no such exception' ? t('throws no such exception') : test.given
  }
}

/**
 * A bug item is right when its line and its cause were right at the first press and the fix
 * passed every hidden test at the first check.
 * @param {import('./decode.logic.js').Bug} bug
 * @param {import('./decode.logic.js').BugForm} form
 * @param {import('./decode.logic.js').Verdict} verdict
 */
export const bugRight = (bug, form, verdict) =>
  form.line === bug.line && bug.causes[form.cause ?? -1] === bug.cause && allPassed(verdict)

/**
 * The first-level group a line of a program stands in, by its place among the program's groups;
 * -1 before the first.
 * @param {import('./decode.logic.js').Code} code
 * @param {number} line
 */
export const groupAt = (code, line) =>
  code.labels.filter(l => l.level === 1 && l.at <= line).length - 1

/**
 * A program's first-level group by its place: its label, and its lines up to the next group or
 * the frame.
 * @param {import('./decode.logic.js').Code} code
 * @param {number} n
 * @returns {{ label: import('./decode.logic.js').Label, lines: string[] } | null}
 */
export function groupOf(code, n) {
  const firsts = code.labels.filter(l => l.level === 1)
  const label = firsts[n]
  if (!label) return null
  const end = Math.min(
    firsts[n + 1]?.at ?? code.lines.length,
    ...code.frame.filter(f => f > label.at)
  )
  return { label, lines: code.lines.slice(label.at, end) }
}

/**
 * What you typed for a changed example and what it prints, line by line, and the numbers of the
 * lines that differ, compared as a test compares them.
 * @param {string} typed
 * @param {string} printed
 */
export function linesCompared(typed, printed) {
  const lines = (/** @type {string} */ s) => s.replace(/\n+$/, '').split('\n')
  const a = lines(typed)
  const b = lines(printed)
  const length = Math.max(a.length, b.length)
  /** Each line of the two side by side, '' where one has ended. */
  const pairs = Array.from({ length }, (_, i) => /** @type {const} */ ([a[i] ?? '', b[i] ?? '']))
  const differ = pairs.flatMap(([x, y], i) =>
    !samePrint(x, y) || (a[i] === undefined) !== (b[i] === undefined) ? [i + 1] : []
  )
  return { same: samePrint(typed, printed), differ, lines: pairs }
}

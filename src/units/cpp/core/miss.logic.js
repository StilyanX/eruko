// Hides: what a wrong answer is explained by, one note at a time, read from the course's own data:
// the rows of a recorded trace the learner missed, each with its line and the values it leaves; the
// labels of a reference solution, each with its lines; and the line a compiler's text names.
import { t } from '../../../kernel/text.logic.js'
import { sameCell } from './judge.logic.js'

/**
 * A row of a recorded trace to read: its line (an index), the values it leaves, the line before it
 * (null for the first), and if the learner missed it, what they wrote and what it is. `next` is a
 * row whose line itself was missed: every row after it is only read, since the table no longer
 * stands beside the run.
 * @typedef {Readonly<{ at: number, before: number | null, holds: string, wrote?: string, answer?: string, next?: boolean }>} Step
 */

/** @param {string} name @param {string} value */
const cell = (name, value) =>
  value ? t('{name} {value}', { name, value }) : t('{name} empty', { name })

/**
 * The rows of a trace to read after an answer: those the learner missed, or every row after "I do
 * not know" and after a line put in the wrong place.
 * @param {import('./decode.logic.js').Trace} trace
 * @param {readonly (readonly string[])[]} cells what was typed, each row's line number first
 * @returns {Step[]}
 */
export function stepsOf(trace, cells) {
  /** @type {Step[]} */
  const steps = []
  let read = !cells.length
  trace.rows.forEach((row, r) => {
    const typed = cells[r] ?? []
    const was = trace.rows[r - 1]
    const lineMissed = !read && !sameCell(typed[0] ?? '', String(row.line))
    const missed = read || lineMissed ? [] : row.values.flatMap((v, i) => (sameCell(typed[i + 1] ?? '', v) ? [] : [i]))
    const said = (/** @type {(i: number) => boolean} */ those, /** @type {(i: number) => string} */ value) =>
      trace.columns.flatMap((name, i) => (those(i) ? [cell(name, value(i))] : [])).join(', ')
    const value = (/** @type {number} */ i) => row.values[i] ?? ''
    const step = {
      at: row.line - 1,
      before: was ? was.line - 1 : null,
      // what the line changes, or where it changes nothing, all it reads
      holds:
        said(i => value(i) !== (was?.values[i] ?? '') || missed.includes(i), value) ||
        said(i => value(i) !== '', value)
    }
    if (lineMissed) {
      const n = Number(typed[0])
      steps.push({ ...step, next: true, wrote: trace.lines[n - 1]?.trim() || typed[0] || '', answer: trace.lines[step.at]?.trim() ?? '' })
      read = true
    } else if (missed.length)
      steps.push({ ...step, wrote: said(i => missed.includes(i), i => typed[i + 1]?.trim() ?? ''), answer: said(i => missed.includes(i), value) })
    else if (read) steps.push(step)
  })
  return steps
}

/**
 * A solution's notes in order: the labels that stand over the same line are one, with the lines up
 * to the next label or the frame.
 * @param {import('./decode.logic.js').Code} code
 * @returns {{ texts: string[], lines: number[] }[]}
 */
export function notesOf(code) {
  const starts = [...new Set(code.labels.map(l => l.at))].sort((a, b) => a - b)
  return starts.map((at, i) => {
    const end = Math.min(starts[i + 1] ?? code.lines.length, ...code.frame.filter(f => f > at))
    return {
      texts: code.labels.filter(l => l.at === at).map(l => l.text),
      lines: code.lines.flatMap((l, n) => (n >= at && n < end && l.trim() ? [n] : []))
    }
  })
}

/** The line, an index, the compiler's first error or the sanitizer names in the learner's own file; null for none. @param {string} error */
export function errorLine(error) {
  const at = /^(?!\/)[^\s:]+:(\d+):(?:\d+:)? (?:fatal |runtime )?error:/m.exec(error)
  return at ? Number(at[1]) - 1 : null
}

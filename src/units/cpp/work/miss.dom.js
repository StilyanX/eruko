// Hides: how a wrong answer is explained on the work list, one note at a time: the words at the
// left, and beside them the program dimmed, the note's own line lit with its values after it. The
// room of every value is kept from the first note on, so no line moves between notes. On a phone the
// first note is words alone, and from the next the program stands above them, its lit line in view.
import { t } from '../../../kernel/text.logic.js'
import { ANSWER, named } from '../../../parts/outcome.dom.js'
import { fill, h } from '../../../parts/view.dom.js'
import { codeSpans, indented, standsIn, termed } from '../core/screens.dom.js'
import { linesOf } from '../core/terms.logic.js'
import { notesOf } from '../core/miss.logic.js'

/** A program as a note shows it: the lines lit (indices), and what they hold. @typedef {Readonly<{ name: string, lines: readonly string[], lit?: readonly number[], holds?: string }>} Shown */
/** One note: its words, and the program beside them. @typedef {Readonly<{ say: import('../../../parts/view.dom.js').Child, shown?: Shown | undefined }>} Note */

const wide = () => matchMedia('(min-width: 62.5em)').matches

/**
 * The notes as this screen shows them: on a phone the first has no program, so where a line explains
 * the miss, `again` says it in short under its program, as a note of its own.
 * @param {readonly Note[]} notes
 * @param {import('../../../parts/view.dom.js').Child} [again]
 * @returns {readonly Note[]}
 */
export function laidOut(notes, again) {
  const [first, ...rest] = notes
  if (!first?.shown || wide()) return notes
  return [{ say: first.say }, ...(again ? [{ ...first, say: again }] : []), ...rest]
}

/** A program with its lit lines; `all` the notes, whose values keep their room. @param {Shown} shown @param {readonly Note[]} all */
export function program(shown, all) {
  const { name, lines, lit = [], holds = '' } = shown
  const group = { first: true }
  const pieces = linesOf(lines)
  /** @param {number} at */
  const held = at => [
    ...new Set(all.flatMap(n => (n.shown?.name === name && n.shown.holds && n.shown.lit?.at(-1) === at ? [n.shown.holds] : [])))
  ]
  return h(
    'div',
    { class: lit.length ? 'cpp-code cpp-shown cpp-dim' : 'cpp-code cpp-shown', 'data-name': name, key: `code ${name}` },
    lines.map((line, at) =>
      h(
        'code',
        { key: `c${at}`, class: lit.includes(at) ? 'cpp-line cpp-lit' : 'cpp-line', style: standsIn(line), 'aria-current': lit.includes(at) && 'true' },
        h('span', null, indented(termed(pieces[at] ?? [], group))),
        held(at).length > 0 &&
          h(
            'span',
            { class: 'cpp-holds' },
            held(at).map(v => h('span', { key: v, class: lit.at(-1) === at && v === holds ? '' : 'cpp-kept' }, v))
          )
      )
    )
  )
}

/** Note `at` of a screen's notes. @param {readonly Note[]} notes @param {number} at */
export function noted(notes, at) {
  const { say, shown } = notes[at] ?? { say: null }
  const words = h('div', { key: 'say', class: 'cpp-say', 'data-name': t('Result'), 'data-part': `${at + 1} of ${notes.length}` }, say)
  const beside = shown && h('div', { key: 'beside', class: 'cpp-beside' }, program(shown, notes))
  return wide() || !at ? [words, beside] : [beside, words]
}

/** Brings the lit line into the middle of its program, and lets the arrow keys reach words or a program higher than their room. @param {Element} root */
export function showLit(root) {
  for (const box of root.querySelectorAll('.cpp-say, .cpp-shown')) {
    if (!(box instanceof HTMLElement)) continue
    if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1) {
      box.tabIndex = 0
      box.setAttribute('role', 'region')
      box.setAttribute('aria-label', box.dataset.name ?? '')
    } else for (const a of ['tabindex', 'role', 'aria-label']) box.removeAttribute(a)
  }
  const box = root.querySelector('.cpp-shown')
  const lit = box?.querySelector('.cpp-lit')
  if (box && lit) box.scrollTop += lit.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2
}

/** A text of the program's, its own line ends kept. @param {string} text */
export const value = text => {
  const said = text.replace(/\s+$/, '')
  return said ? h('code', { class: 'cpp-value' }, said) : t('Nothing printed.')
}

/** The question a note answers, its code in the code face. @param {string} line @param {Readonly<Record<string, string>>} code */
export const ask = (line, code) =>
  h('p', { key: `ask ${line}`, class: 'cpp-ask' }, fill(line, Object.fromEntries(Object.entries(code).map(([k, v]) => [k, value(v)]))))

/** What a problem asks, its first line. @param {Readonly<{ statement: readonly string[] }>} problem */
export const asks = problem => h('p', { key: 'asks', class: 'cpp-ask' }, codeSpans(problem.statement[0] ?? ''))

/** What stands right, under its small name. @param {...import('../../../parts/view.dom.js').Child} children */
export const answers = (...children) => [h('p', { key: 'answers', class: 'cpp-named' }, named(ANSWER)), children]

/**
 * A solution, one label at a time over its own lines; where it has none, whole.
 * @param {import('../core/decode.logic.js').Code} code
 * @param {string} name
 * @returns {Note[]}
 */
export function solutionNotes(code, name) {
  const notes = notesOf(code)
  if (!notes.length) return [{ say: answers(), shown: { name, lines: code.lines } }]
  return notes.map(({ texts, lines }) => ({
    say: answers(texts.map(text => h('p', { key: text, class: 'cpp-note' }, codeSpans(text)))),
    shown: { name, lines: code.lines, lit: lines }
  }))
}

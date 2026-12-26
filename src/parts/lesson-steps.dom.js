// Hides: how each step of a lesson is drawn: an idea with the value it asks for, a worked example, an
// exercise before and after its answer, a proof, a statement. Each is a function of what the lesson
// (lesson.element.js) hands it; none keeps anything. Their styles are in lesson.css.
import { t } from '../kernel/text.logic.js'
import { blocksIn, casesIn, flat, keysFor, labelOf, makes, sentencesIn } from '../kernel/lesson-words.logic.js'
import { calculator } from '../kernel/steps.logic.js'
import { lessonFigure, rich } from './maths-screens.dom.js'
import { ANSWER, named, outcome, pair } from './outcome.dom.js'
import { typedShown } from './typed.dom.js'
import { h } from './view.dom.js'

/** What a unit's own drawing is handed: whether the answer is told, what is typed, and how to type. @typedef {Readonly<{ told: boolean, typed: string, onType: (text: string) => void }>} Drawn */
/** An answer given: what was typed, and whether it was right; null where it was only asked for. @typedef {Readonly<{ typed: string, right: boolean | null }>} Given */

/** A place to write a value, or the value written there. @param {import('./view.dom.js').Child} inside @param {string} [kind] @param {string} [name] what is written over it */
const slot = (inside, kind = '', name = '') => h('span', { class: `lesson-slot ${kind}`, 'data-name': name || null }, name && named(name), inside)

/**
 * A sentence's missing value once it is answered: the learner's own, its edge gold, when found; a
 * blank when missed, both values being under the verdict; only asked for, the value under "Answer".
 * @param {string} value @param {Given} given
 */
const told = (value, { right }) =>
  right
    ? slot(typedShown(value), 'lesson-gave lesson-got')
    : right === false
      ? slot(h('span', { class: 'sr-only' }, t('The missing number')), 'lesson-blank')
      : slot(typedShown(value), 'lesson-named lesson-bare', ANSWER)

/**
 * The field an answer is typed in.
 * @param {string} label @param {Drawn} hand @param {boolean} digits
 */
const field = (label, { typed, onType }, digits) =>
  h('input', {
    key: 'field',
    class: 'lesson-field',
    type: 'text',
    'aria-label': label,
    inputmode: digits ? 'numeric' : null,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    '.value': typed,
    oninput: (/** @type {Event} */ e) => {
      if (e.target instanceof HTMLInputElement) onType(e.target.value)
    }
  })

/** A sentence that a small screen may show without its neighbours. @param {import('./view.dom.js').Child} children @param {number} i */
const sentence = (children, i) => h('span', { key: i, class: 'lesson-sn' }, i > 0 && ' ', children)

/** A text of a lesson: each paragraph in its sentences, each table on its own line. @param {string} text @param {string} key */
const paragraphs = (text, key) =>
  blocksIn(text).map((b, i) =>
    b.table
      ? h('div', { key: `${key}-${i}`, class: 'lesson-table lesson-unit' }, rich(b.parts[0]))
      : h('p', { key: `${key}-${i}`, class: 'lesson-unit' }, b.parts.map((s, j) => sentence(rich(s), j)))
  )

/**
 * The sentence that holds the gap: the value's place stays with the formula it completes.
 * @param {string} text @param {(over: string) => import('./view.dom.js').Child} hole
 */
function gapSentence(text, hole) {
  const [before = '', over = '', after = ''] = text.split(/⟦(\d*)⟧/)
  const formula = /\$[^$]*\$$/.exec(before)?.[0] ?? ''
  const mark = /^\s*(?:th\b|[.,;:)])*/.exec(after)?.[0] ?? ''
  return [
    rich(before.slice(0, before.length - formula.length)),
    h('span', { class: 'lesson-held' }, formula && rich(formula), hole(over), mark.trimEnd()),
    rich(after.slice(mark.trimEnd().length))
  ]
}

/** The case of an idea, its value asked for or told. @param {import('../kernel/gap.logic.js').Gap} gap @param {string} whole @param {Given | null} given @param {Drawn} hand */
function askedCase(gap, whole, given, hand) {
  const asked = sentencesIn(gap.text)
  const said = given ? sentencesIn(whole) : asked
  const one = given
    ? told(gap.value, given)
    : slot(field(t('The missing number'), hand, /^\d+$/.test(gap.value)))
  const hole = (/** @type {string} */ over) =>
    over ? h('span', { class: 'lesson-over' }, one, h('span', null, over)) : one
  return h('p', { key: 'case', class: 'lesson-unit' }, asked.map((s, i) =>
    sentence(s.includes('⟦') ? gapSentence(s, hole) : rich(said.length === asked.length ? said[i] : s), i)))
}

/**
 * An idea: its sentence whole, its drawing, and the general statement once the answer is in.
 * @param {{
 *   idea: import('../kernel/maths-decode.logic.js').Idea,
 *   gap: import('../kernel/gap.logic.js').Gap | null,
 *   given: Given | null,
 *   hand: Drawn,
 *   picture: import('./view.dom.js').Child
 * }} p `given`: the answer, or null while it is asked for
 */
export function ideaStep({ idea, gap, given, hand, picture }) {
  const whole = idea.concrete ?? ''
  const open = !gap || given !== null
  const typed = given?.typed ?? ''
  const sum = gap && typed ? makes(gap.text, typed) : null
  return [
    h('h2', { key: 'name', class: 'lesson-name', tabindex: '-1' }, rich(idea.name)),
    gap && h('p', { key: 'todo', class: 'lesson-todo lesson-ask', 'aria-hidden': open ? 'true' : null }, t('Write what is missing.')),
    h('div', { key: 'cols', class: picture ? 'lesson-cols lesson-two' : 'lesson-cols' },
      h('div', { class: 'lesson-words' },
        h('div', { key: 'case', class: 'lesson-case' },
          gap ? askedCase(gap, whole, given, hand) : casesIn(whole).flatMap((c, i) => paragraphs(c, `c${i}`))),
        gap && given && given.right !== null && h('div', { key: 'result', class: 'lesson-result lesson-unit' },
          given.right
            ? outcome({ right: true })
            : outcome({
                right: false,
                reason: typed && sum && h('span', { class: 'lesson-nb' }, `${sum}.`),
                wrote: typed && typedShown(typed),
                answer: typedShown(gap.value)
              })),
        open && h('div', { key: 'rule', class: 'lesson-rule' },
          [idea.general, ...(idea.definitions ?? [])].flatMap((x, i) => (x ? paragraphs(x, `r${i}`) : [])))),
      picture && h('div', { key: 'picture', class: 'lesson-picture' }, picture))
  ]
}

const stepOf = (/** @type {import('../kernel/maths-decode.logic.js').WorkLine} */ l) => (typeof l === 'string' ? l : l.step)
const reasonOf = (/** @type {import('../kernel/maths-decode.logic.js').WorkLine} */ l) => (typeof l === 'string' ? undefined : l.reason)
const figureOf = (/** @type {import('../kernel/maths-decode.logic.js').WorkLine} */ l) => (typeof l === 'string' ? undefined : l.figure)

/**
 * The lines of a working, each with its reason under it once `reasons` are shown.
 * @param {readonly import('../kernel/maths-decode.logic.js').WorkLine[]} lines @param {boolean} reasons @param {string} key
 */
const working = (lines, reasons, key) =>
  lines.length > 0 &&
  h('ol', { key, class: 'lesson-lines', role: 'list' }, lines.map((l, i) => {
    const reason = reasons && reasonOf(l)
    return h('li', { key: i },
      h('p', { class: 'lesson-line' }, rich(stepOf(l))),
      reason && h('p', { class: 'lesson-why' }, rich(reason)))
  }))

/** The solution a learner checks, its lines numbered from 1. @param {readonly string[]} given */
const toCheck = given =>
  given.length > 0 && [
    h('p', { key: 'given-name', class: 'lesson-name' }, t('The solution to check')),
    h('ol', { key: 'given', class: 'lesson-lines lesson-numbered', role: 'list' }, given.map((l, i) =>
      h('li', { key: i }, h('p', null, rich(l)))))
  ]

/**
 * The drawings of a step: its lines' own, else the problem's.
 * @param {readonly import('../kernel/maths-decode.logic.js').WorkLine[]} lines @param {import('../kernel/maths-decode.logic.js').FigureRef | undefined} own
 * @param {import('../kernel/maths-decode.logic.js').Figures | undefined} figures
 * @param {boolean} [last] the last alone, while the working is not whole
 */
export function picturesOf(lines, own, figures, last = false) {
  const drawn = lines.flatMap(l => figureOf(l) ?? [])
  const all = drawn.length ? (last ? drawn.slice(-1) : drawn) : own ? [own] : []
  const once = all.filter((f, i) => all.findIndex(o => o.file === f.file) === i)
  const shown = once.map(f => lessonFigure(f, figures)).filter(f => f !== null)
  if (!shown.length) return null
  // A drawing stands beside the words; a line as wide as the page stands under the question.
  const beside = once.some(f => figures?.[f.file]?.startsWith('<svg'))
  return h('div', { key: 'picture', class: beside ? 'lesson-picture lesson-beside' : 'lesson-picture' }, shown)
}

/** The question of a step. @param {string} text */
const question = text => h('h2', { key: 'question', class: 'lesson-q', tabindex: '-1' }, rich(text))
const todo = (/** @type {import('./view.dom.js').Child} */ words, /** @type {string} */ key = 'todo') =>
  h('p', { key, class: 'lesson-todo' }, words)

/**
 * A worked example, its reasons shown once asked for.
 * @param {{ example: import('../kernel/maths-decode.logic.js').Form['example'], given: readonly string[], open: boolean, figures: import('../kernel/maths-decode.logic.js').Figures | undefined }} p
 */
export const exampleStep = ({ example, given, open, figures }) => [
  question(example.problem),
  example.lines.some(l => l.reason) && todo(t('Say why each step is allowed.')),
  picturesOf(example.lines, example.figure, figures),
  toCheck(given),
  working(example.lines, open, 'lines')
]

/** The keys a phone's keyboard hides, while one types. @param {readonly string[]} keys @param {(key: string) => void} onKey */
const keyRow = (keys, onKey) =>
  keys.length > 0 &&
  h('div', { key: 'keys', class: 'lesson-keys' }, keys.map(k =>
    h('button', {
      key: k,
      type: 'button',
      // The press never takes the field's focus, so the keyboard stays.
      onpointerdown: (/** @type {Event} */ e) => e.preventDefault(),
      onclick: () => onKey(k === '√' ? 'sqrt(' : k)
    }, k)))

/**
 * What a unit asks of a problem answered on paper: what to do, what makes it right, what is said when
 * its answer shows, and the rows it is checked on.
 * @typedef {Readonly<{ ask: string, when: string, said?: string, rows?: readonly import('./view.dom.js').Child[], rowsName?: string }>} Paper
 */
/**
 * @typedef {Readonly<{
 *   problem: import('../kernel/maths-decode.logic.js').PaperProblem,
 *   lines: readonly import('../kernel/maths-decode.logic.js').WorkLine[],
 *   hide: number,
 *   given: readonly string[],
 *   calc: boolean,
 *   typed: boolean,
 *   wrongLine: number | null,
 *   paper: Paper | null,
 *   answer: import('./view.dom.js').Child,
 *   form: import('./view.dom.js').Child,
 *   first: import('./view.dom.js').Child,
 *   picture: import('./view.dom.js').Child,
 *   hand: Drawn,
 *   fault: string,
 *   onKey: (key: string) => void
 * }>} AskedProblem `typed`: the app checks it; `calc`: it allows a calculator; `wrongLine`: the line that is wrong, where that is what
 *   is asked; `first`: a line above the problem
 */

/** Where the answer goes, before it is given. @param {AskedProblem} p @param {string | null} label */
function answerField({ problem, typed, wrongLine, hand, form, paper, fault, onKey }, label) {
  const find = wrongLine !== null
  const write = typed || find
  return h('div', { key: 'answer', class: 'lesson-answer' },
    write && h('div', { key: 'put', class: 'lesson-put' },
      label !== null && [rich(`$${label}$`), h('span', { class: 'lesson-is' }, '=')],
      slot(field(find ? t('The number of the wrong line') : t('Your answer'), hand, find))),
    find
      ? todo(t('Write the wrong line written right on paper. Then type its number.'), 'form')
      : paper
        ? todo(paper.ask, 'form')
        : [form, !typed && todo(t('Write the full working on paper.'), 'paper')],
    h('p', { key: 'fault', class: 'lesson-fault', role: 'alert' }, fault),
    write && keyRow(find ? [] : keysFor(problem), onKey))
}

/** @param {AskedProblem} p */
export function askStep(p) {
  const { problem, lines, hide } = p
  const label = p.typed ? labelOf(problem) : null
  return [
    p.first,
    question(problem.prompt),
    p.picture,
    toCheck(p.given),
    working(lines.slice(0, Math.max(0, lines.length - hide)), false, 'lines'),
    p.calc && todo(calculator({ calc: 'yes' }), 'calc'),
    answerField(p, label)
  ]
}

const ONLY_FORMULA = /^\$([^$]*)\$\.?$/

/**
 * An exercise once its answer is shown: the answer where it was written, the verdict, the working.
 * Working shown before completes itself down to the answer; with none, the answer stays where it
 * was written and the working follows. After a miss the outcome stands alone, and the working is
 * the next part.
 * @param {AskedProblem} p
 * @param {Given | null} given null while the learner marks their own
 * @param {string} when what makes their own right
 */
export function toldStep(p, given, when) {
  const { problem, lines, hide, typed, wrongLine, paper, answer } = p
  const missed = given !== null && given.right !== true
  const seen = Math.max(0, lines.length - hide)
  const last = lines.at(-1)
  const find = wrongLine !== null
  const lastTex = last === undefined ? undefined : ONLY_FORMULA.exec(stepOf(last))?.[1]
  const same = typed && lastTex !== undefined && flat(lastTex) === flat(problem.answer)
  const label = typed ? labelOf(problem) : null
  const side = label !== null && [rich(`$${label}$`), h('span', { class: 'lesson-is' }, '=')]
  // Work on paper checked on its rows has no one value.
  const value = (typed || !paper) && problem.answer ? answer : null
  const reason = same && last !== undefined && reasonOf(last)
  const more = [
    !missed && reason && h('p', { key: 'why', class: 'lesson-why' }, rich(reason)),
    find && problem.answer && h('p', { key: 'written', class: 'lesson-line' }, answer),
    paper?.rows?.length && h('ul', { key: 'rows', class: 'lesson-lines', role: 'list', 'aria-label': paper.rowsName },
      paper.rows.map((r, i) => h('li', { key: i }, r)))
  ]
  const result = h('div', { key: 'result', class: 'lesson-result' },
    given
      ? outcome({
          right: given.right,
          wrote: given.typed && typedShown(given.typed),
          answer: find ? String(wrongLine) : value,
          side
        })
      : find
        ? outcome({ right: true, answer: String(wrongLine), word: t('That is the wrong line. Its line written right is below.') })
        : value && pair(null, value),
    !missed && more,
    given === null && todo(when, 'when'))
  const whole = working(same && !missed ? lines.slice(0, -1) : lines, true, 'lines')
  return [
    p.first,
    question(problem.prompt),
    p.picture,
    toCheck(p.given),
    missed
      ? [result, h('div', { key: 'steps', class: 'lesson-steps' }, whole, more)]
      : seen > 0 && !find ? [whole, result] : [result, whole]
  ]
}

/**
 * A run of lines read one at a time, each with its reason once said.
 * @param {string} statement @param {string} ask
 * @param {readonly Readonly<{ line: string, reason: string, figure?: import('../kernel/maths-decode.logic.js').FigureRef }>[]} lines
 * @param {number} reasons how many have their reason shown
 * @param {import('./view.dom.js').Child} picture @param {import('./view.dom.js').Child} [after] @param {import('./view.dom.js').Child} [before]
 */
export const proofStep = (statement, ask, lines, reasons, picture, after = null, before = null) => [
  question(statement),
  todo(ask),
  picture,
  before,
  lines.length > 0 && h('ol', { key: 'lines', class: 'lesson-lines', role: 'list' }, lines.map((l, i) =>
    h('li', { key: i },
      h('p', { class: 'lesson-line' }, rich(l.line)),
      i < reasons && h('p', { class: 'lesson-why' }, rich(l.reason))))),
  after
]

/** Between two whole things: the lesson may be left here. */
export const restStep = () => [
  h('h2', { key: 'question', class: 'lesson-q', tabindex: '-1' }, t('Enough for today.')),
  todo(t('Your place is saved.'))
]

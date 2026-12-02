// Hides: how a maths unit's text and its pieces are drawn: text with a term in bold and its
// formulas set from their MathML, a figure, an answer worked on paper, a solution's lines, an idea,
// and a problem's dated list. The pieces of Mathematics that
// the maths units' screens share. Their styles are in study-page.css.
import {
  CLOSE_PUNCT,
  displayKey,
  endsInScript,
  formulaPieces,
  isOneToken,
  isTall,
  relationsIn,
  spoken,
  textRuns
} from '../kernel/maths-text.logic.js'
import { sentencesOf, widthInBodyText } from '../kernel/figure.logic.js'
import { knows, mathmlOf } from './mathml.dom.js'
import { markSentence } from '../kernel/answer.logic.js'
import { dayName } from '../kernel/days.logic.js'
import { t, contentLine } from '../kernel/text.logic.js'
import { actionsAs, choice, mark, say } from './study.dom.js'
import { fill, h } from './view.dom.js'

/** The button of a learner who has no further step: it counts as wrong and shows the answer. */
export const STUCK = t('I am stuck: count it wrong')

/**
 * "I already know this", the learner's own case: before a kind is begun, it opens one of its
 * problems alone in place of the worked example.
 * @param {() => void} onPress
 */
export const knownStart = onPress =>
  choice({ key: 'known', label: t('I already know this'), onPress })

/**
 * What a worked example asks of the line in hand: the paper's sentence to complete, since a sentence
 * to complete builds more understanding than an open prompt. The app reads nothing of it, so any mode
 * serves that is said or written: aloud, or on paper (self-explanation was spoken in Chi's studies;
 * typed explanations came less often, Hausmann & Chi 2002; answers kept silent gave less).
 */
export const SAY_WHY = t(
  'End the sentence "This step is allowed because …, and it helps because …." aloud or on paper.'
)

/**
 * A scroll box while what it holds is wider than its line, else nothing: it takes the region role,
 * a name and a place in the keyboard's order (WCAG 1.4.10, 2.1.1, 4.1.2).
 * @param {Element} box
 * @param {boolean} wide
 */
function scrollBox(box, wide) {
  const attrs = new Map([
    ['role', 'region'],
    ['tabindex', '0'],
    ['aria-label', t('{name}, scrolls sideways', { name: box.getAttribute('data-name') ?? '' })]
  ])
  for (const [name, value] of attrs)
    if (wide) box.setAttribute(name, value)
    else box.removeAttribute(name)
}

/**
 * Firefox sizes a block round a formula by the formula's widest form: a stretchy bracket at its
 * largest and a root's sign with room to spare, so the block stands wider than the formula drawn in
 * it and leaves a gap before the next word. The block of a formula on one line takes the drawn
 * width, a pixel over for markWide (`sized`); other engines already draw it so.
 * @param {HTMLElement} box
 */
function fitToMaths(box) {
  const whole = box.matches('.lrn-whole')
  if (whole && box.hasAttribute('data-wrapped')) return
  const block = whole ? box : box.querySelector(':scope > [data-whole]')
  if (!(block instanceof HTMLElement)) return
  block.style.width = ''
  // What is drawn: a piece's <math>, or the shown pieces of a whole and its punctuation.
  const drawn = [...block.children]
    .reduce((w, el) => w + el.getBoundingClientRect().width, 0)
  if (block.getBoundingClientRect().width - drawn > 1.5)
    block.style.width = `min(px, 100%)`
}

/**
 * A size watcher's check, run in the next frame: a check changes sizes, and a change made while
 * the watcher is still reporting is a "ResizeObserver loop" error (Safari's engine says so).
 * @param {() => void} check
 */
const nextFrame = check => () => {
  requestAnimationFrame(check)
}

/**
 * An inline formula's box, once drawn: it scrolls while a part of the formula that cannot wrap
 * (`data-whole`: the formula, or one piece of a long one) is wider than its line, at least 24
 * pixels high (WCAG 2.5.8), and it is marked `data-wrapped` while its pieces stand on more than
 * one line. The shared check for wide maths (markWide, study.dom.js) leaves the
 * formula to this box: a formula of one piece stands in a block of its own size, which it is never
 * wider than, and a formula of pieces carries a tabindex of its own, -1, which takes no Tab stop.
 * @param {Element} box
 */
function inlineWhenWide(box) {
  if (!(box instanceof HTMLElement)) return
  /** @type {Element | null} */
  let line = null
  const check = () => {
    if (!line) {
      line = box.parentElement?.closest('p, li, div, td, figcaption') ?? null
      if (line) watch.observe(line)
    }
    // The text's width: its box less its padding.
    const room = line ? line.clientWidth - parseFloat(getComputedStyle(line).paddingInline || '0') * 2 : 0
    // Each side is measured on one line, then let wrap if wider: a second check must not
    // read a side already wrapped as one that fits.
    for (const side of box.querySelectorAll('.lrn-side'))
      if (side instanceof HTMLElement) {
        side.style.whiteSpace = ''
        if (line && side.getBoundingClientRect().width > room) side.style.whiteSpace = 'normal'
      }
    const parts = [...box.querySelectorAll('[data-whole]')].map(el => el.getBoundingClientRect())
    const widest = Math.max(...parts.map(r => r.width))
    const wide = line !== null && widest > room
    // A formula wrapped over lines of its own keeps its full height (study-page.css).
    box.toggleAttribute(
      'data-wrapped',
      parts.some(r => r.top >= (parts[0]?.bottom ?? 0))
    )
    box.style.cssText = wide
      ? 'display: inline-block; max-width: 100%; min-height: 24px; overflow-x: auto; vertical-align: middle;'
      : ''
    if (!wide) fitToMaths(box)
    scrollBox(box, wide)
  }
  const watch = new ResizeObserver(nextFrame(check))
  watch.observe(box)
  for (const el of box.querySelectorAll('[data-whole]')) watch.observe(el)
  // Firefox reports no resize of a <math> when the maths font arrives: check again each time a
  // font has loaded.
  void document.fonts.ready.then(check)
  document.fonts.addEventListener('loadingdone', check)
}

/**
 * One formula's MathML in a block of its own size (`inlineWhenWide`), a pixel wider than the
 * formula on the inside and none on the outside: markWide reads the block's width in whole pixels.
 * @param {string} mathml
 * @param {string} style the block's
 */
const sized = (mathml, style) =>
  h('div', {
    style: `${style} padding-inline-end: 1px; margin-inline-end: -1px;`,
    'data-whole': '',
    '.innerHTML': mathml
  })


/**
 * The class of the punctuation after a formula that ends in a script: the maths font leaves a
 * space after a script, and the mark is drawn back over it (study-page.css).
 * @param {string} mathml the formula's, or its last piece's
 */
const afterScript = mathml => (endsInScript(mathml) ? 'lrn-after-script' : undefined)

/**
 * The punctuation after a formula as HTML, set against it in the formula's own box behind a word
 * joiner, so no line parts the two or starts with the mark.
 * @param {string} mathml the formula's, or its last piece's
 * @param {string} after
 */
const closing = (mathml, after) =>
  after &&
  `<span${afterScript(mathml) ? ` class="${afterScript(mathml)}"` : ''}>\u2060${after}</span>`

/**
 * Inline maths: one <math>, so a screen reader reads one formula whole. A formula with no relation,
 * + or − outside its brackets is one piece that never wraps. A longer one is one block with its
 * punctuation, which moves to the next line whole; only when it is wider than the line does it
 * wrap inside, set from pieces (maths-text.logic.js): each side of a relation an mrow that moves
 * to a new line whole, and wraps before its own + and − only when it is still wider than the line.
 * A formula that holds what is taller than a line (`isTall`: a fraction, a table, limits) is
 * marked lrn-tall: it takes its full height in the line, with a clear space above and below.
 * @param {string} tex
 * @param {string} after the punctuation that follows it
 */
function maths(tex, after) {
  const sides = formulaPieces(tex)
  if (sides.length === 1 && sides[0]?.length === 1) {
    const mathml = mathmlOf(tex)
    return h(
      'span',
      {
        class: isTall(mathml) ? 'lrn-piece lrn-tall' : 'lrn-piece',
        'data-name': t('Formula'),
        ref: inlineWhenWide
      },
      sized(mathml, 'display: inline-block;'),
      after && h('span', { class: afterScript(mathml) }, `\u2060${after}`)
    )
  }
  const pieces = sides.flat().map(mathmlOf)
  // Each piece is a <math> of its own, so the line breaks between pieces in every engine (Firefox
  // never breaks inside one); a screen reader reads the pieces in their order.
  // A side of a relation keeps its pieces on one line (lrn-side) until it is wider than the line
  // itself (inlineWhenWide), so the formula breaks before = before it breaks before + or −.
  const shown = signsAtLineEnd(sides.map(side => side.map(mathmlOf)))
    .map(side => `<span class="lrn-side">${side.join('<wbr>')}</span>`)
    .join('<wbr>')
  return h('span', {
    class: pieces.some(isTall) ? 'lrn-whole lrn-tall' : 'lrn-whole',
    'data-name': t('Formula'),
    ref: inlineWhenWide,
    '.innerHTML': `<span>${shown}</span>${closing(pieces.at(-1) ?? '', after)}`
  })
}

/**
 * A formula on a line of its own, centred, which scrolls inside that line when it is wider. The
 * punctuation that follows it in the sentence stands at its end.
 * @param {string} mathml one <math>, set as display maths
 * @param {string} after
 */
const ownLine = (mathml, after) =>
  h(
    'span',
    { class: 'lrn-display', 'data-name': t('Formula'), ref: scrollsWhenWide },
    h('div', { 'data-whole': '', '.innerHTML': `${mathml}${closing(mathml, after)}` })
  )

/**
 * A formula the content marks as display maths ($$).
 * @param {string} tex
 * @param {string} after
 */
const display = (tex, after) => ownLine(mathmlOf(displayKey(tex)), after)

/**
 * The pieces of an inline formula as shown: a line in running text breaks after a relation or a
 * binary sign, never before it (Knuth, The TeXbook, ch. 18; AMS Style Guide §13.16), so each
 * piece's opening sign moves to the end of the piece before it, where it keeps a binary sign's
 * spacing (form="infix").
 * @param {string[][]} sides the pieces' MathML, by side
 * @returns {string[][]}
 */
function signsAtLineEnd(sides) {
  const LEAD = /^<math>(<mrow>)<mrow><\/mrow>(<mo>[^<]*<\/mo>)/
  const flat = sides.flat()
  const moved = flat.map((m, i) => {
    let out = m.replace(LEAD, '<math>$1')
    const next = flat[i + 1]?.match(LEAD)
    if (next)
      out = out.replace(
        /<\/math>$/,
        `${(next[2] ?? '').replace('<mo>', '<mo form="infix">')}</math>`
      )
    return out.replace(/^<math>/, '<math data-whole>')
  })
  let k = 0
  return sides.map(side => side.map(() => moved[k++] ?? ''))
}

/**
 * A chain of relations that stands on its own line (`standsAlone`). It is one line, centred, when
 * it fits. When it does not, it breaks before each relation sign and the signs stand under one
 * another, the left side beside the first (TeXbook ch. 19; AMS Style Guide §13.17); a side still
 * wider than its column breaks before + or − and its next lines are indented two ems.
 * @param {string} tex
 * @param {string} after
 */
const promoted = (tex, after) => {
  const sides = formulaPieces(tex)
  const last = sides.at(-1)?.at(-1) ?? tex
  const cell = (/** @type {string[]} */ side, /** @type {boolean} */ end) =>
    `<span class="lrn-chain-side">${side.map(p => mathmlOf(p)).join('<wbr>')}${end ? closing(mathmlOf(last), after) || '' : ''}</span>`
  return h('div', {
    class: 'lrn-chain',
    'data-name': t('Formula'),
    ref: stacksWhenWide,
    '.innerHTML': `<span class="lrn-chain-grid">${sides
      .map((side, i) => cell(side, i === sides.length - 1))
      .join('')}</span>`
  })
}

/**
 * A displayed chain's block: one line while it fits, stacked at its relation signs (lrn-stacked)
 * once it does not. A stacked side still wider than its column, with no + or − outside brackets
 * to break before, scrolls on its own (lrn-side-scroll), as a wide display formula does.
 * @param {Element} box
 */
function stacksWhenWide(box) {
  if (!(box instanceof HTMLElement)) return
  const grid = box.querySelector('.lrn-chain-grid')
  if (!(grid instanceof HTMLElement)) return
  const check = () => {
    box.classList.remove('lrn-stacked')
    const stacked = grid.scrollWidth > box.clientWidth + 1
    box.classList.toggle('lrn-stacked', stacked)
    for (const side of grid.querySelectorAll('.lrn-chain-side')) {
      if (!(side instanceof HTMLElement)) continue
      side.classList.remove('lrn-side-scroll')
      const wide = stacked && side.scrollWidth > side.clientWidth + 1
      side.classList.toggle('lrn-side-scroll', wide)
      side.setAttribute('data-name', box.getAttribute('data-name') ?? '')
      scrollBox(side, wide)
    }
  }
  // The box, and each side's formulas: a change of spacing or face widens a side and not the box.
  const watch = new ResizeObserver(nextFrame(check))
  watch.observe(box)
  for (const m of grid.querySelectorAll('math')) watch.observe(m)
  void document.fonts.ready.then(check)
}

/**
 * The top-level relation signs of an inline formula, read from its pieces' MathML.
 * @param {string} tex
 */
const relations = tex =>
  formulaPieces(tex)
    .flat()
    .reduce((n, p) => n + relationsIn(mathmlOf(p)), 0)

// A sentence that opens "For all …," and has come to the comma that ends that clause.
const FOR_ALL = /(?:^|[.:;!?]\s+)For (?:all|every|any|each)\b[^.:;!?]*,\s*$/

/**
 * True when a formula of running prose stands on a line of its own: it is a chain of two or more
 * relation signs, or it holds a relation sign and directly follows a colon or the clause
 * "For all …," that opens its sentence.
 * @param {string} tex
 * @param {string} before the paragraph's text before it, each formula in it written §
 */
function standsAlone(tex, before) {
  const n = relations(tex)
  return n >= 2 || (n === 1 && (/:\s*$/.test(before) || FOR_ALL.test(before)))
}

/**
 * True when a formula is one number or one name, which is tied to the word before it.
 * @param {string} tex
 */
const oneToken = tex => knows(tex) && isOneToken(mathmlOf(tex))

/**
 * The runs of one part of a text: words, inline maths made to wrap, each formula taking the
 * punctuation after it into its own box, and display maths. The space before a formula of one
 * token is a no-break space. In running prose (`prose`) a formula may stand on a line of its own
 * (`standsAlone`); anywhere else (a table cell, a list, a line of a solution or proof, an answer)
 * only what the content marks as display maths does.
 * @param {import('../kernel/maths-text.logic.js').Run[]} runs
 * @param {boolean} prose
 */
function runsOf(runs, prose) {
  /** @param {number} j the place of a formula @returns {string} the punctuation after it */
  const punct = j => {
    const next = runs[j + 1]
    return next?.kind === 'text' ? (next.text.match(CLOSE_PUNCT)?.[0] ?? '') : ''
  }
  return runs.map((run, j) => {
    if (run.kind === 'display') return display(run.tex, punct(j))
    if (run.kind === 'maths') {
      const before = runs
        .slice(0, j)
        .map(r => (r.kind === 'text' ? r.text : '§'))
        .join('')
      // A tail of one or two words to the sentence's end ("… = 0 too.") would stand alone
      // under the formula, so the formula stays in the line.
      const tail =
        runs
          .slice(j + 1)
          .map(r => (r.kind === 'text' ? r.text : '§'))
          .join('')
          .split(/[.!?:;]/)[0] ?? ''
      const shortTail = /^\s*\S+(\s+\S+)?\s*$/.test(tail) && !tail.includes('§')
      return prose && !shortTail && standsAlone(run.tex, before)
        ? promoted(run.tex, punct(j))
        : maths(run.tex, punct(j))
    }
    const prev = runs[j - 1]
    const text = run.text.slice(prev && prev.kind !== 'text' ? punct(j - 1).length : 0)
    const next = runs[j + 1]
    return next?.kind === 'maths' && oneToken(next.tex) ? text.replace(/(\S) $/, '$1 ') : text
  })
}

/**
 * A string with **term** set in bold, the one emphasis the material uses, and its maths. `prose`
 * says the text is a paragraph of running prose (an idea, a worked example's problem, a
 * statement), where a formula may stand on a line of its own (`runsOf`); a bold term never does.
 * @param {string | number | null | undefined} text
 * @param {boolean} [prose]
 */
export function rich(text, prose = false) {
  if (!text) return null
  return h(
    'span',
    null,
    textRuns(String(text)).map(part =>
      part.bold ? h('strong', null, runsOf(part.runs, false)) : runsOf(part.runs, prose)
    )
  )
}

/**
 * A figure's scroll box, or a display formula's, once it is drawn: it takes a name, the region
 * role and a place in the keyboard's order only while what it holds is wider than the column
 * (labels stay at text size, so a wide figure scrolls and is never shrunk).
 * @param {Element} box
 */
function scrollsWhenWide(box) {
  const check = () => scrollBox(box, box.scrollWidth > box.clientWidth)
  // The box, and what it holds: a drawing (a text size change), a formula (its face arriving).
  const watch = new ResizeObserver(nextFrame(check))
  watch.observe(box)
  const held = box.querySelector('svg, [data-whole]')
  if (held) watch.observe(held)
}

/**
 * A figure: one SVG of lines and text, drawn so its smallest label is body text size, with its text
 * printed under it: one sentence as a caption, several as a list. The SVG is hidden from a screen
 * reader; the printed text is what it reads.
 * @param {import('../kernel/maths-decode.logic.js').FigureRef | undefined} figure
 * @param {import('../kernel/maths-decode.logic.js').Figures | undefined} figures
 */
export function figure(figure, figures) {
  const svg = figure && figures?.[figure.file]
  if (!figure || !svg) return null
  const said = sentencesOf(figure.alt)
  const wide = widthInBodyText(svg)
  return h(
    'figure',
    { class: 'lrn-ss-figure', style: wide === null ? undefined : `--figure-width: ${wide};` },
    h(
      'div',
      { class: 'lrn-figure-scroll', 'data-name': said[0] ?? figure.alt, ref: scrollsWhenWide },
      h('span', { '.innerHTML': svg, 'aria-hidden': 'true' })
    ),
    h(
      'figcaption',
      null,
      said.length > 1
        ? h(
            'ul',
            null,
            said.map((s, i) => h('li', { key: i }, s))
          )
        : figure.alt
    )
  )
}

/**
 * The form an answer takes. The answer is written on paper, so the example after "as in" is set
 * the way the answer is shown (`setAnswer`): as mathematics, never as typed text such as 4*x. A
 * unit whose form words hold typed syntax sets them too (`setForm`).
 * @param {import('../kernel/maths-decode.logic.js').PaperProblem} problem
 * @param {(p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child} setAnswer
 * @param {(words: string) => string} setForm
 * @param {string} [key]
 */
function formLine(problem, setAnswer, setForm, key) {
  const parts = /^(.*), as in (.*)\.$/.exec(problem.form)
  // The form is the content's English key; its translation, when there is one, keeps the example
  // as typed at its end.
  const shown = contentLine(problem.form)
  const example = parts?.[2] ?? ''
  if (shown !== problem.form && parts && shown.endsWith(`${example}.`))
    return h('p', { key, class: 'lrn-ss-note' }, [
      rich(setForm(shown.slice(0, -example.length - 1))),
      setAnswer({ ...problem, answer: example }),
      '.'
    ])
  return h(
    'p',
    { key, class: 'lrn-ss-note' },
    shown !== problem.form
      ? rich(shown)
      : parts
        ? fill(t('{form}, as in {example}.'), {
            form: rich(setForm(parts[1] ?? '')),
            example: setAnswer({ ...problem, answer: parts[2] ?? '' })
          })
        : rich(problem.form)
  )
}

/**
 * An answer worked on paper. The learner shows the stored answer and marks their own against it,
 * or presses I am stuck (STUCK), which counts as wrong. `onDone(right)` runs once. `setAnswer`
 * gives the answer as it is shown, for a unit that sets it as mathematics, and `setForm` the
 * words of its form line. Whether the answer is shown (`open`) is kept by the step that holds
 * it, for the problem in hand.
 * @param {{
 *   problem: import('../kernel/maths-decode.logic.js').PaperProblem,
 *   open: boolean,
 *   onOpen: () => void,
 *   onDone: (right: boolean) => void,
 *   setAnswer?: ((p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child) | undefined,
 *   setForm?: ((words: string) => string) | undefined
 * }} p
 */
export function answerBox({
  problem,
  open,
  onOpen,
  onDone,
  setAnswer = q => rich(q.answer),
  setForm = w => w
}) {
  // Shut and open are new nodes each.
  if (!open)
    return [
      formLine(problem, setAnswer, setForm, 'form'),
      actionsAs(
        'choose',
        choice({ label: STUCK, onPress: () => onDone(false) }),
        choice({
          primary: true,
          label: t('Show the answer'),
          onPress: () => {
            onOpen()
            say(t('The answer: {answer}', { answer: spoken(problem.answer) }))
          }
        })
      )
    ]
  return h(
    'div',
    { key: 'open' },
    formLine(problem, setAnswer, setForm),
    h('p', null, fill(t('The answer: {answer}'), { answer: setAnswer(problem) })),
    mark({
      when: markSentence(problem.form),
      onWrong: () => onDone(false),
      onRight: () => onDone(true)
    })
  )
}

/**
 * The submit of a typed answer: blank asks for it; right ends it; a first wrong one is kept as
 * missed, a second counts wrong.
 * @param {(typed: string) => boolean} check
 * @param {string} missed
 * @param {(typed: string) => void} onMiss
 * @param {(right: boolean) => void} onDone
 */
const checkTyped = (check, missed, onMiss, onDone) => (/** @type {SubmitEvent} */ e) => {
  e.preventDefault()
  const got = e.target instanceof HTMLFormElement ? new FormData(e.target).get('answer') : null
  const typed = typeof got === 'string' ? got : ''
  if (!typed.trim()) return say(t('Type your answer first.'))
  if (check(typed)) return onDone(true)
  if (missed) return onDone(false)
  onMiss(typed)
  say(t('Wrong. You typed: {typed}', { typed }))
}

/**
 * After a first wrong typed answer: Show the answer, which counts it wrong, or I made a typo.
 * @param {() => void} onTypo
 * @param {(right: boolean) => void} onDone
 */
const typoChoice = (onTypo, onDone) =>
  actionsAs(
    'missed-choose',
    choice({ label: t('Show the answer'), onPress: () => onDone(false) }),
    choice({
      primary: true,
      label: t('I made a typo'),
      onPress: () => {
        onTypo()
        say(t('Type your answer again. The answer stays hidden.'))
      }
    })
  )

/**
 * An answer worked on paper, then typed and checked by the app before any answer is shown
 *. Right ends it. The first wrong answer is kept
 * (`missed`) and offers I made a typo, one more typing with the answer still hidden, or Show the
 * answer, which counts it wrong; a second wrong answer counts it wrong. What is typed is kept by
 * the step that holds it (`text`, `onType`) until it is checked; `retyping` is the typo pressed.
 * @param {{
 *   problem: import('../kernel/maths-decode.logic.js').PaperProblem,
 *   check: (typed: string) => boolean,
 *   text: string,
 *   missed: string,
 *   retyping: boolean,
 *   onType: (text: string) => void,
 *   onMiss: (typed: string) => void,
 *   onTypo: () => void,
 *   onDone: (right: boolean) => void,
 *   setAnswer?: ((p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child) | undefined,
 *   setForm?: ((words: string) => string) | undefined
 * }} p
 */
export function typedBox({ problem, check, text, missed, retyping, onType, onMiss, onTypo, onDone, setAnswer = q => rich(q.answer), setForm = w => w }) {
  const form = formLine(problem, setAnswer, setForm, 'form')
  const wrong = missed && h('p', { key: 'missed' }, fill(t('Wrong. You typed: {typed}'), { typed: h('code', null, missed) }))
  if (missed && !retyping) return [form, wrong, typoChoice(onTypo, onDone)]
  return h(
    'form',
    {
      key: missed ? 'retype' : 'type',
      class: 'form',
      novalidate: true,
      onsubmit: checkTyped(check, missed, onMiss, onDone)
    },
    form,
    wrong,
    h(
      'label',
      { class: 'label' },
      missed ? t('Your answer, typed again') : t('Your answer'),
      ' ',
      h('input', {
        class: 'field',
        name: 'answer',
        type: 'text',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: false,
        '.value': text,
        oninput: (/** @type {Event} */ e) => {
          if (e.target instanceof HTMLInputElement) onType(e.target.value)
        }
      })
    ),
    actionsAs(
      'type-choose',
      choice({ label: STUCK, onPress: () => onDone(false) }),
      choice({ primary: true, type: 'submit', label: t('Check') })
    )
  )
}

/**
 * A problem's lines: its solution (strings) or a fading problem's lines ({ step, reason }). The
 * last `hide` lines are covered. A solution that opens by saying its problem again, under that
 * problem (`under`, its prompt), starts at its next line: the problem is on the page once.
 * @param {{ under?: string | undefined, lines: readonly import('../kernel/maths-decode.logic.js').WorkLine[], hide?: number, figures?: import('../kernel/maths-decode.logic.js').Figures | undefined, label?: string, key?: string }} p
 *   `key`: a new list, never another branch's
 */
export function lines({ lines: all, hide = 0, figures, label = t('Solution'), key, under }) {
  const first = all[0]
  const lines =
    under !== undefined &&
    all.length > 1 &&
    (typeof first === 'string' ? first : first?.step) === under
      ? all.slice(1)
      : all
  return h(
    'ol',
    { key, class: 'lrn-ss-lines', 'aria-label': label },
    lines.map((l, i) => {
      const step = typeof l === 'string' ? l : l.step
      const reason = typeof l === 'string' ? null : l.reason
      return i < lines.length - hide
        ? h(
            'li',
            { key: i, class: 'lrn-ss-line' },
            h('span', { class: 'lrn-ss-text' }, rich(step)),
            reason && h('span', { class: 'lrn-ss-reason' }, rich(reason)),
            figure(typeof l === 'string' ? undefined : l.figure, figures)
          )
        : h(
            'li',
            { key: i, class: 'lrn-ss-line lrn-ss-covered' },
            t('Write this hidden line on paper.')
          )
    })
  )
}

/**
 * An idea: its heading, its case, its figure, its statement and its definitions.
 * @param {import('../kernel/maths-decode.logic.js').Idea} idea
 * @param {string} heading
 * @param {import('../kernel/maths-decode.logic.js').Figures} [figures]
 */
export const idea = (idea, heading, figures) =>
  h(
    'div',
    null,
    h('h3', { tabindex: '-1' }, t('{heading}: {name}', { heading, name: idea.name })),
    idea.concrete && h('p', null, rich(idea.concrete, true)),
    figure(idea.figure, figures),
    idea.general && h('p', null, rich(idea.general, true)),
    idea.definitions?.map((d, j) => h('p', { key: j }, rich(d, true)))
  )

/**
 * The dated lines of one kind or one problem, shown once its mark is given.
 * @param {readonly import('../kernel/days.logic.js').Line[] | undefined} list
 * @param {'kind' | 'problem'} what
 */
export function problemLines(list, what) {
  if (!list?.length) return null
  return h(
    'details',
    { class: 'lrn-ss-list' },
    h(
      'summary',
      null,
      what === 'kind' ? t('When this kind comes back') : t('When this problem comes back')
    ),
    h(
      'ul',
      null,
      list.map((l, i) => {
        const days = { day: dayName(l.date), next: dayName(l.next) }
        return h(
          'li',
          { key: i },
          l.right
            ? t('{day}: right at the first try that day. It comes back on {next}.', days)
            : t('{day}: wrong at the first try that day. It comes back on {next}.', days)
        )
      })
    )
  )
}

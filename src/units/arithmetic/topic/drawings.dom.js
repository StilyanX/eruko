// Hides: how the cases of Arithmetic's lessons are drawn: each from its own numbers
// (core/cases.logic.js), true to size, the value asked for left open until it is told. A place on
// the number line is set by a press, a drag or the keys, or typed: dragging is never the only way
// (WCAG 2.5.7), and the mark's own label is never its number.
import { t } from '../../../kernel/text.logic.js'
import { h } from '../../../parts/view.dom.js'
import { unreachable } from '../../../kernel/invariant.logic.js'
import { numberOf } from '../../../kernel/gap.logic.js'
import '../core/number-line.element.js'
import { lineHtml, lineText } from '../core/number-line.logic.js'
import './rods.element.js'

/** The class of each quantity's colour, in order. */
const COLOURS = ['c1', 'c2', 'c3', 'c4']


/** An empty place in a formula. */
const OPEN = '□'
/** A fraction's label, set by hand: its numbers are the drawing's. @param {string} label "2/3" */
const fractionMathml = label => {
  const [n = '', d] = label.split('/')
  const top = n === OPEN ? `<mo>${n}</mo>` : `<mn>${n}</mn>`
  return `<math>${d === undefined ? top : `<mfrac>${top}<mn>${d}</mn></mfrac>`}</math>`
}

/**
 * A number line with its text for a reader who does not see it.
 * @param {import('../core/number-line.logic.js').LineSpec} spec
 * @param {string} said
 */
const line = (spec, said) =>
  h('div', { class: 'draw-line', role: 'img', 'aria-label': said, '.innerHTML': lineHtml(spec, fractionMathml) })

/** @param {readonly number[]} viewBox @param {string} said @param {import('../../../parts/view.dom.js').Child} children @param {string} [kind] */
const svg = (viewBox, said, children, kind = '') =>
  h('svg', { class: `draw-shape ${kind}`, viewBox: viewBox.join(' '), role: 'img', 'aria-label': said }, children)

/** @param {number} x @param {number} y @param {string | number} words */
const label = (x, y, words) => h('text', { x, y }, String(words))
/** @param {number} x @param {number} y @param {number} width @param {number} height @param {string} kind */
const block = (x, y, width, height, kind) =>
  h('rect', { x, y, width, height, rx: Math.min(10, width / 5), class: kind })

/** The keys that move a mark, in steps. */
const KEYS = new Map([
  ['ArrowRight', 1], ['ArrowUp', 1], ['ArrowLeft', -1], ['ArrowDown', -1], ['PageUp', 10], ['PageDown', -10]
])

/**
 * Where a mark is, said without its number: between two whole numbers, or on one.
 * @param {number} value NaN for none
 */
function whereText(value) {
  if (Number.isNaN(value)) return t('No mark placed')
  const low = Math.floor(value)
  return low === value
    ? t('Your mark is at {n}', { n: value })
    : t('Your mark is between {low} and {high}', { low, high: low + 1 })
}

/** What is typed as a place on a line, or NaN where it is none. @param {string} typed @param {number} to */
const placed = (typed, to) => {
  const v = numberOf(typed)
  return v >= 0 && v <= to ? v : NaN
}

/** The mark the learner set, over a line of its width. @param {number} value @param {number} to */
const ownMark = (value, to) =>
  h('div', { class: 'draw-own', 'aria-hidden': 'true' },
    Number.isNaN(value) ? null : h('span', { style: `left:${(value / to) * 100}%` }))

/**
 * A line a place is set on, `parts` steps to a unit; `write` gives a step's value as it is typed.
 * @param {import('../core/number-line.logic.js').LineSpec} spec
 * @param {number} parts
 * @param {(step: number) => string} write
 * @param {import('../../../parts/lesson-steps.dom.js').Drawn} hand
 */
function placeOn(spec, parts, write, { typed, onType }) {
  const to = spec.to
  const value = placed(typed, to)
  const set = (/** @type {number} */ step) => onType(write(Math.min(to * parts, Math.max(0, step))))
  const press = (/** @type {PointerEvent} */ e) => {
    const row = e.currentTarget instanceof Element ? e.currentTarget.querySelector('.draw-own') : null
    const box = row?.getBoundingClientRect()
    if (box) set(Math.round(((e.clientX - box.left) / box.width) * to * parts))
  }
  return h(
    'div',
    {
      class: 'draw-line draw-put',
      role: 'slider',
      tabindex: '0',
      'aria-label': lineText(to),
      'aria-valuemin': 0,
      'aria-valuemax': to,
      'aria-valuenow': Number.isNaN(value) ? 0 : value,
      'aria-valuetext': whereText(value),
      onclick: press,
      onpointermove: (/** @type {PointerEvent} */ e) => {
        if (e.pointerType === 'mouse' && e.buttons === 1) press(e)
      },
      onkeydown: (/** @type {KeyboardEvent} */ e) => {
        const now = Number.isNaN(value) ? 0 : Math.round(value * parts)
        const move = KEYS.get(e.key)
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? to * parts : move === undefined ? null : now + move
        if (next === null) return
        e.preventDefault()
        set(next)
      }
    },
    h('div', { '.innerHTML': lineHtml(spec, fractionMathml), 'aria-hidden': 'true' }),
    ownMark(value, to)
  )
}

/**
 * The line of "Place it on the line": bare and pressed until the answer is told, then cut into
 * tenths with the exact place and the learner's mark.
 * @param {string} value the place asked for
 * @param {number} to the line's end
 * @param {string} told the figure of the line cut into tenths, as HTML
 * @param {string} said its text
 * @param {import('../../../parts/lesson-steps.dom.js').Drawn} hand
 */
export const placeLineDrawn = (value, to, told, said, hand) =>
  hand.told
    ? h('div', { key: `told-${value}`, class: 'draw-line draw-told', role: 'img', 'aria-label': said },
        h('div', { '.innerHTML': told, 'aria-hidden': 'true' }),
        ownMark(placed(hand.typed, to), to))
    : placeOn({ from: 0, to, marks: [] }, 100, s => String(s / 100), hand)

/** A square cut into 100 cells, `n` of them filled. @param {number} n @param {number} x @param {number} y */
function hundred(n, x, y) {
  const rows = Math.floor(n / 10)
  const over = n % 10
  const rest = over ? `M${x} ${y + rows * 10}h${over * 10}v10h-${over * 10}z` : ''
  const cuts = Array.from({ length: 9 }, (_, j) =>
    `M${x + j * 10 + 10} ${y}v100M${x} ${y + j * 10 + 10}h100`).join('')
  return [
    h('path', { class: 'c1', d: `M${x} ${y}h100v${rows * 10}h-100z${rest}` }),
    h('path', { class: 'cut', d: cuts }),
    h('path', { class: 'rim', d: `M${x} ${y}h100v100h-100z` })
  ]
}

/** @param {Extract<import('../content/cases.js').Pic, { k: 'hundredths' }>} pic */
function hundredths({ n }) {
  const all = Math.ceil(n / 100)
  const wide = Math.ceil(Math.sqrt(all * 1.7))
  return svg(
    [-2, -2, wide * 104, Math.ceil(all / wide) * 104],
    t('Squares cut into 100 cells each, {n} cells filled in all.', { n }),
    Array.from({ length: all }, (_, i) =>
      hundred(Math.min(100, n - i * 100), (i % wide) * 104, Math.floor(i / wide) * 104))
  )
}

/** A brace over a stretch, with its words. @param {number} x @param {number} y @param {number} wide @param {string} words */
const brace = (x, y, wide, words) => [
  h('path', { class: 'brace', d: `M${x + 4} ${y}v-14h${wide - 8}v14` }),
  label(x + wide / 2, y - 34, words)
]

/** @param {Extract<import('../content/cases.js').Pic, { k: 'pounds' }>} pic @param {boolean} told */
function pounds({ whole, parts }, told) {
  const wide = 720 / parts
  return svg(
    [0, -70, 720, 300],
    t('A weight of {n} pounds in {parts} equal parts, one part filled.', { n: whole, parts }),
    [
      brace(0, 0, 720, t('{n} pounds', { n: whole })),
      Array.from({ length: parts }, (_, i) => block(i * wide + 3, 12, wide - 6, 146, i ? 'open' : 'c1')),
      told && [
        h('path', { class: 'brace', d: `M4 172v14h${wide - 8}v-14` }),
        label(wide / 2, 214, whole === parts ? t('1 pound') : t('{n} pounds', { n: whole / parts }))
      ]
    ]
  )
}

/** Rows of squares of one length, each row in its parts. @param {Extract<import('../content/cases.js').Pic, { k: 'counts' }>} pic */
function counts({ rows }) {
  const n = (rows[0] ?? []).reduce((a, b) => a + b, 0)
  const u = 720 / n
  const row = u + 74
  return svg(
    [0, 0, 720, rows.length * row - 20],
    t('Two rows of squares of the same length: {a} and {b} squares, then {c} and {d} squares.',
      { a: rows[0]?.[0] ?? 0, b: rows[0]?.[1] ?? 0, c: rows[1]?.[0] ?? 0, d: rows[1]?.[1] ?? 0 }),
    rows.map((parts, y) => {
      let x = 0
      return parts.map((k, j) => {
        const from = x
        x += k
        return [
          Array.from({ length: k }, (_, i) =>
            block((from + i) * u + 3, y * row + 50, u - 6, u - 6, COLOURS[y * 2 + j] ?? '')),
          label((from + k / 2) * u, y * row + 24, k)
        ]
      })
    })
  )
}

/** A rectangle of unit squares in two pieces. @param {Extract<import('../content/cases.js').Pic, { k: 'area' }>} pic @param {boolean} told */
function area({ high, parts }, told) {
  const n = parts.reduce((a, b) => a + b, 0)
  let x = 0
  return svg(
    [-60, -60, n * 100 + 70, high * 100 + 130],
    t('A rectangle {high} squares high, cut into a piece {a} squares wide and a piece {b} squares wide.',
      { high, a: parts[0] ?? 0, b: parts[1] ?? 0 }),
    [
      parts.map((k, j) => {
        const from = x
        x += k
        return [
          Array.from({ length: k * high }, (_, i) =>
            block((from + (i % k)) * 100 + 3 + j * 8, Math.floor(i / k) * 100 + 3, 94, 94, COLOURS[j] ?? '')),
          label((from + k / 2) * 100 + j * 8, -28, k)
        ]
      }),
      label(-32, high * 50, high),
      told && [
        h('path', { class: 'brace', d: `M4 ${high * 100 + 10}v14h${n * 100}v-14` }),
        label(n * 50, high * 100 + 52, n)
      ]
    ]
  )
}

/** @param {number} n @param {number} d */
const parts = (n, d) => {
  const wide = 720 / d
  const gap = d > 12 ? 3 : 5
  return svg([0, 0, 720, 150], t('{d} equal parts, {n} of them filled.', { d, n }),
    Array.from({ length: d }, (_, i) => block(i * wide + gap / 2, 2, wide - gap, 146, i < n ? 'c1' : 'open')))
}

/** The same point on two lines cut differently. @param {readonly [number, number]} a @param {readonly [number, number]} b @param {boolean} told */
const same = ([n, d], [n2, d2], told) =>
  h('div', { class: 'draw-two' },
    line({ from: 0, to: 1, cuts: d, marks: [{ at: `${n}/${d}`, tex: `${n}/${d}`, colour: 1 }] },
      t('A number line from 0 to 1 in {d} equal parts, {n} over {d} marked.', { n, d })),
    line({ from: 0, to: 1, cuts: d2, marks: [{ at: `${n2}/${d2}`, tex: `${told ? n2 : OPEN}/${d2}`, colour: 2 }] },
      told
        ? t('The same line in {d} equal parts, the same point marked, {n} over {d}.', { n: n2, d: d2 })
        : t('The same line in {d} equal parts, the same point marked.', { d: d2 })))

/** The marks of a place asked for: the first part, and once told the place. @param {number} n @param {number} d @param {boolean} told */
const placeMarks = (n, d, told) => [
  { at: `1/${d}`, tex: `1/${d}`, colour: 2 },
  ...(told ? [{ at: `${n}/${d}`, tex: `${n}/${d}`, colour: 1 }] : [])
]

/**
 * A case's drawing.
 * @param {import('../content/cases.js').Pic} pic
 * @param {import('../../../parts/lesson-steps.dom.js').Drawn} hand
 * @returns {import('../../../parts/view.dom.js').Child}
 */
export function drawing(pic, hand) {
  const told = hand.told
  switch (pic.k) {
    case 'points':
      return line({ from: 0, to: pic.to, marks: [], ...(told ? {} : { gap: pic.to }) },
        told
          ? t('A number line. Equally spaced points from 0 to {to}.', { to: pic.to })
          : t('A number line. Equally spaced points from 0 to {to}, the last one without its number.', { to: pic.to }))
    case 'place': {
      const { n, d, to } = pic
      const spec = { from: 0, to, cuts: d, marks: placeMarks(n, d, told) }
      return told
        ? h('div', { key: 'told', class: 'draw-line draw-told', role: 'img',
            'aria-label': t('A number line from 0 to {to}, each unit in {d} equal parts, 1 over {d} and {n} over {d} marked.', { to, d, n }) },
            h('div', { '.innerHTML': lineHtml(spec, fractionMathml), 'aria-hidden': 'true' }),
            ownMark(placed(hand.typed, to), to))
        : placeOn(spec, d, s => `${s}/${d}`, hand)
    }
    case 'multiple':
      return line({ from: 0, to: pic.whole, cuts: pic.d,
        marks: [{ at: String(pic.whole), tex: `${told ? pic.whole * pic.d : OPEN}/${pic.d}`, colour: 1 }] },
        t('A number line from 0 to {to}, each unit in {d} equal parts, a mark at {to}.', { to: pic.whole, d: pic.d }))
    case 'parts':
      return parts(pic.n, pic.d)
    case 'hundredths':
      return hundredths(pic)
    case 'pounds':
      return pounds(pic, told)
    case 'halves':
      return svg([-6, -6, 512, 372], t('A square cut along its diagonal into two congruent triangles, drawn apart.'), [
        h('path', { class: 'c1', d: 'M0 30V330H300z' }),
        h('path', { class: 'c2', d: 'M100 0H400V300z', transform: 'translate(60 10)' })
      ])
    case 'same':
      return same(pic.a, pic.b, told)
    case 'order':
      return line({ from: 0, to: 1, cuts: pic.b[1], marks: [
        { at: pic.a.join('/'), tex: pic.a.join('/'), colour: 1 },
        { at: pic.b.join('/'), tex: `${told ? pic.b[0] : OPEN}/${pic.b[1]}`, colour: 2 }
      ] }, t('A number line from 0 to 1 in {d} equal parts, {n} over {m} marked, and a second mark one part before 1.',
        { d: pic.b[1], n: pic.a[0], m: pic.a[1] }))
    case 'counts':
      return counts(pic)
    case 'rods':
      return h('arithmetic-rods', { '.first': pic.first, '.then': pic.then, '.told': told })
    case 'area':
      return area(pic, told)
    default:
      return unreachable(pic)
  }
}

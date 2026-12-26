// Hides: how a course's sign is drawn. Small, on its card and in rows: the plain drawing.
// Large: filled by what has been done, where one thing done is
// one equal area of the sign: the ink is counted, and the sign is cut across where 1/n, 2/n of it
// is reached. So the gold share is the share done, whatever the outline and whatever the count. It
// moves only for what was done since it was last seen: that part pours in, once.
import { h } from './view.dom.js'

/** Each cut drawing gets a clip of its own name. */
let named = 0

/**
 * The small sign.
 * @param {import('../kernel/pages.logic.js').Sign} sign
 * @param {string} [cls]
 */
export function smallSign({ small: { box, paths } }, cls = 'sign') {
  const [, , width = 1, height = 1] = box
  return h(
    'svg',
    {
      class: cls,
      viewBox: box.join(' '),
      style: `--w:${width / 224};--h:${height / 224}`,
      preserveAspectRatio: 'xMinYMid',
      'aria-hidden': 'true'
    },
    paths.map(({ d, as }) => h('path', { d, class: `sign-${as}` }))
  )
}

/**
 * How each thing stands, one letter each: `d` done, `x` wrong, `h` right after help, `.` to do.
 * @typedef {string} State
 */
const SQUARE = 240
/** A piece turned to its longer side may leave the square by this much. */
const EDGE = 60
/** Dots counted along one unit of the square. */
const FINE = 2

/**
 * A piece with its ink counted along its longer side: the ink up to each step, and which part of
 * the whole sign's ink it holds.
 * @typedef {{ d: string, turn: number, sums: Float64Array, ink: number, from: number, to: number }} Counted
 */
/** @type {WeakMap<import('../kernel/pages.logic.js').Sign, Counted[]>} */
const counted = new WeakMap()

/**
 * The ink of a sign, piece by piece. A later piece lies over an earlier one, so covered ink is
 * counted once.
 * @param {import('../kernel/pages.logic.js').Sign} sign
 */
function count(sign) {
  const had = counted.get(sign)
  if (had) return had
  const canvas = document.createElement('canvas')
  const size = (SQUARE + 2 * EDGE) * FINE
  canvas.width = canvas.height = size
  const x = canvas.getContext('2d', { willReadFrequently: true })
  const list = sign.pieces.map(({ d, turn = 0 }, k) => {
    const sums = new Float64Array(size + 1)
    if (x) {
      x.setTransform(1, 0, 0, 1, 0, 0)
      x.clearRect(0, 0, size, size)
      x.scale(FINE, FINE)
      x.translate(SQUARE / 2 + EDGE, SQUARE / 2 + EDGE)
      x.rotate((-turn * Math.PI) / 180)
      x.translate(-SQUARE / 2, -SQUARE / 2)
      x.globalCompositeOperation = 'source-over'
      x.fill(new Path2D(d))
      x.globalCompositeOperation = 'destination-out'
      for (const over of sign.pieces.slice(k + 1)) x.fill(new Path2D(over.d))
      const dots = x.getImageData(0, 0, size, size).data
      for (let i = 0; i < size; i++) {
        let sum = 0
        for (let j = 0; j < size; j++) sum += dots[(j * size + i) * 4 + 3] ?? 0
        sums[i + 1] = (sums[i] ?? 0) + sum
      }
    }
    return { d, turn, sums, ink: sums[size] ?? 0, from: 0, to: 0 }
  })
  const all = list.reduce((a, p) => a + p.ink, 0) || 1
  let at = 0
  for (const p of list) {
    p.from = at / all
    at += p.ink
    p.to = at / all
  }
  counted.set(sign, list)
  return list
}

/**
 * Where along a piece the share `t` of the whole sign's ink is reached.
 * @param {Counted} p
 * @param {number} t
 */
function reach({ from, to, ink, sums }, t) {
  if (t <= from) return -SQUARE
  if (t >= to) return 2 * SQUARE
  const want = ((t - from) / (to - from)) * ink
  const i = Math.max(
    1,
    sums.findIndex((s, k) => k > 0 && s >= want)
  )
  const [a = 0, b = 0] = [sums[i - 1], sums[i]]
  return (i - 1 + (b > a ? (want - a) / (b - a) : 0)) / FINE - EDGE
}

/**
 * An SVG element.
 * @param {string} name
 * @param {Record<string, string | number>} attributes
 * @param {Element} [parent]
 */
function svgIn(name, attributes, parent) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, String(v))
  parent?.append(el)
  return el
}

/** The fill of each state; nothing for what is still to do. @type {Record<string, string>} */
const FILLS = { d: 'sign-kept', x: 'wrong', h: 'help' }

/**
 * What marks a wrong answer (lines) and one taken with help (dots), so neither hangs on a colour.
 * @param {Element} defs
 * @param {string} id
 * @param {number} grain
 */
function patterns(defs, id, grain) {
  const lines = svgIn(
    'pattern',
    {
      id: `${id}-wrong`,
      patternUnits: 'userSpaceOnUse',
      width: grain,
      height: grain,
      patternTransform: 'rotate(45)'
    },
    defs
  )
  svgIn('rect', { width: grain * 0.185, height: grain, class: 'sign-ink' }, lines)
  const dots = svgIn('pattern', { id: `${id}-help`, patternUnits: 'userSpaceOnUse', width: grain * 0.62, height: grain * 0.62 }, defs)
  svgIn('rect', { width: grain, height: grain, class: 'sign-help' }, dots)
  svgIn('circle', { cx: grain * 0.31, cy: grain * 0.31, r: grain * 0.13, class: 'sign-dot' }, dots)
}

/** The share each sign last showed on this visit, by where it stood. @type {Map<string, WeakMap<import('../kernel/pages.logic.js').Sign, number>>} */
const seen = new Map()

/**
 * The share `sign` last showed at `place`, now that it shows `share`: the same when it was not seen
 * there yet, or showed more, so nothing moves.
 * @param {import('../kernel/pages.logic.js').Sign} sign
 * @param {string} place
 * @param {number} share
 */
function lastSeen(sign, place, share) {
  let at = seen.get(place)
  if (!at) seen.set(place, (at = new WeakMap()))
  const was = at.get(sign) ?? share
  at.set(sign, share)
  return Math.min(was, share)
}

/** @param {State} state */
const shareOf = state => state.replaceAll('.', '').length / (state.length || 1)

/**
 * Fill the large sign, at the size it has on the page.
 * @param {Element} svg
 * @param {import('../kernel/pages.logic.js').Sign} sign
 * @param {State} state
 * @param {number} from the share already seen: what lies past it pours in
 */
function draw(svg, sign, state, from) {
  const seen = svg.getBoundingClientRect()
  const [, , width = 1, height = 1] = sign.box
  const px = Math.min(seen.width / width, seen.height / height) || 1
  const pieces = count(sign)
  const n = state.length || 1
  const stroke = Math.max(2.4, 2 / px)
  const id = `sign-${++named}`
  svg.replaceChildren()
  const defs = svgIn('defs', {}, svg)
  patterns(defs, id, Math.max(13 / px, width / 29))
  if (sign.grid) svgIn('path', { d: sign.grid, class: 'sign-grid', 'stroke-width': 2 / px }, svg)
  const done = shareOf(state)
  pieces.forEach((p, k) => {
    svgIn('path', { d: p.d }, svgIn('clipPath', { id: `${id}-${k}` }, defs))
    svgIn('path', { d: p.d, class: 'sign-rest' }, svg)
    const inside = svgIn('g', { 'clip-path': `url(#${id}-${k})` }, svg)
    const turned = svgIn('g', { transform: `rotate(${p.turn} ${SQUARE / 2} ${SQUARE / 2})` }, inside)
    /**
     * @param {number} a
     * @param {number} b
     * @param {Record<string, string>} look
     */
    const slab = (a, b, look) => svgIn('rect', { x: a, y: -SQUARE, width: b - a, height: 3 * SQUARE, ...look }, turned)
    const last = Math.min(n, Math.ceil(p.to * n - 1e-6))
    for (let i = Math.floor(p.from * n + 1e-6); i < last;) {
      let j = i
      while (j < n && state[j] === state[i]) j++
      const fill = FILLS[state[i] ?? '.']
      const look = fill?.startsWith('sign-') ? fill : ''
      const [a, b] = [i / n, j / n]
      const mid = Math.min(b, Math.max(a, from))
      for (const [start, end, cls] of /** @type {const} */ ([[a, mid, look], [mid, b, `${look} sign-new`]]))
        if (fill && end > start) slab(reach(p, start), reach(p, end), { class: cls.trim(), ...(look ? {} : { fill: `url(#${id}-${fill})` }) })
      i = j
    }
    // Where what is done ends stands one line.
    if (done > p.from + 1e-6 && done < p.to - 1e-6) {
      const a = reach(p, done)
      slab(a - stroke / 2, a + stroke / 2, { class: 'sign-ink' })
    }
    if (!sign.line) svgIn('path', { d: p.d, class: 'sign-line', 'stroke-width': stroke }, svg)
  })
  for (const d of [sign.line, sign.rule]) if (d) svgIn('path', { d, class: 'sign-line', 'stroke-width': stroke }, svg)
}

/**
 * The large sign, filled by `state`; drawn again when its size changes. Each state is a drawing of
 * its own (its key). Its words stand beside it on every page.
 * @param {import('../kernel/pages.logic.js').Sign} sign
 * @param {State} state
 * @param {string | number} from the place it stands in, for what was last seen there, or the share it fills from
 */
export const bigSign = (sign, state, from) =>
  h('svg', {
    key: state,
    class: 'sign-big',
    viewBox: sign.box.join(' '),
    style: `--r:${(sign.box[2] ?? 1) / (sign.box[3] ?? 1)}`,
    'aria-hidden': 'true',
    ref: (/** @type {Element} */ svg) => {
      let had = typeof from === 'number' ? from : lastSeen(sign, from, shareOf(state))
      new ResizeObserver(() => {
        if (!svg.isConnected) return
        draw(svg, sign, state, had)
        had = 1
      }).observe(svg)
    }
  })

/**
 * The sign on Home, filled as on the course's page, with the count of what is left today. Where the
 * sign is a curve, the count stands in its empty half until the filling reaches it; else below.
 * @param {import('../kernel/pages.logic.js').Sign} sign
 * @param {State} state
 * @param {import('./view.dom.js').Node} count
 */
export function daySign(sign, state, count) {
  const share = shareOf(state)
  const { at, box, pieces, line = '', rule = '' } = sign
  if (!at) return [bigSign(sign, state, 'course'), count]
  const { x, y } = at(share)
  const d = pieces[0]?.d
  const id = `day-${++named}`
  return [
    h(
      'svg',
      {
        key: state,
        class: 'day-curve',
        viewBox: box.join(' '),
        preserveAspectRatio: 'none',
        'aria-hidden': 'true',
        ref: (/** @type {SVGElement} */ svg) => {
          const from = lastSeen(sign, 'course', share)
          if (from === share) return
          svg.style.setProperty('--from', `${at(from).x}px`)
          svg.classList.add('sign-grows')
        }
      },
      h('clipPath', { id }, h('rect', { width: x, height: SQUARE })),
      h('path', { d, class: 'sign-rest' }),
      h('g', { 'clip-path': `url(#${id})` }, h('path', { d, class: 'sign-kept' })),
      h('path', {
        d: `${rule}${line}${share && share < 1 ? `M${x} 120V${y}` : ''}`,
        class: 'sign-line'
      })
    ),
    share > 0.5 ? count : { ...count, props: { ...count.props, class: 'day-left day-in' } }
  ]
}


// Hides: how a question's triangle is tied to its words: which drawn side is a, b or c (each stands
// opposite its capital), and where the angle asked for lies, all read from the figure itself, so the
// drawing stays the true one. A figure that is not one triangle ABC, or a question that names no
// side by its letter, is left as it is. Pure functions over text, tested beside.

/** @typedef {readonly [x: number, y: number]} Point */

const NAMES = /** @type {const} */ (['A', 'B', 'C'])

/** @param {Point} p @param {Point} q */
const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d)
/** The point `by` from p, on the way to q. @param {Point} p @param {Point} q @param {number} by @returns {Point} */
const toward = (p, q, by) => [p[0] + ((q[0] - p[0]) * by) / far(p, q), p[1] + ((q[1] - p[1]) * by) / far(p, q)]
/** @param {Point} p */
const at = ([x, y]) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`

/** @param {RegExpMatchArray} m @returns {Point} */
const pointOf = m => [Number(m[1]), Number(m[2])]

/**
 * The corners of a figure that is one triangle ABC, by their letters; null for any other figure.
 * @param {string} svg
 * @returns {Readonly<Record<'A' | 'B' | 'C', Point>> | null}
 */
export function cornersOf(svg) {
  const path = /<path[^>]* d="([^"]+)"\/>/.exec(svg)?.[1] ?? ''
  const ends = [...path.matchAll(/[M ](-?[\d.]+) (-?[\d.]+)/g)].map(pointOf)
  const corners = ends.filter((p, i) => ends.findIndex(q => far(p, q) < 0.5) === i)
  const names = NAMES.flatMap(n => [...svg.matchAll(new RegExp(`<text x="([-\\d.]+)" y="([-\\d.]+)"[^>]*>${n}</text>`, 'g'))].map(m => ({ n, p: pointOf(m) })))
  if (ends.length !== 6 || corners.length !== 3 || names.length !== 3 || new Set(names.map(x => x.n)).size !== 3) return null
  /** @type {Partial<Record<'A' | 'B' | 'C', Point>>} */
  const out = {}
  for (const { n, p } of names) out[n] = corners.reduce((best, c) => (far(c, p) < far(best, p) ? c : best))
  const { A, B, C } = out
  return A && B && C && new Set([A, B, C]).size === 3 ? { A, B, C } : null
}

/** The sides a question names by their letters. @param {string} prompt */
const sidesIn = prompt => ['a', 'b', 'c'].filter(s => new RegExp(`\\$${s}(\\$| =)`).test(prompt))

/** The triangle a hair larger, so three thick sides meet in clean corners. @param {readonly Point[]} corners @param {number} by */
const outline = (corners, by) =>
  corners.map((p, i) => {
    const [q = p, r = p] = corners.filter((_, j) => j !== i)
    const [u, v] = [toward([0, 0], [q[0] - p[0], q[1] - p[1]], 1), toward([0, 0], [r[0] - p[0], r[1] - p[1]], 1)]
    const half = Math.hypot(u[0] + v[0], u[1] + v[1]) / 2
    const reach = Math.min(by / Math.sqrt(1 - half * half), 4 * by)
    return toward(p, [p[0] - u[0] - v[0], p[1] - u[1] - v[1]], reach)
  })

/**
 * The angle at p between q and r: its arc, `size` from p, and where words as wide as `wide` stand
 * in it between the sides: in the slice, else past its arc, else (a sharp corner) nowhere.
 * @param {Point} p @param {Point} q @param {Point} r @param {number} size @param {number} wide
 */
function slice(p, q, r, size, wide) {
  const [from, to] = [toward(p, q, size), toward(p, r, size)]
  const turn = (from[0] - p[0]) * (to[1] - p[1]) - (from[1] - p[1]) * (to[0] - p[0]) > 0 ? 1 : 0
  const angle = 2 * Math.asin(far(from, to) / 2 / size)
  const need = wide / 2 / Math.tan(angle / 2)
  const inside = Math.max(size * 0.62, need) + 14 <= size
  const by = inside ? Math.max(size * 0.62, need) : Math.max(size + 20, need)
  const middle = toward(p, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], by)
  return { d: `M${at(from)}A${size} ${size} 0 0 ${turn} ${at(to)}`, degrees: (angle * 180) / Math.PI, middle, inside, fits: by < 0.8 * Math.min(far(p, q), far(p, r)) }
}

/**
 * The angle asked for: marked; or, its `value` known, filled, with the value where there is room.
 * A value the drawing does not show is not written on it.
 * @param {Readonly<Record<'A' | 'B' | 'C', Point>>} corners
 * @param {'A' | 'B' | 'C'} asked
 * @param {string} value
 */
function angleOf(corners, asked, value) {
  const p = corners[asked]
  const [q = p, r = p] = NAMES.filter(n => n !== asked).map(n => corners[n])
  const size = Math.round(Math.min(far(p, q), far(p, r)) * (value ? 0.45 : 0.3))
  const { d, degrees, middle, inside, fits } = slice(p, q, r, size, 48)
  if (!value) return { drawn: `<path class="q-angle" d="${d}"/>`, words: '' }
  const drawn = `<path class="q-found" d="${d}L${at(p)}z"/>`
  if (!fits || Math.abs(degrees - Number(value)) > 1) return { drawn, words: '' }
  const [x, y] = middle
  return { drawn, words: `<text x="${Math.round(x)}" y="${Math.round(y + 6)}" text-anchor="middle"${inside ? ' class="q-found-at"' : ''}>${value}°</text>` }
}

/**
 * The figure with the sides the question names drawn as their letters are marked, and the angle it
 * asks for marked; answered, that angle is filled. null where there is nothing to tie.
 * @param {string} svg
 * @param {string} prompt
 * @param {string} [answer] once it is given
 * @returns {string | null}
 */
export function tiedTriangle(svg, prompt, answer = '') {
  const corners = cornersOf(svg)
  const sides = sidesIn(prompt)
  if (!corners || !sides.length) return null
  const { A, B, C } = corners
  /** @type {readonly (readonly [string, Point, Point])[]} */
  const ends = [['a', B, C], ['b', C, A], ['c', A, B]]
  const drawn = ends.map(([s, p, q]) => {
    if (!sides.includes(s)) return `<path stroke-width="1.6" d="M${at(p)}L${at(q)}"/>`
    const d = `M${at(toward(p, q, -12))}L${at(toward(q, p, -12))}`
    return `<path class="q-side q-side-${s}" d="${d}"/>${s === 'c' ? `<path class="q-side-gap" d="${d}"/>` : ''}`
  })
  const asked = NAMES.find(n => prompt.startsWith(`Find the angle $${n}$, in degrees`))
  const angle = asked && angleOf(corners, asked, /^\d+(\.\d+)?$/.test(answer) ? answer : '')
  const clip = `<clipPath id="q-tri"><path d="M${outline([A, B, C], 2.75).map(at).join('L')}z"/></clipPath>`
  return svg
    .replace(/<path[^>]* d="[^"]+"\/>/, `${clip}${angle ? angle.drawn : ''}<g clip-path="url(#q-tri)">${drawn.join('')}</g>`)
    .replace('</text></g>', `</text>${angle ? angle.words : ''}</g>`)
}

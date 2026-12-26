// Hides: which one value of an idea's worked case the learner is asked to write, found by rule from
// the case's own words: two sides of a formula that are equal whatever the letters stand for, and
// no longer equal once the value changes. A value told elsewhere in the case is taken out there
// too, and a case with no such value asks nothing. Pure functions, tested in gap.test.js; the
// generator reads `gapTexts` so that a formula cut at its gap has its MathML.
import { isRecord } from './decode.logic.js'

/**
 * A case with one value taken out: `text` holds ⟦⟧ where it is written (⟦6⟧: over a 6), and
 * \square where it stood again; `value` is what belongs there.
 * @typedef {Readonly<{ text: string, value: string }>} Gap
 */

/** A side's value, given what each letter stands for. @typedef {(of: (name: string) => number) => number} Value */

/** The words between two formulas that say they are equal. */
const EQUALS =
  /^\s*(is|equals|gives|is equal to|which is|equals the (?:sum|product|difference|quotient|fraction)|or)\s*$/

/** @param {string} s TeX, the spaces that group digits taken out */
const joined = s =>
  s
    .replace(/(\.\d+)((?:\\,\d+)+)/g, (_, /** @type {string} */ a, /** @type {string} */ b) => a + b.replace(/\\,/g, ''))
    .replace(/(\d)(?:\\,|\{,\})(?=\d{3}(?!\d))/g, '$1')

/**
 * A typed or stored number: whole, decimal, fraction, mixed or percent; NaN for anything else.
 * @param {string} s
 * @returns {number}
 */
export function numberOf(s) {
  const text = s.replace(/−/g, '-').trim()
  if (text.endsWith('%')) return numberOf(text.slice(0, -1)) / 100
  const m = /^(-?)(?:(\d+) )?(\d+(?:\.\d+)?|\.\d+)(?:\/(\d+(?:\.\d+)?))?$/.exec(text)
  if (!m) return NaN
  return (m[1] ? -1 : 1) * (Number(m[2] ?? 0) + Number(m[3]) / Number(m[4] ?? 1))
}

/** @param {number} a @param {number} b @returns {number} */
const divisor = (a, b) => (b ? divisor(b, a % b) : a)

/** Reads one side of a formula as a value; a side it cannot read throws, and is asked nothing. */
class Side {
  /** @param {string} tex */
  constructor(tex) {
    this.text = joined(tex)
      .replace(/\\left|\\right|\\displaystyle/g, '')
      .replace(/\\[,;! ]/g, '§')
      .replace(/\\[dt]frac/g, '\\frac')
      .replace(/§\s*(?=[=+\-)]|\\(times|cdot|div)|$)/g, ' ')
      .replace(/(\\times|\\cdot|\\div|[=+(-])\s*§/g, '$1 ')
    this.i = 0
  }
  get rest() {
    return this.text.slice(this.i)
  }
  space() {
    while (/\s/.test(this.text[this.i] ?? '')) this.i++
    return this.rest
  }
  /** @param {RegExp} what */
  take(what) {
    const m = what.exec(this.rest)
    if (m) this.i += m[0].length
    return m
  }
  /** @returns {never} */
  fail() {
    throw new RangeError('not a side the gap reads')
  }
  /** @param {string} close @returns {Value} */
  inside(close) {
    const e = this.sum()
    this.space()
    if (this.text[this.i++] !== close) this.fail()
    return e
  }
  /** @returns {Value} */
  argument() {
    this.space()
    const c = this.text[this.i++] ?? ''
    if (c === '{') return this.inside('}')
    if (/\d/.test(c)) return () => Number(c)
    return /[a-zA-Z]/.test(c) ? of => of(c) : this.fail()
  }
  /** @returns {Value} */
  number() {
    const v = Number(this.take(/^\d+(\.\d+)?/)?.[0])
    if (/^\s*(\\frac|§)/.test(this.rest)) this.fail()
    return () => v
  }
  /** A command that stands for a value. @returns {Value} */
  command() {
    if (this.take(/^\\frac(?![a-z])/)) {
      const [a, b] = [this.argument(), this.argument()]
      return of => a(of) / b(of)
    }
    const root = this.take(/^\\sqrt(?:\[(\d)\])?/)
    if (root) {
      const a = this.argument()
      return of => {
        const v = a(of)
        return v < 0 ? this.fail() : v ** (1 / Number(root[1] ?? 2))
      }
    }
    return this.named()
  }
  /** @returns {Value} */
  named() {
    const fn = this.take(/^\\(sin|cos|tan|ln)(?![a-z])/)
    if (fn) {
      if (this.space().startsWith('^')) this.fail()
      const a = this.atom()
      const f = fn[1] === 'sin' ? Math.sin : fn[1] === 'cos' ? Math.cos : fn[1] === 'tan' ? Math.tan : Math.log
      return of => f(a(of))
    }
    if (this.take(/^\\log_/)) {
      const b = this.argument()
      const a = this.space().startsWith('{') ? this.argument() : this.atom()
      return of => Math.log(a(of)) / Math.log(b(of))
    }
    const g = this.take(/^\\gcd\((\d+),\s*(\d+)\)/)
    if (g) return () => divisor(Number(g[1]), Number(g[2]))
    const name = this.take(/^\\(pi|alpha|beta|theta)(?![a-z])/)?.[1] ?? this.fail()
    return name === 'pi' ? () => Math.PI : of => of(name)
  }
  /** @returns {Value} */
  letter() {
    const name = this.text[this.i++] ?? ''
    if (/^[_(']/.test(this.rest)) this.fail()
    return of => of(name)
  }
  /** @returns {Value} */
  atom() {
    const r = this.space()
    const e = /^\d/.test(r)
      ? this.number()
      : r.startsWith('\\')
        ? this.command()
        : this.take(/^\(/)
          ? this.inside(')')
          : this.take(/^\[/)
            ? this.inside(']')
            : /^[a-zA-Z]/.test(r)
              ? this.letter()
              : this.fail()
    this.space()
    if (!this.take(/^\^/)) return e
    const p = this.argument()
    return of => e(of) ** p(of)
  }
  /** @returns {Value} */
  signed() {
    this.space()
    const minus = this.take(/^-/)
    const e = this.atom()
    return minus ? of => -e(of) : e
  }
  /** @returns {Value} */
  term() {
    let e = this.atom()
    for (;;) {
      const r = this.space()
      const a = e
      if (this.take(/^\\(times|cdot)(?![a-z])/)) {
        const b = this.signed()
        e = of => a(of) * b(of)
      } else if (this.take(/^\\div(?![a-z])/)) {
        const b = this.signed()
        e = of => a(of) / b(of)
      } else if (/^(\\frac|\\sqrt|\\pi|\\alpha|\\beta|\\theta|[a-zA-Z(])/.test(r)) {
        const b = this.atom()
        e = of => a(of) * b(of)
      } else return e
    }
  }
  /** @returns {Value} */
  sum() {
    this.space()
    const minus = this.take(/^-/)
    const head = this.term()
    let e = minus ? (/** @type {(name: string) => number} */ of) => -head(of) : head
    for (;;) {
      this.space()
      const sign = this.take(/^[+-]/)?.[0]
      if (!sign) return e
      const a = e
      const b = this.term()
      e = sign === '+' ? of => a(of) + b(of) : of => a(of) - b(of)
    }
  }
}

/**
 * A side's value, or null where it is not plain arithmetic.
 * @param {string} tex
 * @returns {Value | null}
 */
function valueOf(tex) {
  try {
    const side = new Side(tex)
    const e = side.sum()
    side.space()
    return side.rest === '' ? e : null
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return null
  }
}

/** Three things the letters may stand for. @type {((name: string) => number)[]} */
const TRIES = [1, 2, 3].map(k => name => 1.3 + ((name.charCodeAt(0) * 7919 * k + name.length * 31) % 997) / 311)

/**
 * Whether two sides are equal whatever their letters stand for.
 * @param {Value} a
 * @param {Value} b
 */
function equal(a, b) {
  try {
    return TRIES.every(of => {
      const [p, q] = [a(of), b(of)]
      return Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) < 1e-7 * Math.max(1, Math.abs(p))
    })
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return false
  }
}

/** A stretch of the case's text and the TeX it holds. @typedef {{ s: number, e: number, tex: string }} Stretch */

/**
 * A formula cut at its = signs outside every bracket.
 * @param {string} tex
 * @param {number} at where the formula starts in the text
 * @returns {Stretch[]}
 */
function sidesOf(tex, at) {
  /** @type {Stretch[]} */
  const out = []
  let depth = 0
  let start = 0
  for (let i = 0; i <= tex.length; i++) {
    const c = tex[i] ?? ''
    if (c === '\\') i++
    else if (i === tex.length || (c === '=' && !depth)) {
      out.push({ s: at + start, e: at + i, tex: tex.slice(start, i) })
      start = i + 1
    } else if ('{(['.includes(c)) depth++
    else if ('})]'.includes(c)) depth--
  }
  return out
}

/**
 * The place after a { } group that opens at `i`, or after one character.
 * @param {string} s
 * @param {number} i
 */
function after(s, i) {
  while (/\s/.test(s[i] ?? '')) i++
  if (s[i] !== '{') return i + 1
  let depth = 0
  do {
    if (s[i] === '{') depth++
    if (s[i] === '}') depth--
    i++
  } while (depth && i < s.length)
  return i
}

/**
 * The numbers of a side that stand on its own line, outside every bracket, script and root: each a
 * whole number, a decimal, or a fraction of whole numbers (`v` its value as typed).
 * @param {string} side
 * @returns {{ s: number, e: number, v: string }[]}
 */
function numbersOf(side) {
  /** @type {{ s: number, e: number, v: string }[]} */
  const out = []
  let depth = 0
  let i = 0
  while (i < side.length) {
    const r = side.slice(i)
    const c = side[i] ?? ''
    const frac = depth ? null : /^\\[dt]?frac\{(\d+)\}\{(\d+)\}/.exec(r)
    const command = /^\\[a-zA-Z]+/.exec(r)
    const number = depth ? null : /^\d+(?:(?:\\,|\{,\})\d{3}(?!\d))*(?:\.\d+(?:\\,\d+)*)?/.exec(r)
    const found = frac ?? number
    if (found) {
      const v = frac ? `${frac[1]}/${frac[2]}` : found[0].replace(/\\,|\{,\}/g, '')
      out.push({ s: i, e: i + found[0].length, v })
      i += found[0].length
    } else if (command) {
      i += command[0].length
      const holds = /frac/.test(command[0]) ? 2 : /sqrt|text|mathrm/.test(command[0]) ? 1 : 0
      if (holds && side[i] === '[') i = side.indexOf(']', i) + 1
      for (let k = 0; k < holds; k++) i = after(side, i)
    } else if (c === '^' || c === '_') i = after(side, i + 1)
    else {
      if ('({['.includes(c)) depth++
      if (')}]'.includes(c)) depth--
      i++
    }
  }
  return out
}

/** @param {string} s every number written in it */
const digitsIn = s => joined(s).match(/\d+(?:\.\d+)?/g) ?? []

const PLAIN = /^\s*-?(\d[\d.]*|\\[dt]?frac\{\d+\}\{\d+\})\s*$/

/** A value that can be asked. @typedef {{ twins: { a: number, b: number }[], solo: boolean, right: boolean, a: number, b: number, v: string }} Found */

/**
 * The values of one side of an equality that can be asked: changed, the sides are no longer equal.
 * @param {{ me: Stretch, other: Value, across: string, right: boolean }} pair
 * @param {readonly string[]} all every number of the case
 * @param {readonly { a: number, b: number, v: string }[]} places every number a gap can stand for
 * @returns {Found[]}
 */
function asked({ me, other, across, right }, all, places) {
  return numbersOf(me.tex).flatMap(({ s, e, v }) => {
    const parts = v.split('/')
    const count = (/** @type {readonly string[]} */ list, /** @type {string} */ x) => list.filter(y => y === x).length
    const often = Math.max(...parts.map(x => count(all, x) / count(parts, x)))
    const twins = often > 1 ? places.filter(z => z.v === v) : []
    // A value told elsewhere is taken out there too, or not asked.
    if (often > 1 && (v.length < 2 || twins.length !== often)) return []
    const lead = me.tex.slice(0, s).trim()
    const solo = !me.tex.slice(e).trim() && (lead === '' || lead === '-')
    // The same number in another dress asks nothing.
    if (solo && PLAIN.test(joined(me.tex)) && PLAIN.test(joined(across))) return []
    const moved = [1, 2.5].every(k => {
      const w = valueOf(`${me.tex.slice(0, s)}(${numberOf(v)}+${k})${me.tex.slice(e)}`)
      return w !== null && !equal(w, other)
    })
    if (!moved) return []
    const minus = solo && lead === '-'
    const a = me.s + (minus ? me.tex.indexOf('-') : s)
    return [{ twins, solo, right, a, b: me.s + e, v: (minus ? '-' : '') + v }]
  })
}

/**
 * The one value a case asks for, or null where its own numbers settle none.
 * @param {string} text
 * @returns {Gap | null}
 */
export function gapOf(text) {
  if (text.includes('$$')) return null
  const formulas = [...text.matchAll(/\$([^$]+)\$/g)].map(m => ({
    a: m.index,
    b: m.index + m[0].length,
    sides: sidesOf(m[1] ?? '', m.index + 1)
  }))
  /** @type {[Stretch, Stretch][]} */
  const pairs = []
  formulas.forEach((f, i) => {
    f.sides.forEach((side, k) => {
      const before = f.sides[k - 1]
      if (before) pairs.push([before, side])
    })
    const next = formulas[i + 1]
    const [last, first] = [f.sides.at(-1), next?.sides[0]]
    if (next && last && first && EQUALS.test(text.slice(f.b, next.a))) pairs.push([last, first])
  })
  const places = formulas.flatMap(f =>
    f.sides.flatMap(x => numbersOf(x.tex).map(n => ({ a: x.s + n.s, b: x.s + n.e, v: n.v })))
  )
  const all = digitsIn(text)
  const found = pairs.flatMap(([p, q]) => {
    const [a, b] = [valueOf(p.tex), valueOf(q.tex)]
    if (!a || !b || !equal(a, b) || p.tex.trim() === q.tex.trim()) return []
    return [
      ...asked({ me: q, other: a, across: p.tex, right: true }, all, places),
      ...asked({ me: p, other: b, across: q.tex, right: false }, all, places)
    ]
  })
  const best = found.sort(
    (x, y) => Number(y.solo) - Number(x.solo) || Number(y.right) - Number(x.right) || y.a - x.a
  )[0]
  return best ? { text: cut(text, best), value: best.v } : null
}

/**
 * The text with the value found taken out, and what stands for it wherever it stood again.
 * @param {string} text
 * @param {Found} best
 */
function cut(text, best) {
  const holes = [
    { a: best.a, b: best.b, put: '$⟦⟧$' },
    ...best.twins
      .filter(z => z.a < best.a || z.a >= best.b)
      .map(z => ({ ...z, put: '\\square ' }))
  ].sort((x, y) => y.a - x.a)
  return holes.reduce((s, z) => s.slice(0, z.a) + z.put + s.slice(z.b), text).replace(/\$\s*\$/g, '')
}

/**
 * The texts the lessons set from a topic's module beyond what it writes: each idea's case cut at
 * its gap, for the generator. `gap` is the unit's own finder.
 * @param {unknown} mod
 * @param {(text: string) => Gap | null} [gap]
 * @returns {string[]}
 */
export function gapTexts(mod, gap = gapOf) {
  // A module's own object is no plain record, so it is read by its name.
  const topic = typeof mod === 'object' && mod !== null && 'default' in mod ? mod.default : null
  const ideas = isRecord(topic) && Array.isArray(topic.ideas) ? topic.ideas : []
  return ideas.flatMap((/** @type {unknown} */ idea) => {
    const got = isRecord(idea) && typeof idea.concrete === 'string' ? gap(idea.concrete) : null
    return got ? got.text.split(/⟦\d*⟧/) : []
  })
}

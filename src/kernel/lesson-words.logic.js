// Hides: what a lesson's step may show before its answer, and how its text is cut, read by rule
// from the step's own words: the left side an answer completes ("27/126 ="), what a wrong number
// makes, the keys an answer can need on a phone, and a paragraph in its sentences and its tables.
// Nothing here is written for one step. Pure functions, tested in lesson-words.test.js.
import { textRuns } from './maths-text.logic.js'

/** @param {string} t TeX, its relation signs as typed ones */
const relations = t =>
  t
    .replace(/\\(?:geq?|geqslant)(?![a-z])/g, '>=')
    .replace(/\\(?:leq?|leqslant)(?![a-z])/g, '<=')
    .replace(/\\approx(?![a-z])/g, '≈')

/**
 * What the { } at `k` holds, or the one character there, and where it ends.
 * @param {string} s
 * @param {number} k
 * @returns {[string, number]}
 */
function group(s, k) {
  if (s[k] !== '{') return [s[k] ?? '', k + 1]
  let depth = 0
  let j = k
  do depth += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0
  while (++j < s.length && depth)
  return [s.slice(k + 1, j - 1), j]
}

/**
 * A side without the one pair of brackets round all of it; a pair (a, b) keeps them.
 * @param {string} s
 */
function bare(s) {
  const inner = /^\((.*)\)$/.exec(s)?.[1]
  if (inner === undefined || inner.includes(',')) return s
  let depth = 0
  for (const c of inner) {
    depth += c === '(' ? 1 : c === ')' ? -1 : 0
    if (depth < 0) return s
  }
  return inner
}

/**
 * TeX or a typed answer as one plain string, so that the same thing is written the same way:
 * \dfrac{3}{14} and 3/14 are both 3/14.
 * @param {string} tex
 */
export function flat(tex) {
  let s = relations(tex)
    .replace(/\\[,;:! ](?=\d{3}(?!\d))/g, '')
    .replace(/(\d) (?=\d{3}(?![\d/]))/g, '$1')
    .replace(/(\d)\s*(?:\\[,;:! ])*\s*(?=\\[dt]?frac)/g, '$1+')
    .replace(/(\d) (?=\d+\/)/g, '$1+')
  for (let m = /\\[dt]?frac\s*/.exec(s); m; m = /\\[dt]?frac\s*/.exec(s)) {
    const [a, i] = group(s, m.index + m[0].length)
    const [b, j] = group(s, i)
    s = `${s.slice(0, m.index)}((${a})/(${b}))${s.slice(j)}`
  }
  s = s
    .replace(/\\sqrt\[(\w+)\]\{((?:[^{}]|\{[^{}]*\})*)\}/g, '(($2)^(1/$1))')
    .replace(/\\sqrt\s*/g, 'sqrt')
    .replace(/\\infty/g, 'inf')
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\[{}]/g, c => (c === '\\{' ? '<<' : '>>'))
    .replace(/\\(?:cdot|times)(?![a-z])/g, '*')
    .replace(/\\(?:left|right|displaystyle|[,;:!])/g, '')
    .replace(/−/g, '-')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')')
    .replace(/<<|>>/g, c => (c === '<<' ? '{' : '}'))
    .replace(/[\s*\\~$]/g, '')
  // Brackets round one thing, or round brackets.
  for (let was = ''; was !== s; ) {
    was = s
    s = s
      .replace(/\((\d*[a-z]?|\d+(?:\.\d+)?|\([^()]*\))\)/gi, '$1')
      .replace(/(?<![a-z^])\((\d+\/\d+)\)(?!\^)/gi, '$1')
  }
  return s.split(/(<=|>=|=|<|>|≈)/).map(bare).join('')
}

const ASKS =
  /^(?:Find|Find the (?:exact )?value of|Find the (?:constant|sum|product|integer|expression|polynomial|(?:positive |whole |greatest whole |least whole |complex )?number)|Find an integer|Find a closed form for|Simplify|Evaluate|Compute|Expand|Factor|Factorize|Multiply out|Multiply out the brackets in|Rationalize the denominator of|Write) \$([^$]+)\$(.*)$/s
const NOT_ONE =
  /=|<|>|\\(?:[lg]e|ne|approx|in|sim|equiv|text|mathrm|dots|ldots|cdots|pm|mid|%)(?![a-z])|\\%|%|,(?!\d{3})(?<!\\,)/
const GOES_ON =
  /^(?:,? (?:and|or) \$|, \$|,? (?:of|percent|more|less|to|from|is|times|divided|minus|plus)\b|%|-)/
const ROUNDED =
  /decimal place|significant|s\.f\.|nearest|round|approximat|estimate|in degrees|\bbase\b|binary|mod(?:ulo)?\b/i
/** The longest left side that stands beside its answer, in signs. */
const LONGEST_LABEL = 34

/**
 * The left side an answer completes, as TeX, or null: only where "this = the answer" is what the
 * question asks.
 * @param {Readonly<{ prompt: string, form: string, answer: string }>} problem
 */
export function labelOf({ prompt, form, answer }) {
  const m = ASKS.exec(prompt)
  const tex = m?.[1]
  if (!answer || tex === undefined || /[={,;<>]|^(?:Yes|No|Line)\b/.test(answer)) return null
  if (NOT_ONE.test(tex) || flat(tex).length > LONGEST_LABEL) return null
  if (GOES_ON.test(m?.[2] ?? '') || ROUNDED.test(prompt + form)) return null
  return flat(tex) === flat(answer) ? null : tex
}

/**
 * The formula a gap completes, as TeX without its last =, or null: "3 \times (2+4)" in
 * "The product $3 \times (2+4) = $⟦⟧.".
 * @param {string} text a case cut at its gap
 */
export function sideOf(text) {
  const before = /^(.*?\$)⟦⟧/s.exec(text)?.[1]
  const tex = before === undefined ? undefined : /\$([^$]*(?:[=<>]|\\[lg]eq?\b)[^$]*)\$$/.exec(before)?.[1]
  return tex ?? null
}

const SMALL = /^\d{1,6}$/
const SUM = /^(?:\d{1,6}\s*(?:\\times|\\cdot|\+|-)\s*)+$/

/**
 * What a wrong whole number makes, "3 × 6 = 18", where its side of the sentence is plain
 * arithmetic; else null.
 * @param {string} text a case cut at its gap
 * @param {string} typed
 */
export function makes(text, typed) {
  const tex = /\$([^$⟦]*)\$⟦⟧(?!\s*\$)/.exec(text)?.[1]
  const side = tex?.split('=').at(-1)?.trim()
  if (!side || !tex?.includes('=') || !SMALL.test(typed) || !SUM.test(side)) return null
  const words = `${side.replace(/\\times|\\cdot/g, '*')}${typed}`
  const total = words
    .split(/(?=[+-])/)
    .map(p => p.replace(/^[+-]/, '').split('*').reduce((n, f) => n * Number(f), p.startsWith('-') ? -1 : 1))
    .reduce((a, b) => a + b, 0)
  const shown = side.replace(/\s*(?:\\times|\\cdot)\s*/g, ' × ').replace(/\s*-\s*/g, ' − ').replace(/\s*\+\s*/g, ' + ').replace(/\s+/g, ' ')
  return `${shown.trim()} ${typed} = ${String(total).replace('-', '−')}`
}

/** The bold marks and the formulas of a run of text are whole. @param {string} s */
const whole = s =>
  (s.match(/\*\*/g) ?? []).length % 2 === 0 && (s.match(/\$/g) ?? []).length % 2 === 0

/**
 * A paragraph in its sentences, for a screen too small for the whole.
 * @param {string} text
 * @returns {string[]}
 */
export function sentencesIn(text) {
  /** @type {string[]} */
  const out = []
  let held = ''
  for (const s of text.split(/(?<=[^.][^.]\.)(?<!e\.g\.|i\.e\.)\s+(?=\p{Lu}|[$*])/u)) {
    held = held ? `${held} ${s}` : s
    if (!whole(held)) continue
    out.push(held)
    held = ''
  }
  return held ? [...out, held] : out
}

/**
 * A text as its blocks: each paragraph in its sentences, and each table on its own line.
 * @param {string} text
 * @returns {{ table: boolean, parts: string[] }[]}
 */
export const blocksIn = text =>
  text
    .split(/\s*(\$\\begin\{array\}.*?\\end\{array\}\$)\s*/s)
    .map((s, i) => ({ table: i % 2 === 1, parts: i % 2 ? [s] : sentencesIn(s) }))
    .filter(b => b.parts.some(Boolean))

/**
 * A case in its paragraphs: each sentence that opens a new one stands on its own.
 * @param {string} text
 */
export const casesIn = text => text.split(/(?<=[a-z0-9$)]\.)\s+(?=\p{Lu})/u)

/**
 * The signs and letters an answer in this form can need, for a phone, whose keyboard hides them.
 * @param {Readonly<{ prompt: string, form: string }>} problem
 * @returns {string[]}
 */
export function keysFor({ prompt, form }) {
  if (
    /expression|equation|inequal|bracket|terms? (?:collected|as in)|separate terms|single term|indices|index|terms, as in|solution|unknown|subject/i.test(form)
  ) {
    const letters = textRuns(prompt)
      .flatMap(p => p.runs)
      .filter(r => r.kind !== 'text')
      .flatMap(r => ('tex' in r ? (r.tex.replace(/\\[a-z]+/gi, '').replace(/[a-z]\(/g, '').match(/[a-z]/g) ?? []) : []))
    return [
      ...[...new Set(letters)].slice(0, 3),
      ...(/equation|unknown|solution|subject/.test(form) ? ['='] : []),
      '^', '√', '(', ')', '/'
    ]
  }
  if (/surd|radical/.test(form)) return ['√', '(', ')', '/']
  if (/pair|interval/.test(form)) return ['(', ')', '/']
  return /fraction|number/.test(form) ? ['/', '−'] : []
}

// Hides: which quantities of a worked example keep one colour from line to line, read by rule from
// its own words: a common factor taken out, functions one after another at a number, what a bracket
// of the question turns into, or what a line finds and a later line uses. Colour repeats what the
// words say and carries nothing alone. Pure functions, tested in links.test.js.

/** A stretch of TeX and the colour it keeps, 1 to 3. @typedef {readonly [tex: string, colour: number]} Tint */

/** @param {string} t */
const tidy = t => t.replace(/\\,/g, '')
/** @param {string} s */
const close = s => s.replace(/\s+/g, '')

/**
 * A common factor taken out: both numbers of the fraction, and what is left of each.
 * @param {readonly string[]} lines
 * @returns {Tint[] | null}
 */
function factor(lines) {
  for (const line of lines) {
    const f = /\\frac\{(\d+)\s*\\times\s*(\d+)\}\{(\d+)\s*\\times\s*(\d+)\}/.exec(line)
    const [k = 0, a = 0, again = 0, b = 0] = (f ?? []).slice(1).map(Number)
    if (f && k === again && k > 1 && a <= 30 && b <= 30)
      return [[String(k * a), 1], [String(a), 1], [String(k * b), 2], [String(b), 2]]
  }
  return null
}

/**
 * Functions one after another at a number: each function's name keeps its colour.
 * @param {string} question
 * @param {readonly string[]} lines
 * @returns {Tint[] | null}
 */
function chain(question, lines) {
  const f = /\(([a-z](?: *\\circ *[a-z])+)\)\((-?\d+)\)/.exec(tidy(question))
  if (!f) return null
  const names = (f[1] ?? '').split(/ *\\circ */)
  let value = f[2]
  for (const n of [...names].reverse()) {
    const at = value
    value = lines
      .map(l => new RegExp(`\\$${n}\\(([^$=]+)\\) = (?:[^$]*= )?(-?[\\d.]+)\\$`).exec(l))
      .find(r => r?.[1]?.trim() === at)?.[2]
    if (value === undefined) return null
  }
  const ruled = names.every(n => new RegExp(`\\$(${n}\\([a-z]\\)) = ([^$]+)\\$`).test(question))
  if (!ruled || new Set(names).size !== names.length || names.length > 3) return null
  return names.map((n, i) => [n, i + 1])
}

/** Each line's formulas, each cut at its relation signs. @param {readonly string[]} lines */
const cutLines = lines =>
  lines.map(l =>
    [...l.matchAll(/\$([^$]+)\$/g)].map(m =>
      (m[1] ?? '')
        .split(/(?<![a-zA-Z\\{^_])(?:=|\\(?:ge|le|geq|leq|approx)(?![a-zA-Z])|<|>)/)
        .map(s => s.trim())
    )
  )

/**
 * A bracket of the question hands its colour to what it turns into.
 * @param {string} question
 * @param {readonly string[][][]} cut
 * @returns {Tint[]}
 */
function brackets(question, cut) {
  const held = [...question.matchAll(/\(([^()$]*[a-z][^()$]*)\)(?=\(|[^()]*\$)/g)]
    .map(m => m[1] ?? '')
    .filter((b, i, all) => all.indexOf(b) === i && /[+-]/.test(b))
  /** @type {Tint[]} */
  const tint = []
  if (held.length < 2 || held.length > 3) return tint
  const add = (/** @type {string} */ s, /** @type {number} */ c) => {
    if (!tint.some(([t]) => close(t) === close(s))) tint.push([s, c])
  }
  for (const sides of cut.flat()) {
    const [left = '', right] = sides
    const which = held.flatMap((b, i) => (left.includes(b) ? [i] : []))
    const i = which[0]
    const b = i === undefined ? undefined : held[i]
    if (sides.length !== 2 || right === undefined || which.length !== 1 || i === undefined || b === undefined) continue
    if (/[a-z]/.test(left.replace(b, '').replace(/\\[a-z]+/g, ''))) continue
    add(b, i + 1)
    add(right, i + 1)
  }
  return new Set(tint.map(t => t[1])).size < 2 ? [] : tint
}

/** Whether `found` stands whole in a side. @param {string} side @param {string} found */
function stands(side, found) {
  const s = close(side)
  const k = s.indexOf(found)
  return k >= 0 && !/[\w.]/.test(s[k - 1] ?? ' ') && !/[\w.^]/.test(s[k + found.length] ?? ' ')
}

/**
 * What a line finds keeps its colour wherever a later line uses it.
 * @param {readonly string[][][]} cut
 * @returns {Tint[]}
 */
function carried(cut) {
  /** @type {[string, number][]} */
  const tint = []
  cut.forEach((formulas, i) => {
    for (const sides of formulas) {
      const last = sides.at(-1)
      if (sides.length < 2 || last === undefined || tint.length > 2) continue
      const found = close(last)
      if (found.length < 2 || /^-?\d$/.test(found) || !/[\da-z]/.test(found)) continue
      const again = cut.slice(i + 1).some(l => l.some(f => f.some(s => stands(s, found))))
      if (!again || tint.some(([t]) => close(t).includes(found))) continue
      const old = tint.find(([t]) => found.includes(close(t)))
      if (old) old[0] = last
      else tint.push([last, tint.length + 1])
    }
  })
  return tint
}

/**
 * The colours of a worked example: `words` says that its numbers in words are coloured too.
 * @param {string} question
 * @param {readonly string[]} steps its lines
 * @returns {Readonly<{ words: boolean, tint: readonly Tint[] }>}
 */
export function linksOf(question, steps) {
  const lines = steps.map(tidy)
  const shared = factor(lines)
  if (shared) return { words: true, tint: shared }
  const named = chain(question, lines)
  if (named) return { words: false, tint: named }
  const cut = cutLines(steps)
  const held = brackets(tidy(question), cut)
  return { words: false, tint: held.length ? held : carried(cut) }
}

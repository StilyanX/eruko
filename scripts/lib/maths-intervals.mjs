// Hides: how an interval in Temml's MathML is marked so a screen reader reads it as one. Temml sets
// [-2, 5) as a bracket, a comma and a bracket, and MathCAT reads that sign by sign; MathML 4's
// intent names the interval (closed-open-interval($a,$b)), and MathCAT reads "the closed open
// interval from −2 to 5". A bracket pair is an interval when a square bracket closes either end,
// an end is infinity, or a set sign (∈, ∪, ∩) stands beside it. A round pair with neither is left
// as it is: (a, b) is as often a point or a gcd.

const OPEN = { '(': 'open', '[': 'closed' }
const CLOSE = { ')': 'open', ']': 'closed' }
const SET_SIGNS = new Set(['∈', '∉', '∪', '∩', '∖', '⊂', '⊆'])

/** @typedef {{ name: string, attrs: string, kids: Node[] }} Element */
/** @typedef {Element | string} Node */

/**
 * The element tree of a MathML string. Text stays as written, entities included.
 * @param {string} mathml
 * @returns {Node[]}
 */
function parse(mathml) {
  /** @type {Element} */
  const root = { name: '', attrs: '', kids: [] }
  const stack = [root]
  for (const [, close, name = '', attrs = '', self, text] of mathml.matchAll(
    /<(\/?)([a-z]+)([^>]*?)(\/?)>|([^<]+)/g
  )) {
    const top = stack.at(-1) ?? root
    if (text !== undefined) top.kids.push(text)
    else if (close) stack.pop()
    else {
      /** @type {Element} */
      const el = { name, attrs, kids: [] }
      top.kids.push(el)
      if (!self) stack.push(el)
    }
  }
  return root.kids
}

/** @param {Node[]} nodes @returns {string} */
const write = nodes =>
  nodes
    .map(n => (typeof n === 'string' ? n : `<${n.name}${n.attrs}>${write(n.kids)}</${n.name}>`))
    .join('')

/** The text of an <mo>, or '' for any other node. @param {Node | undefined} n */
const mo = n => (n && typeof n !== 'string' && n.name === 'mo' ? write(n.kids) : '')

/** True for space Temml sets between signs: <mspace>, or <mtext> of spaces. @param {Node | undefined} n */
const isSpace = n =>
  n !== undefined &&
  typeof n !== 'string' &&
  (n.name === 'mspace' || (n.name === 'mtext' && /^[\s ]*$/.test(write(n.kids))))

/**
 * One end of an interval as an argument row, with the space around it kept outside the row.
 * @param {Node[]} nodes
 * @param {string} arg
 * @returns {Node[]}
 */
function endRow(nodes, arg) {
  let from = 0
  let to = nodes.length
  while (from < to && isSpace(nodes[from])) from++
  while (to > from && isSpace(nodes[to - 1])) to--
  return [
    ...nodes.slice(0, from),
    { name: 'mrow', attrs: ` arg="${arg}"`, kids: nodes.slice(from, to) },
    ...nodes.slice(to)
  ]
}

/**
 * The interval that opens at `i` in `kids`: where its comma and closing bracket are, or null.
 * @param {Node[]} kids
 * @param {number} i
 */
function intervalAt(kids, i) {
  if (!(mo(kids[i]) in OPEN)) return null
  let comma = -1
  for (let k = i + 1; k < kids.length; k++) {
    const t = mo(kids[k])
    if (t in OPEN) return null
    if (t === ',') {
      if (comma !== -1) return null
      comma = k
    } else if (t in CLOSE)
      return comma > i + 1 && k > comma + 1 && kids.slice(comma + 1, k).some(n => !isSpace(n))
        ? { comma, close: k }
        : null
  }
  return null
}

/**
 * Mark every interval among `kids`, and inside them. `before` and `after` are the nodes beside
 * the row the kids make up, for a pair that is the whole row (\left[ ... \right)).
 * @param {Node[]} kids
 * @param {Node | undefined} before
 * @param {Node | undefined} after
 * @returns {Node[]}
 */
function mark(kids, before, after) {
  const out = kids.map((n, j) =>
    typeof n === 'string' ? n : { ...n, kids: mark(n.kids, kids[j - 1], kids[j + 1]) }
  )
  for (let i = 0; i < out.length; i++) {
    const found = intervalAt(out, i)
    if (!found) continue
    const { comma, close } = found
    const whole = i === 0 && close === out.length - 1
    const left = OPEN[/** @type {'(' | '['} */ (mo(out[i]))]
    const right = CLOSE[/** @type {')' | ']'} */ (mo(out[close]))]
    const ends = write(out.slice(i, close + 1))
    const beside = [whole ? before : out[i - 1], whole ? after : out[close + 1]].map(mo)
    if (
      left === 'open' &&
      right === 'open' &&
      !ends.includes('∞') &&
      !beside.some(t => SET_SIGNS.has(t))
    )
      continue
    const name = left === right ? `${left}-interval` : `${left}-${right}-interval`
    out.splice(i, close + 1 - i, {
      name: 'mrow',
      attrs: ` intent="${name}($a,$b)"`,
      kids: [
        ...out.slice(i, i + 1),
        ...endRow(out.slice(i + 1, comma), 'a'),
        ...out.slice(comma, comma + 1),
        ...endRow(out.slice(comma + 1, close), 'b'),
        ...out.slice(close, close + 1)
      ]
    })
  }
  return out
}

/**
 * The MathML with every interval in it marked with its MathML 4 intent.
 * @param {string} mathml
 */
export const markIntervals = mathml => write(mark(parse(mathml), undefined, undefined))

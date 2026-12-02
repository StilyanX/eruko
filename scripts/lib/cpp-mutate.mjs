// Hides: the faults and changes Eruko can put in one line of a C++ program, as text edits, before any compiler sees them; which
// parts of the language each fault adds, so a fault waits for the kind that teaches it; and the
// Bug entry rule read from the outputs of the programs once run. scripts/lib/cpp-bugs.mjs compiles
// and runs what this module proposes.
/** @typedef {import('../../src/units/cpp/core/decode.logic.js').Cause} Cause */
/** @typedef {{ cause: Cause, text: string, adds: string[] }} Fault One fault put in a line: its cause, the line with it, the parts of the language it adds */
/** @typedef {(cause: Cause, at: number, length: number, put: string, adds: string[]) => void} Put Puts a fault at a place of the line, the first of its cause */

/**
 * The line with its string and character literals and its comment blanked, so an operator is
 * found only in code; the same length as the line.
 * @param {string} line
 */
export function codeOf(line) {
  let out = ''
  let quote = ''
  for (let i = 0; i < line.length; i++) {
    const c = line[i] ?? ''
    if (quote) {
      if (c === '\\') {
        out += '  '
        i++
        continue
      }
      if (c === quote) {
        quote = ''
        out += c
      } else out += ' '
      continue
    }
    if (c === '/' && line[i + 1] === '/') return out + ' '.repeat(line.length - i)
    if (c === '"' || c === "'") quote = c
    out += c
  }
  return out
}

/**
 * @param {string} line
 * @param {number} at
 * @param {number} length
 * @param {string} put
 */
const spliced = (line, at, length, put) => line.slice(0, at) + put + line.slice(at + length)

/** A whole number one step away: 0 to 1, 1 to 0, else one more. @param {string} n */
const nudged = n => (n === '0' ? '1' : n === '1' ? '0' : String(Number(n) + 1))

/**
 * A character literal one letter away, staying a letter or a digit; a space or a sign becomes
 * another sign.
 * @param {string} lit
 */
const nudgedChar = lit => {
  const c = lit.slice(1, -1)
  if (c.length !== 1) return null
  if (!/[A-Za-z0-9]/.test(c)) return c === '_' ? "' '" : "'_'"
  const code = c.charCodeAt(0)
  return `'${String.fromCharCode('zZ9'.includes(c) ? code - 1 : code + 1)}'`
}

const BOUND = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' }
const NEGATE = { '<': '>=', '<=': '>', '>': '<=', '>=': '<', '==': '!=', '!=': '==' }
const SIDE = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' }
const TYPES = /** @type {const} */ ([
  ['double', 'int', 'fraction'],
  ['long long', 'int', 'small'],
  ['int', 'unsigned', 'negative'],
  ['int', 'char', 'small'],
  ['char', 'int', 'character']
])

/**
 * Every fault each cause can put in the line, the first place in the line for each cause, so the
 * causes of one line are all different.
 * @param {string} line
 * @returns {Fault[]}
 */
export function faultsIn(line) {
  const code = codeOf(line)
  if (/^\s*(#|\/\/|$|[{}]+;?\s*$|\}\s*\/\/)/.test(line)) return []
  /** @type {Map<Cause, Fault>} */
  const found = new Map()
  /** @type {Put} */
  const put = (cause, at, length, text, adds) => {
    if (!found.has(cause)) found.set(cause, { cause, text: spliced(line, at, length, text), adds })
  }
  startFaults(line, code, put)
  testFaults(line, code, put)
  updateFaults(code, put)
  calcFaults(line, code, put)
  for (const [from, to, cause] of TYPES) {
    // a type: a variable's, a parameter's or a result's
    const m = new RegExp(`(?<![\\w:])${from}(?= +[a-z_]\\w*\\s*[{=;),:(])`).exec(code)
    if (m) put(cause, m.index, from.length, to, [to])
  }
  return [...found.values()]
}

/**
 * A start value: a variable given a whole number, true or false where it is declared, or set to
 * one; or a string or a character given where it is declared.
 * @param {string} line
 * @param {string} code
 * @param {Put} put
 */
function startFaults(line, code, put) {
  const start =
    /(?:\b[\w:<>]+[&*]?\s+[a-z_]\w*\s*(?:\{|=\s*)|^\s*[a-z_]\w*\s*=\s*)(-?\d+|true|false)\b(?![.\w])/.exec(
      code
    )
  if (start) {
    const lit = start[1] ?? ''
    const at = start.index + start[0].length - lit.length
    put(
      'start',
      at,
      lit.length,
      lit === 'true' ? 'false' : lit === 'false' ? 'true' : nudged(lit),
      []
    )
  }
  const text = /\b[\w:<>]+\s+[a-z_]\w*\s*\{(?="|')/.exec(code)
  if (text) {
    const at = text.index + text[0].length
    const lit = /^"(?:[^"\\]|\\.)*"|^'(?:[^'\\]|\\.)'/.exec(line.slice(at))?.[0] ?? ''
    const to = lit.startsWith("'") ? nudgedChar(lit) : lit === '""' ? '" "' : '""'
    if (lit && to) put('start', at, lit.length, to, [])
  }
}

/**
 * A test: a comparison between spaces, as the style writes every binary operator, moved by one,
 * turned around, facing the other way or against another value; a test with no comparison turned
 * around whole; two tests joined the other way.
 * @param {string} line
 * @param {string} code
 * @param {Put} put
 */
function testFaults(line, code, put) {
  for (const m of code.matchAll(/(?<= )(<=|>=|==|!=|<|>)(?= )/g)) {
    const op = /** @type {keyof typeof NEGATE} */ (m[1] ?? '')
    const at = m.index
    const bound = BOUND[/** @type {keyof typeof BOUND} */ (op)]
    const side = SIDE[/** @type {keyof typeof SIDE} */ (op)]
    if (bound) put('bound', at, op.length, bound, [bound])
    put('negate', at, op.length, NEGATE[op], [NEGATE[op]])
    if (side) put('side', at, op.length, side, [side])
    const right =
      /^ (-?\d+)\b(?![.\w])/.exec(code.slice(at + op.length)) ??
      /^ ('(?:[^'\\]|\\.)')/.exec(line.slice(at + op.length))
    if (right) {
      const lit = right[1] ?? ''
      const nudge = lit.startsWith("'") ? nudgedChar(lit) : nudged(lit)
      if (nudge) put('value', at + op.length + 1, lit.length, nudge, [])
    }
  }
  const test = /\b(if|while) \((?!.*(?<= )(?:<=|>=|==|!=|<|>|&&|\|\|)(?= ))/.exec(code)
  if (test && /\)\s*\{?\s*$/.test(code)) put('negate', test.index + test[0].length, 0, '!', ['!'])
  const join = /(?<= )(&&|\|\|)(?= )/.exec(code)
  if (join)
    put('join', join.index, 2, join[1] === '&&' ? '||' : '&&', [join[1] === '&&' ? '||' : '&&'])
}

/**
 * An update: += and -= the other way, set in place of updated, a step one more; ++ and -- the
 * other way, or a step of two.
 * @param {string} code
 * @param {Put} put
 */
function updateFaults(code, put) {
  const compound = /(?<= )([+*-])=(?= )/.exec(code)
  if (compound) {
    const op = compound[1] ?? ''
    if (op !== '*')
      put('direction', compound.index, 2, op === '+' ? '-=' : '+=', [op === '+' ? '-=' : '+='])
    put('replace', compound.index, 2, '=', [])
    const one = /^= (\d+)\b(?![.\w])/.exec(code.slice(compound.index + 1))
    if (one && op !== '*')
      put('step', compound.index + 3, (one[1] ?? '').length, String(Number(one[1]) + 1), [])
  }
  const inc = /(\+\+|--)([a-z_]\w*)|([a-z_]\w*)(\+\+|--)/.exec(code)
  if (inc) {
    const op = inc[1] ?? inc[4] ?? ''
    const name = inc[2] ?? inc[3] ?? ''
    put(
      'direction',
      inc.index,
      inc[0].length,
      inc[1] ? `${op === '++' ? '--' : '++'}${name}` : `${name}${op === '++' ? '--' : '++'}`,
      [op === '++' ? '--' : '++']
    )
    put('step', inc.index, inc[0].length, `${name} ${op === '++' ? '+' : '-'}= 2`, [
      op === '++' ? '+=' : '-='
    ])
  }
}

const OPERATOR = { '+': '-', '-': '+', '*': '+', '/': '%', '%': '/' }
/** A name read as a value: not a type, a keyword, a namespace, a call or a template. */
const NAME = /(?<![\w.:])[a-z_]\w*(?![\w(:<])/g
const WORDS = new Set(
  'int double char bool float long short unsigned signed const auto constexpr static return for if else while do switch case break continue true false sizeof std public private class struct enum using namespace template typename void new delete this throw try catch noexcept override'.split(
    ' '
  )
)

/**
 * A calculation: an operator between spaces made another, two values the other way round about
 * an operator where order counts, a number in it one step away, or one name where the line's
 * other name belongs.
 * @param {string} line
 * @param {string} code
 * @param {Put} put
 */
function calcFaults(line, code, put) {
  const op = /(?<= )([-+*/%])(?= )/.exec(code)
  if (op) {
    const to = OPERATOR[/** @type {keyof typeof OPERATOR} */ (op[1] ?? '+')]
    put('operator', op.index, 1, to, [to])
  }
  const pair =
    /(?<![\w.])([a-z_]\w*(?:\.\w+\(\))?|\d+) ([-/%]) ([a-z_]\w*(?:\.\w+\(\))?|\d+)(?![\w.(])/.exec(
      code
    )
  if (pair && pair[1] !== pair[3])
    put('order', pair.index, pair[0].length, `${pair[3]} ${pair[2]} ${pair[1]}`, [])
  const number = /(?<=(?: [-+*/%] |[(,] ?))\d+\b(?![.\w])|(?<![\w.'"])\d+(?= [-+*/%] )/.exec(code)
  if (number) put('constant', number.index, number[0].length, nudged(number[0]), [])
  // a part left out: the last term of a calculation, before what closes it
  const term = / [-+*/%] (?:[a-z_]\w*(?:\.\w+\(\))?|\d+)(?=[;,}]|\)(?:[;,)]|$))/.exec(code)
  if (term) put('omit', term.index, term[0].length, '', [])
  // a name being declared or set is left as it is: only one read stands in for another
  const read = /(?:[{=(]| [-+*/%]=? |, |return )/.exec(code)
  if (!read) return
  const names = [...code.matchAll(NAME)].filter(n => !WORDS.has(n[0]))
  const used = names.filter(n => n.index >= read.index)
  const last = used.at(-1)
  const other = last && [...names].reverse().find(n => n[0] !== last[0])
  if (last && other) put('variable', last.index, last[0].length, other[0], [])
}

/**
 * The changes Eruko can make to a line of a worked example, most telling first: what is added
 * twice, then a whole number or a character in it one step away, then a comparison moved.
 * @param {string} line
 * @returns {string[]}
 */
export function changesIn(line) {
  const code = codeOf(line)
  if (/^\s*(#|\/\/|$|[{}]+;?\s*$|\}\s*\/\/)/.test(line)) return []
  /** @type {string[]} */
  const out = []
  const compound = /(?<= )([+-])= (?!2 \* )([^;]+);/.exec(code)
  if (compound) out.push(spliced(line, compound.index + 3, 0, '2 * '))
  for (const m of code.matchAll(/(?<![\w.'"])(\d+)\b(?![.\w'])/g))
    out.push(spliced(line, m.index, (m[1] ?? '').length, nudged(m[1] ?? '')))
  for (const m of line.matchAll(/'(?:[^'\\]|\\.)'/g)) {
    const n = codeOf(line)[m.index] === "'" ? nudgedChar(m[0]) : null
    if (n) out.push(spliced(line, m.index, m[0].length, n))
  }
  for (const f of faultsIn(line)) if (f.cause === 'bound' || f.cause === 'side') out.push(f.text)
  return [...new Set(out)].filter(l => l !== line)
}

/**
 * The changes Eruko can make to a call of the worked example's function: each whole number,
 * string and character literal in it changed, one at a time.
 * @param {string} line
 * @returns {string[]}
 */
export function callChangesIn(line) {
  /** @type {string[]} */
  const out = []
  for (const m of line.matchAll(
    /"((?:[^"\\]|\\.)*)"|'(?:[^'\\]|\\.)'|(?<![\w.])(\d+(?:\.\d+)?)\b(?![.\w])/g
  )) {
    const lit = m[0]
    // a format string is no argument
    if (lit.includes('{}')) continue
    /** @type {string[]} */
    let to = []
    if (lit.startsWith('"')) {
      // its last character one step away, then a character of the other sort, then one more letter
      const s = m[1] ?? ''
      const last = s.at(-1) ?? ''
      const head = s.slice(0, -1)
      const step = /[A-Za-z0-9]/.test(last) ? nudgedChar(`'${last}'`)?.slice(1, -1) : null
      to =
        s.length === 0
          ? ['"a"']
          : [
              ...(step ? [`"${head}${step}"`] : []),
              `"${head}${/\d/.test(last) ? 'x' : '1'}"`,
              `"${s}a"`
            ]
    } else if (lit.startsWith("'")) to = [nudgedChar(lit) ?? '']
    else {
      // a number with a fraction keeps its fraction
      const [whole = '', fraction] = lit.split('.')
      to = [`${Number(whole) + 1}${fraction === undefined ? '' : `.${fraction}`}`]
    }
    for (const x of to) if (x) out.push(spliced(line, m.index, lit.length, x))
  }
  return out
}

/**
 * The parts of the language worked examples teach: each operator and type keyword a fault may
 * add that their code uses, or that a span of code in their part labels names.
 * @param {readonly string[]} lines
 * @param {readonly string[]} [labels] the part labels' texts
 */
export function partsUsed(lines, labels = []) {
  const parts = new Set(['!'])
  const spans = labels.flatMap(l =>
    l
      .split('`')
      .filter((_, i) => i % 2 === 1)
      .map(c => ` ${c} `)
  )
  for (const line of [...lines, ...spans]) {
    const code = codeOf(line)
    for (const m of code.matchAll(/(?<= )(<=|>=|==|!=|<|>|&&|\|\||\+=|-=|[-+*/%])(?= )/g))
      parts.add(m[1] ?? '')
    for (const m of code.matchAll(/\+\+|--/g)) parts.add(m[0])
    for (const m of code.matchAll(/(?<![\w:])(double|long long|int|unsigned|char)(?![\w:])/g))
      parts.add(m[1] ?? '')
  }
  return parts
}

/**
 * What one program gave on every test, as Bug entry compares it: each test's output, or how it
 * ended when it did not end well.
 * @typedef {readonly string[]} Outcomes
 */

/**
 * Bug entry: the fault enters when the reference passes every
 * test, the faulty program fails at least one, and each of the three other causes, put in that
 * line, gives a program that differs from the faulty one on some test. `expected` is what each
 * test must give; null outcomes for a program that did not compile or added a warning.
 * @param {Outcomes} expected
 * @param {Outcomes | null} reference
 * @param {Outcomes | null} faulty
 * @param {readonly (Outcomes | null)[]} others
 */
export function bugEnters(expected, reference, faulty, others) {
  const same = (/** @type {Outcomes} */ a, /** @type {Outcomes} */ b) =>
    a.length === b.length && a.every((x, i) => x === b[i])
  if (!reference || !faulty || !same(reference, expected) || same(faulty, expected)) return false
  return others.length === 3 && others.every(o => o !== null && !same(o, faulty))
}

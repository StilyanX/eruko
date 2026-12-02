// Hides: how the app's own text is found in its code. `callFaults` lists
// the `t()` calls xgettext cannot read; `bareText` lists the string
// literals that read as page text and stand outside a `t()` call, for the lint. Which files hold
// the translated app's text is here too: the frame and every unit the public Eruko ships.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { parseSync } from 'oxc-parser'
import { SRC, walk } from './fs.mjs'

/** The folders whose text the frame's translator file holds. */
// record/ holds no page text: its worker's replies are diagnostics, shown marked as English.
const FRAME = ['shell', 'parts', 'kernel']

/**
 * The folders of the units that are translated: every unit the public Eruko ships, so none that
 * scripts/public-exclude.txt or scripts/public-hold.txt leaves out.
 * @returns {string[]}
 */
export function translatedUnits() {
  const left = ['scripts/public-exclude.txt', 'scripts/public-hold.txt']
    .filter(f => existsSync(f))
    .flatMap(f => readFileSync(f, 'utf8').split('\n'))
    .map(l => /^src\/units\/([^/*]+)$/.exec(l.trim())?.[1])
  return readdirSync(path.join(SRC, 'units')).filter(u => !left.includes(u))
}

/**
 * The hand-written modules of one translator file: the frame's (`frame`) or a unit's.
 * @param {string} name
 */
export function modulesOf(name) {
  const dirs =
    name === 'frame' ? FRAME.map(d => path.join(SRC, d)) : [path.join(SRC, 'units', name)]
  return dirs
    .flatMap(d => walk(d))
    .filter(
      f =>
        !/\.(gen|test)\.js$/.test(f) &&
        !f.includes(`${path.sep}content${path.sep}`) &&
        !/[/\\](wa-)?sqlite-[^/\\]+[/\\]/.test(f) &&
        !/[/\\]hls-[^/\\]+[/\\]/.test(f) &&
        !/[/\\]shell[/\\]speech[/\\]/.test(f)
    )
    .sort()
}

/** @typedef {{ type: string, start: number, end: number, [key: string]: any }} Node */

/**
 * Every node of a tree with the nodes above it, nearest last.
 * @param {Node} node
 * @param {Node[]} above
 * @returns {Generator<[Node, Node[]]>}
 */
function* nodes(node, above = []) {
  yield [node, above]
  const inner = [...above, node]
  for (const value of Object.values(node))
    for (const child of Array.isArray(value) ? value : [value])
      if (child && typeof child === 'object' && typeof child.type === 'string')
        yield* nodes(child, inner)
}

/**
 * A node's text when it is a string written out: a literal, or a template with no value in it.
 * @param {Node | undefined} node
 * @returns {string | null}
 */
const written = node =>
  node?.type === 'Literal' && typeof node.value === 'string'
    ? node.value
    : node?.type === 'TemplateLiteral' && node.expressions.length === 0
      ? node.quasis[0].value.cooked
      : null

/** @param {Node} node */
const isT = node =>
  node.type === 'CallExpression' &&
  node.callee.type === 'Identifier' &&
  /^tn?$/.test(node.callee.name)

/**
 * @param {string} text
 * @param {number} index
 */
const lineAt = (text, index) => text.slice(0, index).split('\n').length

/**
 * What is wrong with a module's `t()` and `tn()` calls: a line or a note that is computed, which
 * xgettext cannot read. A call whose line is a name (`t(topic.title)`) reads a line of the
 * unit's content, which the content's own extractor takes, and is no fault.
 * @param {string} file
 * @param {string} [text]
 * @returns {string[]}
 */
export function callFaults(file, text = readFileSync(file, 'utf8')) {
  /** @type {string[]} */
  const faults = []
  for (const [node] of nodes(parseSync(file, text).program)) {
    if (!isT(node)) continue
    const many = node.callee.name === 'tn'
    const at = lineAt(text, node.start)
    const note = node.arguments[many ? 3 : 2]
    if (note && written(note) === null)
      faults.push(`${file}:${at}  a note is written out, never computed`)
    const lines = node.arguments.slice(0, many ? 2 : 1)
    if (many && lines.some((/** @type {Node} */ l) => written(l) === null))
      faults.push(
        `${file}:${at}  a line for a count is written as tn(one, many, gaps), both written out`
      )
    else if (
      lines[0]?.type === 'TemplateLiteral'
        ? written(lines[0]) === null
        : lines[0]?.type === 'BinaryExpression'
    )
      faults.push(`${file}:${at}  a line is written whole with {gaps}, never joined from pieces`)
  }
  return faults
}

// A property whose value the learner reads or hears.
const TEXT_PROPS =
  /^(aria-label|aria-description|aria-roledescription|title|placeholder|alt|label)$/
// A call whose arguments are never page text: errors a programmer reads, selectors, events,
// string work and the names of things.
const QUIET_CALLS =
  /^(Error|TypeError|RangeError|InvariantError|assert|holds|invariant|unreachable|querySelector|querySelectorAll|closest|matches|getElementById|getAttribute|setAttribute|removeAttribute|hasAttribute|toggleAttribute|addEventListener|removeEventListener|CustomEvent|Event|define|get|has|set|delete|add|remove|toggle|contains|startsWith|endsWith|includes|indexOf|split|replace|replaceAll|padStart|padEnd|test|match|matchAll|exec|RegExp|URL|URLPattern|fetch|open|createElement|createElementNS|getItem|setItem|removeItem|postMessage|prepare|run|localeCompare|toLocaleDateString|toLocaleString|DateTimeFormat|NumberFormat|PluralRules|Locale|Blob|File|log|warn|error|mark|measure|import|require|keyOf|brand|mathmlOf|bankOf|topicModule|text|whole|list)$/

/**
 * Whether a string reads as words for the learner: it opens with a capitalized word, or holds
 * two words with a space between them and a capital or a sentence mark somewhere.
 * @param {string} s
 */
const readsAsText = s =>
  !NOT_TEXT.test(s) &&
  (/^[^A-Za-z]*[A-Z][a-z]+([ .,:;?!)'"…]|$)/.test(s) ||
    (/[A-Za-z]{2,} [A-Za-z]{2,}/.test(s) && /[A-Z.,:;?!]/.test(s)))

// Markup a module builds and SQL it runs: no words for the learner.
const NOT_TEXT =
  /^\s*(<|(CREATE|ALTER|INSERT|SELECT|UPDATE|DELETE|PRAGMA|BEGIN|COMMIT|ROLLBACK|DROP|WITH|VACUUM|ATTACH|DETACH)\b)/

/** @param {Node} callee */
const calleeName = callee =>
  callee.type === 'Identifier'
    ? callee.name
    : callee.type === 'MemberExpression' && callee.property.type === 'Identifier'
      ? callee.property.name
      : ''

/**
 * Whether a string at this place is no page text whatever it says.
 * @param {Node} node
 * @param {Node[]} above
 */
function quiet(node, above) {
  for (let i = above.length - 1; i >= 0; i--) {
    const up = /** @type {Node} */ (above[i])
    const below = above[i + 1] ?? node
    if (up.type === 'ImportDeclaration' || up.type === 'ImportExpression') return true
    if (up.type === 'ExportNamedDeclaration' && up.source === below) return true
    if (up.type === 'ExportAllDeclaration') return true
    if (up.type === 'ThrowStatement') return true
    if ((up.type === 'CallExpression' || up.type === 'NewExpression') && up.callee !== below) {
      const name = calleeName(up.callee)
      if (/^tn?$/.test(name) || QUIET_CALLS.test(name)) return true
      // h()'s first argument is its tag.
      if (name === 'h' && up.arguments[0] === below) return true
    }
    if (up.type === 'Property') {
      if (up.key === below && !up.computed) return true
      const key = up.key.type === 'Identifier' ? up.key.name : (written(up.key) ?? '')
      // A prop of an element that is no text prop: its class, its id, its type.
      const inProps = above[i - 1]?.type === 'ObjectExpression' && isProps(above, i - 1)
      if (up.value === below && inProps && !TEXT_PROPS.test(key)) return true
      if (up.value === below && KEPT_KEYS.test(key)) return true
    }
    if (up.type === 'BinaryExpression' && /^[!=]==?$|^in$|^instanceof$/.test(up.operator))
      return true
    if (up.type === 'SwitchCase' && up.test === below) return true
    if (up.type === 'MemberExpression' && up.property === below) return true
    if (up.type === 'TaggedTemplateExpression') return true
    // A content key the checks read (`PROOF_FORM`, `FORMS`, `WORDS`): the content holds the line
    // and its translation is shown from there.
    if (up.type === 'VariableDeclarator' && /(^|_)(FORMS?|WORDS)$/.test(up.id?.name ?? ''))
      return true
  }
  return false
}

/**
 * Whether the object at `above[i]` is the props of an `h()` call.
 * @param {Node[]} above
 * @param {number} i
 */
function isProps(above, i) {
  const call = above[i - 1]
  return (
    call?.type === 'CallExpression' &&
    calleeName(call.callee) === 'h' &&
    call.arguments[1] === above[i]
  )
}

// The key of a source's entry: an author, a title, a publisher, kept in every language.
const KEPT_KEYS = /^(author|work|publisher|source|citation|licence|url|href)$/

/**
 * The strings of a module that read as page text and stand outside a `t()` call. A name, a
 * source's title or a piece of program text is kept in every language: the line it stands on, or the line above, says so in a comment that opens "// Kept:".
 * @param {string} file
 * @param {string} [text]
 * @returns {{ at: number, text: string }[]}
 */
export function bareText(file, text = readFileSync(file, 'utf8')) {
  /** @type {{ at: number, text: string }[]} */
  const found = []
  const rows = text.split('\n')
  for (const [node, above] of nodes(parseSync(file, text).program)) {
    const strings =
      node.type === 'Literal' && typeof node.value === 'string'
        ? [node.value]
        : node.type === 'TemplateLiteral'
          ? node.quasis.map((/** @type {Node} */ q) => String(q.value.cooked))
          : []
    const words = strings.filter(readsAsText)
    if (!words.length || quiet(node, above)) continue
    const at = lineAt(text, node.start)
    if (/\/\/ Kept:/.test(`${rows[at - 2] ?? ''}\n${rows[at - 1] ?? ''}`)) continue
    found.push({ at, text: strings.join('{}') })
  }
  return found
}

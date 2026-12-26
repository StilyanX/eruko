// Hides: reading the page aloud. Listen in the menu reads
// the page from the selection, or else from the first block in view, to its end: one sentence at
// a time, the sentence read marked by a band and kept in view, in the voice of its own language
// (a word marked as another language is read in that language's voice). A formula is read as
// words, by Speech Rule Engine's ClearSpeak in the page's language; a program is read a line at a
// time. Sound is
// made on the device (speech-worker.js), so it works in every browser and with no connection; the
// next sentence is made while one plays. Pause stops the sound mid-word and Resume goes on from
// there; Stop, a new page, or a sentence whose text left the page ends the reading.
import { createStore } from '../record/store.js'
import { KEYS } from '../kernel/storage.logic.js'
import { onNewPage } from './router.js'
import { t } from '../kernel/text.logic.js'
import { EVENTS } from '../parts/events.dom.js'

/** @typedef {'idle' | 'loading' | 'playing' | 'paused'} ReadState */
/** @typedef {{ state: ReadState, loaded: number | null, failed: boolean }} Reading */

/** @type {Reading} */
const IDLE = { state: 'idle', loaded: null, failed: false }

/** Where the reading stands, and how much of a voice has arrived while one loads (0 to 1). */
export const reading = createStore(IDLE)

/** @typedef {'faster' | 'usual' | 'slower' | 'much-slower'} Speed */

/**
 * How fast the voice speaks, with the words the speed list shows; each stretches every sound by its
 * factor (Piper's length scale). Usual is about 154 words a minute, the rate at which listeners
 * with aphasia were most efficient (Hux and colleagues, AJSLP 2020), against 198 at the voice's
 * own pace; a faster 178 lowered comprehension against 155. Faster is about 180, Slower about
 * 133, Slowest about 115, near the slowest rate Hux tested (113).
 * @type {[id: Speed, label: string, stretch: number][]}
 */
export const SPEEDS = [
  ['faster', t('Faster', undefined, 'reading speed'), 1.15],
  ['usual', t('Usual', undefined, 'reading speed'), 1.37],
  ['slower', t('Slower', undefined, 'reading speed'), 1.6],
  ['much-slower', t('Slowest', undefined, 'reading speed'), 1.85]
]

/** @returns {Speed} */
function savedSpeed() {
  try {
    const saved = localStorage.getItem(KEYS.readSpeed)
    return SPEEDS.find(([id]) => id === saved)?.[0] ?? 'usual'
  } catch {
    return 'usual'
  }
}

/** The reading speed chosen, as a store; a change holds from the next sentence made. */
export const speed = createStore(savedSpeed())
addEventListener('storage', e => {
  if (e.key === KEYS.readSpeed) speed.set(savedSpeed())
})

/** @param {Speed} next */
export function setSpeed(next) {
  speed.set(next)
  try {
    localStorage.setItem(KEYS.readSpeed, next)
    return true
  } catch {
    // Key store off: the choice holds for this visit.
    return false
  }
}

const LANGS = ['en', 'de', 'fr', 'it']
/** @param {Element | null} el */
const langOf = el => {
  const lang = (el?.closest('[lang]')?.getAttribute('lang') ?? 'en').slice(0, 2).toLowerCase()
  return LANGS.includes(lang) ? lang : 'en'
}

// What is never read: fields, what is hidden from everyone, and what a screen reader skips. A
// button is read only inside running text, where it is a word of it (a word of a lesson's
// text, a term in a program).
const SKIP =
  'input, select, textarea, nav, [aria-hidden="true"], [hidden], .visually-hidden, .sr-only, script, style, template'
const TEXT = 'p, li, td, th, dd, dt, blockquote, figcaption, pre, h1, h2, h3, h4, h5, h6'
const BLOCK = /^(block|list-item|flex|grid|table|table-cell|table-caption|flow-root)$/

/** @param {Element} el */
const blockOf = el => {
  /** @type {Element | null} */
  let at = el
  for (; at; at = at.parentElement)
    if (at.matches('pre') || BLOCK.test(getComputedStyle(at).display)) return at
  return el
}

/**
 * One piece of a block's text: a text node, or a formula read as its words.
 * @typedef {{ node: Node, start: Node, text: string, lang: string, math: boolean, code: boolean }} Piece
 */

/**
 * The page's pieces in reading order, grouped by the block they stand in.
 * @param {Element} root
 * @returns {Promise<{ block: Element, pieces: Piece[] }[]>}
 */
async function blocksOf(root) {
  /** @type {{ block: Element, pieces: Piece[] }[]} */
  const blocks = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: node => {
      if (node instanceof Element) {
        // A screen draws no box of its own (display: contents), which checkVisibility counts as
        // hidden; what it holds is judged on its own.
        const shown =
          getComputedStyle(node).display === 'contents' ||
          // Safari before 17.4 has none, and reads what is hidden too.
          !('checkVisibility' in node) ||
          node.checkVisibility({ visibilityProperty: true })
        if (node.matches(SKIP) || !shown) return NodeFilter.FILTER_REJECT
        if (node.localName === 'button' && !node.parentElement?.closest(TEXT))
          return NodeFilter.FILTER_REJECT
        return node.localName === 'math' ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
      }
      return node.textContent ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    }
  })
  /** @type {Map<Piece, Element[]>} the formula pieces each formula is drawn in */
  const formulas = new Map()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node instanceof Element ? node : node.parentElement
    if (!el) continue
    const math = node instanceof Element
    if (math) walker.currentNode = lastOf(node) // its own text is read as one formula
    const block = blockOf(math ? (el.parentElement ?? el) : el)
    const last = blocks.at(-1)
    const lastPiece = last?.block === block ? last.pieces.at(-1) : undefined
    // A long formula is drawn as pieces that can wrap (parts/maths-screens.dom.js): pieces with
    // nothing between them are one formula, read as one.
    if (math && lastPiece?.math) {
      formulas.get(lastPiece)?.push(el)
      lastPiece.node = node
      continue
    }
    /** @type {Piece} */
    const piece = {
      node,
      start: node,
      text: math ? '' : (node.textContent ?? ''),
      lang: langOf(el),
      math,
      code: !math && Boolean(el.closest('pre, code'))
    }
    if (math) formulas.set(piece, [el])
    if (last?.block === block) last.pieces.push(piece)
    else blocks.push({ block, pieces: [piece] })
  }
  for (const [piece, parts] of formulas)
    piece.text = await mathWords(parts, langOf(piece.start.parentElement))
  return blocks
}

/**
 * One formula from its pieces: each piece's top-level rows opened, so the formula is one row
 * again, and a bar drawn as a letter made a bar, so |x| reads as an absolute value.
 * @param {Element[]} parts
 */
function joined(parts) {
  const math = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'math')
  for (const part of parts)
    for (const child of part.children)
      math.append(
        ...(child.localName === 'mrow' ? child.cloneNode(true).childNodes : [child.cloneNode(true)])
      )
  for (const mi of math.querySelectorAll('mi'))
    if (mi.textContent === '|') {
      const mo = document.createElementNS(math.namespaceURI, 'mo')
      mo.textContent = '|'
      mi.replaceWith(mo)
    }
  return math.outerHTML
}

/** @param {Node} node the deepest last descendant, so the walk goes on past the formula */
const lastOf = node => {
  let at = node
  while (at.lastChild) at = at.lastChild
  return at
}

/**
 * One sentence: its runs by language, and the stretch of the page it covers.
 * @typedef {{ runs: Run[], range: Range }} Sentence
 * @typedef {{ text: string, lang: string, code: boolean }} Run
 */

/**
 * Where each sentence of a block's text starts and ends. A program's sentences are its lines.
 * @param {Element} block
 * @param {string} whole
 * @returns {[number, number][]}
 */
function spansOf(block, whole) {
  /** @type {[number, number][]} */
  const spans = []
  if (block.matches('pre')) {
    let from = 0
    for (const line of whole.split('\n')) {
      spans.push([from, from + line.length])
      from += line.length + 1
    }
  } else
    for (const s of new Intl.Segmenter(langOf(block), { granularity: 'sentence' }).segment(whole))
      spans.push([s.index, s.index + s.segment.length])
  return spans
}

/**
 * A block's sentences.
 * @param {{ block: Element, pieces: Piece[] }} b
 * @returns {Sentence[]}
 */
function sentencesOf({ block, pieces }) {
  let whole = ''
  /** @type {{ piece: Piece, from: number }[]} */
  const at = []
  for (const piece of pieces) {
    at.push({ piece, from: whole.length })
    whole += piece.math ? ` ${piece.text} ` : piece.text
  }
  const spans = spansOf(block, whole)

  /** @param {number} i @param {boolean} end */
  const pointOf = (i, end) => {
    // The last piece that starts at or before the point (before it, for an end).
    let found = at[0]
    for (const p of at) if (p.from <= i - (end ? 1 : 0)) found = p
    if (!found) throw new Error('A block with no text.')
    const { piece, from } = found
    if (piece.math)
      return end
        ? { node: piece.node, edge: 'after', offset: 0 }
        : { node: piece.start, edge: 'before', offset: 0 }
    return { node: piece.node, edge: null, offset: Math.min(i - from, piece.text.length) }
  }

  /** @type {Sentence[]} */
  const out = []
  for (const [a, b] of spans) {
    if (!whole.slice(a, b).trim()) continue
    const range = document.createRange()
    const s = pointOf(a, false)
    const e = pointOf(b, true)
    if (s.edge === 'before') range.setStartBefore(s.node)
    else range.setStart(s.node, s.offset)
    if (e.edge === 'after') range.setEndAfter(e.node)
    else range.setEnd(e.node, e.offset)
    /** @type {Run[]} */
    const runs = []
    for (const { piece, from } of at) {
      const len = piece.math ? piece.text.length + 2 : piece.text.length
      const lo = Math.max(a, from)
      const hi = Math.min(b, from + len)
      if (lo >= hi) continue
      const text = whole.slice(lo, hi)
      const last = runs.at(-1)
      if (last?.lang === piece.lang && last.code === piece.code) last.text += text
      else runs.push({ text, lang: piece.lang, code: piece.code })
    }
    out.push({
      runs: runs.filter(r => /[\p{L}\p{N}]/u.test(r.code ? codeWords(r.text) : r.text)),
      range
    })
  }
  return out.filter(s => s.runs.length)
}

// ---- Code: each symbol said by its name, as a screen reader reads code, so a listener hears the
// program as written ("std::cin >> number;" is "std colon colon cin shift right number
// semicolon"), not its words alone.
/** @type {[string, string][]} */
const SYMBOLS = [
  ['::', 'colon colon'],
  ['->', 'arrow'],
  ['<<', 'shift left'],
  ['>>', 'shift right'],
  ['<=', 'less or equal'],
  ['>=', 'greater or equal'],
  ['==', 'equals equals'],
  ['!=', 'not equal'],
  ['&&', 'and and'],
  ['||', 'or or'],
  ['++', 'plus plus'],
  ['--', 'minus minus'],
  ['+=', 'plus equals'],
  ['-=', 'minus equals'],
  ['*=', 'times equals'],
  ['/=', 'divide equals'],
  ['{', 'open brace'],
  ['}', 'close brace'],
  ['(', 'open paren'],
  [')', 'close paren'],
  ['[', 'open bracket'],
  [']', 'close bracket'],
  ['<', 'less than'],
  ['>', 'greater than'],
  ['=', 'equals'],
  ['+', 'plus'],
  ['-', 'minus'],
  ['*', 'star'],
  ['/', 'slash'],
  ['%', 'percent'],
  ['!', 'not'],
  ['&', 'ampersand'],
  ['|', 'bar'],
  ['^', 'caret'],
  ['~', 'tilde'],
  ['?', 'question mark'],
  [':', 'colon'],
  [';', 'semicolon'],
  [',', 'comma'],
  ['.', 'dot'],
  ['#', 'hash'],
  ['"', 'quote'],
  ["'", 'quote'],
  ['_', 'underscore']
]
const SYMBOL = new RegExp(
  SYMBOLS.map(([s]) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
  'g'
)
const SYMBOL_WORD = new Map(SYMBOLS)

// C++ names said as programmers say them ("cin" is "see in", not "sin").
/** @type {Record<string, string>} */
const CODE_NAMES = {
  std: 'standard',
  cin: 'see in',
  cout: 'see out',
  cerr: 'see err',
  endl: 'end line',
  println: 'print line',
  printf: 'print F',
  iostream: 'I O stream',
  cstdint: 'C standard int', // Kept: spoken by the voice, never shown
  size_t: 'size T',
  nullptr: 'null pointer',
  uint64_t: 'U int 64 T',
  int64_t: 'int 64 T',
  uint32_t: 'U int 32 T',
  int32_t: 'int 32 T',
  argc: 'arg C',
  argv: 'arg V',
  constexpr: 'const expression'
}
const CODE_NAME = new RegExp(`\\b(${Object.keys(CODE_NAMES).join('|')})\\b`, 'g')

/** @param {string} code */
function codeWords(code) {
  return (
    code
      .replace(CODE_NAME, n => ` ${CODE_NAMES[n] ?? n} `)
      // A dash inside a name (cpp-runner), before an option (--origin) or alone between a command
      // and its options (npm run x -- --y) is a dash, not a minus.
      .replace(/(?<=[A-Za-z0-9])-(?=[A-Za-z])/g, ' dash ')
      .replace(/(?<![\w-])--?(?=[A-Za-z])/g, d => (d.length === 2 ? ' dash dash ' : ' dash '))
      .replace(/(?<=^|\s)--(?=\s|$)/g, ' dash dash ')
      .replace(SYMBOL, s => ` ${SYMBOL_WORD.get(s) ?? s} `)
      .replace(/\s+/g, ' ')
      .trim()
  )
}

// ---- Formulas, by Speech Rule Engine, loaded the first time a formula is read.

/** @type {Promise<any> | null} */
let sre = null
let sreLocale = ''
const SRE_DIR = new URL('./speech/speech-rule-engine-4.1.5/', import.meta.url).href

function loadSre() {
  sre ??= new Promise((resolve, reject) => {
    // Its own settings, read as it loads: where its rules are, and no network.
    Reflect.set(window, 'SREfeature', { json: `${SRE_DIR}mathmaps`, delay: false })
    const script = document.createElement('script')
    script.src = `${SRE_DIR}sre.js`
    script.onload = () => resolve(Reflect.get(window, 'SRE'))
    script.onerror = reject
    document.head.append(script)
  })
  return sre
}

// A formula's words are marked in the text a sentence is read from: where it starts and ends, and
// each pause inside it. They are spoken slower than the words around them, with a pause around
// and inside, so the listener has time to picture each part: pauses inside a spoken formula
// helped listeners tell similar expressions apart (Gellenbeck and Stefik, ASSETS 2009), and a
// 500 ms pause helped recall where 200 ms did not (Elmers and colleagues, ESSV 2021).
const OPEN = '\u27e6'
const CLOSE = '\u27e7'
const PAUSE = '\u2016'
const MATH_STRETCH = 1
const PAUSE_S = 0.5

/**
 * A formula's words.
 * @param {Element[]} parts the pieces it is drawn in
 * @param {string} lang
 */
async function mathWords(parts, lang) {
  const label =
    parts.length === 1 &&
    (parts[0]?.getAttribute('aria-label') ?? parts[0]?.getAttribute('alttext'))
  if (label) return label
  try {
    const SRE = await loadSre()
    if (sreLocale !== lang) {
      await SRE.setupEngine({
        locale: lang,
        domain: 'clearspeak',
        modality: 'speech',
        markup: 'ssml'
      })
      await SRE.engineReady()
      sreLocale = lang
    }
    // ClearSpeak marks where a listener needs a pause (before "and denominator", between
    // terms); each mark becomes a pause between the formula's parts.
    const chunks = String(SRE.toSpeech(joined(parts)))
      .replace(/<break[^>]*>/g, PAUSE)
      .replace(/<[^>]+>/g, ' ')
    return `${OPEN}${chunks}${CLOSE}`
  } catch {
    return `${OPEN}${parts.map(p => p.textContent).join(' ')}${CLOSE}`
  }
}

// ---- Sound.

/** @type {Worker | null} */
let worker = null
let nextId = 0
/** @type {Map<number, (r: { samples?: Float32Array<ArrayBuffer>, rate?: number, error?: string }) => void>} */
const waiting = new Map()

function workerOf() {
  if (!worker) {
    worker = new Worker(new URL('./speech-worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = e => {
      const { id, loading } = e.data
      if (loading) {
        if (reading.get().state === 'loading')
          reading.set(r => ({
            ...r,
            loaded: loading.total ? loading.loaded / loading.total : null
          }))
        return
      }
      waiting.get(id)?.(e.data)
      waiting.delete(id)
    }
  }
  return worker
}

const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December'

/**
 * A date as British English says it: "23 September" is "the 23rd of September", which the voice
 * reads "the twenty-third of September", not "twenty-three September".
 * @param {string} text
 */
function spokenDates(text) {
  return text.replace(new RegExp(`\\b(\\d{1,2}) (${MONTHS})\\b`, 'g'), (_, day, month) => {
    const n = Number(day)
    const end = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
    return `the ${n}${end} of ${month}`
  })
}

/**
 * What a voice reads in place of what a page writes, by language: the abbreviations the courses
 * use, spelled out, and Latin names said as the language says them, where its own rules say them
 * wrong to a speech recogniser ("v. Chr." came back "v C.H.A.", French "Balbus" as "Balbu",
 * "Caesar" in de as "Kesar"), and English words de has taken in.
 * @type {Record<string, [RegExp, string][]>}
 */
const SAY = {
  de: [
    [/\bv\. ?Chr\./g, 'vor Christus'], // Kept: spoken by the voice, never shown
    [/\bn\. ?Chr\./g, 'nach Christus'], // Kept: spoken by the voice, never shown
    [/\bbzw\./g, 'beziehungsweise'],
    [/\bCaesar/g, 'Zäsar'],
    // English words de has taken in, said as its speakers say them ("Mails" came back "Mehl").
    [/\bMeeting/g, 'Mieting'], // Kept: spoken by the voice, never shown
    [/Mails\b/g, 'Mejls'], // Kept: spoken by the voice, never shown
    [/\bHostel/g, 'Hostell'], // Kept: spoken by the voice, never shown
    [/\bCiao\b/g, 'Tschau'] // Kept: spoken by the voice, never shown
  ],
  fr: [
    [/\bav\. ?J\.-C\./g, 'avant Jésus-Christ'],
    [/\bapr\. ?J\.-C\./g, 'après Jésus-Christ'],
    [/\bCaesar\b/g, 'César'],
    [/\bGaius\b/g, 'Gaïusse'],
    // A Latin name's -us is said in French (Brutus, Balbus); Jésus keeps it silent.
    [/\b(?!Jésus\b)([A-Z][a-zé]+)us\b/g, '$1usse']
  ],
  it: [
    [/\ba\.C\./g, 'avanti Cristo'], // Kept: spoken by the voice, never shown
    [/\bd\.C\./g, 'dopo Cristo'] // Kept: spoken by the voice, never shown
  ]
}

/**
 * @param {string} text
 * @param {string} lang
 */
function spoken(text, lang) {
  if (lang === 'en') return spokenDates(text)
  return (SAY[lang] ?? []).reduce((t, [find, say]) => t.replace(find, say), text)
}

/**
 * One stretch of speech, made in the worker.
 * @param {string} text
 * @param {string} lang
 * @param {number} stretch
 * @returns {Promise<{ samples: Float32Array<ArrayBuffer>, rate: number }>}
 */
function voiced(text, lang, stretch) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    waiting.set(id, ({ samples, rate, error }) => {
      if (!samples || !rate) return reject(new Error(error ?? 'No sound'))
      resolve({ samples, rate })
    })
    workerOf().postMessage({ id, text: spoken(text, lang), lang, stretch })
  })
}

/**
 * A run's sound: its words at the chosen speed, each formula's parts slower, with a pause before,
 * between and after them.
 * @param {Run} run
 * @returns {Promise<AudioBuffer>}
 */
async function soundOf(run) {
  const pace = SPEEDS.find(([id]) => id === speed.get())?.[2] ?? 1
  /** @type {{ text: string, math: boolean }[]} */
  const parts = []
  const words = run.code ? codeWords(run.text) : run.text
  for (const [i, stretch] of words.split(new RegExp(`[${OPEN}${CLOSE}]`)).entries())
    for (const text of stretch.split(PAUSE)) parts.push({ text, math: i % 2 === 1 })
  const said = await Promise.all(
    parts
      .map(p => ({ ...p, text: p.text.replace(/[\s\u2060]+/g, ' ').trim() }))
      .filter(p => /[\p{L}\p{N}]/u.test(p.text))
      .map(async p => ({
        ...p,
        ...(await voiced(p.text, run.lang, p.math ? pace * MATH_STRETCH : pace))
      }))
  )
  const rate = said[0]?.rate
  if (!rate || !audio) throw new Error('No sound')
  const gap = Math.round(PAUSE_S * rate)
  // A pause before and after each formula part.
  const length = said.reduce(
    (n, p, i) => n + p.samples.length + (p.math || said[i + 1]?.math ? gap : 0),
    0
  )
  const buffer = audio.createBuffer(1, Math.max(1, length), rate)
  const out = new Float32Array(Math.max(1, length))
  let at = 0
  for (const [i, p] of said.entries()) {
    out.set(p.samples, at)
    at += p.samples.length + (p.math || said[i + 1]?.math ? gap : 0)
  }
  buffer.copyToChannel(out, 0)
  return buffer
}

/** @type {AudioContext | null} */
let audio = null
let run = 0
const MARK = 'read-aloud'

/** The formulas of the sentence being read, each drawn with the band as one box. */
const MATH_MARK = 'read-aloud-math'

/**
 * Mark the sentence being read, and keep it in view. Its words take the band through the
 * Highlight API; a formula inside it takes the band as one box instead, by a class: Firefox draws
 * a highlight over MathML glyph by glyph, an operator in the selection's colour.
 * @param {Range | null} range
 */
function mark(range) {
  for (const el of document.querySelectorAll(`.${MATH_MARK}`)) el.classList.remove(MATH_MARK)
  if (!('highlights' in CSS)) return
  if (!range) return void CSS.highlights.delete(MARK)
  const root = range.commonAncestorContainer
  const scope = root instanceof Element ? root : root.parentElement
  const maths = [...(scope?.querySelectorAll('math') ?? [])].filter(m => range.intersectsNode(m))
  /** @type {Range[]} */
  const words = []
  let from = range.cloneRange()
  for (const m of maths) {
    m.classList.add(MATH_MARK)
    const before = from.cloneRange()
    before.setEndBefore(m)
    if (!before.collapsed) words.push(before)
    from = range.cloneRange()
    from.setStartAfter(m)
  }
  if (!from.collapsed) words.push(from)
  CSS.highlights.set(MARK, new Highlight(...words))
  const box = range.getBoundingClientRect()
  // A lesson's step scrolls in its card, not the page.
  const card = scope?.closest('.lesson-page')
  if (card) {
    const seen = card.getBoundingClientRect()
    if (box.top < seen.top || box.bottom > seen.bottom)
      card.scrollBy({ top: box.top - seen.top - seen.height / 4, behavior: 'instant' })
    return
  }
  const top = (document.querySelector('.bar')?.getBoundingClientRect().bottom ?? 0) + 8
  // On a phone the menu stands over the foot of the page.
  const menu = document.querySelector('.bar-menu .bar-tools')?.getBoundingClientRect().top ?? 0
  if (box.top < top || box.bottom > (menu > innerHeight / 2 ? menu : innerHeight) - 8)
    scrollBy({ top: box.top - top - innerHeight / 4, behavior: 'instant' })
}

/** @param {AudioBuffer} buffer */
function play(buffer) {
  return new Promise(resolve => {
    if (!audio) return resolve(undefined)
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(audio.destination)
    source.onended = resolve
    source.start()
    current = source
  })
}
/** @type {AudioBufferSourceNode | null} */
let current = null

/** Where the reading starts: the selection's block, or the first block in view. */
function startOf(/** @type {Element[]} */ blocks) {
  const sel = getSelection()
  if (sel && !sel.isCollapsed && sel.anchorNode) {
    const i = blocks.findIndex(b => b.contains(sel.anchorNode))
    if (i >= 0) return i
  }
  const top = document.querySelector('.bar')?.getBoundingClientRect().bottom ?? 0
  const i = blocks.findIndex(b => b.getBoundingClientRect().bottom > top)
  return Math.max(0, i)
}

/** Read the page from where the learner is, or one part of it alone. @param {Element} [part] */
export async function readPage(part) {
  stop()
  const mine = ++run
  const root = part ?? document.getElementById('main')
  if (!root) return
  try {
    audio ??= new AudioContext()
    await audio.resume()
  } catch {
    // No audio device: say so, instead of a button that does nothing.
    return finish(true)
  }
  reading.set({ state: 'loading', loaded: null, failed: false })
  const blocks = await blocksOf(root)
  const sentences = blocks.slice(part ? 0 : startOf(blocks.map(b => b.block))).flatMap(sentencesOf)
  /** @type {Promise<AudioBuffer[]> | undefined} */
  let next
  const make = (/** @type {Sentence} */ s) => Promise.all(s.runs.map(soundOf))
  try {
    for (const [i, s] of sentences.entries()) {
      const sound = await (next ?? make(s))
      if (mine !== run) return
      // Made while this one plays.
      const following = sentences[i + 1]
      next = following && make(following)
      next?.catch(() => {})
      if (!s.range.startContainer.isConnected) break
      if (reading.get().state === 'loading')
        reading.set({ state: 'playing', loaded: null, failed: false })
      mark(s.range)
      for (const buffer of sound) {
        await play(buffer)
        if (mine !== run) return
      }
    }
  } catch {
    if (mine === run) finish(true)
    return
  }
  if (mine === run) finish(false)
}

/** @param {boolean} failed */
function finish(failed) {
  run++
  current?.stop()
  current = null
  mark(null)
  reading.set({ ...IDLE, failed })
}

export const stop = () => {
  if (reading.get().state !== 'idle' || reading.get().failed) finish(false)
}

export function pause() {
  if (reading.get().state !== 'playing') return
  void audio?.suspend()
  reading.set(r => ({ ...r, state: 'paused' }))
}

export function resume() {
  if (reading.get().state !== 'paused') return
  void audio?.resume()
  reading.set(r => ({ ...r, state: 'playing' }))
}

addEventListener(EVENTS.listen, e => {
  if (e instanceof CustomEvent && e.detail instanceof Element) void readPage(e.detail)
})

// A new page ends the reading.
onNewPage(stop)

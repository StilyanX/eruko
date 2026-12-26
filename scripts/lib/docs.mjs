// The repository's documents and their translations, shared by scripts/docs-templates.mjs and
// scripts/docs-build.mjs: which documents are translated and which stay English, how a document
// splits into translator lines, how a link or code is kept out of a line, and GitHub's heading slug.
import { existsSync, readFileSync } from 'node:fs'
import { po as gettextPo } from 'gettext-parser'
import { parse as parseToml } from 'smol-toml'

/** The documents translated into each language; README.md only in the sections below. */
export const TRANSLATED = ['README.md', 'ACCESSIBILITY.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md']
/** The README's sections a learner reads; its head (title and opening lines) goes with them. */
const README_TRANSLATED = ['Courses', 'What Eruko refuses', 'Your records', 'The project']
const README_ENGLISH = [
  'Run it',
  'Services outside your browser',
  'Start the Go relay',
  'Start the C++ runner',
  'Change it',
  'Licence'
]
/** The documents in English alone; the issue and pull request forms are added from the tree. */
export const ENGLISH = [
  'CONTRIBUTING.md',
  'STATUS.md',
  'RELEASES.md',
  'CHANGELOG.md',
  'DEPLOY.md',
  'PRACTICE.md',
  'LICENSE',
  'NOTICE',
  'TRADEMARK.md'
]
/** Translations of the README, ACCESSIBILITY and CODE_OF_CONDUCT sit in `languages/<code>/`. */
export const IN_FOLDER = TRANSLATED.filter(d => d !== 'SECURITY.md')
export const PO_DIR = 'languages/po'
/** The fixed lines every translation opens on, translated like the documents' own lines. */
export const LINES = {
  binding: 'This is a translation. It states no binding terms. The English text binds where they differ.',
  status: 'Follows the English of {date}. Paragraphs shown in English: {count}.',
  english: 'English',
  dropped: 'This translation is no longer kept. Read the English: {link}'
}
export const ENGLISH_ONLY = 'This document exists only in English.'
export const FORM_LINE = '<!-- This form exists only in English. -->'
/** A first line the build writes: a language line or an English-only line. */
const MANAGED = /^(\*\*English\*\*( · |$)|This document exists only in English\.|<!-- This form exists only in English\. -->)/

/** The stem a document's templates go under: README.md → README. @param {string} doc */
export const stem = doc => doc.replace(/\.md$/, '')

/**
 * @typedef {{ name: string, owner?: string, second_reader?: string, security_reader?: string,
 *   linked?: boolean, hidden?: string[], corrections?: { date: string, old: string, new: string }[] }} Language
 * @returns {Record<string, Language>} each language of languages/languages.toml by its code
 */
export const languages = () =>
  /** @type {Record<string, Language>} */ (
    parseToml(readFileSync('languages/languages.toml', 'utf8')).languages ?? {}
  )

/**
 * A document with the line the build wrote at its top taken off (after front matter, for a form).
 * @param {string} text
 */
function withoutTopLine(text) {
  const front = /^---\n[\s\S]*?\n---\n/.exec(text)?.[0] ?? ''
  const rest = text.slice(front.length)
  const first = rest.split('\n', 1)[0] ?? ''
  return front + (MANAGED.test(first) ? rest.slice(first.length).replace(/^\n\n?/, '') : rest)
}

/** A document's English with `line` at its top. @param {string} doc @param {string} line */
export function withTopLine(doc, line) {
  const bare = englishOf(doc)
  const front = /^---\n[\s\S]*?\n---\n/.exec(bare)?.[0] ?? ''
  return `${front}${line}\n\n${bare.slice(front.length).replace(/^\n+/, '')}`
}

/**
 * One line of a document: its markdown with a NUL where each translated text goes, and the texts.
 * @typedef {{ template: string, texts: string[] }} Line
 */

const SPECIAL = /^(\s*```|#{1,6} |\s*[-*] |\s*\d+\. |\|)/

/**
 * The document as lines: a paragraph is one line, as are a heading, a list item and a table row
 * (each cell its own text); code blocks, blank lines and a table's rule carry no text.
 * @param {string} md
 * @returns {Line[]}
 */
export function linesOf(md) {
  const src = md.split('\n')
  /** @type {Line[]} */
  const out = []
  for (let i = 0; i < src.length; ) {
    const l = src[i] ?? ''
    if (/^\s*```/.test(l)) {
      const end = src.findIndex((x, j) => j > i && /^\s*```/.test(x))
      out.push({ template: src.slice(i, end + 1).join('\n'), texts: [] })
      i = end + 1
      continue
    }
    i++
    if (l.trim() === '' || /^\|[\s|:-]+\|$/.test(l)) {
      out.push({ template: l, texts: [] })
      continue
    }
    if (l.startsWith('|')) {
      const cells = l.slice(1, -1).split('|').map(c => c.trim())
      out.push({ template: `| ${cells.map(() => '\0').join(' | ')} |`, texts: cells })
      continue
    }
    const lead = /^(#{1,6} |\s*[-*] |\s*\d+\. |\s*)/.exec(l)?.[0] ?? ''
    const para = [l.slice(lead.length)]
    while (i < src.length && (src[i] ?? '').trim() !== '' && !SPECIAL.test(src[i] ?? ''))
      para.push((src[i++] ?? '').trim())
    out.push({ template: `${lead}\0`, texts: [para.join(' ')] })
  }
  return out
}

/**
 * A document's English as written, without the line the build wrote at its top or, for
 * SECURITY.md, the translations the build wrote below it (each under a language's name).
 * @param {string} doc
 */
function englishOf(doc) {
  const text = withoutTopLine(readFileSync(doc, 'utf8'))
  if (doc !== 'SECURITY.md') return text
  const names = Object.values(languages()).map(l => `## ${l.name}`)
  const lines = text.split('\n')
  const at = lines.findIndex(l => names.includes(l))
  return at < 0 ? text : `${lines.slice(0, at).join('\n').trimEnd()}\n`
}

/**
 * The parts of a document that are translated: the whole of it, or for the README its head and
 * the sections in README_TRANSLATED. Throws on a README section on neither list.
 * @param {string} doc
 */
export function translatedPart(doc) {
  const body = englishOf(doc)
  if (doc !== 'README.md') return body
  const sections = body.split(/\n(?=## )/)
  return sections
    .filter((s, i) => {
      if (i === 0) return true
      const title = /^## (.*)/.exec(s)?.[1] ?? ''
      if (README_TRANSLATED.includes(title)) return true
      if (README_ENGLISH.includes(title)) return false
      throw new Error(`README.md: the section "${title}" is on neither list of scripts/lib/docs.mjs`)
    })
    .join('\n')
}

const KEPT = /`[^`]+`|\]\(([^)\s]+)\)|https?:\/\/[^\s)]*[^\s).,;:]/g

/**
 * A text with its code, link addresses and web addresses taken out, as `{code1}`, `]({link1})`,
 * `{url1}`, so a translator never edits them; `values` puts them back.
 * @param {string} text
 */
export function mask(text) {
  /** @type {Record<string, string>} */
  const values = {}
  const n = { code: 0, link: 0, url: 0 }
  const msgid = text.replace(KEPT, (s, link) => {
    const kind = s.startsWith('`') ? 'code' : link ? 'link' : 'url'
    const key = `${kind}${++n[kind]}`
    values[key] = link ?? s
    return kind === 'link' ? `](${'{' + key + '}'})` : `{${key}}`
  })
  return { msgid, values }
}

/** The placeholders a line holds, sorted, to compare a translation with its English. @param {string} s */
export const placeholders = s => [...s.matchAll(/\{(code|link|url)\d+\}/g)].map(m => m[0]).sort().join()

/**
 * A translated line with its code and addresses put back; each link address goes through `relink`.
 * @param {string} line
 * @param {Record<string, string>} values
 * @param {(target: string) => string} relink
 */
export const unmask = (line, values, relink) =>
  line.replace(/\{((code|link|url)\d+)\}/g, (s, key, kind) =>
    kind === 'link' ? relink(values[key] ?? s) : (values[key] ?? s)
  )

/**
 * A PO file's lines: msgid → its translation when it is approved (translated and not fuzzy), else ''.
 * @param {string} file
 * @returns {Map<string, string>}
 */
export function approved(file) {
  /** @type {Map<string, string>} */
  const out = new Map()
  if (!existsSync(file)) return out
  const lines = gettextPo.parse(readFileSync(file)).translations[''] ?? {}
  for (const [msgid, t] of Object.entries(lines)) {
    if (!msgid) continue
    const fuzzy = (t.comments?.flag ?? '').split(',').some(f => f.trim() === 'fuzzy')
    out.set(msgid, fuzzy ? '' : (t.msgstr[0] ?? ''))
  }
  return out
}

/** A PO or POT header's value. @param {string} file @param {string} key */
export const header = (file, key) =>
  existsSync(file) ? (gettextPo.parse(readFileSync(file)).headers[key] ?? '') : ''

/**
 * The anchor GitHub gives a heading's text.
 * @param {string} heading
 */
export const slug = heading =>
  heading
    .replace(/`|\*|_|\[|\]\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

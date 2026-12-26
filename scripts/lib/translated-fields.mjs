// Which strings of a unit's content are translated: the
// files that hold the content as it ships, and in them the keys whose strings teach. Every other
// string is kept: ids, answers, program text, positions, citations, source titles, Latin and Greek.
// The extractor reads the English through these lists and the generator writes the translation
// back through the same lists, so the two never disagree on what a line is.
import { existsSync, globSync, readFileSync } from 'node:fs'
import { po as gettextPo } from 'gettext-parser'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** The languages the public units are translated into, besides English. */
export const LANGUAGES = ['de', 'fr', 'it']

/**
 * Per unit, from its own `content/translated.json`: `files`, globs of the content modules as they ship
 * (from the unit's content/); `keys`, the object keys whose strings are translated; `maps`, exports
 * whose values are all translated; `table`, keys whose strings the code reads as keys: they stay
 * English in the content, and their translation goes to the language's table (`contentLine`).
 * @param {string} unit
 * @returns {{ files: string[], keys: Set<string>, maps: Set<string>, table: Set<string> }}
 */
function fieldsOf(unit) {
  const file = `src/units/${unit}/content/translated.json`
  if (!existsSync(file)) return { files: [], keys: new Set(), maps: new Set(), table: new Set() }
  const f = JSON.parse(readFileSync(file, 'utf8'))
  return {
    files: f.files.map((/** @type {string} */ g) =>
      path.posix.normalize(`src/units/${unit}/content/${g}`)
    ),
    keys: new Set(f.keys),
    maps: new Set(f.maps ?? []),
    table: new Set(f.table ?? [])
  }
}

/** Whether a string holds words to translate: two letters left once formulas, code and markup are
 * out, and it is not a file's name. */
const hasWords = (/** @type {string} */ s) =>
  !/^\S+\.\w{1,4}$/.test(s) && /\p{L}{2}/u.test(s.replace(/\$[^$]*\$|`[^`]*`|<[^>]*>/g, ''))

/**
 * A long string's parts, each translated alone: paragraphs split at blank lines, a fenced code
 * block kept whole with its paragraph neighbours apart. `parts.join('')` gives the string back.
 * @param {string} s
 */
const partsOf = s => s.split(/(\n{2,}|```[\s\S]*?```)/).filter(p => p !== '')

/**
 * Calls `visit(text, where, kept)` for each translated part of a unit's content, and returns the
 * modules with each such part replaced by what `visit` returns (the same text when it returns
 * nothing, and always for a `table` key, where `kept` is true), so one walk serves the extractor
 * and the generator.
 * @param {string} unit
 * @param {(text: string, where: string, kept?: boolean) => string | void} visit
 * @returns {Promise<{ file: string, exports: Record<string, unknown> }[]>}
 */
export async function walkContent(unit, visit) {
  const { files, keys, maps, table } = fieldsOf(unit)
  const out = []
  for (const file of files.flatMap(g => globSync(g)).sort()) {
    const mod = await import(pathToFileURL(file).href)
    /** @type {(v: unknown, key: string, mapped: boolean, at: string) => unknown} */
    const walk = (v, key, mapped, at) => {
      if (typeof v === 'string') {
        if (table.has(key) && hasWords(v)) {
          visit(v, at, true)
          return v
        }
        return (mapped || keys.has(key)) && hasWords(v)
          ? partsOf(v)
              .map(p => (hasWords(p) && !p.startsWith('```') ? (visit(p, at) ?? p) : p))
              .join('')
          : v
      }
      if (Array.isArray(v)) return v.map((x, i) => walk(x, key, mapped, `${at}[${i}]`))
      if (v && typeof v === 'object')
        return Object.fromEntries(
          Object.entries(v).map(([k, x]) => [
            k,
            walk(x, /^\d+$/.test(k) ? key : k, mapped, `${at}.${k}`)
          ])
        )
      return v
    }
    const exports = Object.fromEntries(
      Object.entries(mod).map(([name, v]) => [
        name,
        walk(v, name, maps.has(name), `${file}:${name}`)
      ])
    )
    out.push({ file, exports })
  }
  return out
}

/** Languages whose decimal mark is a comma. */
const COMMA = new Set(['de', 'fr', 'it'])

/**
 * A text with the language's decimal mark: in a formula `3.5` becomes `3{,}5`; in words a lone
 * decimal number does, while a dotted number such as a section `7.1.2` or `§7.1` is left alone.
 * @param {string} text
 * @param {string} lang
 */
export function decimalMark(text, lang) {
  if (!COMMA.has(lang)) return text
  // ponytail: words keep `2.5` when a letter or § stands right before it; a section number
  // written bare in prose ("see 3.2") turns into a comma. A standard's own number is no decimal.
  return text
    .split(/(\$[^$]*\$)/)
    .map((part, i) =>
      i % 2
        ? part.replace(/(\d)\.(\d)/g, '$1{,}$2')
        : part.replace(/(?<![\p{L}§.\d]|WCAG )(\d+)\.(\d+)(?![.\d])/gu, '$1,$2')
    )
    .join('')
}

/**
 * A French text whose `?`, `!`, `:`, `;` and guillemets stay on the line of the word they stand by.
 * Formulas and code are left alone; a line that ends in `;` or `{`, or is a lone `}`, is a program's.
 * @param {string} text
 * @param {string} lang
 */
export const frenchSpaces = (text, lang) =>
  lang !== 'fr' || /(;|\{|^\s*\})[ \t]*$/m.test(text)
    ? text
    : text
        .split(/(\$[^$]*\$|`[^`]*`)/)
        .map((part, i) =>
          i % 2 ? part : part.replace(/ (?=[?!:;»](?:[\s.,)*]|$))/g, '\u00a0').replace(/« /g, '«\u00a0')
        )
        .join('')

/**
 * The approved lines of one translator file: key (note, U+0004, line when there is a note) to the
 * translation or its plural forms; and whether every line is approved, and whether each is code's.
 * @param {string} file
 * @param {string} lang
 */
export function approved(file, lang) {
  /** @type {Record<string, string | string[]>} */
  const code = {}
  /** @type {Record<string, string>} */
  const content = {}
  let all = true
  const po = gettextPo.parse(readFileSync(file))
  for (const [ctx, entries] of Object.entries(po.translations))
    for (const e of Object.values(entries)) {
      if (!e.msgid) continue
      const ok =
        !e.comments?.flag?.includes('fuzzy') &&
        e.msgstr.every((/** @type {string} */ s) => s !== '')
      if (!ok) {
        all = false
        continue
      }
      const forms = e.msgstr.map((/** @type {string} */ s) => decimalMark(frenchSpaces(s, lang), lang))
      const key = ctx ? `${ctx}\u0004${e.msgid}` : e.msgid
      const fromCode = /(^|\s)src\/\S+\.js:\d+(\s|$)/.test(e.comments?.reference ?? '')
      if (fromCode) code[key] = e.msgid_plural ? forms : (forms[0] ?? '')
      else content[e.msgid] = forms[0] ?? ''
    }
  return { code, content, all }
}

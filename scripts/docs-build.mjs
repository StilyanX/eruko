#!/usr/bin/env node
// Writes the repository's translated documents from the approved lines in languages/po/: the README,
// ACCESSIBILITY and CODE_OF_CONDUCT in `languages/<code>/`, SECURITY's translations inside SECURITY.md
// below its English, the language line README.md and SECURITY.md open on, and the English-only line
// of every document that stays English. A paragraph shows its English, marked, while its English
// differs from the one its line was approved against, its line is not approved, or the language
// file hides it. A language is linked once the app lists it, an owner and a second reader are named,
// and every paragraph was approved once (`linked = true` keeps it linked after that); unlinked, each
// of its files is one line pointing to the English.
//
// Run: node scripts/docs-build.mjs            writes every file
//      node scripts/docs-build.mjs --check    (in `npm run lint`) fails on a file that differs from
//      what it would write, a dead link or heading, a document on neither list, or a language whose
//      lines are all approved but is not marked linked
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { LANGUAGES } from './lib/translated-fields.mjs'
import {
  ENGLISH,
  ENGLISH_ONLY,
  FORM_LINE,
  IN_FOLDER,
  LINES,
  PO_DIR,
  TRANSLATED,
  approved,
  header,
  languages,
  linesOf,
  mask,
  placeholders,
  slug,
  stem,
  translatedPart,
  unmask,
  withTopLine
} from './lib/docs.mjs'

const CHECK = process.argv.includes('--check')
const LANGS = languages()
const FORMS = readdirSync('.github', { recursive: true, encoding: 'utf8' })
  .filter(f => f.endsWith('.md'))
  .map(f => `.github/${f}`)
  .sort()
/** @type {string[]} */
const problems = []

/** @param {string} code @param {string} name the PO's folder */
const po = (code, name) => approved(`${PO_DIR}/${name}/${code}.po`)

/**
 * A document's translated part in one language: each text approved, not hidden, and with the same
 * code and links as its English, else its English marked as English.
 * @param {string} doc @param {string} code @param {(t: string) => string} relink
 */
function translate(doc, code, relink) {
  const lines = po(code, stem(doc))
  const own = po(code, 'lines')
  const hidden = new Set(LANGS[code]?.hidden ?? [])
  const mark = own.get(LINES.english) || LINES.english
  let english = 0
  const out = linesOf(translatedPart(doc)).map(({ template, texts }) => {
    let anyEnglish = false
    const done = texts.map(text => {
      const { msgid, values } = mask(text)
      const line = lines.get(msgid) ?? ''
      const ok = line && !hidden.has(msgid) && placeholders(line) === placeholders(msgid)
      if (!ok) anyEnglish = true
      return unmask(ok ? line : msgid, values, relink)
    })
    if (anyEnglish) english++
    let i = 0
    const filled = template.replace(/\0/g, () => done[i++] ?? '')
    return anyEnglish ? filled.replace(/^(#{1,6} |\s*[-*] |\s*\d+\. |\| )?/, `$1_(${mark})_ `) : filled
  })
  return { text: out.join('\n'), english }
}

/** Whether every line of every translated document and the opening lines are approved. @param {string} code */
const allApproved = code =>
  [...TRANSLATED.map(stem), 'lines'].every(name => {
    const lines = po(code, name)
    return lines.size > 0 && [...lines.values()].every(Boolean)
  })

const linked = Object.keys(LANGS).filter(code => {
  const l = LANGS[code]
  const ready = LANGUAGES.includes(code) && !!l?.owner && !!l?.second_reader
  if (ready && allApproved(code) && !l?.linked)
    problems.push(`languages/languages.toml: ${code} has every line approved; set linked = true`)
  return ready && (l?.linked || allApproved(code))
})

/** Where a document's version in a language is, seen from `from`. @param {string} doc @param {string} code @param {string} from */
function versionAt(doc, code, from) {
  if (code === 'en') return path.posix.relative(from, doc) || doc
  if (doc === 'SECURITY.md')
    return `${path.posix.relative(from, 'SECURITY.md') || 'SECURITY.md'}#${slug(LANGS[code]?.name ?? code)}`
  return path.posix.relative(from, `languages/${code}/${doc}`)
}

/** The line naming English and each linked language, the current one in bold. @param {string} doc @param {string} current @param {string} from */
const languageLine = (doc, current, from) =>
  ['en', ...linked]
    .map(code => {
      const name = code === 'en' ? 'English' : (LANGS[code]?.name ?? code)
      return code === current ? `**${name}**` : `[${name}](${versionAt(doc, code, from)})`
    })
    .join(' · ')

/** A link of a translation in `code`, written from `outDir`. @param {string} code @param {string} outDir */
const relinker = (code, outDir) => (/** @type {string} */ target) => {
  if (/^[a-z]+:|^#/.test(target)) return target
  const [file = '', hash] = target.split('#')
  if (TRANSLATED.includes(file) && !hash) return versionAt(file, code, outDir)
  return path.posix.relative(outDir, file) + (hash ? `#${hash}` : '')
}

/**
 * The lines a translation opens on: the binding text in English and in its language, the date of
 * the English it follows with the count of paragraphs in English, and the language line.
 * @param {string} doc @param {string} code @param {string} outDir @param {number} english
 */
function opening(doc, code, outDir, english) {
  const own = po(code, 'lines')
  const date = header(`${PO_DIR}/${stem(doc)}/${stem(doc)}.pot`, 'X-English-Date')
  const status = (own.get(LINES.status) || LINES.status)
    .replace('{date}', date)
    .replace('{count}', String(english))
  return [
    `> ${LINES.binding} [English](${versionAt(doc, 'en', outDir)})`,
    '>',
    `> ${own.get(LINES.binding) || LINES.binding}`,
    '>',
    `> ${status}`,
    '',
    languageLine(doc, code, outDir),
    ''
  ].join('\n')
}

/** @type {Map<string, string>} */
const files = new Map()

for (const doc of ENGLISH) {
  const others = linked.map(code => `[${LANGS[code]?.name}](${versionAt('README.md', code, '.')})`)
  const line =
    doc === 'CONTRIBUTING.md' && others.length
      ? `${ENGLISH_ONLY} The README in other languages: ${others.join(' · ')}`
      : ENGLISH_ONLY
  files.set(doc, withTopLine(doc, line))
}
for (const form of FORMS) files.set(form, withTopLine(form, FORM_LINE))
for (const doc of ['README.md', 'SECURITY.md'])
  files.set(doc, withTopLine(doc, languageLine(doc, 'en', '.')))

for (const code of Object.keys(LANGS)) {
  const outDir = `languages/${code}`
  const isLinked = linked.includes(code)
  for (const doc of IN_FOLDER) {
    const target = `${outDir}/${doc}`
    if (!isLinked) {
      const own = po(code, 'lines').get(LINES.dropped) || LINES.dropped
      files.set(target, own.replace('{link}', `[${doc}](${versionAt(doc, 'en', outDir)})`) + '\n')
      continue
    }
    const { text, english } = translate(doc, code, relinker(code, outDir))
    files.set(target, `${opening(doc, code, outDir, english)}\n${text.trimEnd()}\n`)
  }
}

// SECURITY.md: the English, then each linked language's section under its own name.
{
  let security = (files.get('SECURITY.md') ?? '').trimEnd()
  for (const code of linked) {
    const { text, english } = translate('SECURITY.md', code, relinker(code, '.'))
    const body = text.replace(/^# .*\n+/, '').replace(/^(#{1,4}) /gm, '$1## ')
    security += `\n\n## ${LANGS[code]?.name}\n\n${opening('SECURITY.md', code, '.', english)}\n${body.trimEnd()}`
  }
  files.set('SECURITY.md', `${security}\n`)
}

/** The anchors of a markdown text's headings. @param {string} md */
const anchors = md =>
  new Set(
    md
      .replace(/```[\s\S]*?```/g, '')
      .split('\n')
      .flatMap(l => /^#{1,6} (.*)/.exec(l)?.[1] ?? [])
      .map(slug)
  )

/** Every relative link of a written file that points at no file or no heading. */
function deadLinks() {
  const text = (/** @type {string} */ f) => files.get(f) ?? (existsSync(f) ? readFileSync(f, 'utf8') : null)
  for (const [file, md] of files) {
    if (!file.endsWith('.md')) continue
    for (const [, target] of md.replace(/```[\s\S]*?```|`[^`]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/.test(target ?? '')) continue
      const [rel = '', hash] = (target ?? '').split('#')
      const dest = rel ? path.posix.normalize(path.posix.join(path.posix.dirname(file), rel)) : file
      const body = text(dest)
      if (body === null && !existsSync(dest))
        problems.push(`${file}: the link ${target} points at no file`)
      else if (hash && body !== null && !anchors(body).has(decodeURIComponent(hash)))
        problems.push(`${file}: the link ${target} points at no heading`)
    }
  }
}

if (CHECK) {
  for (const [file, text] of files)
    if (!existsSync(file) || readFileSync(file, 'utf8') !== text)
      problems.push(`${file} differs from what scripts/docs-build.mjs writes; run it`)
  // The documents git keeps, or in a tree without git (the export's) every one there.
  let root = readdirSync('.')
  try {
    root = execFileSync('git', ['ls-files'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')
  } catch {
    // no git here: every file on disk counts
  }
  const docs = root.filter(f => /^[^/]+\.md$|^LICENSE$|^NOTICE$/.test(f))
  for (const doc of docs)
    if (!TRANSLATED.includes(doc) && !ENGLISH.includes(doc))
      problems.push(`${doc} is on neither list of scripts/lib/docs.mjs`)
  for (const doc of TRANSLATED)
    if ((files.get(doc) ?? '').startsWith(ENGLISH_ONLY))
      problems.push(`${doc} is translated but opens on the English-only line`)
  for (const code of Object.keys(LANGS))
    for (const name of [...TRANSLATED.map(stem), 'lines'])
      if (!existsSync(`${PO_DIR}/${name}/${code}.po`))
        problems.push(`${PO_DIR}/${name}/${code}.po is missing; run node scripts/docs-templates.mjs`)
  deadLinks()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exitCode = 1
  }
} else {
  for (const [file, text] of files) {
    mkdirSync(path.dirname(file), { recursive: true })
    if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text)
  }
  for (const p of problems) console.log(p)
}

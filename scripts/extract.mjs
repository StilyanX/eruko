#!/usr/bin/env node
// Writes the translator files: for the frame
// and for each public unit, `translations/<name>/<name>.pot` from the code's `t()` and `tn()` calls
// (GNU xgettext) and, for a unit, the teaching strings of its content (scripts/lib/translated-fields.mjs);
// then merges the template into each language's `<lang>.po` with msgmerge, so a changed English
// line goes fuzzy.
//
// Run: node scripts/extract.mjs [name...]     node scripts/extract.mjs --check   (in `npm run lint`)
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { po as gettextPo } from 'gettext-parser'
import { modulesOf, translatedUnits } from './lib/text-calls.mjs'
import { LANGUAGES, walkContent } from './lib/translated-fields.mjs'
import { tool } from './lib/gettext-tools.mjs'

const OUT = 'translations'
const KEYWORDS = ['t:1', 't:1,3c', 'tn:1,2', 'tn:1,2,4c'].map(k => `--keyword=${k}`)
const HEADER = { 'Content-Type': 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding': '8bit' }
// ponytail: a line found in many places keeps its first three; all if a translator ever asks.
const PLACES = 3

/**
 * The content's lines of a unit as a POT text, each with the places it comes from.
 * @param {string} unit
 */
async function contentPot(unit) {
  /** @type {Map<string, string[]>} */
  const found = new Map()
  await walkContent(unit, (text, where) => {
    const at = found.get(text) ?? []
    if (at.length < PLACES) at.push(where)
    found.set(text, at)
  })
  /** @type {Record<string, import('gettext-parser').GetTextTranslation>} */
  const lines = {}
  for (const [msgid, at] of found)
    lines[msgid] = { msgid, msgstr: [''], comments: { reference: at.join(' ') } }
  return gettextPo
    .compile({ charset: 'utf-8', headers: HEADER, translations: { '': lines } })
    .toString()
}

/**
 * The template of one translator file, as text, with no creation date (so a rerun gives the same
 * file and `--check` can compare it).
 * @param {string} name `frame` or a unit's folder
 */
export async function template(name) {
  const dir = mkdtempSync(path.join(tmpdir(), 'eruko-pot-'))
  const code = path.join(dir, 'code.pot')
  const files = modulesOf(name).map(f => path.relative(process.cwd(), f))
  tool('xgettext', [
    '--language=JavaScript',
    '--from-code=UTF-8',
    '--keyword',
    ...KEYWORDS,
    '--add-comments=Translators:',
    '--force-po',
    '--sort-by-file',
    '-o',
    code,
    ...files
  ])
  const parts = [code]
  if (name !== 'frame') {
    writeFileSync(path.join(dir, 'content.pot'), await contentPot(name))
    parts.push(path.join(dir, 'content.pot'))
  }
  const all = path.join(dir, 'all.pot')
  tool('msgcat', ['--use-first', '--force-po', '-o', all, ...parts])
  const pot = gettextPo.parse(readFileSync(all))
  pot.headers = { 'Project-Id-Version': `eruko ${name}`, ...HEADER }
  // xgettext 0.21 (Ubuntu, CI) marks "{p}% of" as javascript-format and 1.0 does not; Eruko's
  // placeholders are {name}, never printf, so the flag is dropped and every version gives one file.
  for (const lines of Object.values(pot.translations))
    for (const line of Object.values(lines)) {
      const flags = (line.comments?.flag ?? '')
        .split(',')
        .map(f => f.trim())
        .filter(f => f && f !== 'javascript-format')
      if (line.comments) {
        if (flags.length) line.comments.flag = flags.join(', ')
        else delete line.comments.flag
      }
    }
  return gettextPo.compile(pot, { foldLength: 0 }).toString()
}

/** @param {string} name */
async function extract(name) {
  const dir = path.join(OUT, name)
  mkdirSync(dir, { recursive: true })
  const pot = path.join(dir, `${name}.pot`)
  writeFileSync(pot, await template(name))
  for (const lang of LANGUAGES) {
    const po = path.join(dir, `${lang}.po`)
    if (existsSync(po))
      tool('msgmerge', ['--quiet', '--update', '--backup=off', '--no-wrap', po, pot])
    else tool('msginit', ['--no-translator', '--no-wrap', `--locale=${lang}`, '-i', pot, '-o', po])
  }
  console.log(`extract: ${pot}`)
}

const names = ['frame', ...translatedUnits()]
const args = process.argv.slice(2)
if (args[0] === '--check') {
  const stale = []
  for (const name of names) {
    const pot = path.join(OUT, name, `${name}.pot`)
    if (!existsSync(pot) || readFileSync(pot, 'utf8') !== (await template(name))) stale.push(pot)
  }
  if (stale.length) {
    console.error(`extract: stale, run node scripts/extract.mjs: ${stale.join(', ')}`)
    process.exitCode = 1
  } else console.log('extract: current')
} else for (const name of args.length ? args : names) await extract(name)

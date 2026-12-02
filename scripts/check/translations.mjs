#!/usr/bin/env node
// Fails on a translated line the app must not show: GNU msgfmt's
// own check and Translate Toolkit's pofilter (variables, printf, markup, links, numbers), then
// what they lack: the same `$…$` formulas, the same bold count and the same `{gaps}` as the
// English, and the language's script. Fuzzy lines are left out: they are never shown.
//
// Run: node scripts/check/translations.mjs [file.po...]   (all of translations/ when none; in `npm run lint`)
import { globSync, readFileSync } from 'node:fs'
import { po as gettextPo } from 'gettext-parser'
import { tool } from '../lib/gettext-tools.mjs'

/** The script each language is written in. */
const SCRIPT = { de: /\p{Script=Latin}/u, fr: /\p{Script=Latin}/u, it: /\p{Script=Latin}/u }

/** @param {string} s */
const sorted = (/** @type {RegExp} */ re, s) =>
  [...s.matchAll(re)]
    .map(m => m[0])
    .sort()
    .join('\n')
const FORMULA = /\$[^$]*\$/g
// The words inside a formula's \\text{...} are translated, so formulas are compared without them.
const unworded = (/** @type {string} */ s) => s.replace(/\\text\{[^{}]*\}/g, '\\text{}')
// A real tag: `<` then a name, `/`, `!` or `?`.
const TAG = /<[A-Za-z/!?]/
// A {k} inside a formula is TeX, not a gap.
const gaps = (/** @type {string} */ s) => sorted(/\{\w+\}/g, s.replace(FORMULA, ''))
const bold = (/** @type {string} */ s) => s.split('**').length - 1

/**
 * What is wrong with one translation of `english`, or nothing.
 * @param {string} english
 * @param {string} tr
 * @param {string} lang
 * @returns {string[]}
 */
export function lineFaults(english, tr, lang) {
  const out = []
  if (sorted(FORMULA, unworded(english)) !== sorted(FORMULA, unworded(tr)))
    out.push('its formulas differ from the English')
  if (bold(english) !== bold(tr)) out.push('its bold marks differ from the English')
  if (gaps(english) !== gaps(tr)) out.push('its {gaps} differ from the English')
  const words = tr.replace(FORMULA, '').replace(/`[^`]*`|\{\w+\}/g, '')
  const script = SCRIPT[/** @type {keyof typeof SCRIPT} */ (lang)]
  if (script && /\p{L}/u.test(words) && !script.test(words))
    out.push(`it is not written in ${lang}'s script`)
  return out
}

/** @param {string} file */
function check(file) {
  const faults = []
  try {
    tool('msgfmt', ['-c', '--check-format', '-o', '/dev/null', file])
  } catch (e) {
    faults.push(`msgfmt: ${String(/** @type {{ stderr?: string }} */ (e).stderr ?? e).trim()}`)
  }
  const filtered = tool('pofilter', [
    '--nofuzzy',
    '--progress=none',
    '-t',
    'variables',
    '-t',
    'printf',
    '-t',
    'xmltags',
    '-t',
    'urls',
    '-t',
    'numbers',
    file
  ])
  for (const entries of Object.values(gettextPo.parse(filtered).translations))
    for (const e of Object.values(entries))
      for (const why of (e.comments?.translator ?? '').split('\n')) {
        if (!why.startsWith('(pofilter)')) continue
        // `<` and `>` that open no tag (a comparison, `< when ...`) are not markup
        if (why.includes('xmltags') && !TAG.test(e.msgid)) continue
        faults.push(`${why.replace('(pofilter) ', 'pofilter ')}: "${e.msgid.slice(0, 70)}"`)
      }
  const po = gettextPo.parse(readFileSync(file))
  const lang = po.headers?.Language ?? ''
  for (const entries of Object.values(po.translations))
    for (const e of Object.values(entries)) {
      if (!e.msgid || e.comments?.flag?.includes('fuzzy')) continue
      e.msgstr.forEach((/** @type {string} */ tr, /** @type {number} */ i) => {
        if (!tr) return
        const english = i > 0 && e.msgid_plural ? e.msgid_plural : e.msgid
        for (const f of lineFaults(english, tr, lang))
          faults.push(`${f}: "${e.msgid.slice(0, 70)}"`)
      })
    }
  return faults.map(f => `Translations: ${file}: ${f}`)
}

if (import.meta.main) {
  const files = process.argv.slice(2)
  const faults = (files.length ? files : globSync('translations/*/*.po').sort()).flatMap(check)
  if (faults.length) {
    console.error(`check-translations: ${faults.length} found\n${faults.join('\n')}`)
    process.exitCode = 1
  } else console.log('check-translations: clean')
}

#!/usr/bin/env node
// Writes the translator files of the repository's documents from their English: for each document
// in TRANSLATED (scripts/lib/docs.mjs) `languages/po/<stem>/<stem>.pot`, and `languages/po/lines/`
// for the lines every translation opens on; then merges each template into each language's
// `<code>.po` of languages/languages.toml with msgmerge, so a changed English paragraph goes fuzzy
// and shows in English until a reader approves it again. A template's X-English-Date is the day its
// English last changed.
//
// Run: node scripts/docs-templates.mjs   (the export runs it on the public tree)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { po as gettextPo } from 'gettext-parser'
import { tool } from './lib/gettext-tools.mjs'
import { LINES, PO_DIR, TRANSLATED, languages, linesOf, mask, stem, translatedPart } from './lib/docs.mjs'

const today = new Date().toISOString().slice(0, 10)
const codes = Object.keys(languages())

/**
 * Writes a template of `msgids` unless its lines are the same as the one there, then merges it
 * into each language's PO.
 * @param {string} name
 * @param {string[]} msgids
 * @param {string} from the document the lines come from
 */
function write(name, msgids, from) {
  const dir = `${PO_DIR}/${name}`
  const pot = `${dir}/${name}.pot`
  mkdirSync(dir, { recursive: true })
  /** @type {Record<string, import('gettext-parser').GetTextTranslation>} */
  const lines = {}
  for (const msgid of msgids) lines[msgid] = { msgid, msgstr: [''], comments: { reference: from } }
  const old = existsSync(pot) ? gettextPo.parse(readFileSync(pot)) : null
  const same = old && Object.keys(old.translations[''] ?? {}).filter(Boolean).join('\n') === msgids.join('\n')
  if (!same) {
    const headers = {
      'Project-Id-Version': `eruko ${name}`,
      'MIME-Version': '1.0',
      'Content-Type': 'text/plain; charset=UTF-8',
      'Content-Transfer-Encoding': '8bit',
      'X-English-Date': today
    }
    writeFileSync(pot, gettextPo.compile({ charset: 'utf-8', headers, translations: { '': lines } }, { foldLength: 0 }))
  }
  for (const code of codes) {
    const po = `${dir}/${code}.po`
    if (!existsSync(po)) {
      const text = readFileSync(pot, 'utf8').replace(
        '"Content-Type',
        `"Language: ${code}\\n"\n"Content-Type`
      )
      writeFileSync(po, text)
    }
    tool('msgmerge', ['--update', '--previous', '--no-wrap', '--backup=none', '--quiet', po, pot])
    // A paragraph the English no longer has leaves the file, so no removed English stays in it.
    tool('msgattrib', ['--no-obsolete', '--no-wrap', '--output-file', po, po])
  }
}

for (const doc of TRANSLATED) {
  const texts = linesOf(translatedPart(doc)).flatMap(l => l.texts)
  write(stem(doc), [...new Set(texts.map(t => mask(t).msgid))], doc)
}
write('lines', Object.values(LINES), 'scripts/lib/docs.mjs')

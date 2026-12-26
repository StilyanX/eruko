// The generator's reading of a translator file: only approved lines, the note as context, the
// plural forms in order, the decimal mark set by language; a fuzzy or empty line is never taken.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approved, decimalMark, frenchSpaces } from '../scripts/lib/translated-fields.mjs'

const FIXTURE = 'tests/fixtures/de.po'

test('approved lines are taken, fuzzy and empty lines are not, and the file is not whole', () => {
  const { code, content, all } = approved(FIXTURE, 'de')
  assert.equal(code['Reload the page'], 'Laden Sie die Seite neu')
  assert.equal(code['the button that shuts Settings\u0004Close'], 'Schließen')
  assert.deepEqual(code['{n} problem left today.'], [
    'Heute bleibt {n} Aufgabe.',
    'Heute bleiben {n} Aufgaben.'
  ])
  assert.equal(code.Check, undefined)
  assert.equal(code.Skip, undefined)
  assert.equal(all, false)
  assert.equal(
    content['The ratio is $2.5$, about 2.5 times 7.1.2.'],
    'Das Verhältnis ist $2{,}5$, etwa 2,5-mal 7.1.2.'
  )
})

test('the decimal mark: a comma for de, in formulas and words; English and section numbers kept', () => {
  assert.equal(decimalMark('$0.25+1.5$ and 3.75 kg', 'de'), '$0{,}25+1{,}5$ and 3,75 kg')
  assert.equal(decimalMark('§7.1, II.1 and 7.1.2', 'de'), '§7.1, II.1 and 7.1.2')
  assert.equal(decimalMark('WCAG 2.2', 'de'), 'WCAG 2.2')
  assert.equal(decimalMark('$0.25$ and 3.75', 'en'), '$0.25$ and 3.75')
})

test('the check refuses a line whose formulas, bold, gaps, numbers or script differ, and passes fuzzy lines by', async () => {
  const { lineFaults } = await import('../scripts/check/translations.mjs')
  assert.deepEqual(
    lineFaults('Add $3$ to **both**, {n} times.', 'Addieren Sie $3$ zu **beiden**, {n}-mal.', 'de'),
    []
  )
  assert.equal(lineFaults('Add $3$.', 'Addieren Sie $4$.', 'de').length, 1)
  assert.equal(lineFaults('Use {n} and $x^{k}$.', 'Nutzen Sie {n} und $x^{k}$.', 'de').length, 0)
  assert.equal(lineFaults('Close', 'Закрыть', 'de').length, 1)
  // the words in \\text{...} are translated; the rest of the formula is kept
  assert.equal(lineFaults('So $3\\text{ miles}$.', 'Also $3\\text{ Meilen}$.', 'de').length, 0)
  assert.equal(lineFaults('So $3\\text{ miles}$.', 'Also $4\\text{ Meilen}$.', 'de').length, 1)
  const { spawnSync } = await import('node:child_process')
  const run = (/** @type {string} */ f) =>
    spawnSync(process.execPath, ['scripts/check/translations.mjs', f], { encoding: 'utf8' })
  const bad = run('tests/fixtures/de-bad.po')
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /Different numbers/)
  assert.doesNotMatch(bad.stderr, /Add 7/)
  assert.equal(run('tests/fixtures/de.po').status, 0)
})

test('a French mark stays with the word before it; formulas, code and other languages are left alone', () => {
  assert.equal(frenchSpaces('Vrai ? « Oui » : $a : b$ ; `x ? y : z` !', 'fr'), 'Vrai\u00a0? «\u00a0Oui\u00a0»\u00a0: $a : b$\u00a0; `x ? y : z`\u00a0!')
  assert.equal(frenchSpaces('Vrai ? Oui', 'de'), 'Vrai ? Oui')
  const program = 'for (auto c : s) {\n  n += c ? 1 : 0; // vrai ?\n}'
  assert.equal(frenchSpaces(program, 'fr'), program)
})

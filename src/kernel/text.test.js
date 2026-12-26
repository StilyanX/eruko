// The one text call: a line in the chosen language, its gaps, its plural forms and its note; a
// line the language lacks comes back in English and is known as English.
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { contentIn, isEnglish, languageNow, numeral, setLanguage, t, tn } from './text.logic.js'

afterEach(() => setLanguage('en', {}))

test('with no language chosen a line is its English, gaps filled', () => {
  assert.equal(languageNow(), 'en')
  assert.equal(t('Lesson {n} of {total}', { n: 3, total: 51 }), 'Lesson 3 of 51')
  assert.equal(tn('{n} problem', '{n} problems', { n: 1 }), '1 problem')
  assert.equal(tn('{n} problem', '{n} problems', { n: 4 }), '4 problems')
  assert.equal(isEnglish('Lesson 3 of 51'), false)
})

test('a line comes back in the chosen language, by its note where it has one', () => {
  setLanguage('de', {
    Close: 'Schließen',
    'not far\u0004Close': 'Nah',
    '{n} problem': ['{n} Aufgabe', '{n} Aufgaben']
  })
  assert.equal(t('Close'), 'Schließen')
  assert.equal(t('Close', undefined, 'not far'), 'Nah')
  assert.equal(tn('{n} problem', '{n} problems', { n: 1 }), '1 Aufgabe')
  assert.equal(tn('{n} problem', '{n} problems', { n: 0 }), '0 Aufgaben')
  assert.equal(isEnglish('Schließen'), false)
})

test('a line the language lacks comes back in English and is marked as English', () => {
  setLanguage('de', {})
  assert.equal(t('Page {n}', { n: 2 }), 'Page 2')
  assert.equal(isEnglish('Page 2'), true)
  setLanguage('en', {})
  assert.equal(isEnglish('Page 2'), false)
})

test('a value that ends in a full stop is followed by no second one', () => {
  assert.equal(t('Back on {day}.', { day: '29. Dez.' }), 'Back on 29. Dez.')
  assert.equal(t('Back on {day}.', { day: '29 Dec' }), 'Back on 29 Dec.')
})

test('a gap with no value is left as written, for the screen to fill', () => {
  assert.equal(t('There is no page at {path}.'), 'There is no page at {path}.')
  assert.equal(t('{a} and {b}', { a: 'x' }), 'x and {b}')
})

test('a number takes the decimal mark of the language and no grouping mark', () => {
  assert.equal(numeral(1234.5), '1234.5')
  assert.equal(t('{x} seconds', { x: 2.5 }), '2.5 seconds')
  setLanguage('de', { '{x} seconds': '{x} Sekunden' })
  assert.equal(numeral(1234.5), '1234,5')
  assert.equal(numeral(2, 1), '2,0')
  assert.equal(t('{x} seconds', { x: 2.5 }), '2,5 Sekunden')
})

test("a unit's content is read in the chosen language once the unit is open in it", () => {
  assert.equal(contentIn('open-unit'), '')
  setLanguage('de', {}, ['open-unit'])
  assert.equal(contentIn('open-unit'), 'de/')
  assert.equal(contentIn('closed-unit'), '')
})

test('a typed decimal comma reads as a point where the language writes one, and lists keep theirs', async () => {
  const { pointed } = await import('./answer.logic.js')
  assert.equal(pointed('2,5'), '2,5')
  setLanguage('de', {})
  assert.equal(pointed('2,5'), '2.5')
  assert.equal(pointed('2, 3, 5'), '2, 3, 5')
  assert.equal(pointed('-0,75'), '-0.75')
})

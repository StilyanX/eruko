import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linesOf, mask, placeholders, slug, unmask } from '../scripts/lib/docs.mjs'

test('code, link addresses and web addresses stay out of a translator line and come back', () => {
  const text = 'Run `npm start`, read [`STATUS.md`](STATUS.md) or https://example.org/a/.'
  const { msgid, values } = mask(text)
  assert.equal(msgid, 'Run {code1}, read [{code2}]({link1}) or {url1}.')
  assert.equal(unmask(msgid, values, t => t), text)
  assert.equal(unmask(msgid, values, t => `../../${t}`).includes('](../../STATUS.md)'), true)
  assert.equal(placeholders(msgid), placeholders('{url1} {code2} {link1} {code1}'))
})

test('a document splits into paragraphs, list items, headings and table cells; code is kept whole', () => {
  const lines = linesOf('# T\n\nOne\ntwo.\n\n- a\n- b\n\n| X | Y |\n| --- | --- |\n| 1 | 2 |\n\n```bash\nx\n```')
  assert.deepEqual(
    lines.flatMap(l => l.texts),
    ['T', 'One two.', 'a', 'b', 'X', 'Y', '1', '2']
  )
  assert.equal(lines.at(-1)?.template, '```bash\nx\n```')
})

test('a heading slug is the one GitHub gives', () => {
  assert.equal(slug('Français'), 'français')
  assert.equal(slug('What Eruko refuses'), 'what-eruko-refuses')
  assert.equal(slug('Start the C++ runner'), 'start-the-c-runner')
})

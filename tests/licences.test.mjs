import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('the licences the app shows are the repository’s own', () => {
  const text = (/** @type {string} */ f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
  for (const f of ['LICENSE', 'NOTICE']) assert.equal(text(`src/shell/licences/${f}`), text(f))
})

// Every bank problem whose form the app checks takes its own stored answer, so review's typed
// answer can be right.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { FORMS, SELF_MARKED, matchAnswer } from '../src/units/algebra/core/check.logic.js'

const dir = new URL('../src/units/algebra/content/bank/', import.meta.url)

test('every checked bank problem takes its own stored answer', async () => {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js')))
    for (const p of /** @type {{ id: string, form: string, answer: string }[]} */ (
      (await import(new URL(f, dir).href)).default
    )) {
      assert.ok(p.form in FORMS, `${f} ${p.id}: unknown form "${p.form}"`)
      if (FORMS[p.form] && !SELF_MARKED.includes(p.form))
        assert.ok(matchAnswer(p.answer, p.answer, p.form), `${f} ${p.id}: ${p.answer}`)
    }
})

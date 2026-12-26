// Each case written here says what its lesson says, and its drawing gives the value it asks for.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { CASES } from '../content/cases.js'
import { agrees, arithmeticGap, caseOf } from './cases.logic.js'

const TOPICS = new URL('../content/topics/', import.meta.url)

test('every case is the words of exactly one idea, and its drawing agrees with it', async () => {
  /** @type {Set<unknown>} */
  const met = new Set()
  for (const f of readdirSync(TOPICS).filter(n => n.endsWith('.js'))) {
    const topic = (await import(new URL(f, TOPICS).href)).default
    for (const { concrete = '' } of topic.ideas ?? []) {
      const c = caseOf(concrete)
      if (c) met.add(c)
    }
  }
  assert.equal(met.size, CASES.length)
  for (const c of CASES) assert.ok(agrees(c), c.text)
})

test('an idea with no case of its own is asked by the rule', () => {
  assert.equal(arithmeticGap('Since $24=3\\times8$, 3 divides 24.')?.value, '8')
})

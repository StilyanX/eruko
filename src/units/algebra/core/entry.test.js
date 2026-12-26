// Algebra's entry: a page the course names.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InvariantError } from '../../../kernel/invariant.logic.js'
import { algebraPage } from './entry.logic.js'

test('a page the course file names that is neither a titled topic nor a page of its own is a broken course', () => {
  assert.equal(algebraPage('mixed-practice').repeats, true)
  assert.equal(algebraPage('end-level').file, 'algebra/end-level')
  assert.throws(() => algebraPage('no-such-page'), InvariantError)
})

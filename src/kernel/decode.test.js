// A unit's folder with no unit in it stops the app with its name, never a page half drawn.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { manifestOf } from './decode.logic.js'

test('a manifest without its unit, view and pages names its folder', () => {
  for (const mod of [undefined, {}, { UNIT: {}, view: () => null }]) assert.throws(() => manifestOf(mod, 'some-unit'), /units\/some-unit\/manifest\.js/)
})

// The list of units, read from their folders through the generated unit list, and the paths
// above every page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, existsSync } from 'node:fs'
import * as registry from '../src/shell/registry.js'
import { FOLDERS } from '../src/shell/units.gen.js'
import { checkRegistry } from '../scripts/lib/registry-check.mjs'

test('registry invariants hold', () => {
  assert.deepEqual(checkRegistry(registry), [])
})

test('every folder of units/ with a manifest is a unit, in the order the entries give', () => {
  const units = new URL('../src/units/', import.meta.url)
  const found = readdirSync(units).filter(u => existsSync(new URL(`${u}/manifest.js`, units)))
  assert.deepEqual([...FOLDERS].sort(), found.sort(), 'run node scripts/gen/units.mjs')
  const orders = registry.UNITS.map(u => u.order)
  assert.deepEqual(
    orders,
    [...orders].sort((a, b) => a - b)
  )
})

test('each manifest gives its entry, the unit contract and a loader for each page file', () => {
  for (const [folder, m] of Object.entries(registry.MANIFESTS)) {
    assert.equal(typeof m.UNIT.title, 'string', folder)
    assert.equal(m.view.slug, m.UNIT.slug, folder)
    for (const fn of ['place', 'finished', 'rows', 'dated'])
      assert.equal(typeof Reflect.get(m.view, fn), 'function', `${folder}: ${fn}`)
    for (const load of Object.values(m.PAGES)) assert.equal(typeof load, 'function', folder)
  }
})

test("a part of the record two units share is the same part in both, and the units' own parts differ", () => {
  const byKey = new Map()
  for (const p of registry.UNITS.flatMap(u => u.parts)) {
    const held = byKey.get(p.key)
    if (held) assert.deepEqual(held, p)
    byKey.set(p.key, p)
  }
  const own = registry.UNITS.map(u => u.parts[0]?.key)
  assert.equal(new Set(own).size, own.length)
  assert.equal(new Set(registry.PARTS.map(p => p.name)).size, registry.PARTS.length)
})

test('checkRegistry catches a page whose file no manifest loads', () => {
  const [first, ...rest] = registry.UNITS
  assert.ok(first)
  const ghost = { title: 'Ghost', slug: 'ghost', file: 'nowhere/ghost' }
  const problems = checkRegistry({
    ...registry,
    UNITS: [{ ...first, pages: [...first.pages, ghost] }, ...rest]
  })
  assert.ok(problems.some(p => p.includes('no manifest has a loader for nowhere/ghost')))
})

test('a page is found by its address, with its unit', () => {
  for (const unit of registry.UNITS)
    for (const p of unit.pages) {
      const page = registry.pageBySlug[`${unit.slug}/${p.slug}`]
      assert.equal(page?.title, p.title)
      assert.equal(page?.unit, unit)
    }
})

test('every page goes back to its course, by its name', () => {
  for (const u of registry.UNITS)
    for (const p of u.pages) {
      const back = registry.backOf(`${u.slug}/${p.slug}`)
      assert.equal(back?.to, `/${u.slug}`)
      assert.equal(back?.label, u.title)
    }
  assert.equal(registry.backOf('explore'), null)
})

test('a unit folder whose manifest gives no unit is refused by its name', async () => {
  const { manifestOf } = await import('../src/kernel/decode.logic.js')
  assert.throws(() => manifestOf({}, 'ghost'), /units\/ghost\/manifest\.js gives no UNIT/)
})

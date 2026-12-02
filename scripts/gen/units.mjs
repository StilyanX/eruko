// Hides: how the app finds its units. Every folder of src/units/ with a manifest.js is a unit;
// this writes their names, in the order their entries give (`order`), into
// src/shell/units.gen.js, which the registry reads. A unit is added or removed with its folder
// alone: run node scripts/gen/units.mjs (npm run gen runs it).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { generated } from '../lib/generated.mjs'

const UNITS = path.resolve(import.meta.dirname, '..', '..', 'src', 'units')
const OUT = path.resolve(UNITS, '..', 'shell', 'units.gen.js')

/** @type {{ folder: string, order: number }[]} */
const found = []
for (const folder of readdirSync(UNITS).sort()) {
  const manifest = path.join(UNITS, folder, 'manifest.js')
  if (!existsSync(manifest)) continue
  const { UNIT } = await import(pathToFileURL(manifest).href)
  found.push({ folder, order: UNIT.order })
}
found.sort((a, b) => a.order - b.order)
// The units this copy can set aside: those scripts/public-exclude.txt and public-hold.txt name.
const ROOT = path.resolve(UNITS, '..', '..')
const aside = ['public-exclude.txt', 'public-hold.txt']
  .map(f => path.join(ROOT, 'scripts', f))
  .filter(f => existsSync(f))
  .flatMap(f => [...readFileSync(f, 'utf8').matchAll(/^src\/units\/([a-z0-9-]+)\s*$/gm)].map(m => m[1]))
const body = `// FOLDERS: every unit's folder under units/, in the order Explore lists the units.
// ASIDE: the units Settings can set aside, to see the courses as everyone gets them.
// prettier-ignore
export const FOLDERS = ${JSON.stringify(found.map(u => u.folder))}
/** @type {string[]} */
// prettier-ignore
export const ASIDE = ${JSON.stringify(found.map(u => u.folder).filter(f => aside.includes(f)))}
`
writeFileSync(OUT, generated('scripts/gen/units.mjs', body))
console.log(`gen-units: ${found.length} units`)

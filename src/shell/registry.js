// Hides: the one list of the units and their pages that Explore, the unit pages, the page loader
// and the top bar read. The units are the folders the generated list names (units.gen.js, written
// by scripts/gen/units.mjs from src/units/), each reached only through its manifest: its entry
// (title, address, discipline, pages, record parts) and the plain functions of its records. So a
// unit is added or removed with its folder alone. A unit's slug is its address, and a page's
// address is the unit's slug, a slash and the page's slug. tests/registry.test.mjs checks it.
import { FOLDERS } from './units.gen.js'
import { courseShown } from './courses.js'
import { manifestOf } from '../kernel/decode.logic.js'

/** Every unit's manifest, by the unit's folder (the first part of its pages' `file`). */
export const MANIFESTS = Object.fromEntries(
  await Promise.all(
    FOLDERS.filter(courseShown).map(
      /** @returns {Promise<[string, import('../kernel/pages.logic.js').Manifest]>} */
      async folder => [folder, manifestOf(await import(`../units/${folder}/manifest.js`), folder)]
    )
  )
)

/** @type {import('../kernel/pages.logic.js').Unit[]} */
export const UNITS = FOLDERS.filter(courseShown).flatMap(folder => MANIFESTS[folder]?.UNIT ?? [])

/**
 * Every part of the record the units read, each once, in the units' order.
 * @type {import('../kernel/pages.logic.js').RecordPart[]}
 */
export const PARTS = [...new Map(UNITS.flatMap(u => u.parts).map(p => [p.key, p])).values()]

export const unitBySlug = Object.fromEntries(UNITS.map(u => [u.slug, u]))

/**
 * Every page by its full URL slug, with its unit.
 * @type {Record<string, import('../kernel/pages.logic.js').PageEntry>}
 */
export const pageBySlug = Object.fromEntries(
  UNITS.flatMap(unit =>
    unit.pages.map(p => [`${unit.slug}/${p.slug}`, { ...p, slug: `${unit.slug}/${p.slug}`, unit }])
  )
)

/**
 * Where a page that teaches leads back to, and the name of that place: its course. Null for the
 * app's own screens.
 * @param {string} slug
 * @returns {{ label: string, to: string } | null}
 */
export function backOf(slug) {
  const page = pageBySlug[slug]
  if (!page) return null
  return { label: page.unit.title, to: `/${page.unit.slug}` }
}

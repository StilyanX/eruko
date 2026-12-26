// Hides: where a study page finds its unit's dated list and the records it reads. The shell's page
// loader provides them (`provideDated`), so the study
// layer never reaches up into the shell. At the foot of a page done every session, the way on.
import { pageAt } from './page-index.dom.js'
import { reviewRows } from '../kernel/days.logic.js'
import { t } from '../kernel/text.logic.js'
import { h } from './view.dom.js'
import { wayOn } from './way-on.dom.js'

/** @typedef {(records: import('../kernel/pages.logic.js').UnitRecords, today: string) => import('../kernel/days.logic.js').DatedGroup[]} Dated */

/**
 * What the shell provides: each unit's dated list by the unit's slug, every unit's record as it
 * stands, and a way to redraw a screen on any change to them.
 * @typedef {{
 *   datedOf: (unitSlug: string) => Dated,
 *   nextFrom: (unitSlug: string, today: string) => Parameters<typeof wayOn>[0] | null,
 *   testOn: (unitSlug: string, path: string, today: string) => boolean,
 *   records: () => import('../kernel/pages.logic.js').UnitRecords,
 *   watch: (screen: import('./view.dom.js').Screen) => void
 * }} DatedSource
 */

/** @type {DatedSource | null} */
let source = null

/**
 * Provide the dated lists and the records (the shell's page loader, once).
 * @param {DatedSource} given
 */
export function provideDated(given) {
  source = given
}

function provided() {
  if (!source) throw new Error('No dated list is provided: the shell provides it (provideDated).')
  return source
}

/**
 * Redraw `screen` on any change to a unit's record.
 * @param {import('./view.dom.js').Screen} screen
 */
export const watchDated = screen => provided().watch(screen)

/**
 * The pages a unit does every session, for the page at `slug`.
 * @param {string} slug
 */
function pagesOf(slug) {
  const page = pageAt(slug)
  const u = page?.unit
  return {
    here: page && `/${page.slug}`,
    pages: u
      ? u.pages.filter(p => p.repeats).map(p => ({ title: p.title, to: `/${u.slug}/${p.slug}` }))
      : []
  }
}

/**
 * At the foot of a page done every session, once nothing on it waits today: the way on, as Home and
 * the unit's page name it, first in the unit, then in the unit the day goes on with, so a day's
 * work is one button after another. While work waits here there is none, and the step's own button
 * has no rival.
 * @param {string} slug the page's slug
 * @param {string} today
 */
export function wayOnFrom(slug, today) {
  const page = pageAt(slug)
  if (!page || !source) return null
  const { here, pages } = pagesOf(slug)
  const rows = reviewRows(source.datedOf(page.unit.slug)(source.records(), today), today, pages)
  if (rows.some(r => r.key === here && r.n > 0)) return null
  if (here && source.testOn(page.unit.slug, here, today)) return null
  const next = source.nextFrom(page.unit.slug, today)
  return h(
    'div',
    { key: 'way-on', class: 'lrn-section lrn-way-on' },
    next
      ? wayOn(next)
      : h('p', null, t('Nothing is due today. You can stop here.'))
  )
}

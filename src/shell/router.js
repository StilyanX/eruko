// Hides: the Navigation API. Every move inside the app (a link, Back and Forward, a reload) is
// one navigation: the router takes it, shows the page the address names, puts the page back where
// the reader left it, and moves focus to its title. Nothing else in the app reads `navigation`;
// units use plain links. Safari before 26.2 and Firefox before 147 have no Navigation API: there the
// same moves go through the History API and the links pressed.

import { BASE, linkTo } from '../parts/links.dom.js'

export { linkTo }

const HAS_API = 'navigation' in window

/**
 * A page's slug from its address: the path after the app's own, with no slash at either end.
 * @param {URL | Location} url
 */
export const slugOf = url =>
  decodeURIComponent(url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) : '').replace(
    /^\/+|\/+$/g,
    ''
  )

/**
 * What a page keeps in its own history entry (a search typed, the sections opened), so Back, a
 * reload or Forward returns to it as it was left.
 * @returns {Record<string, unknown>}
 */
export function entryState() {
  const state = HAS_API ? navigation.currentEntry?.getState() : history.state
  return typeof state === 'object' && state !== null
    ? Object.fromEntries(Object.entries(state))
    : {}
}

/**
 * Keep `patch` in this history entry, beside what is there.
 * @param {Record<string, unknown>} patch
 */
export function keepInEntry(patch) {
  const state = { ...entryState(), ...patch }
  if (HAS_API) navigation.updateCurrentEntry({ state })
  else history.replaceState(state, '')
}

/**
 * Go to an address inside the app, replacing this history entry when `replace`.
 * @param {string} to as the registry writes it
 * @param {{ replace?: boolean }} [how]
 */
export function go(to, how = {}) {
  if (HAS_API) void navigation.navigate(linkTo(to), { history: how.replace ? 'replace' : 'push' })
  else moveTo(new URL(linkTo(to), location.origin), how.replace ? 'replace' : 'push')
}

/** Note where the page now shown stands, in its history entry. */
function noteScroll() {
  try {
    keepInEntry({ scroll: scrollY })
    return true
  } catch {
    // An entry that cannot be written now (mid-navigation): the next scroll writes it.
    return false
  }
}

// How long the page keeps putting the reader back at the kept place while it draws.
const LAND_FOR_MS = 5000
// How long the reader's scrolling rests before the place is kept.
const SCROLL_REST_MS = 200

/**
 * Scroll to `y` once the page is long enough to hold it: tried each frame for at most five
 * seconds, or until the reader moves the page.
 * @param {number} y
 */
function landAt(y) {
  scrollTo(0, y)
  if (!y || Math.abs(scrollY - y) <= 1) return
  let put = scrollY
  /** @type {number} */
  let frame = 0
  const moves = ['wheel', 'touchstart', 'keydown', 'pointerdown']
  const stop = () => {
    cancelAnimationFrame(frame)
    clearTimeout(end)
    moves.forEach(m => removeEventListener(m, stop))
  }
  const again = () => {
    // A page found elsewhere than the last try left it was moved by the reader, and stays.
    if (Math.abs(scrollY - put) > 1) return stop()
    scrollTo(0, y)
    put = scrollY
    if (Math.abs(put - y) <= 1) return stop()
    frame = requestAnimationFrame(again)
  }
  frame = requestAnimationFrame(again)
  const end = setTimeout(stop, LAND_FOR_MS)
  moves.forEach(m => addEventListener(m, stop, { passive: true }))
}

/**
 * Focus the new page's title, so a screen reader starts there and Tab starts from the top.
 */
function focusTitle() {
  const h1 = document.querySelector('main h1')
  if (!(h1 instanceof HTMLElement) || h1.contains(document.activeElement)) return
  h1.tabIndex = -1
  h1.focus({ preventScroll: true })
}

/** @type {Set<() => void>} */
const newPage = new Set()

/**
 * Run `listener` each time another page is shown (not the same page with a new query).
 * @param {() => void} listener
 */
export const onNewPage = listener => void newPage.add(listener)

/** Draws a page: what startRouter was given. @type {(url: URL, same: boolean) => void | Promise<void>} */
let show = () => {}

/** How many times the reader went to a page. */
let moves = 0

/** What the way a page was reached decides. @typedef {'push' | 'replace' | 'traverse' | 'reload'} How */

/**
 * Show the page now at `url`, put it where the reader left it, and move focus to its title.
 * @param {URL} url
 * @param {{ how: How, same: boolean, again: boolean }} move `same` page as before; `again` the very address shown
 */
async function arrive(url, { how, same, again }) {
  // A replace is a page putting its own address right, not another move.
  const n = how === 'replace' ? moves : ++moves
  shown = pageOf(url)
  // A place still to be noted was the last page's, not this entry's.
  if (!same) clearTimeout(wait)
  // Back, Forward and a reload land where the reader left the page; a link lands at the top.
  const kept = how === 'traverse' || how === 'reload' ? entryState().scroll : undefined
  if (!same) newPage.forEach(l => l())
  await show(url, same)
  // Left for another page while this one's code came.
  if (n !== moves) return
  if (again) requestAnimationFrame(focusTitle)
  if (same) return
  landAt(typeof kept === 'number' ? kept : 0)
  // A replace only puts the address in its one form (the first page's), and moves no focus.
  if (!url.hash && how !== 'replace') requestAnimationFrame(focusTitle)
}

/**
 * Go to `url` without the Navigation API.
 * @param {URL} url
 * @param {'push' | 'replace'} how
 */
function moveTo(url, how) {
  const same = url.pathname === location.pathname
  const again = url.href === location.href
  if (!same) noteScroll()
  if (how === 'replace' || again) history.replaceState(null, '', url)
  else history.pushState(null, '', url)
  void arrive(url, { how, same, again })
}

/** An address without its place in the page. @param {URL | Location | HTMLAnchorElement} u */
const pageOf = u => u.pathname + u.search
/** The address of the page shown. */
let shown = ''
/** Keeps the reader's place once the scrolling rests. @type {ReturnType<typeof setTimeout> | undefined} */
let wait

/** Take the links pressed, Back and Forward, without the Navigation API. */
function takeLinks() {
  addEventListener('click', e => {
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null
    if (!(a instanceof HTMLAnchorElement) || e.defaultPrevented || e.button !== 0) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.download) return
    if (a.origin !== location.origin || !a.pathname.startsWith(BASE)) return
    // A link to a place in the page shown is the browser's.
    if (a.hash && pageOf(a) === pageOf(location)) return
    e.preventDefault()
    moveTo(new URL(a.href), 'push')
  })
  addEventListener('popstate', () => {
    const was = shown
    if (pageOf(location) === was) return
    const same = was.split('?')[0] === location.pathname
    void arrive(new URL(location.href), { how: 'traverse', same, again: false })
  })
}

/** @param {NavigateEvent} e */
function onNavigate(e) {
  if (!e.canIntercept || e.hashChange || e.downloadRequest !== null || e.formData) return
  // A reload asked to load every file again (a new language) is left to the browser.
  if (e.navigationType === 'reload' && e.info === 'full') return
  const url = new URL(e.destination.url)
  if (!url.pathname.startsWith(BASE)) return
  const how = e.navigationType
  const same = url.pathname === location.pathname
  if (!same) noteScroll()
  // A link to the address already shown (the browser makes it a replace) moves focus to the
  // title, as any other link does.
  const again = e.destination.url === location.href && how !== 'reload' && how !== 'traverse'
  e.intercept({
    focusReset: 'manual',
    scroll: 'manual',
    handler: () => arrive(url, { how, same, again })
  })
}

/**
 * Start the router. `draw(url, same)` draws the page `url` names; `same` is true when only its
 * query or its history state changed, for the page shown to read again in place.
 * @param {(url: URL, same: boolean) => void | Promise<void>} draw
 */
export function startRouter(draw) {
  show = draw
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  addEventListener(
    'scroll',
    () => {
      clearTimeout(wait)
      wait = setTimeout(noteScroll, SCROLL_REST_MS)
    },
    { passive: true }
  )
  if (HAS_API) navigation.addEventListener('navigate', onNavigate)
  else takeLinks()
  // The first page: where its entry was left, after a reload.
  const url = new URL(location.href)
  shown = pageOf(url)
  void Promise.resolve(show(url, false)).then(() => {
    const kept = entryState().scroll
    if (typeof kept === 'number') landAt(kept)
  })
}

/** Load the page again with every file, past the router: a new language reads every line again. */
export function fullReload() {
  if (HAS_API) void navigation.reload({ info: 'full' })
  else location.reload()
}

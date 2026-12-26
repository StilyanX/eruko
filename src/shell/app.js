// Hides: the frame around every page and which page an address names. Around every page: a link
// past the bar to the page itself (WCAG 2.4.1), the bar, the note about the record, then the page.
// The bar stays while a page loads and when it fails, so the way back is always there. Every
// page's own content is one <main id="main">.
import { UNITS, pageBySlug, unitBySlug } from './registry.js'
import { isChunkError } from './load-failure.js'
import { keepCourse } from './keep-offline.js'
import { ShellTopBar } from './top-bar.element.js'
import './store-note.element.js'
import './loading.element.js'
import './settings.element.js'
import './home.element.js'
import './cards.element.js'
import './course.element.js'
import './answers.element.js'
import './about.element.js'
import './licences.element.js'
import './accessibility.element.js'
import './sources.element.js'
import { failure } from './failure.element.js'
import { openUnitSheets, pageElement, warmPage } from './page.js'
import { go, linkTo, slugOf, startRouter } from './router.js'
import { wearsHat } from './hat.logic.js'
import { t } from '../kernel/text.logic.js'

const root = document.getElementById('root')
if (!root) throw new Error('The page has no #root.')

const skip = document.createElement('a')
skip.href = '#main'
skip.className = 'skip-link'
skip.textContent = t('Skip to the content')
skip.addEventListener('click', e => {
  e.preventDefault()
  document.getElementById('main')?.focus()
})
const bar = new ShellTopBar()
const note = document.createElement('shell-store-note')
const view = document.createElement('div')
view.style.display = 'contents'
root.replaceChildren(skip, bar, note, view)
if (wearsHat(new Date())) document.querySelector('link[rel=icon]')?.setAttribute('href', 'shell/favicon-hat.svg')

// A page that fails to draw is replaced by the failure screen; the menu stands.
view.addEventListener('screen-error', e => {
  const error = e instanceof CustomEvent ? e.detail : null
  console.error(error)
  view.replaceChildren(failure(isChunkError(error) ? 'chunk' : 'content'))
})

/** The app's own screens, by their address. @type {Readonly<Record<string, string>>} */
const SCREENS = {
  '': 'shell-home',
  explore: 'shell-cards',
  settings: 'shell-settings',
  answers: 'shell-answers',
  about: 'shell-about',
  licences: 'shell-licences',
  accessibility: 'shell-accessibility',
  sources: 'shell-sources'
}

/**
 * The page an address names, as an element.
 * @param {string} slug
 * @returns {Promise<HTMLElement>}
 */
async function pageAt(slug) {
  // Off a unit's study page no unit's own styles apply.
  if (slug.split('/').length !== 4) void openUnitSheets([])
  const own = SCREENS[slug]
  if (own) return document.createElement(own)
  const unit = unitBySlug[slug] ?? pageBySlug[slug]?.unit
  if (unit) keepCourse(unit)
  if (unitBySlug[slug]) return Object.assign(document.createElement('shell-course'), { slug })
  if (pageBySlug[slug]) return pageElement(slug)
  // A kept address of a Start page a course no longer has, or of its Review page, opens the course.
  const course = slug.replace(/\/(start|review)$/, '')
  if (unitBySlug[course]) return pageAt(course)
  return failure('not-found')
}

/** The course whose sign stands on both pages, when one is the list of courses. @param {string} from @param {string} to */
const courseBetween = (from, to) => (from === 'explore' && unitBySlug[to] ? to : to === 'explore' && unitBySlug[from] ? from : '')

/** The sign of a course on the page shown, if it is on the screen. @param {string} course */
function signOn(course) {
  const sign = view.querySelector(`.card[href="${linkTo(`/${course}`)}"] > .card-sign, .course .sign-big`)
  const at = sign?.getBoundingClientRect()
  return sign instanceof SVGElement && at && at.bottom > 0 && at.top < innerHeight ? sign : null
}

/**
 * Put `page` in place, the sign of `course` travelling from the page before to its place on it. Any
 * press or scroll ends the travel; where the sign is not on the screen there is none.
 * @param {HTMLElement} page
 * @param {string} course
 */
async function carry(page, course) {
  const sign = signOn(course)
  if (!sign || !('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return view.replaceChildren(page)
  sign.style.viewTransitionName = 'sign'
  const to = at
  const travel = document.startViewTransition(() => {
    if (at !== to) return
    view.replaceChildren(page)
    const there = signOn(course)
    if (there) there.style.viewTransitionName = 'sign'
    else stop()
  })
  const stop = () => travel.skipTransition()
  const ends = ['pointerdown', 'keydown', 'wheel']
  ends.forEach(e => addEventListener(e, stop, { passive: true }))
  // Skipped, as when the next page is asked for at once, the page is in place all the same.
  travel.ready.catch(() => {})
  void travel.finished.finally(() => {
    ends.forEach(e => removeEventListener(e, stop))
    signOn(course)?.style.removeProperty('view-transition-name')
  })
  await travel.updateCallbackDone
}

/** The address of the page shown. */
let at = ''

/**
 * Show the page `url` names, or let the page shown read its address again when only its query
 * or its state changed.
 * @param {URL} url
 * @param {boolean} same
 */
async function show(url, same) {
  const slug = slugOf(url)
  // A subject once had an address of its own; its courses stand among all of them.
  if (/^explore\/[^/]+$/.test(slug) && UNITS.some(u => u.slug.startsWith(`${slug}/`)))
    return go('/explore', { replace: true })
  bar.update()
  const shown = view.firstElementChild
  if (same && shown && 'reread' in shown && typeof shown.reread === 'function')
    return shown.reread()
  const course = courseBetween(at, slug)
  at = slug
  try {
    const coming = pageAt(slug)
    // The old page leaves at once; the Loading screen holds the place while the new one's code comes.
    if (!course) view.replaceChildren(document.createElement('shell-loading'))
    const page = await coming
    // Left meanwhile, as by Back: a page is drawn at its own address only.
    if (at !== slug) return
    if (course) await carry(page, course)
    else view.replaceChildren(page)
  } catch (error) {
    console.error(error)
    if (at === slug) view.replaceChildren(failure(isChunkError(error) ? 'chunk' : 'content'))
  }
}

// A link pointed at, focused or touched starts loading its page's code and data, so the page is
// usually there by the time the click lands.
/** @param {Event} e */
const onLink = e => {
  const a = e.target instanceof Element ? e.target.closest('a[href]') : null
  if (a instanceof HTMLAnchorElement && a.origin === location.origin)
    warmPage(slugOf(new URL(a.href)))
}
for (const type of ['pointerover', 'focusin', 'touchstart'])
  document.addEventListener(type, onLink, { passive: true })
warmPage(slugOf(location))

startRouter(show)

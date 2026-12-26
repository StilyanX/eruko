// Hides: the app's menu and the way back. On a screen of the app: Home, Courses, Listen and
// Settings, always these four in one order. On a page that teaches: at the left the way back, named by
// where it leads, then where on the page the reader stands, and at the right Listen. While a page is read aloud its controls stand in their
// place: Again, Speed, Pause or Go on, and Stop.
import { backOf, pageBySlug } from './registry.js'
import { VERSION } from '../kernel/version.logic.js'
import { letter, standing } from '../parts/letter.dom.js'
import { setTitle } from './title.js'
import { Screen, h } from '../parts/view.dom.js'
import { chevron, icon, tick } from '../parts/icons.dom.js'
import { linkTo, slugOf } from './router.js'
import { t } from '../kernel/text.logic.js'
import { SPEEDS, pause, readPage, reading, resume, setSpeed, speed, stop } from './read-aloud.js'

/** @type {ResizeObserver | undefined} */
let watch
/**
 * What scrolls into view stops below the bar at the height it has now, where the bar stays in view.
 * @param {Element} bar
 */
const clearOfBar = bar => {
  watch ??= new ResizeObserver(([entry]) => {
    const height = entry?.target.getBoundingClientRect().height
    // in the next frame, outside the watcher's own report
    requestAnimationFrame(() => {
      document.documentElement.style.scrollPaddingTop = `calc(${height}px + var(--space-4))`
    })
  })
  watch.observe(bar, { box: 'border-box' })
}

/**
 * @param {import('../parts/icons.dom.js').IconName} name
 * @param {string} text
 * @param {Record<string, unknown>} props
 */
const button = (name, text, props) => h('button', { type: 'button', ...props }, icon(name), h('span', null, text))

/** The reading speeds, the fastest on top. */
const speeds = () =>
  h(
    'div',
    { id: 'bar-speed', class: 'pick bar-speed', popover: 'auto' },
    SPEEDS.slice()
      .reverse()
      .map(([id, label]) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(speed.get() === id),
            onclick: () => {
              setSpeed(id)
              document.getElementById('bar-speed')?.hidePopover()
            }
          },
          tick(),
          label
        )
      )
  )

export class ShellTopBar extends Screen {
  setup() {
    this.watch(reading)
    this.watch(speed)
    this.watch(standing)
  }

  view() {
    const slug = slugOf(location)
    const back = backOf(slug)
    const page = pageBySlug[slug]
    const { at, words, lang, doubt, count } = standing.get()
    const told = at === location.pathname && words
    const place = told ? words + count : page?.title
    // The window is named by the place too, but where the place only adds to the page's own name.
    if (told && page && words !== page.unit.title && !words.startsWith(page.title)) setTitle(words, page.unit.title)
    const { state, loaded, failed } = reading.get()
    const listen = button('listen', t('Listen'), { key: 'listen', onclick: () => void readPage() })
    /** @type {(at: string, name: import('../parts/icons.dom.js').IconName, text: string, here: boolean) => import('../parts/view.dom.js').Node} */
    const item = (at, name, text, here) =>
      h(
        'a',
        {
          key: at,
          href: linkTo(at),
          'aria-current': here ? (slug === at.slice(1) ? 'page' : 'true') : null
        },
        icon(name),
        h('span', null, text)
      )
    const set = ['settings', 'answers', 'about', 'accessibility', 'licences', 'sources'].includes(slug)
    return h(
      'header',
      { class: back ? 'bar bar-teach' : 'bar bar-menu', ref: clearOfBar },
      back && h('a', { class: 'bar-back', href: linkTo(back.to) }, chevron(), h('span', null, back.label)),
      back && h('p', { class: 'bar-place' }, told ? [h('span', { lang: lang || null }, words), count] : place),
      h(
        'nav',
        { class: 'bar-tools', 'aria-label': state === 'idle' ? t('Menu') : t('Listen') },
        state !== 'idle'
          ? this.#controls(state)
          : back
            ? listen
            : [
                item('/', 'home', t('Home'), slug === ''),
                item('/explore', 'courses', t('Courses'), slug.startsWith('explore')),
                listen,
                item('/settings', 'settings', t('Settings'), set)
              ]
      ),
      h(
        'p',
        { class: 'bar-says', role: 'status' },
        state === 'loading'
          ? loaded === null
            ? t('Getting the voice ready')
            : t('Getting the voice ready: {n}%', { n: String(Math.round(loaded * 100)) })
          : failed
            ? t('The page could not be read aloud.')
            : ''
      ),
      speeds(),
      // Kept: the makers read it
      page && letter(`${page.unit.title}, ${place === page.title ? place : `${page.title}, ${place}`}: /${slug}. Eruko ${VERSION}.`, told ? doubt : null)
    )
  }

  /** @param {import('./read-aloud.js').ReadState} state */
  #controls(state) {
    return [
      button('again', t('Again', undefined, 'read the page aloud from its start'), {
        key: 'again',
        onclick: () => void readPage()
      }),
      button('speed', t('Speed', undefined, 'how fast the voice reads'), {
        key: 'speed',
        popovertarget: 'bar-speed'
      }),
      state === 'paused'
        ? button('play', t('Go on', undefined, 'go on reading aloud'), {
            key: 'listen',
            onclick: resume
          })
        : button('pause', t('Pause', undefined, 'stop reading aloud for now'), {
            key: 'listen',
            'aria-disabled': state === 'loading' ? 'true' : null,
            onclick: pause
          }),
      button('stop', t('Stop', undefined, 'end reading aloud'), { key: 'stop', onclick: stop })
    ]
  }
}
customElements.define('shell-top-bar', ShellTopBar)

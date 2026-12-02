// Hides: the bar on top of every page: the path from the Eruko wordmark down to this page's
// parent, each step a link, then Read aloud and Settings. The page's own name is its title, right below. On the
// home page the wordmark is the page itself and links nowhere.
import { pathTo } from './registry.js'
import { Screen, h } from '../parts/view.dom.js'
import { chevronRight } from '../parts/icons.dom.js'
import { linkTo, slugOf } from './router.js'
import { t } from '../kernel/text.logic.js'
import { pause, readPage, reading, resume, stop } from './read-aloud.js'

/** @type {ResizeObserver | undefined} */
let watch
/**
 * What scrolls into view stops below the bar at the height it has now: on a narrow phone it takes
 * two lines, more than --topbar-h, and would cover a question's first line.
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

export class ShellTopBar extends Screen {
  view() {
    const path = pathTo(slugOf(location))
    return h(
      'header',
      { class: 'lv-topbar', ref: clearOfBar },
      h(
        'nav',
        { class: 'lv-crumb', 'aria-label': t('Path') },
        h(
          'ol',
          null,
          path.length === 0
            ? // Kept: a name
              h('li', null, h('span', { class: 'lv-mark', 'aria-current': 'page' }, 'Eruko'))
            : path.map(([label, to], i) =>
                h(
                  'li',
                  { key: to },
                  i > 0 && chevronRight(),
                  h('a', { href: linkTo(to), class: i ? undefined : 'lv-mark' }, label)
                )
              )
        )
      ),
      // Read aloud and Settings stay together, so where the bar wraps they move as one.
      h(
        'div',
        { class: 'lv-actions' },
        this.#readAloud(),
        h(
          'button',
          { type: 'button', class: 'lv-topbar-button', popovertarget: 'settings' },
          t('Settings')
        )
      )
    )
  }

  setup() {
    this.watch(reading)
  }

  /** Read aloud, then Pause or Resume and Stop while it reads; a voice loading says how far. */
  #readAloud() {
    const { state, loaded, failed } = reading.get()
    /**
     * @param {string} text
     * @param {() => void} onclick
     */
    const button = (text, onclick) =>
      h('button', { type: 'button', class: 'lv-topbar-button', onclick }, text)
    const status =
      state === 'loading'
        ? loaded === null
          ? t('Getting the voice ready')
          : t('Getting the voice ready: {n}%', { n: String(Math.round(loaded * 100)) })
        : failed
          ? t('The page could not be read aloud.')
          : ''
    return [
      h('span', { class: 'lv-read-status', role: 'status' }, status),
      state === 'idle'
        ? button(t('Read aloud'), () => void readPage())
        : [
            state === 'paused'
              ? button(t('Resume', undefined, 'go on reading aloud'), resume)
              : button(t('Pause', undefined, 'stop reading aloud for now'), pause),
            button(t('Stop', undefined, 'end reading aloud'), stop)
          ]
    ]
  }
}
customElements.define('shell-top-bar', ShellTopBar)

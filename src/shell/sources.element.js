// Hides: the sources, course by course, as each course's entry lists them.
import { UNITS } from './registry.js'
import { part } from './about.element.js'
import { chevron } from '../parts/icons.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { languageNow, t } from '../kernel/text.logic.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'

export class ShellSources extends Screen {
  view() {
    setTitle(t('Sources'))
    const lang = languageNow() === 'en' ? undefined : 'en'
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st about' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/about') }, chevron(), t('About Eruko')),
        h('h1', null, t('Sources')),
        h('p', null, t('A work with no licence beside it belongs to its authors and publishers.'))
      ),
      h(
        'div',
        // The list scrolls in its card: the arrow keys scroll it once it has focus.
        { class: 'st-stage', tabindex: '0', role: 'region', 'aria-label': t('Sources') },
        h(
          'div',
          { class: 'st-table' },
          UNITS.map(u =>
            part(
              u.title,
              ...u.sources.map(({ title, author, licence }) =>
                h('p', { key: title, lang }, [title, author, licence].filter(Boolean).join(', '))
              )
            )
          )
        )
      )
    )
  }
}
customElements.define('shell-sources', ShellSources)

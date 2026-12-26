// Hides: the accessibility statement: what Eruko is built to, what works, where it falls short.
import { chevron } from '../parts/icons.dom.js'
import { letter } from '../parts/letter.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { VERSION } from '../kernel/version.logic.js'
import { t } from '../kernel/text.logic.js'
import { part } from './about.element.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'

export class ShellAccessibility extends Screen {
  view() {
    setTitle(t('Accessibility'))
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st about' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/about') }, chevron(), t('About Eruko')),
        h('h1', null, t('Accessibility'))
      ),
      h(
        'div',
        { class: 'st-stage' },
        h(
          'div',
          { class: 'st-table' },
          part(t('Built to meet'), t('WCAG 2.2, level AA.')),
          part(
            t('What works'),
            t('Every page with the keyboard alone.'),
            t('Text enlarged to 400%, with nothing cut off.'),
            t('Listen reads a page aloud, with no connection too.'),
            t('Nothing moves when your device asks for less motion.')
          ),
          part(
            t('Where it falls short'),
            t('No one who uses a screen reader has tested it yet.'),
            t('The checks are automatic, and they find only part of what can stand in your way.')
          )
        )
      ),
      h(
        'ul',
        { class: 'st-more rows' },
        h('li', null, h('button', { type: 'button', popovertarget: 'letter' }, h('span', null, t('Report a problem')), chevron()))
      ),
      letter(`Eruko, the page Accessibility. Eruko ${VERSION}.`) // Kept: the makers read it
    )
  }
}
customElements.define('shell-accessibility', ShellAccessibility)

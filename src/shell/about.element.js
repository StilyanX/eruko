// Hides: About Eruko: who decides what, who has checked it, who may copy it, and the one report.
import { MANIFESTS } from './registry.js'
import { chevron } from '../parts/icons.dom.js'
import { letter } from '../parts/letter.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { VERSION } from '../kernel/version.logic.js'
import { t } from '../kernel/text.logic.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'

/** One section: its name, then its lines. @param {string} title @param {import('../parts/view.dom.js').Child[]} lines */
export const part = (title, ...lines) =>
  h(
    'section',
    { key: title },
    h('h2', null, title),
    h(
      'div',
      null,
      lines.map(line => (typeof line === 'string' ? h('p', null, line) : line))
    )
  )

/** The courses that may not be passed on yet: those only this copy has. */
const HELD = Object.values(MANIFESTS)
  .filter(m => m.UNIT.english)
  .map(m => m.UNIT.title)
  .join(', ')

/** Who may copy Eruko, and what the whole of it rests on. */
const copying = () =>
  part(
    t('Who may copy it'),
    t('Anyone may copy and change Eruko and pass it on.'),
    h(
      'dl',
      null,
      [
        [t('Code'), 'MIT'],
        [t('Lessons'), t("CC BY-SA 4.0. Material taken from a source keeps that source's licence.")],
        [t('Icons'), 'Phosphor, MIT'], // Kept: a name
        ...(HELD ? [[t('Not yet'), HELD]] : [])
      ].map(([name, says]) => [h('dt', null, name), h('dd', null, says)])
    ),
    h(
      'ul',
      { class: 'rows' },
      h('li', null, h('a', { href: linkTo('/sources') }, h('span', null, t('Sources')), chevron())),
      h('li', null, h('a', { href: linkTo('/licences') }, h('span', null, t('Read the licences')), chevron()))
    )
  )

export class ShellAbout extends Screen {
  view() {
    setTitle(t('About Eruko'))
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st about' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/settings') }, chevron(), t('Settings')),
        h('h1', null, t('About Eruko'))
      ),
      h(
        'div',
        { class: 'st-stage' },
        h(
          'div',
          { class: 'st-table' },
          part(
            t('The makers choose'),
            t('What is taught.'),
            t('Which answers count as right.'),
            t('When questions come back.'),
            t('Changes to the app, which your browser downloads.')
          ),
          part(t('You choose'), t('The course.'), t('To leave: save a copy and go.')),
          part(
            t('Who checks the makers'),
            t('No one outside Eruko has checked a course yet.'),
            t('The translations: no fluent reader has checked one yet.')
          ),
          copying()
        )
      ),
      h(
        'ul',
        { class: 'st-more rows' },
        h('li', null, h('a', { href: linkTo('/accessibility') }, h('span', null, t('Accessibility')), chevron())),
        h('li', null, h('a', { href: linkTo('/answers') }, h('span', null, t('Save a copy')), chevron())),
        h('li', null, h('button', { type: 'button', popovertarget: 'letter' }, h('span', null, t('Report a problem')), chevron()))
      ),
      letter(`Eruko, the page About Eruko. Eruko ${VERSION}.`) // Kept: the makers read it
    )
  }
}
customElements.define('shell-about', ShellAbout)

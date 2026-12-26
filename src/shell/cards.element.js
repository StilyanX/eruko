// Hides: Courses: every course as its sign, its name and a line of what it holds; one press goes
// in. Before any course is begun it marks where to start if unsure.
import { UNITS } from './registry.js'
import { begun } from './unit-view.js'
import { clock, today } from '../parts/clock.dom.js'
import { icon, tick } from '../parts/icons.dom.js'
import { smallSign } from '../parts/sign.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { languageNow, t } from '../kernel/text.logic.js'
import { recordsNow, watchRecords } from './records.js'
import { language, setLanguage } from './language.js'
import { LANGUAGES, TRANSLATED } from './languages.logic.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'
import { viewOf } from './views.js'

/** The languages Eruko can be read in, each named in itself, the one it is written in first. */
export const languages = () =>
  LANGUAGES.filter(([tag]) => TRANSLATED.includes(tag)).sort(([a], [b]) => Number(b === 'en') - Number(a === 'en'))

/** On Home before any course is begun, last: answers from elsewhere, and the language. */
export const chips = () =>
  h(
    'div',
    { class: 'chips' },
    h('a', { class: 'btn', href: linkTo('/answers') }, t('Bring back a copy')),
    languages().length > 1 &&
      h(
        'div',
        null,
        h(
          'button',
          { type: 'button', class: 'btn', popovertarget: 'tongue' },
          icon('language'),
          languages().find(([tag]) => tag === language.get())?.[1]
        ),
        h(
          'div',
          { id: 'tongue', class: 'pick', popover: 'auto' },
          languages().map(([tag, name]) =>
            h(
              'button',
              {
                type: 'button',
                lang: tag,
                'aria-pressed': String(tag === language.get()),
                onclick: () => setLanguage(tag)
              },
              tick(),
              name
            )
          ),
          languageNow() !== 'en' && h('p', null, t('No fluent reader has checked this translation yet.'))
        )
      )
  )

export class ShellCards extends Screen {
  setup() {
    watchRecords(this)
    this.watch(clock)
  }

  view() {
    setTitle(t('Courses'))
    const records = recordsNow()
    const isNew = !UNITS.some(u => begun(viewOf(u.slug).rows(records, today()), viewOf(u.slug).dated(records, today()), u))
    const foreign = languageNow() !== 'en'
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'courses' },
      h(
        'div',
        { class: 'courses-lead' },
        h('h1', null, t('What do you want to learn?'))
      ),
      h(
        'ul',
        { class: 'cards' },
        UNITS.map((u, i) =>
          h(
            'li',
            { key: u.slug },
            h(
              'a',
              { class: 'card', href: linkTo(`/${u.slug}`) },
              smallSign(u.sign, 'card-sign'),
              h('b', null, u.title),
              ' ',
              h('small', null, u.line),
              foreign && u.english && h('small', null, t('In English')),
              isNew && i === 0 && h('small', { class: 'card-first' }, t('Start here if unsure'))
            )
          )
        )
      )
    )
  }
}
customElements.define('shell-cards', ShellCards)

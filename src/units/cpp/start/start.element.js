// Hides: what the C++ course needs before the first session, where its Setup is done, and the Start
// screen's steps that follow it on this page (begin.element.js).
import '../../../parts/study-page.element.js'
import { Screen, fill, h } from '../../../parts/view.dom.js'
import { t } from '../../../kernel/text.logic.js'
import { cppStore, cppView } from '../core/screens.dom.js'
import { beginStep } from './begin.element.js'
import './set-up.element.js'

const needs = [
  h(
    'p',
    null,
    t('You need an AtCoder account and the compiler GCC on this computer. Do these once, in order:')
  ),
  h(
    'ol',
    null,
    h(
      'li',
      null,
      fill(t('Make an account on AtCoder, {site}.'), {
        site: h(
          'a',
          { href: 'https://atcoder.jp/register', target: '_blank', rel: 'noreferrer' },
          'atcoder.jp'
        )
      })
    ),
    h(
      'li',
      null,
      t(
        'Install GCC 14 or later. Eruko compiles every program you write with it, as C++23, the language AtCoder rates you in.'
      )
    ),
    h(
      'li',
      null,
      fill(
        t(
          "Open a terminal in Eruko's folder and start the runner with {command}. Leave it running while you study. If you open Eruko at an address other than {address} or {other}, add {flag} and that address to the command."
        ),
        {
          command: h('code', null, 'npm run cpp-runner'),
          address: 'http://127.0.0.1:9999',
          other: 'http://localhost:9999',
          flag: h('code', null, '-- --origin')
        }
      )
    ),
    h(
      'li',
      null,
      t(
        'Under Set-up below, type your AtCoder user name, the series prefix and your time zone, then press Store. Eruko checks the runner with a fixed program.'
      )
    )
  ),
  h('p', null, t("To hear the page read aloud, turn on your device's own screen reader."))
]

export class CppStart extends Screen {
  slug = ''

  setup() {
    this.watch(cppStore())
  }

  view() {
    const { course, record } = cppView()
    /** @type {import('../../../parts/study-page.element.js').StudyPageConfig} */
    const config = {
      named: true,
      sections: [
        { id: 'cpp-needs', title: t('What you need'), content: needs },
        { id: 'cpp-setup', title: t('Set-up'), content: h('cpp-set-up', null) },
        ...(beginStep(course, record)
          ? [{ id: 'cpp-begin', title: t('Begin'), content: h('cpp-begin', null) }]
          : [])
      ]
    }
    return h('ae-study-page', { '.slug': this.slug, '.config': config })
  }
}
customElements.define('cpp-start', CppStart)

export const TAG = 'cpp-start'

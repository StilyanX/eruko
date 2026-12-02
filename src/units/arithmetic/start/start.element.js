// Hides: what Arithmetic needs before the first session, at the learner's desk.
import '../../../parts/study-page.element.js'
import { t } from '../../../kernel/text.logic.js'
import { Screen, h } from '../../../parts/view.dom.js'

const needs = [
  h('p', null, t('Have these at your desk before your first session.')),
  h(
    'ul',
    null,
    h('li', null, t('Plain white A4 paper, 80 g/m², in loose sheets. Write on one side.')),
    h(
      'li',
      null,
      t(
        'One pen with permanent black ink. Do not use a gel pen or an erasable pen. Cross a mistake through. Never erase it.'
      )
    ),
    h(
      'li',
      null,
      t(
        'One scientific calculator with no graphing and no computer algebra. Each problem says whether you may use it.'
      )
    )
  )
]

/** @type {import('../../../parts/study-page.element.js').StudyPageConfig} */
const config = {
  named: true,
  sections: [{ id: 'ma-needs', title: t('What you need'), content: needs }]
}

export class ArithmeticStart extends Screen {
  slug = ''

  view() {
    return h('ae-study-page', { '.slug': this.slug, '.config': config })
  }
}
customElements.define('arithmetic-start', ArithmeticStart)

export const TAG = 'arithmetic-start'

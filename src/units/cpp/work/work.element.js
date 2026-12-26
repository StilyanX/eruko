// Hides: the Work list page: one section, the work list, which shows the Contest and Reading
// screens among its items, as Go's game shows inside its own.
import '../../../parts/study-page.element.js'
import { placeSaid, standing } from '../../../parts/letter.dom.js'
import { UNIT } from '../core/entry.logic.js'
import { Screen, h } from '../../../parts/view.dom.js'
import './work-list.element.js'

export class CppWork extends Screen {
  slug = ''

  setup() {
    this.watch(standing)
  }

  view() {
    // the page is named as the bar names the item in hand
    const title = placeSaid() || UNIT.title
    /** @type {import('../../../parts/study-page.element.js').StudyPageConfig} */
    const config = { title, sections: [{ id: 'cpp-work', title, content: h('cpp-work-list', null) }] }
    return h('ae-study-page', { '.slug': this.slug, '.config': config })
  }
}
customElements.define('cpp-work', CppWork)

export const TAG = 'cpp-work'

// Hides: which of its two pages the work list's address opens: the work list, begun at a part or a
// kind opened from its row (?part=<n>, ?begun=<id>), or a part done read again or a kind's own page
// (?kind=<id>).
import { KINDS, PARTS, bankOf, rulesOf, workAddress } from '../core/decode.logic.js'
import { UNIT } from '../core/entry.logic.js'
import { titled } from '../core/next.logic.js'
import { goView } from '../core/screens.dom.js'
import { placeSaid, standAt, standing } from '../../../parts/letter.dom.js'
import '../../../parts/study-page.element.js'
import { Screen, h } from '../../../parts/view.dom.js'
import { contentIn, t } from '../../../kernel/text.logic.js'
import './again.element.js'
import './line-pages.element.js'
import './work-list.element.js'

// The bank and the rules items in the chosen language once the unit is open in it.
/** @type {typeof import('../content/problems.gen.js')} */
const { PROBLEMS } = await import(`../content/${contentIn('go')}problems.gen.js`)
/** @type {typeof import('../content/rules-items.gen.js')} */
const { RULES_ITEMS } = await import(`../content/${contentIn('go')}rules-items.gen.js`)
const BANK = bankOf(PROBLEMS)
const ITEMS = rulesOf(RULES_ITEMS)

export class GoWork extends Screen {
  slug = ''
  /** The part read again, or 0; null until the page is first drawn. @type {number | null} */
  #again = null

  setup() {
    this.watch(standing)
  }

  view() {
    const address = workAddress(new URLSearchParams(location.search))
    const { record, course } = goView()
    // A part is read again once each of its items is answered; the page keeps what it opened as.
    this.#again ??=
      address.t === 'part' && course.parts.find(p => p.n === address.n)?.items.some(id => !record.recall[id])
        ? 0
        : address.t === 'part'
          ? address.n
          : 0
    const part = this.#again
    const kind = address.t === 'kind' ? address.id : 0
    // the part or kind by name, where the course names it; a kind from the learner's games has no fixed name
    const name = part ? PARTS.find(p => p.n === part)?.name : KINDS.find(k => k.id === kind)?.name
    // the work list is named as the bar names the item in hand
    const now = placeSaid() || UNIT.title
    /** @type {import('../../../parts/study-page.element.js').StudyPageConfig} */
    const config =
      part || kind
        ? {
            title: kind
              ? name
                ? titled(name)
                : t('Kind')
              : name
                ? t('Read again: {name}', { name: titled(name) })
                : t('Read again'),
            sections: [
              {
                id: 'go-again',
                title: kind ? t('Problems') : t('Read again'),
                content: h('go-again', {
                  key: `${part} ${kind}`,
                  '.problems': BANK,
                  '.items': ITEMS,
                  '.rulesPart': part,
                  '.kind': kind
                })
              }
            ]
          }
        : {
            title: now,
            sections: [
              {
                id: 'go-work',
                title: now,
                content: h('go-work-list', { '.problems': BANK, '.items': ITEMS, '.from': address })
              }
            ]
          }
    if (part || kind) standAt(config.title ?? '')
    return h('ae-study-page', { '.slug': this.slug, '.config': config })
  }
}
customElements.define('go-work', GoWork)

export const TAG = 'go-work'

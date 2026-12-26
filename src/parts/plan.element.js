// Hides: the one question the end of a learner's first day asks: when they will study next. It is asked
// once in all of Eruko, answered or skipped; Settings changes or deletes the answer. Eruko only keeps
// it: it never reminds, counts or judges.
import { KEYS } from '../kernel/storage.logic.js'
import { persistedStore } from '../record/store.js'
import { t } from '../kernel/text.logic.js'
import { Screen, h } from './view.dom.js'

const plans = persistedStore(KEYS.plans)

/**
 * A course's plan, written in one line; a skipped or deleted one is kept empty, so it is not asked again.
 * @param {string} slug
 * @param {string} text
 */
export const keepPlan = (slug, text) => plans.set(all => ({ ...all, [slug]: text.trim() }))

/**
 * The line a plan is written in.
 * @param {string} text
 * @param {(e: Event) => void} [onchange]
 */
export const planField = (text, onchange) =>
  h('input', { class: 'field', name: 'plan', type: 'text', autocomplete: 'off', '.value': text, placeholder: t('When I finish breakfast, I study.'), onchange })

export class AePlan extends Screen {
  /** The course the day ended in. */
  slug = ''

  /** What was written here: the line stays in its place until the page is left. @type {string | null} */
  kept = null

  setup() {
    this.watch(plans)
  }

  /** @param {string} text */
  #keep(text) {
    this.kept = text
    keepPlan(this.slug, text)
  }

  /** Left unanswered, it is not asked again. */
  disconnectedCallback() {
    super.disconnectedCallback()
    if (!Object.keys(plans.get()).length) keepPlan(this.slug, '')
  }

  view() {
    if (this.kept === null && Object.keys(plans.get()).length) return null
    return h(
      'form',
      {
        class: 'plan',
        onsubmit: (/** @type {SubmitEvent} */ e) => {
          e.preventDefault()
          // Enter: on to the page's one way on.
          const on = this.closest('main')?.querySelector('.btn-primary')
          if (on instanceof HTMLElement) on.focus()
        }
      },
      h('label', null, h('span', null, t('When will you study next?')), planField(this.kept ?? '', e => e.target instanceof HTMLInputElement && this.#keep(e.target.value))),
      h('p', null, t('Stays on this device.'))
    )
  }
}
customElements.define('ae-plan', AePlan)

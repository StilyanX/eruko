// Hides: a topic's worked examples, one page each, after the try-first problem: the method comes
// after the attempt, so the part opens once that problem is tried. A topic with no method pages its
// idea checks, numbered among its worked examples where it has a method. `worked` holds the unit's
// own fields for the step screens. Before that problem, the first kind's "I already know this"
// opens the part on that kind's problem alone.
import './pages.element.js'
import './worked-kind.element.js'
import './idea-kind.element.js'
import { topicSlug } from '../kernel/maths-decode.logic.js'
import { t } from '../kernel/text.logic.js'
import { kindFacts } from '../kernel/steps.logic.js'
import { today } from './clock.dom.js'
import { knownStart } from './maths-screens.dom.js'
import { noSend, practiceOf } from './maths-steps.dom.js'
import { actionsAs, hashTo, studyStore } from './study.dom.js'
import { Screen, fill, h } from './view.dom.js'

/**
 * A record's fields as the props that set them on an element.
 * @param {Readonly<Record<string, unknown>>} fields
 */
const props = fields => Object.fromEntries(Object.entries(fields).map(([k, v]) => [`.${k}`, v]))

export class AeExamples extends Screen {
  /** @type {import('../kernel/maths-decode.logic.js').MathsTopic} */
  topic = { slug: topicSlug(''), kinds: [] }
  /** @type {readonly import('../kernel/maths-decode.logic.js').BankProblem[]} */
  bank = []
  /** @type {import('../kernel/maths-decode.logic.js').Figures | undefined} */
  figures = undefined
  /** The id of the try-first problem's section. */
  tryId = ''
  /** The unit's own fields for each worked example (ae-worked-kind), `setAnswer`, `setForm`… @type {Readonly<Record<string, unknown>>} */
  worked = {}
  /** @type {import('./maths-steps.dom.js').Send} */
  send = noSend
  #study = studyStore()

  setup() {
    this.watch(this.#study)
  }

  /**
   * One kind's page: its worked example, or its idea check. A topic with a method numbers its
   * idea checks among its worked examples.
   * @param {import('../kernel/maths-decode.logic.js').Kind} k
   * @param {number} n its place in the run, from 1
   * @param {number} total
   */
  #kind(k, n, total) {
    const one = total === 1
    const at = { n, total }
    return k.forms.length
      ? h('ae-worked-kind', {
          key: k.id,
          ...props(this.worked),
          '.kind': k,
          '.bank': this.bank,
          '.figures': this.figures,
          '.heading': one ? t('Worked example') : t('Worked example {n} of {total}', at),
          '.headingAlone': one ? t('Problem alone') : t('Problem alone {n} of {total}', at),
          '.topic': this.topic.slug,
          '.send': this.send
        })
      : h('ae-idea-kind', {
          key: k.id,
          '.kind': k,
          '.heading': one ? t('Idea check') : t('Idea check {n} of {total}', at),
          '.send': this.send
        })
  }

  view() {
    const topic = this.topic
    const record = practiceOf(this.#study)
    const first = topic.kinds[0]
    // The first kind begun ("I already know this") opens the part before the try-first problem.
    if (topic.bare && !record.gate?.[topic.slug]?.tried && !(first && record.stage?.[first.id]))
      return [
        h(
          'p',
          { class: 'lrn-ss-note', key: 'locked' },
          fill(t('This section opens once you try {problem}.'), {
            problem: h('a', { href: hashTo(this.tryId) }, t('the problem at the top of the page'))
          })
        ),
        first !== undefined &&
          first.forms.length > 0 &&
          actionsAs(
            'known',
            knownStart(() =>
              this.send({
                t: 'known-start',
                kind: kindFacts(first, this.bank),
                inRecord: this.worked.inRecord !== false,
                day: today()
              })
            )
          )
      ]
    const method = topic.kinds.some(k => k.forms.length)
    return h('ae-pages', {
      '.label': method ? t('Worked example pages') : t('Idea check pages'),
      '.store': 'examples',
      '.items': topic.kinds,
      '.send': this.send,
      '.render': (
        /** @type {import('../kernel/maths-decode.logic.js').Kind} */ k,
        /** @type {number} */ n,
        /** @type {{ total: number }} */ page
      ) => this.#kind(k, n + 1, page.total)
    })
  }
}
customElements.define('ae-examples', AeExamples)

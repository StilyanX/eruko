// Hides: the order of a topic's page: its parts under headings, in the order of the paper's "One
// topic's material".
import '../../../parts/bare-problem.element.js'
import '../../../parts/examples.element.js'
import '../../../parts/pages.element.js'
import '../../../parts/proofs.element.js'
import '../../../parts/statements.element.js'
import { t } from '../../../kernel/text.logic.js'
import { idea } from '../../../parts/maths-screens.dom.js'
import { h } from '../../../parts/view.dom.js'
import { figures, givenLines, typedAnswer, written } from '../core/screens.dom.js'
import { send } from '../core/session.dom.js'

/**
 * A topic's page, with its parts under headings in the order of the paper's "One topic's
 * material": the try-first problem, the ideas, the worked examples, the proofs to read and the
 * statements to prove. Each item has its own page. The topic's problems are in the bank, which
 * mixed practice and fading read.
 * @param {import('../../../kernel/proofs-decode.logic.js').ProofTopic} topic
 * @param {readonly import('../../../kernel/maths-decode.logic.js').BankProblem[]} bank
 * @returns {import('../../../parts/study-page.element.js').StudyPageConfig}
 */
export function topicLearning(topic, bank) {
  const ideas = topic.ideas ?? []
  const sections = [
    topic.bare && {
      id: 'al-try',
      title: t('Try this problem'),
      content: h('ae-bare-problem', {
        '.slug': topic.slug,
        '.bare': topic.bare,
        '.figures': figures,
        '.setAnswer': typedAnswer,
        '.send': send
      })
    },
    ideas.length > 0 && {
      id: 'al-ideas',
      title: ideas.length === 1 ? t('The idea') : t('The ideas'),
      content: h('ae-pages', {
        '.label': t('Idea pages'),
        '.store': 'ideas',
        '.primary': true,
        '.items': ideas,
        '.send': send,
        '.render': (
          /** @type {import('../../../kernel/maths-decode.logic.js').Idea} */ it,
          /** @type {number} */ n,
          /** @type {{ total: number }} */ page
        ) => idea(it, page.total > 1 ? t('Idea {n} of {total}', { n: n + 1, total: page.total }) : t('Idea'))
      })
    },
    {
      id: 'al-examples',
      title: topic.kinds.some(k => k.forms.length) ? t('Worked examples') : t('State the idea'),
      content: h('ae-examples', {
        '.topic': topic,
        '.bank': bank,
        '.figures': figures,
        '.tryId': 'al-try',
        '.worked': { setAnswer: typedAnswer, written, given: givenLines },
        '.send': send
      })
    },
    topic.proofs.length > 0 && {
      id: 'al-proofs',
      title: t('Proofs to read'),
      content: h('ae-proofs', { '.topic': topic, '.figures': figures, '.send': send })
    },
    topic.prove.length > 0 && {
      id: 'al-prove',
      title: t('Statements to prove'),
      content: h('ae-statements', { '.topic': topic, '.send': send, '.proofsId': 'al-proofs' })
    }
  ]
  return { sections: sections.filter(s => s !== false && s !== null && s !== undefined) }
}

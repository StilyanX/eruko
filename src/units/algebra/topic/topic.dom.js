// Hides: what a lesson of Algebra is handed: the typed answers the app checks, the solution a Find
// the error problem gives, and what a sketch on paper is marked on.
import { gapOf } from '../../../kernel/gap.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { rich } from '../../../parts/maths-screens.dom.js'
import { fill } from '../../../parts/view.dom.js'
import { ERROR_FORM, FORMS, LINE_FORM, SELF_MARKED, SKETCH_FORM, matchAnswer, wrongLine } from '../core/check.logic.js'
import { featuresOf, givenOf } from '../core/decode.logic.js'
import { SAY, figures, typedAnswer } from '../core/screens.dom.js'
import { send } from '../core/session.dom.js'

/**
 * A sketch on paper: what to draw, and the features of the stored one it is marked on.
 * @param {import('../../../kernel/maths-decode.logic.js').PaperProblem} problem
 * @returns {import('../../../parts/lesson-steps.dom.js').Paper | null}
 */
function sketch(problem) {
  if (problem.form !== SKETCH_FORM && problem.form !== LINE_FORM) return null
  const f = featuresOf(problem)
  const shaded = Boolean(f?.shaded.length)
  /** @type {[string, readonly string[]][]} */
  const rows = !f ? [] : shaded ? [[t('Shaded set'), f.shaded]] : [[t('Intercepts'), f.intercepts], [t('Turning points, corners and end points'), f.turning], [t('Asymptotes'), f.asymptotes]]
  return {
    ask: SAY[problem.form === LINE_FORM ? 'line' : shaded ? 'region' : 'graph'],
    when: shaded
      ? t('Right when your number line shades this set with these ends. Nothing else is checked.')
      : t('Right when your sketch has these intercepts, turning points, corners, end points and asymptotes. Nothing else is checked.'),
    said: t('The stored graph and what it is checked on are below.'),
    rowsName: t('What the sketch is checked on'),
    rows: rows.map(([name, items]) =>
      items.length
        ? fill(t('{name}: {items}'), { name, items: items.map((x, i) => [i ? ', ' : '', rich(x)]) })
        : t('{name}: none', { name }))
  }
}

/**
 * @param {import('../../../kernel/proofs-decode.logic.js').ProofTopic} topic
 * @param {readonly import('../../../kernel/maths-decode.logic.js').BankProblem[]} bank
 * @returns {import('../../../parts/lesson.element.js').Course}
 */
export const topicLearning = (topic, bank) => ({
  topic,
  bank,
  figures,
  send,
  sendProof: send,
  setAnswer: typedAnswer,
  gap: gapOf,
  check: p => (FORMS[p.form] && !SELF_MARKED.includes(p.form) ? typed => matchAnswer(typed, p.answer, p.form) : null),
  wrongLine: p => (p.form === ERROR_FORM ? wrongLine(p.answer) : null),
  paper: sketch,
  given: givenOf
})

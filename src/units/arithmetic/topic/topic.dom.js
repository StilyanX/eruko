// Hides: what a lesson of Arithmetic is handed: the value each idea asks for beside a true drawing of
// its case, the typed answers the app checks, and the line a place is set on.
import { t } from '../../../kernel/text.logic.js'
import { FORMS, PLACE_FORM, matchAnswer } from '../core/check.logic.js'
import { arithmeticGap, caseOf } from '../core/cases.logic.js'
import { placeKey } from '../core/figures.logic.js'
import { figureText, reachOf } from '../core/number-line.logic.js'
import { figures, setAnswer, setForm } from '../core/screens.dom.js'
import { send } from '../core/session.dom.js'
import { drawing, placeLineDrawn } from './drawings.dom.js'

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
  setAnswer,
  setForm,
  gap: arithmeticGap,
  ideaPicture: (idea, hand) => {
    const pic = idea.concrete ? caseOf(idea.concrete)?.pic : undefined
    return pic ? drawing(pic, hand) : null
  },
  answerPicture: (p, hand) =>
    p.form === PLACE_FORM
      ? placeLineDrawn(p.answer, reachOf(p.answer), figures[placeKey('check', p.answer)] ?? '', figureText('check', p.answer), hand)
      : null,
  check: p => (FORMS[p.form] ? typed => matchAnswer(typed, p.answer, p.form) : null),
  // The place is set on the line, or typed.
  paper: p => (p.form === PLACE_FORM ? { ask: t('Press the line, or type the place as a decimal to one place.'), when: '' } : null)
})

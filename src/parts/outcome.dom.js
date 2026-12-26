// Hides: what stands after an answer, the same in every course. Found: the learner's answer in its place,
// its edge gold, and "Right." Missed: the verdict with its reason, then side by side what they wrote, in
// grey, and the answer, then when it returns. Asked for with "I do not know": the answer, no verdict.
// The steps of a solution stand on the next part (`fitUnits` in lesson-fit.dom.js, its `apart`).
import { t } from '../kernel/text.logic.js'
import { h } from './view.dom.js'

const YOU_WROTE = t('You wrote')
export const ANSWER = t('Answer')
export const named = (/** @type {string} */ name) => h('span', { class: 'q-name' }, name)

/** A value under its name: a span, so that a formula's room (maths-screens.dom.js) is the row's, not its own. @param {string} name @param {string} kind @param {import('./view.dom.js').Child} value */
const put = (name, kind, value) => value && h('span', { key: kind, class: 'q-put' }, named(name), h('span', { class: kind }, value))

/** What was written and what is right, side by side, each under its name. @param {import('./view.dom.js').Child} wrote @param {import('./view.dom.js').Child} [answer] */
export const pair = (wrote, answer = null) =>
  h('div', { key: 'pair', class: 'q-pair' }, put(YOU_WROTE, 'q-own', wrote), put(ANSWER, 'q-answer', answer))

/**
 * The lines after an answer, to spread where the answer was asked.
 * @param {{
 *   right: boolean | null,
 *   wrote?: import('./view.dom.js').Child,
 *   answer?: import('./view.dom.js').Child,
 *   side?: import('./view.dom.js').Child,
 *   reason?: import('./view.dom.js').Child,
 *   when?: import('./view.dom.js').Child,
 *   word?: string,
 *   figure?: import('./view.dom.js').Child
 * }} p `right`: null where the answer was only asked for; `wrote`: what was typed, if wrong; `side`: what stands before a right answer in its place ("x ="); `answer`:
 *   the right one, left out where there is no one value; `reason`: why it is wrong; `when`: when it
 *   returns; `word`: in place of "Right." or "Wrong."; `figure`: the drawing with its answer marked, under the verdict
 */
export const outcome = ({ right, wrote, answer, side = null, reason, when, word, figure }) => {
  const values = !right && (wrote || answer) && pair(wrote, answer)
  // With no values between them, what follows stands on the verdict's line.
  const after = right || (right === false && !values)
  return [
    right && answer && h('div', { key: 'slot', class: 'q-put' }, h('span', { class: 'sr-only' }, ANSWER), side, h('span', { class: 'q-slot q-got' }, answer)),
    right !== null &&
      h('p', { key: right ? 'right' : 'wrong', class: 'q-verdict', tabindex: '-1' },
        h('strong', null, word ?? (right ? t('Right.') : t('Wrong.'))), reason && [' ', reason], after && when && [' ', when]),
    figure,
    values,
    !after && when && h('p', { key: 'when', class: 'q-when' }, when)
  ]
}

// Hides: how an answer is given: worked on paper and marked by the learner, or typed and checked by
// the app, with the one more typing after a typo.
import { spoken } from '../kernel/maths-text.logic.js'
import { markSentence } from '../kernel/answer.logic.js'
import { t, contentLine } from '../kernel/text.logic.js'
import { rich } from './maths-screens.dom.js'
import { outcome, pair } from './outcome.dom.js'
import { actionsAs, choice, mark, say } from './study.dom.js'
import { fill, h } from './view.dom.js'

/** The button of a learner who has no further step: it counts as wrong and shows the answer. */
export const STUCK = t('I do not know')

/**
 * The form an answer takes. The answer is written on paper, so the example after "as in" is set
 * the way the answer is shown (`setAnswer`): as mathematics, never as typed text such as 4*x. A
 * unit whose form words hold typed syntax sets them too (`setForm`).
 * @param {import('../kernel/maths-decode.logic.js').PaperProblem} problem
 * @param {(p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child} setAnswer
 * @param {(words: string) => string} setForm
 * @param {string} [key]
 */
export function formLine(problem, setAnswer, setForm, key) {
  const parts = /^(.*), as in (.*)\.$/.exec(problem.form)
  // The form is the content's English key; its translation, when there is one, keeps the example
  // as typed at its end.
  const shown = contentLine(problem.form)
  const example = parts?.[2] ?? ''
  if (shown !== problem.form && parts && shown.endsWith(`${example}.`))
    return h('p', { key, class: 'lrn-ss-note' }, [
      rich(setForm(shown.slice(0, -example.length - 1))),
      setAnswer({ ...problem, answer: example }),
      '.'
    ])
  return h(
    'p',
    { key, class: 'lrn-ss-note' },
    shown !== problem.form
      ? rich(shown)
      : parts
        ? fill(t('{form}, as in {example}.'), {
            form: rich(setForm(parts[1] ?? '')),
            example: setAnswer({ ...problem, answer: parts[2] ?? '' })
          })
        : rich(problem.form)
  )
}

/**
 * An answer worked on paper. The learner shows the stored answer and marks their own against it,
 * or presses I am stuck (STUCK), which counts as wrong. `onDone(right)` runs once. `setAnswer`
 * gives the answer as it is shown, for a unit that sets it as mathematics, and `setForm` the
 * words of its form line. Whether the answer is shown (`open`) is kept by the step that holds
 * it, for the problem in hand.
 * @param {{
 *   problem: import('../kernel/maths-decode.logic.js').PaperProblem,
 *   open: boolean,
 *   onOpen: () => void,
 *   onStuck: () => void,
 *   onDone: (right: boolean) => void,
 *   setAnswer?: ((p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child) | undefined,
 *   setForm?: ((words: string) => string) | undefined
 * }} p
 */
export function answerBox({
  problem,
  open,
  onOpen,
  onStuck,
  onDone,
  setAnswer = q => rich(q.answer),
  setForm = w => w
}) {
  // Shut and open are new nodes each.
  if (!open)
    return [
      formLine(problem, setAnswer, setForm, 'form'),
      actionsAs(
        'choose',
        choice({ label: STUCK, onPress: onStuck }),
        choice({
          primary: true,
          label: t('Show the answer'),
          onPress: () => {
            onOpen()
            say(t('The answer: {answer}', { answer: spoken(problem.answer) }))
          }
        })
      )
    ]
  return [
    pair(null, setAnswer(problem)),
    mark({
      when: markSentence(problem.form),
      onWrong: () => onDone(false),
      onRight: () => onDone(true)
    })
  ]
}

/**
 * The submit of a typed answer: blank asks for it; right ends it; a first wrong one is kept as
 * missed, a second counts wrong.
 * @param {(typed: string) => boolean} check
 * @param {string} missed
 * @param {(typed: string) => void} onMiss
 * @param {(right: boolean, typed?: string) => void} onDone
 */
const checkTyped = (check, missed, onMiss, onDone) => (/** @type {SubmitEvent} */ e) => {
  e.preventDefault()
  const got = e.target instanceof HTMLFormElement ? new FormData(e.target).get('answer') : null
  const typed = typeof got === 'string' ? got : ''
  if (!typed.trim()) {
    say(t('Type your answer first.'))
    return e.target instanceof HTMLFormElement && e.target.querySelector('input')?.focus()
  }
  if (check(typed)) return onDone(true)
  if (missed) return onDone(false, typed)
  onMiss(typed)
  say(t('Wrong. You typed: {typed}', { typed }))
}

/**
 * After a first wrong typed answer: I made a typo, or the main way on, Show the answer, which counts it wrong.
 * @param {() => void} onTypo
 * @param {(right: boolean) => void} onDone
 */
const typoChoice = (onTypo, onDone) =>
  actionsAs(
    'missed-choose',
    choice({
      label: t('I made a typo'),
      onPress: () => {
        onTypo()
        say(t('Type your answer again. The answer stays hidden.'))
      }
    }),
    choice({ primary: true, label: t('Show the answer'), onPress: () => onDone(false) })
  )

/**
 * An answer worked on paper, then typed and checked by the app before any answer is shown
 *. Right ends it. The first wrong answer is kept
 * (`missed`) and offers I made a typo, one more typing with the answer still hidden, or Show the
 * answer, which counts it wrong; a second wrong answer counts it wrong. What is typed is kept by
 * the step that holds it (`text`, `onType`) until it is checked; `retyping` is the typo pressed.
 * @param {{
 *   problem: import('../kernel/maths-decode.logic.js').PaperProblem,
 *   check: (typed: string) => boolean,
 *   text: string,
 *   missed: string,
 *   retyping: boolean,
 *   onType: (text: string) => void,
 *   onMiss: (typed: string) => void,
 *   onTypo: () => void,
 *   onDone: (right: boolean, typed?: string) => void,
 *   note?: import('./view.dom.js').Child,
 *   setAnswer?: ((p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child) | undefined,
 *   setForm?: ((words: string) => string) | undefined
 * }} p
 */
export function typedBox({ problem, check, text, missed, retyping, onType, onMiss, onTypo, onDone, note, setAnswer = q => rich(q.answer), setForm = w => w }) {
  const form = formLine(problem, setAnswer, setForm, 'form')
  if (missed && !retyping) return [outcome({ right: false, wrote: missed }), typoChoice(onTypo, () => onDone(false, missed))]
  return h(
    'form',
    {
      key: missed ? 'retype' : 'type',
      class: 'q-type',
      novalidate: true,
      onsubmit: checkTyped(check, missed, onMiss, onDone)
    },
    missed && pair(missed),
    h(
      'label',
      { class: 'q-field' },
      h('span', { class: 'sr-only' }, missed ? t('Your answer, typed again') : t('Your answer')),
      h('input', {
        class: 'field',
        name: 'answer',
        type: 'text',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: false,
        '.value': text,
        oninput: (/** @type {Event} */ e) => {
          if (e.target instanceof HTMLInputElement) onType(e.target.value)
        }
      })
    ),
    form,
    note,
    actionsAs(
      'type-choose',
      choice({ label: STUCK, onPress: () => onDone(false) }),
      choice({ primary: true, type: 'submit', label: t('Check') })
    )
  )
}

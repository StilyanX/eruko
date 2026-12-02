// Hides: step 2, mixed practice, and its gate. `bank` is every problem of the course, and
// `order(bank, record, day)` the day's problems. `lost(record)` lists marked questions that lost
// marks; one joins the bank. `proof(problem, phase, { answer, show })` gives a problem of the
// unit's own kind its step, and `show(phase)` holds the screen on a phase through a reload.
// `check(problem)` gives a problem's typed-answer check, where its form has one: the answer is typed
// and checked before any answer shows. `checked(problem)` names another problem whose answer the app
// checks. Either way the mark is the app's, so no
// Change the last mark follows it. An
// answered problem, an answer or a proof shown, is stored as { day, id, phase }, so a reload or a break
// returns to it. `test(day)` gives the section test in hand, where the unit has one: its items
// come after the day's problems, one at a time, and a miss links where its kind is taught
// (`taught(kind)`); a test's mark is not changed.
import { pageAt } from './page-index.dom.js'
import { dayName } from '../kernel/days.logic.js'
import { t, tn } from '../kernel/text.logic.js'
import { inHand, kindLines, lastKind, neverTried, nextProblem, shortKinds } from '../kernel/practice.logic.js'
import { readAgain } from '../kernel/maths-session.logic.js'
import { calculator } from '../kernel/steps.logic.js'
import { clock, today } from './clock.dom.js'
import { linkTo } from './links.dom.js'
import { answerBox, figure, lines, problemLines, rich, typedBox } from './maths-screens.dom.js'
import { noSend, practiceOf, sayCorrected } from './maths-steps.dom.js'
import {
  StepScreen,
  actionsAs,
  choice,
  mark,
  say,
  slugNow,
  step,
  studyStore,
  verdict
} from './study.dom.js'
import { fill, h } from './view.dom.js'

/**
 * A problem of mixed practice: one of the course's bank, or a marked question that lost marks.
 * @typedef {import('../kernel/maths-decode.logic.js').BankProblem | import('../kernel/practice.logic.js').LostQuestion} Practice
 */
/**
 * A unit's own step for a problem of its own kind (a proof), or null for any other problem.
 * @typedef {(problem: import('../kernel/maths-decode.logic.js').BankProblem, phase: 'solve' | import('../kernel/practice.logic.js').MixPhase, hand: { figures: import('../kernel/maths-decode.logic.js').Figures | undefined, answer: (right: boolean) => void, show: (phase: import('../kernel/practice.logic.js').MixPhase) => void }) => import('./view.dom.js').Child} Proof
 */

/**
 * @param {Practice} p
 * @returns {p is import('../kernel/practice.logic.js').LostQuestion}
 */
const isLost = p => 'piece' in p

/**
 * Where a lost question is checked again: the published official solution where it has one, the
 * module's feedback on computer-marked work, the returned script on tutor-marked work.
 * @param {import('../kernel/practice.logic.js').LostQuestion} p
 */
const sourceOfLost = p => (p.official ? 'official' : p.typed ? 'feedback' : 'script')

/**
 * Where a problem is checked again as a lost question; null for a problem of the course.
 * @param {Practice} p
 * @returns {import('../kernel/maths-session.logic.js').Lost}
 */
const lostOf = p => (isLost(p) ? sourceOfLost(p) : null)

/**
 * What a lost question asks: redone on paper, then checked against where it is checked again.
 * @param {import('../kernel/practice.logic.js').LostQuestion} p
 */
function redo(p) {
  const source = sourceOfLost(p)
  return source === 'official'
    ? t(
        'Redo it on paper, from the question alone. Then check your new solution against the official solution.'
      )
    : source === 'feedback'
      ? t(
          "Redo it on paper, from the question alone. Then check your new solution against the module's feedback on it."
        )
      : t(
          "Redo it on paper, from the question alone. Then check your new solution against the returned script and your tutor's notes on it."
        )
}

/**
 * After a wrong mark: what to solve again, and when it comes back.
 * @param {boolean} lost a lost question
 * @param {string} day the day it comes back, as the learner reads it
 */
const again = (lost, day) =>
  lost
    ? t('Then redo the question on a blank page. It comes back tomorrow, on {day}, right or wrong.', {
        day
      })
    : t(
        'Then hide the solution and solve the problem again on a blank page. The problem and its kind come back tomorrow, on {day}, right or wrong.',
        { day }
      )

/** @type {(record: import('../kernel/practice.logic.js').PracticeRecord) => readonly import('../kernel/practice.logic.js').LostQuestion[]} */
const noLost = () => []

export class AeMixedPractice extends StepScreen {
  /** @type {readonly import('../kernel/maths-decode.logic.js').BankProblem[]} */
  bank = []
  /** @type {import('../kernel/maths-decode.logic.js').Figures | undefined} */
  figures = undefined
  /** The day's problems. @type {(bank: readonly import('../kernel/maths-decode.logic.js').BankProblem[], record: import('../kernel/practice.logic.js').PracticeRecord, day: string) => readonly Practice[]} */
  order = () => []
  /** @type {(record: import('../kernel/practice.logic.js').PracticeRecord) => readonly import('../kernel/practice.logic.js').LostQuestion[]} */
  lost = noLost
  /** @type {((p: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child) | undefined} */
  setAnswer = undefined
  /** @type {((words: string) => string) | undefined} */
  setForm = undefined
  /** @type {import('./maths-steps.dom.js').Written | undefined} */
  written = undefined
  /** @type {Proof | undefined} */
  proof = undefined
  /** @type {(problem: import('../kernel/maths-decode.logic.js').BankProblem) => boolean} */
  checked = () => false
  /** The app's check of a typed answer, for a problem whose form has one; null leaves it marked by the learner. @type {(problem: import('../kernel/maths-decode.logic.js').BankProblem) => ((typed: string) => boolean) | null} */
  check = () => null
  /** @type {import('./maths-steps.dom.js').Send} */
  send = noSend
  /** The section test in hand today: its section's index and its items left; null for none. @type {(day: string) => { section: number, left: readonly string[] } | null} */
  test = () => null
  /** Where a kind is taught: its topic's worked examples. @type {(kind: string) => { to: string, title: string } | undefined} */
  taught = () => undefined
  /** The problem whose first wrong typed answer the learner called a typo, to type it again. */
  typoFor = ''
  /** The problem whose solution the learner hid, to solve it again on a blank page. */
  hiddenFor = ''
  /** The problem last drawn: the next one says itself, and the empty line that replaces the last takes focus. */
  #had = ''
  #study = studyStore()

  setup() {
    this.watch(this.#study)
    this.watch(clock)
  }

  /** The day's state: the order, the problem in hand and its phase. */
  #now() {
    const record = practiceOf(this.#study)
    const day = today()
    /** @type {Map<string, Practice>} */
    const byId = new Map([...this.bank, ...this.lost(record)].map(p => [p.id, p]))
    const order = this.order(this.bank, record, day)
    // A held id that the bank no longer has is dropped, and the day's order shows instead.
    const held = inHand(record, day, id => byId.get(id))
    const next = nextProblem(order, lastKind(record, day))
    // The section test's next item comes once the day's problems are done.
    const test = next ? null : this.test(day)
    const testing = held ? Boolean(held.test) : Boolean(test)
    const current = held ? byId.get(held.id) : (next ?? (test?.left[0] === undefined ? undefined : byId.get(test.left[0])))
    /** @type {'solve' | import('../kernel/practice.logic.js').MixPhase} */
    const phase = held?.phase ?? 'solve'
    return { record, day, order, current, phase, testing, test }
  }

  drawn() {
    super.drawn()
    const { record, order, current } = this.#now()
    // A new problem says itself; the last problem's Next takes the heading away, and focus goes to
    // the line that replaces it, which the status line says.
    if (current) {
      if (this.#had && this.#had !== current.id)
        say(
          tn('The next problem. {n} problem left today.', 'The next problem. {n} problems left today.', {
            n: order.length
          })
        )
      this.#had = current.id
    } else if (this.#had) {
      this.#had = ''
      const p = this.querySelector('p')
      if (p instanceof HTMLElement) {
        p.focus()
        say(p.textContent ?? '')
      }
    }
    // Retired kinds with nothing new left: `short` lists them for the owner, who builds more problems.
    const short = shortKinds(this.bank, record)
    if (short.join() !== (record.short ?? []).join()) this.send({ t: 'short', kinds: short })
  }

  /**
   * @param {Practice} p
   * @param {boolean} right
   */
  #answer(p, right) {
    const { record, test, testing } = this.#now()
    if (testing && test && !isLost(p)) return this.#tested(p, right, record, test)
    const said = this.send({ t: 'mix-answer', problem: p, lost: lostOf(p), right, day: today() })
    sayCorrected(said, isLost(p) ? null : p.answer)
    // The control pressed is gone: focus goes to the step's live primary, Next.
    this.focusSoon('.lrn-ss-primary')
  }

  /**
   * A section test's item answered: a miss asks a never-tried problem of its kind after the others.
   * @param {import('../kernel/maths-decode.logic.js').BankProblem} p
   * @param {boolean} right
   * @param {import('../kernel/practice.logic.js').PracticeRecord} record
   * @param {{ section: number, left: readonly string[] }} test
   */
  #tested(p, right, record, test) {
    const retry = right
      ? undefined
      : this.bank.find(q => q.kind === p.kind && q.id !== p.id && !test.left.includes(q.id) && neverTried(q, record))?.id
    const said = this.send({ t: 'test-answer', problem: p, right, day: today(), section: test.section, left: test.left, ...(retry ? { retry } : {}) })
    sayCorrected(said, p.answer)
    this.focusSoon('.lrn-ss-primary')
  }

  /** @param {Practice} p */
  #change(p) {
    this.send({ t: 'mix-change', problem: p, lost: lostOf(p), day: today() })
    this.focusSoon('h3')
  }

  /**
   * The line that stands for an empty day: started, or with nothing yet to practise.
   * @param {import('../kernel/practice.logic.js').PracticeRecord} record
   */
  #empty(record) {
    // A learner who has answered a problem or finished a kind has begun: the empty page says so.
    const started =
      Object.keys(record.list ?? {}).length > 0 || Object.keys(record.retired ?? {}).length > 0
    const unit = pageAt(slugNow())?.unit
    return h(
      'p',
      { class: 'lrn-ss-note', tabindex: '-1' },
      started
        ? t('Nothing left today. Each kind comes back on its date.')
        : t(
            'Nothing to practise now. Problems of a kind come here after you solve that kind alone. Each kind comes back on its date.'
          ),
      !started &&
        unit && [
          ' ',
          fill(t('Open {unit}.'), { unit: h('a', { href: linkTo(`/${unit.slug}`) }, unit.title) })
        ]
    )
  }

  /**
   * The problem's own lines before it is marked: a lost question's question, a problem's prompt.
   * A section test's item says so, with the items left in it, and never names its kind or section.
   * @param {Practice} p
   * @param {number} left the problems left today, or in the test
   * @param {boolean} marked the problem is marked, so it is no longer the next one
   * @param {boolean} testing the problem is an item of the section test
   */
  #head(p, left, marked, testing) {
    return [
      h('h3', { tabindex: '-1' }, marked ? t('This problem') : t('The next problem')),
      h(
        'p',
        { class: 'lrn-ss-note' },
        isLost(p) ? '' : `${calculator(p)} `,
        t('Put your notes away.'),
        ' ',
        testing
          ? tn('Section test: {n} problem left.', 'Section test: {n} problems left.', { n: left })
          : tn('{n} problem left today.', '{n} problems left today.', { n: left })
      ),
      isLost(p)
        ? h(
            'p',
            null,
            fill(t('{piece}, question {label}. You got {got} of {total} marks.', { got: p.got, total: p.of }), {
              piece: p.official
                ? h('a', { href: p.official, target: '_blank', rel: 'noreferrer' }, p.piece)
                : p.piece,
              label: p.label
            })
          )
        : h('p', null, rich(p.prompt))
    ]
  }

  /**
   * A problem to solve: a lost question redone on paper, the unit's own way of answering, its
   * own step, or the answer box.
   * @param {Practice} p
   * @param {string} day
   * @param {boolean} shown its answer is shown, and the mark asked
   * @param {boolean} [testing] the problem is an item of the section test
   */
  #solve(p, day, shown, testing = false) {
    const answer = (/** @type {boolean} */ right) => this.#answer(p, right)
    if (isLost(p))
      return [
        h('p', { key: 'redo' }, redo(p)),
        mark({
          when: t('Right when the new solution wins back every mark the first one lost.'),
          onWrong: () => answer(false),
          onRight: () => answer(true)
        })
      ]
    const open = {
      open: shown,
      onOpen: () => this.send({ t: 'mix-show', id: p.id, phase: 'shown', day, test: testing }),
      onDone: answer
    }
    const figures = this.figures
    const own = this.written?.(p, { lines: p.solution, figures, ...open, onStuck: () => answer(false) })
    const hand = this.#own(p, 'solve', day)
    const check = this.check(p)
    return (
      own ??
      hand ??
      (check
        ? this.#typed(p, check, answer)
        : [
            // Every answer is worked on paper, then marked against the one shown.
            !shown && h('p', { key: 'paper', class: 'lrn-ss-note' }, t('Work it on paper.')),
            answerBox({ problem: p, ...open, setAnswer: this.setAnswer, setForm: this.setForm })
          ])
    )
  }

  /**
   * A problem whose answer is typed and checked by the app; what is typed, and a first wrong
   * answer (`miss:<id>`), are kept in the record until the answer counts.
   * @param {import('../kernel/maths-decode.logic.js').BankProblem} p
   * @param {(typed: string) => boolean} check
   * @param {(right: boolean) => void} answer
   */
  #typed(p, check, answer) {
    const draft = practiceOf(this.#study).draft ?? {}
    const miss = `miss:${p.id}`
    const type = (/** @type {string} */ id, /** @type {string} */ text) => this.send({ t: 'draft', id, text })
    return [
      h('p', { key: 'paper', class: 'lrn-ss-note' }, t('Work it on paper, then type your answer.')),
      typedBox({
        problem: p,
        check,
        text: draft[p.id] ?? '',
        missed: draft[miss] ?? '',
        retyping: this.typoFor === p.id,
        onType: text => type(p.id, text),
        onMiss: typed => {
          type(p.id, '')
          type(miss, typed)
        },
        onTypo: () => {
          this.typoFor = p.id
          this.update()
          this.focusSoon('input')
        },
        onDone: right => {
          type(p.id, '')
          type(miss, '')
          this.typoFor = ''
          answer(right)
        },
        setAnswer: this.setAnswer,
        setForm: this.setForm
      })
    ]
  }

  /**
   * The unit's own step for a problem of its own kind, at a phase.
   * @param {import('../kernel/maths-decode.logic.js').BankProblem} p
   * @param {'solve' | import('../kernel/practice.logic.js').MixPhase} phase
   * @param {string} day
   */
  #own(p, phase, day) {
    return (
      this.proof?.(p, phase, {
        figures: this.figures,
        answer: right => this.#answer(p, right),
        show: shown => this.send({ t: 'mix-show', id: p.id, phase: shown, day, test: this.#now().testing })
      }) ?? null
    )
  }

  /**
   * A marked problem: its verdict, its solution (which the learner may hide to solve it again),
   * and the moves that change the mark or go on.
   * @param {Practice} p
   * @param {'right' | 'wrong'} phase
   * @param {readonly import('../kernel/days.logic.js').Line[] | undefined} dated the lines the date is read from
   */
  #marked(p, phase, dated) {
    if (!isLost(p) && practiceOf(this.#study).mix?.test) return this.#testMarked(p, phase)
    const date = dated?.at(-1)?.next ?? ''
    const lost = isLost(p)
    const solution = isLost(p) ? [] : p.solution
    const hide = this.hiddenFor === p.id
    const read = readAgain(lostOf(p))
    return [
      phase === 'right' && [
        verdict(
          true,
          lost
            ? t('It comes back on {day}.', { day: dayName(date) })
            : t('This kind comes back on {day}.', { day: dayName(date) }),
          'right'
        ),
        !lost && lines({ lines: solution, under: lost ? undefined : p.prompt, figures: this.figures, key: 'right-solution' })
      ],
      phase === 'wrong' && [
        verdict(false, read, 'wrong'),
        !lost && !hide && lines({ lines: solution, under: lost ? undefined : p.prompt, figures: this.figures, key: 'wrong-solution' }),
        h('p', { key: 'again' }, again(lost, dayName(date)))
      ],
      actionsAs(
        'marked',
        phase === 'wrong' &&
          !lost &&
          choice({
            key: 'hide',
            label: hide ? t('Show the solution') : t('Hide the solution'),
            onPress: () => {
              this.hiddenFor = hide ? '' : p.id
              this.update()
            }
          }),
        (lost || !(this.checked(p) || this.check(p))) &&
          choice({
            key: 'change',
            label: phase === 'right' ? t('Change the last mark to Wrong') : t('Change the last mark to Right'),
            onPress: () => this.#change(p)
          }),
        choice({
          key: 'next',
          primary: true,
          label: t('Next'),
          onPress: () => {
            this.send({ t: 'mix-next' })
            this.focusSoon('h3')
          }
        })
      )
    ]
  }

  /**
   * A section test's item marked: the verdict; after a miss, the solution, where its kind is
   * taught, and that a fresh problem of it comes after the others; then Next. No mark is changed.
   * @param {import('../kernel/maths-decode.logic.js').BankProblem} p
   * @param {'right' | 'wrong'} phase
   */
  #testMarked(p, phase) {
    const taught = phase === 'wrong' ? this.taught(p.kind) : undefined
    return [
      verdict(phase === 'right', phase === 'right' ? '' : t('Read the solution.'), phase),
      phase === 'wrong' && [
        lines({ lines: p.solution, under: p.prompt, figures: this.figures, key: 'wrong-solution' }),
        taught &&
          h('p', { key: 'taught' }, t('Where it is taught:'), ' ', h('a', { href: linkTo(taught.to) }, taught.title)),
        h('p', { key: 'again' }, t('A fresh problem of this kind comes at the end of the test, and the kind comes back tomorrow.'))
      ],
      actionsAs(
        'marked',
        choice({
          key: 'next',
          primary: true,
          label: t('Next'),
          onPress: () => {
            this.send({ t: 'mix-next' })
            this.focusSoon('h3')
          }
        })
      )
    ]
  }

  view() {
    const { record, day, order, current, phase, testing, test } = this.#now()
    if (!current) return this.#empty(record)
    const own = record.list?.[current.id]
    // A course problem returns through its kind: the right mark shows the kind's next date, the
    // wrong one the next day, the date of the problem and its kind.
    const kind = isLost(current) ? undefined : kindLines(record, current.kind)
    const dated = phase === 'right' && kind ? kind : own
    return h(
      'div',
      null,
      step(
        [
          this.#head(current, testing ? (test?.left.length ?? 0) : order.length, phase === 'right' || phase === 'wrong', testing),
          figure(isLost(current) ? undefined : current.figure, this.figures),
          (phase === 'solve' || phase === 'shown') && this.#solve(current, day, phase === 'shown', testing),
          phase === 'proof' && !isLost(current) && this.#own(current, phase, day),
          (phase === 'right' || phase === 'wrong') && this.#marked(current, phase, dated),
          phase !== 'solve' && phase !== 'shown' && [
            phase !== 'proof' && problemLines(kind, 'kind'),
            problemLines(own, 'problem')
          ]
        ],
        { key: current.id }
      )
    )
  }
}
customElements.define('ae-mixed-practice', AeMixedPractice)

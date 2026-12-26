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
// (`taught(kind)`); a test's mark is not changed. The day asks 20 questions at a time, counted from
// the record; then it may end (day-end.dom.js).
import { askedAgain, backIn, nextOf } from '../kernel/days.logic.js'
import { t } from '../kernel/text.logic.js'
import { asked, dayPlace, inHand, kindLines, lastKind, neverTried, nextProblem, questionPlace, shortKinds, testPlace } from '../kernel/practice.logic.js'
import { readAgain } from '../kernel/maths-session.logic.js'
import { calculator } from '../kernel/steps.logic.js'
import { tiedTriangle } from '../kernel/triangle.logic.js'
import { clock, today } from './clock.dom.js'
import { fitUnits } from './lesson-fit.dom.js'
import { paint } from './lesson-paint.dom.js'
import { linkTo } from './links.dom.js'
import { standAt } from './letter.dom.js'
import { answerBox, typedBox } from './answer.dom.js'
import { dayEnd, emptyDay } from './day-end.dom.js'
import { figure, lines, rich } from './maths-screens.dom.js'
import { noSend, practiceOf, sayCorrected } from './maths-steps.dom.js'
import {
  StepScreen,
  actionsAs,
  choice,
  mark,
  say,
  step,
  studyStore,
} from './study.dom.js'
import { outcome } from './outcome.dom.js'
import { fill, h } from './view.dom.js'

/**
 * A problem of mixed practice: one of the course's bank, or a marked question that lost marks.
 * @typedef {import('../kernel/maths-decode.logic.js').BankProblem | import('../kernel/practice.logic.js').LostQuestion} Practice
 */
/**
 * A unit's own step for a problem of its own kind (a proof), or null for any other problem.
 * @typedef {(problem: import('../kernel/maths-decode.logic.js').BankProblem, phase: 'solve' | import('../kernel/practice.logic.js').MixPhase, hand: { figures: import('../kernel/maths-decode.logic.js').Figures | undefined, answer: (right: boolean) => void, stuck: () => void, show: (phase: import('../kernel/practice.logic.js').MixPhase) => void }) => import('./view.dom.js').Child} Proof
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

/** The sides of a tied triangle, each letter with its mark. @type {Parameters<typeof paint>[1]} */
const SIDES = { words: false, tint: [['a', 1], ['b', 2], ['c', 3]] }

/**
 * The units of an answer that are shown whole: a line of its solution, a list's item, a paragraph.
 * @param {Element} box
 * @returns {HTMLElement[]}
 */
const unitsOf = box =>
  [...box.children].flatMap(el => (el.matches('ol, ul, [role=group], [data-next]') ? unitsOf(el) : el instanceof HTMLElement ? [el] : []))

const WIDE = matchMedia('(min-width: 62.5em)')

/** What a unit's own way of answering is handed only to ask whether the problem is of its kind. @type {import('./maths-steps.dom.js').Hand} */
const NO_HAND = { lines: [], figures: undefined, open: false, onOpen: () => {}, onDone: () => {}, onStuck: () => {} }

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
  /** The problem the learner asked the answer of, on this page: not one they got wrong. */
  gaveUp = ''
  /** The count answered at which the learner went on past the day's 20. */
  goneOn = 0
  /** The parts a long solution is cut into (`cut`, for the answer `of` in a window of that size), and the unit come to. @type {{ of: string, cut: readonly (readonly [number, number])[], from: number }} */
  #parts = { of: '', cut: [[0, 1]], from: 0 }
  /** The problem last drawn: the next one says itself, and the empty line that replaces the last takes focus. */
  #had = ''
  #study = studyStore()

  setup() {
    this.watch(this.#study)
    this.watch(clock)
    const again = () => this.update()
    addEventListener('resize', again)
    this.onLeave(() => removeEventListener('resize', again))
  }

  /** The day's state: the order, the problem in hand and its phase, and where the day stands. */
  standing() {
    const record = practiceOf(this.#study)
    const day = today()
    const lost = this.lost(record)
    /** @type {Map<string, Practice>} */
    const byId = new Map([...this.bank, ...lost].map(p => [p.id, p]))
    const order = this.order(this.bank, record, day)
    const again = (/** @type {Practice} */ p) => askedAgain(record.again, isLost(p) ? p.id : p.kind, day)
    const due = order.filter(p => !again(p))
    const answers = asked(this.bank, record, day, lost)
    // A held id that the bank no longer has is dropped, and the day's order shows instead.
    const held = inHand(record, day, id => byId.get(id))
    // The day's 20 answered, only what is asked again today still comes, unless the learner goes on.
    const { rest } = dayPlace(answers.length, due.length)
    const next = nextProblem(rest && this.goneOn !== answers.length ? order.filter(again) : order, lastKind(record, day))
    // The section test's next item comes once the day's problems are done.
    const test = next || due.length ? null : this.test(day)
    const testing = held ? Boolean(held.test) : Boolean(test)
    const current = held ? byId.get(held.id) : (next ?? (test?.left[0] === undefined ? undefined : byId.get(test.left[0])))
    /** @type {'solve' | import('../kernel/practice.logic.js').MixPhase} */
    const phase = held?.phase ?? 'solve'
    const marked = phase === 'right' || phase === 'wrong'
    const retry = marked ? Boolean(held?.again) : Boolean(current && again(current))
    return { record, day, order, due, answers, current, phase, marked, testing, test, retry }
  }

  drawn() {
    super.drawn()
    this.#cut()
    const now = this.standing()
    const { record, current } = now
    standAt(current ? this.#place(now) : '', '', this.#doubt(now))
    paint(this, SIDES)
    // In the question itself a side is underlined as it is drawn.
    for (const box of this.querySelectorAll('.q-tied :is(.lrn-piece, .lrn-whole)')) {
      const side = /^([abc])(=|$)/.exec((box.textContent ?? '').replace(/\s/g, ''))?.[1]
      if (side) box.setAttribute('data-side', side)
    }
    // A new problem says itself; the last problem's Next takes the heading away, and focus goes to
    // the line that replaces it, which the status line says.
    if (current) {
      if (this.#had && this.#had !== current.id) say(this.#place(now))
      this.#had = current.id
    } else if (this.#had) {
      this.#had = ''
      const end = this.querySelector('[data-end]')
      if (end instanceof HTMLElement) {
        end.focus()
        say(end.innerText.replaceAll('\n', ' '))
      }
    }
    // Retired kinds with nothing new left: `short` lists them for the owner, who builds more problems.
    const short = shortKinds(this.bank, record)
    if (short.join() !== (record.short ?? []).join()) this.send({ t: 'short', kinds: short })
  }

  /** Where the question stands, with the part of a long answer shown: for who hears the page, the bar names the question alone. @param {ReturnType<AeMixedPractice['standing']>} now */
  #placed(now) {
    const { cut } = this.#parts
    const title = this.#place(now)
    return cut.length > 1 ? t('{title}, part {part} of {parts}', { title, part: this.#at() + 1, parts: cut.length }) : title
  }

  /** Which part of the solution in hand is shown. */
  #at() {
    const { cut, from } = this.#parts
    return Math.max(0, cut.findIndex(([, end]) => from < end))
  }

  /**
   * An answer too long for the card is shown in parts, whole lines only: cut once for the answer in
   * hand and the window's size, the row under it at its full height, then shown a part at a time.
   */
  #cut() {
    const box = this.querySelector('.q-parts')
    const of = box instanceof HTMLElement ? `${box.dataset.of} ${innerWidth} ${innerHeight}` : ''
    if (!(box instanceof HTMLElement)) {
      this.#parts = { of, cut: [[0, 1]], from: 0 }
      return
    }
    const units = unitsOf(box)
    if (of !== this.#parts.of) {
      const { pieces } = fitUnits(box, units, 0, units.findIndex(el => el.closest('[data-next]')))
      this.#parts = { of, cut: pieces, from: 0 }
      if (pieces.length > 1) {
        const held = document.activeElement !== document.body
        this.update()
        if (held) this.focusSoon('.lrn-ss-primary')
      }
    }
    const [start, end] = this.#parts.cut[this.#at()] ?? [0, units.length]
    units.forEach((el, i) => {
      el.hidden = i < start || i >= end
    })
    // A line taller than the card is reached by the arrow keys.
    if (box.scrollHeight > box.clientHeight + 1) box.tabIndex = 0
    else box.removeAttribute('tabindex')
  }

  /**
   * What an answer shows, its last child the row under it: over the row the words, in parts where
   * they are too long for the card, and Next in the row until the last part.
   * @param {string} of the answer in hand
   * @param {import('./view.dom.js').Child} children
   */
  #inParts(of, children) {
    // Every way of answering hands over its row last, in a list or in the last of its lists.
    const all = Array.isArray(children) ? children : [children]
    const last = all.at(-1)
    const row = Array.isArray(last) ? last.at(-1) : last
    const words = Array.isArray(last) ? [...all.slice(0, -1), ...last.slice(0, -1)] : all.slice(0, -1)
    const { cut } = this.#parts
    const at = this.#at()
    const turn = (/** @type {number} */ to) => {
      this.#parts = { ...this.#parts, from: cut[to]?.[0] ?? 0 }
      this.update()
      say(this.#placed(this.standing()))
      this.focusSoon('.mark,.lrn-ss-primary')
    }
    const here = this.#parts.of.startsWith(`${of} `)
    return [
      h('div', { key: `parts-${of}`, class: 'q-parts', 'data-of': of, 'data-part': here ? `${at + 1}/${cut.length}` : null }, words),
      here && at < cut.length - 1
        ? actionsAs(
            'part',
            at > 0 && choice({ key: 'before', label: t('Back'), onPress: () => turn(at - 1) }),
            choice({ key: 'next', primary: true, label: t('Next'), onPress: () => turn(at + 1) })
          )
        : row
    ]
  }

  /**
   * @param {Practice} p
   * @param {boolean} right
   */
  #answer(p, right) {
    const { record, test, testing } = this.standing()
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

  /** Asked for with "I do not know", the answer is shown and nothing is called wrong. @param {Practice} p */
  #stuck(p) {
    this.gaveUp = p.id
    this.#answer(p, false)
  }

  /** @param {Practice} p */
  #change(p) {
    this.gaveUp = ''
    this.send({ t: 'mix-change', problem: p, lost: lostOf(p), day: today() })
    this.focusSoon('h3')
  }

  /**
   * A typed answer the app read as wrong, which the learner may count as right on the day: the
   * same change of mark as on an answer they mark themselves. A test's mark stands.
   * @param {ReturnType<AeMixedPractice['standing']>} now
   * @returns {import('./letter.dom.js').Doubt | null}
   */
  #doubt({ record, current: p, phase, testing }) {
    const yours = (p && record.draft?.[`own:${p.id}`]) ?? ''
    if (!p || isLost(p) || phase !== 'wrong' || testing || !yours || !this.check(p)) return null
    return { yours, ours: (this.setAnswer ?? (q => rich(q.answer)))(p), count: () => this.#change(p) }
  }

  /**
   * A problem's figure; a triangle whose sides the question names is tied to its words.
   * @param {Practice} p
   * @param {boolean} answered
   */
  #figure(p, answered) {
    if (isLost(p) || !p.figure) return { tied: false, drawing: null }
    const svg = tiedTriangle(this.figures?.[p.figure.file] ?? '', p.prompt, answered ? p.answer : '')
    return { tied: Boolean(svg), drawing: figure(p.figure, svg ? { [p.figure.file]: svg } : this.figures) }
  }

  /**
   * Where the question stands, in the bar and to who hears the page: its number of the day's, what is left of
   * the section test, or of what is asked again.
   * @param {ReturnType<AeMixedPractice['standing']>} now
   */
  #place({ order, due, answers, marked, testing, test, retry }) {
    if (testing) return testPlace(test?.left.length ?? 0)
    return questionPlace({ done: answers.length, left: due.length, again: order.length - due.length, marked, retry })
  }

  /**
   * What the problem asks: a lost question's question, a problem's prompt.
   * @param {Practice} p
   * @param {boolean} tied its sides are marked as in its figure
   */
  #ask(p, tied) {
    return h(
      'p',
      { key: 'ask', class: tied ? 'q-ask q-tied' : 'q-ask' },
      isLost(p)
        ? fill(t('{piece}, question {label}. You got {got} of {total} marks.', { got: p.got, total: p.of }), {
            piece: p.official ? h('a', { href: p.official, target: '_blank', rel: 'noreferrer' }, p.piece) : p.piece,
            label: p.label
          })
        : rich(p.prompt)
    )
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
    const onStuck = () => this.#stuck(p)
    const own = this.written?.(p, { lines: p.solution, figures, ...open, onStuck })
    const hand = this.#own(p, 'solve', day)
    const check = this.check(p)
    /** @param {string} how */
    const note = how => h('p', { key: 'note', class: 'q-note' }, `${calculator(p)} ${t('Put your notes away.')}`, ' ', how)
    if (own ?? hand) return [!shown && note(''), own ?? hand]
    if (check) return this.#typed(p, check, answer, note(t('Work it on paper.')))
    return [
      // Every answer is worked on paper, then marked against the one shown.
      !shown && note(t('Work it on paper.')),
      answerBox({ problem: p, ...open, onStuck, setAnswer: this.setAnswer, setForm: this.setForm })
    ]
  }

  /**
   * A problem whose answer is typed and checked by the app; what is typed, and a first wrong
   * answer (`miss:<id>`), are kept in the record until the answer counts.
   * @param {import('../kernel/maths-decode.logic.js').BankProblem} p
   * @param {(typed: string) => boolean} check
   * @param {(right: boolean) => void} answer
   * @param {import('./view.dom.js').Child} note
   */
  #typed(p, check, answer, note) {
    const draft = practiceOf(this.#study).draft ?? {}
    const miss = `miss:${p.id}`
    const type = (/** @type {string} */ id, /** @type {string} */ text) => this.send({ t: 'draft', id, text })
    return typedBox({
        problem: p,
        note,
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
        onDone: (right, typed = '') => {
          type(p.id, '')
          type(miss, '')
          type(`own:${p.id}`, right ? '' : typed)
          this.typoFor = ''
          answer(right)
        },
        setAnswer: this.setAnswer,
        setForm: this.setForm
      })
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
        stuck: () => this.#stuck(p),
        show: shown => this.send({ t: 'mix-show', id: p.id, phase: shown, day, test: this.standing().testing })
      }) ?? null
    )
  }

  /**
   * A marked problem: the outcome, the solution (after a miss from the next part on), and the moves
   * that change the mark or go on.
   * @param {Practice} p
   * @param {ReturnType<AeMixedPractice['standing']>} now
   * @param {import('./view.dom.js').Child} drawing the figure, where it stands under the verdict
   */
  #marked(p, { record, day, phase, testing, retry }, drawing) {
    const right = phase === 'right'
    const lost = isLost(p)
    const typed = !lost && Boolean(this.check(p))
    const wrote = record.draft?.[`own:${p.id}`] ?? ''
    // A question answered on paper, on a line or with a proof has no one answer to put in a place.
    const answer = !lost && (typed || !(this.written?.(p, NO_HAND) ?? this.#own(p, 'solve', '')))
    const says = testing
      ? right
        ? ''
        : t('A fresh problem of this kind comes at the end of the test, and the kind comes back tomorrow.')
      : !right
        ? t('Again today until right, then tomorrow.')
        : retry
          ? t('Back tomorrow.')
          : backIn(lost ? nextOf(record.list?.[p.id]) : nextOf(kindLines(record, p.kind)), day)
    // Read as wrong by the app, then counted as right by the learner (#doubt).
    const byMark = right && typed && wrote !== ''
    const taught = right || lost ? undefined : this.taught(p.kind)
    const steps = [
      !right && lost && h('p', { key: 'read' }, readAgain(lostOf(p))),
      taught &&
        h('p', { key: 'taught', class: 'q-taught' }, t('Read how it works:'), ' ', h('a', { href: linkTo(taught.to) }, taught.title)),
      !lost && lines({ lines: p.solution, under: p.prompt, figures: this.figures, key: `${phase}-solution` })
    ]
    return [
      // Nothing typed: the learner asked for the answer, and is not told they were wrong.
      outcome({
        right: !right && !lost && (typed ? !wrote : this.gaveUp === p.id) ? null : right,
        wrote,
        answer: answer && (this.setAnswer ?? (q => rich(q.answer)))(p),
        when: says,
        figure: drawing,
        ...(byMark ? { word: t('Right, by your mark.') } : {})
      }),
      right || lost ? steps : h('div', { key: 'steps', 'data-next': '' }, steps),
      actionsAs(
        'marked',
        !testing &&
          (lost || byMark || !(this.checked(p) || typed)) &&
          choice({
            key: 'change',
            label: right ? t('Change the last mark to Wrong') : t('Change the last mark to Right'),
            onPress: () => this.#change(p)
          }),
        choice({
          key: 'next',
          primary: true,
          label: t('Next'),
          onPress: () => {
            if (wrote) this.send({ t: 'draft', id: `own:${p.id}`, text: '' })
            this.send({ t: 'mix-next' })
            this.focusSoon('h3')
          }
        })
      )
    ]
  }

  view() {
    const now = this.standing()
    const { record, day, current, phase, testing, marked } = now
    if (!current) {
      const sat = Object.values(record.tests ?? {}).some(x => x?.done === day)
      if (now.answers.length || sat) return this.#end(now, sat)
      return emptyDay(record)
    }
    const { tied, drawing } = this.#figure(current, marked || phase === 'shown')
    // On a phone an answered question's drawing stands under its verdict, in the first part.
    const under = marked && !WIDE.matches
    return step(
      [
        h('h3', { key: 'place', class: 'sr-only', tabindex: '-1' }, this.#place(now)),
        this.#ask(current, tied),
        !under && drawing,
        marked
          ? this.#inParts(`${current.id}-${phase}`, this.#marked(current, now, under && drawing))
          : phase === 'proof' && !isLost(current)
            ? this.#inParts(`${current.id}-${phase}`, this.#own(current, phase, day))
            : phase === 'shown' && !isLost(current)
              ? this.#inParts(`${current.id}-${phase}`, this.#solve(current, day, true, testing))
              : this.#solve(current, day, false, testing)
      ],
      { key: current.id }
    )
  }

  /**
   * The day's end: what was right and wrong, the unit's sign filled by it, what is asked again
   * tomorrow, and Finish. Past the day's 20 the learner may go on.
   * @param {ReturnType<AeMixedPractice['standing']>} now
   * @param {boolean} sat a section test ended today
   */
  #end({ answers, due }, sat) {
    const wrong = answers.filter(a => !a.right)
    return dayEnd({
      right: answers.length - wrong.length,
      wrong: wrong.length,
      state: answers.map(a => (a.right ? 'd' : 'x')).join('') || 'd',
      notes: sat ? [t('The section test is done.')] : [],
      rows: wrong.flatMap(a => (a.kind && this.taught(a.kind)) ?? []),
      onMore: due.length === 0 ? undefined : () => {
        this.goneOn = answers.length
        this.update()
        this.focusSoon('h3')
      }
    })
  }
}
customElements.define('ae-mixed-practice', AeMixedPractice)

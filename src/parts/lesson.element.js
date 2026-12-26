// Hides: a lesson on one sheet, from its first idea to its last exercise, one step at a time. The step
// is the one the record stands on (kernel/lesson.logic.js); every move is one the unit's session
// already knew, so the record keeps no place of its own. Back looks at what is behind, with
// everything shown. It holds the page's title and step, its one live region, Enter for the one main
// action, and focus after a move. Its styles are in lesson.css.
import { markSentence, pointed } from '../kernel/answer.logic.js'
import { parse, readMessage } from '../kernel/answer-syntax.logic.js'
import { numberOf } from '../kernel/gap.logic.js'
import { InvariantError, unreachable } from '../kernel/invariant.logic.js'
import { isBehind, proofWaits, runKeys, shut, standsAt, stepOfItem, stepsOf } from '../kernel/lesson.logic.js'
import { linksOf } from '../kernel/links.logic.js'
import { dayName } from '../kernel/days.logic.js'
import { spoken } from '../kernel/maths-text.logic.js'
import { TRY_AGAIN } from '../kernel/maths-session.logic.js'
import { placeOf } from '../kernel/practice.logic.js'
import { isDone, isRead, isSeen, optionalStatement, proofLines } from '../kernel/proofs.logic.js'
import { allowsCalculator, hidden, kindFacts, stageProblem } from '../kernel/steps.logic.js'
import { numeral, t, tn } from '../kernel/text.logic.js'
import { STUCK, formLine } from './answer.dom.js'
import { clock, today } from './clock.dom.js'
import { EVENTS, emit } from './events.dom.js'
import { chevron } from './icons.dom.js'
import { report, standAt } from './letter.dom.js'
import { linkTo } from './links.dom.js'
import { LAST, VERDICT, fitIdea, fitMissed } from './lesson-fit.dom.js'
import { paint } from './lesson-paint.dom.js'
import { askStep, exampleStep, ideaStep, picturesOf, proofStep, restStep, toldStep } from './lesson-steps.dom.js'
import { lessonFigure, rich } from './maths-screens.dom.js'
import { practiceOf, proofsOf, sayCorrected } from './maths-steps.dom.js'
import { outcome } from './outcome.dom.js'
import { pageAt } from './page-index.dom.js'
import { StepScreen, TRY_FIRST, pathNow, say, studyStore } from './study.dom.js'
import { fill, h } from './view.dom.js'

/**
 * A lesson as its unit hands it over: the topic and its problems, and how the unit answers, sets
 * and draws. A unit gives only what it has.
 * @typedef {Readonly<{
 *   topic: import('../kernel/maths-decode.logic.js').MathsTopic & Partial<Pick<import('../kernel/proofs-decode.logic.js').ProofTopic, 'proofs' | 'prove'>>,
 *   bank: readonly import('../kernel/maths-decode.logic.js').BankProblem[],
 *   figures: import('../kernel/maths-decode.logic.js').Figures,
 *   send: import('./maths-steps.dom.js').Send,
 *   sendProof?: import('./maths-steps.dom.js').ProofsSend,
 *   gap: (concrete: string) => import('../kernel/gap.logic.js').Gap | null,
 *   ideaPicture?: (idea: import('../kernel/maths-decode.logic.js').Idea, hand: import('./lesson-steps.dom.js').Drawn) => import('./view.dom.js').Child,
 *   answerPicture?: (problem: import('../kernel/maths-decode.logic.js').PaperProblem, hand: import('./lesson-steps.dom.js').Drawn) => import('./view.dom.js').Child,
 *   check?: (problem: import('../kernel/maths-decode.logic.js').PaperProblem) => ((typed: string) => boolean) | null,
 *   wrongLine?: (problem: import('../kernel/maths-decode.logic.js').PaperProblem) => number | null,
 *   paper?: (problem: import('../kernel/maths-decode.logic.js').PaperProblem, lines: readonly import('../kernel/maths-decode.logic.js').WorkLine[]) => import('./lesson-steps.dom.js').Paper | null,
 *   given?: (problem: object) => readonly string[],
 *   setAnswer?: (problem: import('../kernel/maths-decode.logic.js').PaperProblem) => import('./view.dom.js').Child,
 *   setForm?: (words: string) => string,
 *   hideProofs?: (hidden: boolean) => void,
 *   proofsHidden?: boolean
 * }>} Course
 */
/** One button of the foot. @typedef {{ label: string, press: () => void }} Act */
/**
 * What a step shows and does: its words, its one main action (go), what may be done instead
 * (other), and whether the learner marks their own work (mark).
 * @typedef {{ body: import('./view.dom.js').Child, go?: Act, other?: Act, known?: Act, mark?: { wrong: () => void, right: () => void } }} Shown
 */
/** An exercise just answered, kept on the page until Next. @typedef {{ i: number, problem: import('../kernel/maths-decode.logic.js').PaperProblem, given: import('./lesson-steps.dom.js').Given }} Told */

const WIDE = matchMedia('(min-width: 62.5em)')
const POINTER = matchMedia('(hover: hover)')

export class AeLesson extends StepScreen {
  /** The page's slug. */
  slug = ''
  /** @type {Course | null} */
  course = null
  /** The step looked at, or null for the one the record stands on. @type {number | null} */
  at = null
  /** @type {Told | null} */
  told = null
  /** What is typed on the step in hand. */
  typed = ''
  /** What the answer checker could not read. */
  fault = ''
  /** Shown on the step in hand: the answer to mark, a proof's reason, a check. */
  open = false
  /** The step in hand is answered on this page: each idea's answer, by its place. @type {Map<number, import('./lesson-steps.dom.js').Given>} */
  ideas = new Map()
  /** The pause between two whole things. */
  resting = false
  /** The sentence of an idea that must be on the screen, and the pieces it is shown in. */
  from = 0
  /** @type {readonly (readonly [number, number])[]} */
  pieces = [[0, 1]]
  piece = 0
  /** What the live region says. */
  said = ''
  /** Whether more of the step is below. */
  more = false
  #study = studyStore()
  /** The address's item was read. */
  #item = false

  setup() {
    this.watch(this.#study)
    this.watch(clock)
    const hear = (/** @type {Event} */ e) => {
      const words = e instanceof CustomEvent ? [e.detail].flat().join('') : ''
      // A repeated line gets a trailing space, so the region changes and is spoken again.
      this.said = words === this.said ? `${words} ` : words
      this.update()
    }
    addEventListener(EVENTS.say, hear)
    const key = (/** @type {KeyboardEvent} */ e) => this.#enter(e)
    document.addEventListener('keydown', key)
    const later = () => this.update()
    document.fonts.addEventListener('loadingdone', later)
    WIDE.addEventListener('change', later)
    this.onLeave(() => {
      removeEventListener(EVENTS.say, hear)
      document.removeEventListener('keydown', key)
      document.fonts.removeEventListener('loadingdone', later)
      WIDE.removeEventListener('change', later)
    })
  }

  connectedCallback() {
    super.connectedCallback()
    const size = new ResizeObserver(() => requestAnimationFrame(() => this.isConnected && this.#place()))
    const sheet = this.querySelector('.lesson-sheet')
    if (sheet) size.observe(sheet)
    this.onLeave(() => size.disconnect())
    this.#focusStep()
    emit(EVENTS.pageReady)
  }

  /** Read the address again: a link to one item of this lesson opens its step. */
  reread() {
    this.#item = false
    this.#clear()
    this.update()
    this.#focusStep()
  }

  // ---------------------------------------------------------------- where the lesson stands

  get #c() {
    if (!this.course) throw new InvariantError('a lesson is drawn with its course')
    return this.course
  }

  /** The lesson as it is stepped through: without its proofs while they are hidden. */
  get #lesson() {
    const { topic, proofsHidden } = this.#c
    return proofsHidden ? { ...topic, proofs: [], prove: [] } : topic
  }

  get #record() {
    return { record: practiceOf(this.#study), proofs: proofsOf(this.#study), path: pathNow() }
  }

  /** The steps, the one the record stands on (their count once all are done), and the one shown. */
  #stand() {
    const lesson = this.#lesson
    const steps = stepsOf(lesson)
    const found = standsAt(lesson, steps, this.#record)
    const standing = found < 0 ? steps.length : found
    if (!this.#item) this.#readItem(lesson, steps, standing)
    const i = this.told?.i ?? this.at ?? (found < 0 ? 0 : found)
    const step = steps[i]
    if (!step) throw new InvariantError(`a lesson has a step ${i}`)
    return { lesson, steps, standing, i, step }
  }

  /** @param {import('../kernel/lesson.logic.js').Lesson} lesson @param {readonly import('../kernel/lesson.logic.js').Step[]} steps @param {number} standing */
  #readItem(lesson, steps, standing) {
    this.#item = true
    const id = new URLSearchParams(location.search).get('item')
    const { record, proofs, path } = this.#record
    const i = id ? stepOfItem(lesson, steps, id, record) : -1
    const step = steps[i]
    if (!step) return
    const kind = step.k === 'proof' || step.k === 'prove' ? undefined : lesson.kinds[step.n]
    // Proofs are read, and checked when due, beside the exercises; a statement once they are read.
    const apart = step.k === 'proof' || (step.k === 'prove' && (lesson.proofs ?? []).every(p => isRead(proofs.proofs?.[p.id])))
    if (i < standing || (apart && i !== standing)) this.at = i
    // A kind asked for that is still open is taken in hand, as turning to its page did.
    else if (kind && !shut(lesson, record) && record.retired?.[kind.id] === undefined)
      this.#c.send({ t: 'turn', key: runKeys(path).examples, at: step.n })
  }

  // ---------------------------------------------------------------- moves

  #clear() {
    this.at = null
    this.told = null
    this.resting = false
    this.typed = ''
    this.fault = ''
    this.open = false
    this.from = 0
    this.pieces = [[0, 1]]
    this.piece = 0
    this.#draft = ''
  }

  /** Draw the step now in hand from its top, and hand it focus. */
  #turned() {
    this.update()
    this.#focusStep()
  }

  /** Focus the field, where a keyboard is at hand, else the step's own heading. */
  #focusStep() {
    this.afterDraw(() => {
      const sheet = this.querySelector('.lesson-page')
      if (sheet) sheet.scrollTop = 0
      const field = POINTER.matches ? this.querySelector('.lesson-field') : null
      const to = field ?? this.querySelector('.lesson-page h2')
      if (to instanceof HTMLElement && !document.querySelector(':popover-open')) to.focus({ preventScroll: true })
    })
  }

  /** What a press opened, brought into view; focus stays on the foot's action, or goes to the verdict. */
  #revealed() {
    this.from = VERDICT
    this.afterDraw(() => {
      const all = this.querySelectorAll('.lesson-result .q-verdict, .lesson-result')
      const result = all[0] ?? [...this.querySelectorAll('.lesson-why')].at(-1)
      result?.scrollIntoView({ block: 'nearest' })
      const now = document.activeElement
      if (now && now !== document.body && this.contains(now) && now.closest('button')) return
      const to = this.querySelector('.lesson-act .btn-primary:not([data-mark])') ?? this.querySelector('.lesson-result .q-verdict') ?? this.querySelector('.lesson-page h2')
      if (to instanceof HTMLElement) to.focus({ preventScroll: true })
    })
  }

  /** On to the next piece, or the next step. */
  #next() {
    if (this.resting) {
      this.resting = false
      return this.#turned()
    }
    const after = this.pieces[this.piece + 1]
    if (after) {
      this.from = after[0]
      return this.#turned()
    }
    const { steps, standing, i, step } = this.#stand()
    const looking = this.told === null && i < standing
    if (looking) {
      this.#clear()
      if (i + 1 >= steps.length) return this.#leave()
      this.at = i + 1 === standing ? null : i + 1
      return this.#turned()
    }
    if (this.#commit(step, this.told)) return this.#passed(step, i)
    // The last idea is read and the problem to try first is not tried: it comes now.
    this.#clear()
    this.at = 0
    this.#turned()
  }

  /** A step done: the one the record now stands on, after a pause where the lesson has one. @param {import('../kernel/lesson.logic.js').Step} step @param {number} i */
  #passed(step, i) {
    this.#clear()
    const { steps, standing } = this.#stand()
    if (standing >= steps.length) return this.#leave()
    this.resting = step.rest && standing === i + 1
    this.#turned()
  }

  /** What leaving a step in hand writes; false where the problem to try first comes next. @param {import('../kernel/lesson.logic.js').Step} step @param {Told | null} told */
  #commit(step, told) {
    const { topic, send, bank } = this.#c
    const { record, path } = this.#record
    const keys = runKeys(path)
    const kind = topic.kinds[step.n]
    const toExamples = () => send({ t: 'turn', key: keys.examples, at: record.pages?.[keys.examples] ?? 0 })
    if (step.k === 'idea') {
      if (step.n + 1 < (topic.ideas?.length ?? 0)) send({ t: 'turn', key: keys.ideas, at: step.n + 1 })
      else if (shut(topic, record)) return false
      else toExamples()
    } else if (step.k === 'try') {
      if (record.pages?.[keys.ideas] === (topic.ideas?.length ?? 0) - 1) toExamples()
    } else if (step.k === 'example' && kind)
      send({ t: 'example-done', kind: kindFacts(kind, bank), inRecord: true, day: today() })
    else if (step.k === 'exercise' && kind && told?.given.right !== true)
      this.#answered(kind, false)
    return true
  }

  /** @param {import('../kernel/maths-decode.logic.js').Kind} kind @param {boolean} right */
  #answered(kind, right) {
    const { topic, bank, send } = this.#c
    send({ t: 'stage-answer', kind: kindFacts(kind, bank), inRecord: true, right, day: today(), topic: topic.slug })
  }

  #back() {
    const before = this.pieces[this.piece - 1]
    if (before && !this.resting) {
      this.from = before[0]
      return this.#turned()
    }
    const { steps, standing, i } = this.#stand()
    const to = i - 1
    const step = steps[to]
    if (!step) return
    this.#clear()
    this.from = LAST
    // While the ideas are read, the one in view is the one the record keeps.
    if (step.k === 'idea' && steps[standing]?.k === 'idea')
      this.#c.send({ t: 'turn', key: runKeys(pathNow()).ideas, at: step.n })
    else this.at = to
    this.#turned()
  }

  /** The lesson is done: back to its course. */
  #leave() {
    const unit = pageAt(this.slug)?.unit
    const link = document.createElement('a')
    link.href = linkTo(`/${unit?.slug ?? ''}`)
    this.append(link)
    link.click()
    link.remove()
  }

  /** Enter presses the one main action; it never marks one's own work. @param {KeyboardEvent} e */
  #enter(e) {
    if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if (document.querySelector(':popover-open')) return
    if (e.target instanceof Element && e.target.closest('button, a, textarea, select, summary, math, [role=region]')) return
    const go = this.querySelector('.lesson-act .btn-primary:not([data-mark])')
    if (!(go instanceof HTMLElement)) return
    e.preventDefault()
    go.click()
  }

  // ---------------------------------------------------------------- what is typed

  /** The key a typed answer is kept under until it is checked. */
  #draft = ''

  /** @param {string} text */
  #type(text) {
    this.typed = text
    this.fault = ''
    if (this.#draft) this.#c.send({ t: 'draft', id: this.#draft, text })
    this.update()
  }

  /** A sign the phone's keyboard hides, put where the caret is. @param {string} sign */
  #key(sign) {
    const field = this.querySelector('.lesson-field')
    if (!(field instanceof HTMLInputElement)) return
    field.setRangeText(sign, field.selectionStart ?? 0, field.selectionEnd ?? 0, 'end')
    field.focus()
    this.#type(field.value)
  }

  /** Check pressed on an empty field: the field takes focus and nothing counts. */
  #empty() {
    if (this.typed.trim()) return false
    const field = this.querySelector('.lesson-field')
    if (field instanceof HTMLElement) field.focus()
    say(t('Type your answer first.'))
    return true
  }

  // ---------------------------------------------------------------- the steps

  /** @param {number} n @param {boolean} behind @returns {Shown} */
  #idea(n, behind) {
    const { topic, figures, gap: find, ideaPicture } = this.#c
    const idea = topic.ideas?.[n]
    if (!idea) throw new InvariantError(`a lesson has an idea ${n}`)
    const gap = idea.concrete ? find(idea.concrete) : null
    const given = this.ideas.get(n) ?? (behind ? { typed: '', right: null } : null)
    const open = gap === null || given !== null
    this.#draft = ''
    const answer = (/** @type {import('./lesson-steps.dom.js').Given} */ got) => {
      this.ideas.set(n, got)
      say(got.right ? t('Right.') : `${got.right === false ? `${t('Wrong.')} ` : ''}${t('The answer: {answer}', { answer: gap?.value ?? '' })}`)
      this.#revealed()
    }
    /** @type {import('./lesson-steps.dom.js').Drawn} */
    const hand = { told: open, typed: given?.typed ?? this.typed, onType: text => this.#type(text) }
    const body = ideaStep({ idea, gap, given, hand, picture: ideaPicture?.(idea, hand) ?? lessonFigure(idea.figure, figures) })
    if (open || gap === null) return { body }
    const check = () => {
      if (this.#empty()) return
      const typed = this.typed.trim()
      const value = numberOf(pointed(typed.replace(/[\s,](?=\d{3}(?!\d))/g, '').replace(/\s*\/\s*/, '/')))
      answer({ typed, right: Math.abs(value - numberOf(gap.value)) < 1e-9 })
    }
    return {
      body,
      go: { label: t('Check'), press: check },
      other: { label: STUCK, press: () => answer({ typed: '', right: null }) }
    }
  }

  /** @param {import('../kernel/maths-decode.logic.js').Kind} kind @param {number} n the form @param {boolean} behind @returns {Shown} */
  #example(kind, n, behind) {
    const { figures, given, send, topic } = this.#c
    const example = kind.forms[n]?.example
    if (!example) throw new InvariantError(`kind ${kind.id} has a form ${n}`)
    const record = this.#record.record
    // Lines with no reason of their own ask for none.
    const open = behind || Boolean(placeOf(record, kind.id).open) || !example.lines.some(l => l.reason)
    const body = exampleStep({ example, given: given?.(example) ?? [], open, figures })
    if (open) return { body }
    return {
      body,
      go: {
        label: t('Show the reasons'),
        press: () => {
          send({ t: 'stage-open', kind: kind.id, day: today() })
          this.#focusStep()
        }
      },
      ...(record.stage?.[kind.id] ? {} : { known: this.#known(topic.kinds.indexOf(kind)) })
    }
  }

  /** "I already know this": the kind's problems alone, in place of its worked example. @param {number} n @returns {Act} */
  #known(n) {
    return {
      label: t('I already know this'),
      press: () => {
        const { topic, bank, send } = this.#c
        const kind = topic.kinds[n]
        if (!kind) return
        send({ t: 'known-start', kind: kindFacts(kind, bank), inRecord: true, day: today() })
        this.#clear()
        this.#turned()
      }
    }
  }

  /**
   * A problem: asked, or shown with its answer.
   * @param {{
   *   problem: import('../kernel/maths-decode.logic.js').PaperProblem, lines: readonly import('../kernel/maths-decode.logic.js').WorkLine[], hide: number,
   *   first?: import('./view.dom.js').Child, given: import('./lesson-steps.dom.js').Given | null, open: boolean, draft: string,
   *   onOpen: () => void, onRight: (typed: string) => void, onWrong: (typed: string, known: boolean) => void
   * }} p `given`: its answer; `open`: its answer is shown, to be marked
   * @returns {Shown}
   */
  #problem({ problem, lines, hide, first = null, given, open, draft, onOpen, onRight, onWrong }) {
    const c = this.#c
    const wrongLine = c.wrongLine?.(problem) ?? null
    const checks = wrongLine === null ? (c.check?.(problem) ?? null) : null
    const paper = c.paper?.(problem, lines) ?? null
    const told = given !== null || open
    if (!told && this.#draft !== draft) {
      this.#draft = draft
      this.typed = practiceOf(this.#study).draft?.[draft] ?? ''
    }
    /** @type {import('./lesson-steps.dom.js').Drawn} */
    const hand = { told, typed: given?.typed ?? this.typed, onType: text => this.#type(text) }
    const setAnswer = c.setAnswer ?? (q => rich(q.answer))
    const shown = told ? lines : lines.slice(0, Math.max(0, lines.length - hide))
    /** @type {import('./lesson-steps.dom.js').AskedProblem} */
    const exercise = {
      problem, lines, hide, first, paper, wrongLine, hand,
      given: c.given?.(problem) ?? [],
      calc: allowsCalculator(problem, c.bank),
      typed: checks !== null,
      answer: setAnswer(problem),
      form: formLine(problem, setAnswer, c.setForm ?? (w => w), 'form'),
      picture: c.answerPicture?.(problem, hand) ?? picturesOf(shown, problem.figure, c.figures, !told),
      fault: this.fault,
      onKey: sign => this.#key(sign)
    }
    const when = paper?.when ?? (wrongLine === null ? markSentence(problem.form) : t('Right when your line written right says the same as this one.'))
    if (given) return { body: toldStep(exercise, given, when) }
    if (open)
      return {
        body: toldStep(exercise, null, when),
        mark: { right: () => onRight(''), wrong: () => onWrong('', true) }
      }
    const typedHere = checks !== null || wrongLine !== null
    return {
      body: askStep(exercise),
      go: { label: typedHere ? t('Check') : t('Show'), press: () => this.#check({ problem, checks, wrongLine, said: paper?.said, draft, onOpen, onRight, onWrong }) },
      ...(typedHere ? { other: { label: STUCK, press: () => onWrong((this.#taken(draft), ''), false) } } : {})
    }
  }

  /** What was typed, taken off the page: its draft is kept no longer. @param {string} draft */
  #taken(draft) {
    const typed = this.typed
    this.#draft = ''
    this.#c.send({ t: 'draft', id: draft, text: '' })
    return typed
  }

  /**
   * Check what was typed, or show the answer of a problem the learner marks.
   * @param {{
   *   problem: import('../kernel/maths-decode.logic.js').PaperProblem, checks: ((typed: string) => boolean) | null,
   *   wrongLine: number | null, said: string | undefined, draft: string,
   *   onOpen: () => void, onRight: (typed: string) => void, onWrong: (typed: string, known: boolean) => void
   * }} p
   */
  #check({ problem, checks, wrongLine, said, draft, onOpen, onRight, onWrong }) {
    if (checks === null && wrongLine === null) {
      say(said ?? t('The answer: {answer}', { answer: spoken(problem.answer) }))
      return onOpen()
    }
    if (this.#empty()) return
    if (wrongLine !== null) {
      const line = /^(?:line\s*)?(\d+)$/i.exec(this.typed.trim())?.[1]
      if (line === undefined) return this.#faulty(t('Type the number of the wrong line, as in 3.'))
      if (Number(line) !== wrongLine) return onWrong(this.#taken(draft), true)
      this.#taken(draft)
      say(t('That is the wrong line. Its line written right is below.'))
      return onOpen()
    }
    const pairs = parse(this.typed)
    if (!pairs.ok && this.typed.split(/[([]/).length !== this.typed.split(/[)\]]/).length) return this.#faulty(readMessage(pairs.error))
    if (checks?.(this.typed)) onRight(this.#taken(draft))
    else onWrong(this.#taken(draft), true)
  }

  /** The answer cannot be read: it says why, and nothing counts. @param {string} why */
  #faulty(why) {
    this.fault = why
    this.update()
  }

  /** The problem to try before the lesson. @param {number} i @returns {Shown} */
  #try(i) {
    const { topic, send } = this.#c
    const bare = topic.bare
    if (!bare) throw new InvariantError('a lesson has a problem to try first')
    const gate = this.#record.record.gate ?? {}
    const tried = gate[topic.slug]
    const first = !Object.keys(gate).some(slug => slug !== topic.slug)
    const done = (/** @type {string} */ typed, /** @type {boolean | null} */ right) => {
      this.told = { i, problem: bare, given: { typed, right } }
      this.open = false
      sayCorrected(send({ t: 'tried', topic: topic.slug, right: right === true, day: today() }), bare.answer)
      this.#revealed()
    }
    const shown = this.#problem({
      problem: bare,
      lines: bare.solution,
      hide: bare.solution.length,
      first: h('p', { key: 'first', class: 'lesson-name' }, first ? TRY_FIRST : t('Try it on paper before you see the method.')),
      given: this.told?.given ?? (tried ? { typed: '', right: null } : null),
      open: this.open,
      draft: `${topic.slug}/try`,
      onOpen: () => {
        this.open = true
        this.#revealed()
      },
      onRight: typed => done(typed, true),
      onWrong: (typed, known) => done(typed, known ? false : null)
    })
    return shown.go && topic.kinds[0]?.forms.length ? { ...shown, known: this.#known(0) } : shown
  }

  /** @param {import('../kernel/lesson.logic.js').Step} step @param {number} i @param {import('../kernel/maths-decode.logic.js').Kind} kind @param {boolean} behind @returns {Shown} */
  #exercise(step, i, kind, behind) {
    const { bank, send } = this.#c
    const st = placeOf(this.#record.record, kind.id)
    const told = this.told
    const problem = told?.problem ?? (behind ? kind.forms[step.form]?.fade[step.fade] : stageProblem(kind, st, bank))
    if (!problem) throw new InvariantError(`kind ${kind.id} has a problem for its stage`)
    const lines = problem.lines ?? problem.solution ?? []
    const draft = `${kind.id}/${st.problem ?? ''}`
    const alone = !behind && !told && st.alone
    return this.#problem({
      problem,
      lines,
      hide: hidden(step.fade === 0 ? 2 : step.fade === 1 ? 3 : 4, lines.length),
      first: alone && h('p', { key: 'first', class: 'lesson-name' }, t('Solve it alone. Right at the first try, and you skip the worked example.')),
      given: told?.given ?? (behind ? { typed: '', right: null } : st.shown ? { typed: '', right: false } : null),
      open: Boolean(st.open),
      draft,
      onOpen: () => {
        send({ t: 'stage-open', kind: kind.id, day: today() })
        this.#revealed()
      },
      // Right moves the record on at once; the problem stays on the page until Next.
      onRight: typed => {
        this.told = { i, problem, given: { typed, right: true } }
        this.#answered(kind, true)
        this.#revealed()
      },
      onWrong: (typed, known) => {
        this.told = { i, problem, given: { typed, right: known ? false : null } }
        sayCorrected(send({ t: 'stage-wrong', kind: kind.id, day: today() }), problem.answer)
        this.#revealed()
      }
    })
  }

  /** An idea with no method: said in one's own words, with an example of one's own. @param {import('../kernel/maths-decode.logic.js').Kind} kind @param {number} n @returns {Shown} */
  #state(kind, n) {
    const { topic, send } = this.#c
    const { i, step } = this.#stand()
    const { record } = this.#record
    const retired = record.retired?.[kind.id]
    const idea = topic.ideas?.[n]
    const head = h('h2', { key: 'question', class: 'lesson-q', tabindex: '-1' }, t('State the idea in your own words: aloud, on paper, or in the box. Give one example of your own that the text above does not show.'))
    const name = idea && h('p', { key: 'first', class: 'lesson-name' }, rich(idea.name))
    if (retired)
      return { body: [name, head, h('p', { key: 'todo', class: 'lesson-todo' }, t('You stated this idea on {day}. Its problems now come in mixed practice.', { day: dayName(retired) }))] }
    const failed = !this.open && record.stage?.[kind.id]?.day
    const marked = (/** @type {boolean} */ right) => {
      this.open = false
      send({ t: right ? 'idea-right' : 'idea-wrong', kind: kind.id, day: today() })
      if (right) this.#passed(step, i)
      else this.#turned()
    }
    const body = [
      name,
      failed && outcome({ right: false, when: TRY_AGAIN }),
      head,
      h('textarea', {
        key: 'box',
        class: 'field lesson-box',
        rows: '4',
        'aria-label': t('The idea and your example (optional)'),
        '.value': record.draft?.[kind.id] ?? '',
        oninput: (/** @type {Event} */ e) => {
          if (e.target instanceof HTMLTextAreaElement) send({ t: 'draft', id: kind.id, text: e.target.value })
        }
      }),
      this.open && h('p', { key: 'when', class: 'lesson-todo lesson-result' }, t('Right when your example holds, checked line by line against the definition.'))
    ]
    if (this.open) return { body, mark: { right: () => marked(true), wrong: () => marked(false) } }
    return { body, go: { label: t('Show the check'), press: () => {
      this.open = true
      this.#revealed()
    } } }
  }

  /** The unit's way to make a move on a proof. */
  get #prove() {
    const send = this.#c.sendProof
    if (!send) throw new InvariantError('a lesson with proofs has a way to send their moves')
    return send
  }

  /** @param {number} n @returns {Shown} */
  #proof(n) {
    const { topic, figures } = this.#c
    const proof = topic.proofs?.[n]
    if (!proof) throw new InvariantError(`a lesson has a proof ${n}`)
    const rec = this.#record.proofs.proofs?.[proof.id]
    const picture = (/** @type {number} */ lines) => picturesOf(proof.lines.slice(0, lines).map(l => ({ step: '', ...(l.figure ? { figure: l.figure } : {}) })), proof.figure, figures)
    const idea = h('p', { key: 'idea', class: 'lesson-line' }, fill(t('The main idea: {idea}'), { idea: rich(proof.idea) }))
    if (!isRead(rec)) return this.#reading(proof, rec?.reading ?? { line: 0, wrong: [] }, picture)
    const all = proof.lines.length
    if (!proofWaits(this.#record.proofs, proof.id, today())) {
      const next = dayName(proofLines(rec).at(-1)?.next ?? '')
      return { body: proofStep(proof.statement, `${rec.known ? `${t('You know it.')} ` : ''}${t('Its next check is on {day}.', { day: next })}`, proof.lines, all, picture(all), idea) }
    }
    const checked = (/** @type {boolean} */ right) => {
      this.#prove({ t: 'proof-check', proof: proof.id, right, day: today() })
      this.open = false
      this.#turned()
    }
    const forced = !rec.checks.length && rec.wrong.length > 0
    const ask = t('Say the main idea, then the reason for every line, before you look.')
    if (!this.open) {
      const why = forced && h('p', { key: 'forced', class: 'lesson-todo' }, tn(
        'When you read the proof, you gave the wrong reason for line {lines}. That line makes this check wrong. Read the proof again, line by line.',
        'When you read the proof, you gave the wrong reason for lines {lines}. Those lines make this check wrong. Read the proof again, line by line.',
        { n: rec.wrong.length, lines: rec.wrong.map(x => numeral(x)).join(', ') }))
      return {
        body: proofStep(proof.statement, ask, [], 0, null, why),
        go: { label: t('Show the idea and the reasons'), press: () => {
          this.open = true
          say(t('The main idea: {idea}', { idea: spoken(proof.idea) }))
          this.#focusStep()
        } }
      }
    }
    const when = !forced && h('p', { key: 'when', class: 'lesson-todo' }, t('Right when you knew the main idea and every reason.'))
    const body = proofStep(proof.statement, ask, proof.lines, all, picture(all), when, idea)
    return forced
      ? { body, go: { label: t('Done'), press: () => checked(false) } }
      : { body, mark: { right: () => checked(true), wrong: () => checked(false) } }
  }

  /**
   * A proof read line by line: each line's reason said before it is shown.
   * @param {import('../kernel/proofs-decode.logic.js').Proof} proof
   * @param {Readonly<{ line: number, wrong: readonly number[] }>} reading
   * @param {(lines: number) => import('./view.dom.js').Child} picture
   * @returns {Shown}
   */
  #reading(proof, reading, picture) {
    const ended = reading.line >= proof.lines.length
    const lines = proof.lines.slice(0, reading.line + 1)
    const line = lines[reading.line]
    const ask = t('After each line, say aloud why it follows.')
    const show = (/** @type {import('./view.dom.js').Child} */ after) =>
      proofStep(proof.statement, ask, lines, reading.line + (this.open ? 1 : 0), picture(lines.length), after)
    if (ended || !line)
      return {
        body: show(h('p', { key: 'when', class: 'lesson-line lesson-result' }, t('Say the main idea in one sentence.'))),
        go: { label: t('Done'), press: () => {
          const { i, step } = this.#stand()
          this.#prove({ t: 'proof-read', proof: proof.id, day: today() })
          this.#passed(step, i)
        } }
      }
    const next = (/** @type {boolean} */ right) => {
      this.#prove({ t: 'proof-line', proof: proof.id, right })
      this.open = false
      this.#revealed()
    }
    if (this.open)
      return {
        body: show(h('p', { key: 'when', class: 'lesson-todo lesson-result' }, t('Right when the reason you said names the same fact as the reason shown, in your own words.'))),
        mark: { right: () => next(true), wrong: () => next(false) }
      }
    return { body: show(null), go: { label: t('Show the reason'), press: () => {
      this.open = true
      say(t('The reason: {reason}', { reason: spoken(line.reason) }))
      this.#revealed()
    } } }
  }

  /** @param {number} n @returns {Shown} */
  #statement(n) {
    const prove = this.#c.topic.prove ?? []
    const s = prove[n]
    if (!s) throw new InvariantError(`a lesson has a statement ${n}`)
    const proved = this.#record.proofs.proved
    const rec = proved?.[s.id]
    const to = (/** @type {import('../kernel/proofs-decode.logic.js').ProvePhase} */ phase) => () => {
      this.#prove({ t: 'prove-phase', statement: s.id, phase })
      this.#turned()
    }
    const published = s.check.proof.map(l => ({ line: l.line, reason: l.reason }))
    const show = (/** @type {string} */ ask, /** @type {boolean} */ whole = false, /** @type {import('./view.dom.js').Child} */ after = null, /** @type {import('./view.dom.js').Child} */ before = null) =>
      proofStep(s.statement, ask, whole ? published : [], published.length, null, after, before)
    if (isDone(rec)) return { body: show(t('You proved this on {day}.', { day: dayName(rec.done) }), true) }
    if (isSeen(rec)) return { body: show(t('You found no fix on {day}, so you move on from this statement. Read the published proof.', { day: dayName(rec.seen) }), true) }
    const optional = optionalStatement(s, prove, proved) &&
      h('p', { key: 'optional', class: 'lesson-todo' }, t('Optional. You have proved a statement of this method, and the topic asks for one per method.'))
    const phase = rec?.phase ?? 'write'
    switch (phase) {
      case 'write':
        return { body: show(t('Write the proof on paper, with the reason for each line beside it.'), false, optional), go: { label: t('Done'), press: to('structure') } }
      case 'structure':
        return {
          body: show(t('Right when your proof proves this statement, not its converse, and covers every case.')),
          mark: { wrong: to('fix'), right: to('compare') }
        }
      case 'fix':
        return {
          body: show(t('Fix it on paper, then check it again.')),
          go: { label: t('Done'), press: to('structure') },
          other: { label: t('I cannot fix it: show the proof'), press: () => {
            this.#prove({ t: 'prove-giveup', statement: s, prove, day: today() })
            this.at = this.#stand().steps.findIndex(x => x.k === 'prove' && x.n === n)
            this.#turned()
          } }
        }
      case 'compare':
        return {
          body: show(
            t('Compare your proof line by line with the published proof. A line fails when you cannot state its reason. A line also fails when no fact from this lesson or an earlier one justifies it. A proof by another route passes.'),
            true,
            h('p', { key: 'when', class: 'lesson-todo' }, t('Right when every line passed.')),
            s.check.uses && h('p', { key: 'uses', class: 'lesson-line' }, fill(t('The facts the proof may use: {facts}'), { facts: rich(s.check.uses) }))
          ),
          mark: { wrong: to('fix'), right: () => {
            const { i, step } = this.#stand()
            this.#prove({ t: 'prove-done', statement: s.id, day: today() })
            this.#passed(step, i)
          } }
        }
      default:
        return unreachable(phase)
    }
  }

  /** @param {import('../kernel/lesson.logic.js').Step} step @param {number} i @param {number} standing @returns {Shown} */
  #shown(step, i, standing) {
    const { topic } = this.#c
    const { record, proofs } = this.#record
    const behind = this.told === null && (i < standing || isBehind(topic, step, { record, proofs }))
    const kind = topic.kinds[step.n]
    switch (step.k) {
      case 'try':
        return this.#try(i)
      case 'idea':
        return this.#idea(step.n, behind)
      case 'proof':
        return this.#proof(step.n)
      case 'prove':
        return this.#statement(step.n)
      case 'example':
      case 'exercise':
      case 'state':
        if (!kind) throw new InvariantError(`a lesson has a kind ${step.n}`)
        return step.k === 'example' ? this.#example(kind, step.form, behind) : step.k === 'exercise' ? this.#exercise(step, i, kind, behind) : this.#state(kind, step.n)
      default:
        return unreachable(step.k)
    }
  }

  // ---------------------------------------------------------------- the page

  /** After each draw: an idea is laid on its sheet, an example's quantities take their colours. */
  drawn() {
    super.drawn()
    const page = this.querySelector('.lesson-page')
    if (!(page instanceof HTMLElement)) return
    const idea = page.querySelector('.lesson-cols') !== null && !this.resting
    /** @type {ReturnType<typeof fitIdea>} */
    const { pieces, at } = idea ? fitIdea(page, this.from, WIDE.matches) : fitMissed(page, this.from)
    const changed = at !== this.piece || JSON.stringify(pieces) !== JSON.stringify(this.pieces)
    this.pieces = pieces
    this.piece = at
    this.#colour(page)
    this.#place()
    if (changed) return this.update()
    // The bar says where the reader stands, and so does a report.
    const { steps, i } = this.#stand()
    standAt(this.#words(this.resting ? i : i + 1, steps.length))
  }

  /** The title and the step, as the bar says them. @param {number} n @param {number} total */
  #words(n, total) {
    const gaps = { title: pageAt(this.slug)?.title ?? '', n, total, part: this.piece + 1, parts: this.pieces.length }
    return this.pieces.length > 1 && !this.resting
      ? t('{title}, step {n} of {total}, part {part} of {parts}', gaps)
      : t('{title}, step {n} of {total}', gaps)
  }

  /** @param {HTMLElement} page */
  #colour(page) {
    if (!page.matches('[data-links]')) return
    const words = [...page.querySelectorAll('.lesson-line')]
    if (words.length && this.#links) paint(page, this.#links)
  }

  /** The colours of the step in view. @type {ReturnType<typeof linksOf> | null} */
  #links = null

  /** The mark that more of the step is below, and that some is above. */
  #place() {
    const page = this.querySelector('.lesson-page')
    if (!page) return
    const more = page.scrollHeight - page.clientHeight - page.scrollTop > 6
    page.toggleAttribute('data-more', more)
    page.toggleAttribute('data-above', page.scrollTop > 4)
    // A step taller than the card is reached by the keyboard, so that the arrow keys move it.
    if (page.scrollHeight > page.clientHeight) page.setAttribute('tabindex', '0')
    else page.removeAttribute('tabindex')
  }

  /** The foot: Back, what may be done instead, and the one thing to do, each in its own place. @param {Shown} shown @param {number} i @param {boolean} last */
  #foot({ go, other, known, mark }, i, last) {
    const cut = this.pieces.length > this.piece + 1
    const act = (/** @type {string} */ key, /** @type {string} */ kind, /** @type {Act} */ a, own = false) =>
      h('button', { key, type: 'button', class: `btn ${kind}`, 'data-act': key, 'data-mark': own ? '' : null, onclick: a.press }, a.label)
    const next = { label: last && !cut ? t('Back to the course') : t('Next'), press: () => this.#next() }
    const back = (i > 0 || this.piece > 0) && act('back', 'btn-quiet', { label: t('Back'), press: () => this.#back() })
    return h('footer', { class: 'lesson-act' },
      chevron(),
      this.resting
        ? act('main', 'btn-primary', { label: t('Go on'), press: () => this.#next() })
        : mark && !cut
          ? [act('right', 'btn-primary', { label: t('Right'), press: mark.right }, true), act('other', 'btn-quiet', { label: t('Wrong'), press: mark.wrong }, true)]
          : [act('main', 'btn-primary', (!cut && go) || next), !cut && other && act('other', 'btn-quiet', other), !cut && known && act('known', 'btn-quiet', known)],
      !this.resting && !(mark && !cut) && back,
      report())
  }

  /** The switch that hides every proof of the course, or shows them again. @param {import('../kernel/lesson.logic.js').Step} step @param {boolean} last */
  #proofSwitch(step, last) {
    const { hideProofs, proofsHidden, topic } = this.#c
    if (!hideProofs || !(topic.proofs?.length || topic.prove?.length)) return null
    const button = (/** @type {string} */ label, /** @type {boolean} */ hide) =>
      h('button', { type: 'button', class: 'btn', onclick: () => {
        this.#clear()
        hideProofs(hide)
      } }, label)
    if (proofsHidden) return last && h('p', { key: 'proofs', class: 'lesson-switch' }, t('Proofs are hidden in every topic.'), ' ', button(t('Show proofs'), false))
    return (step.k === 'proof' || step.k === 'prove') && h('p', { key: 'proofs', class: 'lesson-switch' }, button(t('Hide all proofs'), true))
  }

  view() {
    const page = pageAt(this.slug)
    if (!page) throw new InvariantError(`no page at ${this.slug}`)
    const { steps, standing, i, step } = this.#stand()
    const last = i === steps.length - 1
    const shown = this.resting ? { body: restStep() } : this.#shown(step, i, standing)
    const links = step.k === 'example' || (step.k === 'exercise' && !shown.go)
    this.#links = links && !this.resting ? this.#linksOf(step) : null
    const unit = page.unit.className ? ` ${page.unit.className}` : ''
    return h('main', { id: 'main', tabindex: '-1', class: `study lesson lrn${unit}`, 'data-step': this.resting ? 'rest' : step.k },
      h('h1', { class: 'sr-only' }, page.title),
      h('p', { class: 'sr-only', role: 'status' }, this.said),
      h('div', { class: 'lesson-sheet' },
        h('div', { key: this.resting ? 'rest' : `step-${i}-${this.#problemKey(step)}`, class: 'lesson-page', 'data-links': links ? '' : null, onscroll: () => this.#place() },
          shown.body,
          !this.resting && this.#proofSwitch(step, last)),
        this.#foot(shown, i, last)))
  }

  /** A new problem is new nodes, never the last one's mathematics. @param {import('../kernel/lesson.logic.js').Step} step */
  #problemKey(step) {
    if (step.k !== 'exercise') return ''
    const kind = this.#c.topic.kinds[step.n]
    return this.told ? this.#asked : (this.#asked = kind ? (placeOf(this.#record.record, kind.id).problem ?? '') : '')
  }

  /** The problem last asked, whose nodes its answer keeps. */
  #asked = ''

  /** @param {import('../kernel/lesson.logic.js').Step} step */
  #linksOf(step) {
    const kind = this.#c.topic.kinds[step.n]
    const text = (/** @type {readonly import('../kernel/maths-decode.logic.js').WorkLine[]} */ ls) => ls.map(l => (typeof l === 'string' ? l : l.step))
    if (step.k === 'example') {
      const example = kind?.forms[step.form]?.example
      return example ? linksOf(example.problem, text(example.lines)) : null
    }
    const problem = this.told?.problem ?? kind?.forms[step.form]?.fade[step.fade]
    return problem ? linksOf(problem.prompt, text(problem.lines ?? problem.solution ?? [])) : null
  }
}
customElements.define('ae-lesson', AeLesson)

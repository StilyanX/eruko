// Hides: the number-facts gate. Every fact of one operation, first untimed until each fact is
// right, then timed with no clock shown. The facts are asked one at a time; an untimed one is told
// right or wrong at once, a timed sheet says its errors at its end. A sheet with errors is followed by a sheet of only its
// missed facts, until each is right. The sheet in hand is kept in the facts record (`sheet`), so a
// reload or a break returns to it. A timed sheet's time is the time worked, and a pause over a
// minute counts as a minute.
import { dayName } from '../../../kernel/days.logic.js'
import {
  FACT_KEYS,
  SHEET_PAGE,
  allFactsPassed,
  factNext,
  factStep,
  factsPassed,
  sheetHeld,
  sheetMisses,
  slowSheet
} from '../../../kernel/facts.logic.js'
import { clock, today } from '../../../parts/clock.dom.js'
import { STUCK } from '../../../parts/answer.dom.js'
import { outcome } from '../../../parts/outcome.dom.js'
import { dayEnd } from '../../../parts/day-end.dom.js'
import { standAt } from '../../../parts/letter.dom.js'
import { StepScreen, actionsAs, choice, say, step } from '../../../parts/study.dom.js'
import { t, tn } from '../../../kernel/text.logic.js'
import { h } from '../../../parts/view.dom.js'
import { facts, factsNow, send } from '../core/session.dom.js'

/** @type {Readonly<Record<import('../../../kernel/facts.logic.js').Operation, string>>} */
const OPS = {
  addition: t('Addition'),
  subtraction: t('Subtraction'),
  multiplication: t('Multiplication'),
  division: t('Division')
}

/** @typedef {Readonly<Record<import('../../../kernel/facts.logic.js').Operation, string>>} OpLines */

/** The button that starts a sheet of the facts missed. @type {OpLines} */
const DRILL_MISSED = {
  addition: t('Drill the addition facts you missed'),
  subtraction: t('Drill the subtraction facts you missed'),
  multiplication: t('Drill the multiplication facts you missed'),
  division: t('Drill the division facts you missed')
}

/** The button that starts an untimed sheet. @type {OpLines} */
const START_UNTIMED = {
  addition: t('Start the untimed addition sheet'),
  subtraction: t('Start the untimed subtraction sheet'),
  multiplication: t('Start the untimed multiplication sheet'),
  division: t('Start the untimed division sheet')
}

/** The button that starts a timed sheet. @type {OpLines} */
const START_TIMED = {
  addition: t('Start the timed addition sheet'),
  subtraction: t('Start the timed subtraction sheet'),
  multiplication: t('Start the timed multiplication sheet'),
  division: t('Start the timed division sheet')
}

/** @param {number} seconds */
const minSec = seconds => t('{min} min {s} s', { min: Math.floor(seconds / 60), s: seconds % 60 })

/**
 * A sheet's heading: its operation, its kind and how many facts it holds.
 * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
 */
function sheetTitle(sheet) {
  const gaps = { op: OPS[sheet.op], n: sheet.rows.length }
  if (sheet.misses) return tn('{op}: the {n} fact you missed', '{op}: the {n} facts you missed', gaps)
  return sheet.timed
    ? tn('{op}: timed sheet, {n} fact', '{op}: timed sheet, {n} facts', gaps)
    : tn('{op}: untimed sheet, {n} fact', '{op}: untimed sheet, {n} facts', gaps)
}

/**
 * What follows a checked sheet, read from the record it left.
 * @param {import('../../../kernel/facts.logic.js').FactRecord | undefined} rec
 */
function nextSheet(rec) {
  if (rec?.misses?.length)
    return rec.missFrom === 'return'
      ? t('Tomorrow: only the facts you missed. Get them right and it stays passed.')
      : t('Next: only the facts you missed, until each is right.')
  if (rec?.clean && !factsPassed(rec))
    return rec.cleanSeconds === undefined
      ? t('Next: the timed sheet.')
      : t('Next: the timed sheet. It must take no longer than your untimed sheet: {time}.', {
          time: minSec(rec.cleanSeconds)
        })
  return ''
}

/**
 * Where one operation stands, in the plan.
 * @param {import('../../../kernel/facts.logic.js').FactsRecord} all
 * @param {import('../../../kernel/facts.logic.js').Operation} op
 * @param {string} day
 */
function standing(all, op, day) {
  const rec = all[op] ?? {}
  const step = factStep(all, op, day)
  if (rec.misses?.length) {
    const n = rec.misses.length
    const next = factNext(rec)
    if (step === 'misses') return tn('{n} fact you missed next.', '{n} facts you missed next.', { n })
    return next
      ? tn('{n} fact you missed, on {day}.', '{n} facts you missed, on {day}.', { n, day: dayName(next) })
      : tn('{n} fact you missed.', '{n} facts you missed.', { n })
  }
  if (factsPassed(rec)) {
    const next = factNext(rec)
    if (step === 'return') return t('Passed. Next sheet today.')
    return next ? t('Passed. Next sheet on {day}.', { day: dayName(next) }) : t('Passed.')
  }
  return rec.clean ? t('Timed sheet next.') : t('Untimed sheet next.')
}

/**
 * Why a timed sheet is asked again though it was done: it must take no longer than the untimed one.
 * @param {import('../../../kernel/facts.logic.js').FactsRecord[import('../../../kernel/facts.logic.js').Operation]} rec
 */
function times(rec) {
  const slow = rec?.clean && !rec.misses?.length && !factsPassed(rec) ? slowSheet(rec) : null
  return slow !== null && rec?.cleanSeconds !== undefined
    ? h('small', null, t('Untimed {untimed}, timed {timed}.', { untimed: minSec(rec.cleanSeconds), timed: minSec(slow) }))
    : null
}

/** What a fact given up holds: no digits, so it counts as an error, and no blank, so it was asked. */
const GIVEN_UP = '?'

/** A fact as mathematics: its question, and its answer once it is given. @param {string} q @param {number} [a] */
function maths(q, a) {
  const [x = '', op = '', y = ''] = q.split(' ')
  const end = a === undefined ? '' : `<mo>=</mo><mn>${a}</mn>`
  return h('span', { '.innerHTML': `<math><mn>${x}</mn><mo>${op}</mo><mn>${y}</mn>${end}</math>` })
}

/** What the learner typed for a fact, or nothing. @param {string | undefined} answer */
const typedOf = answer => (answer ?? '').replace(/\D/g, '')

export class ArithmeticFactDrill extends StepScreen {
  /** Whether the stored sheet could not be worked, at the last draw. @type {boolean | undefined} */
  #stale = undefined
  /** The fact whose verdict shows, until Next; -1 for none. */
  #told = -1
  /** What is typed for the fact in hand. */
  #draft = ''

  setup() {
    this.watch(facts)
    this.watch(clock)
  }

  /** The sheet in hand, or null when there is none that can be worked today. */
  #sheet() {
    const all = factsNow()
    return sheetHeld(all.sheet, all, today()) ? all.sheet : null
  }

  // A stored sheet that cannot be worked is dropped. A sheet in hand restarts its clock on return.
  drawn() {
    super.drawn()
    const sheet = this.#sheet()
    standAt(sheet && !sheet.result ? this.#place(sheet) : '')
    const stale = Boolean(factsNow().sheet) && !sheet
    if (stale === this.#stale) return
    const first = this.#stale === undefined
    this.#stale = stale
    if (stale) send({ t: 'sheet-drop' })
    else if (sheet && first && !sheet.result) send({ t: 'sheet-return', nowMs: Date.now() })
  }

  /** @param {import('../../../kernel/facts.logic.js').Operation} op */
  #begin(op) {
    const draws = Array.from({ length: 121 }, Math.random)
    send({ t: 'sheet-begin', op, draws, nowMs: Date.now(), day: today() })
    // The clock runs from Start: typing begins in the field, with no press to reach it.
    this.#ask()
  }

  /** The next fact, its field ready. */
  #ask() {
    this.#told = -1
    this.#draft = ''
    this.update()
    this.focusSoon('input')
  }

  /**
   * The fact in hand: the one whose verdict shows, else the first not answered; every one
   * answered, the last.
   * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
   */
  #at({ rows, answers }) {
    if (this.#told >= 0 && this.#told < rows.length) return this.#told
    const next = rows.findIndex((_, i) => !(answers[i] ?? '').trim())
    return next < 0 ? rows.length - 1 : next
  }

  /** @param {import('../../../kernel/facts.logic.js').Sheet} sheet */
  #place(sheet) {
    return t('Question {n} of {total}', { n: this.#at(sheet) + 1, total: sheet.rows.length })
  }

  /**
   * An answer given. A timed sheet goes straight on and says its errors at the end; any other
   * says them at once.
   * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
   * @param {string} value
   */
  #answer(sheet, value) {
    const i = this.#at(sheet)
    send({ t: 'sheet-answer', index: i, value, nowMs: Date.now() })
    const page = Math.floor(i / SHEET_PAGE)
    if (page !== sheet.page) send({ t: 'sheet-page', page, nowMs: Date.now() })
    if (sheet.timed) return this.#next()
    this.#told = i
    this.update()
    say(typedOf(value) && Number(value) === sheet.rows[i]?.[1] ? t('Right.') : t('Wrong.'))
    this.focusSoon('.lrn-ss-primary')
  }

  /** On to the next fact; the last one answered, the sheet is checked. */
  #next() {
    // The time a verdict was read is not time worked.
    if (this.#told >= 0) send({ t: 'sheet-return', nowMs: Date.now() })
    const sheet = this.#sheet()
    if (!sheet || !sheet.rows.every((_, i) => (sheet.answers[i] ?? '').trim())) return this.#ask()
    this.#told = -1
    this.#draft = ''
    send({ t: 'sheet-check', nowMs: Date.now(), day: today() })
    this.focusSoon('[data-end]')
  }

  /**
   * One fact to answer.
   * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
   * @param {number} i
   */
  #working(sheet, i) {
    return h(
      'form',
      {
        key: `ask-${i}`,
        class: 'q-type',
        novalidate: true,
        onsubmit: (/** @type {SubmitEvent} */ e) => {
          e.preventDefault()
          if (this.#draft) return this.#answer(sheet, this.#draft)
          say(t('Type your answer first.'))
          this.querySelector('input')?.focus()
        }
      },
      h(
        'label',
        { class: 'q-field' },
        h('span', { class: 'sr-only' }, t('Your answer')),
        h('input', {
          class: 'field',
          inputmode: 'numeric',
          autocomplete: 'off',
          '.value': this.#draft,
          oninput: (/** @type {Event} */ e) => {
            if (!(e.target instanceof HTMLInputElement)) return
            // A number fact's answer is digits only: a slip onto the key beside 0 types nothing.
            this.#draft = e.target.value.replace(/\D/g, '')
            if (e.target.value !== this.#draft) e.target.value = this.#draft
          }
        })
      ),
      h(
        'p',
        { class: 'q-note' },
        sheet.timed
          ? t('Work as fast as you can. The time appears after the sheet. A pause over a minute counts as a minute.')
          : t('Get every fact right.')
      ),
      actionsAs(
        'ask',
        choice({ label: STUCK, onPress: () => this.#answer(sheet, GIVEN_UP) }),
        choice({ primary: true, type: 'submit', label: sheet.timed && i + 1 < sheet.rows.length ? t('Next') : t('Check') })
      )
    )
  }

  /**
   * A fact answered: its answer in its place, and the verdict.
   * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
   * @param {number} i
   */
  #verdict(sheet, i) {
    const [q, a] = sheet.rows[i] ?? ['', 0]
    const right = !sheetMisses(sheet.rows, sheet.answers).some(([k]) => k === i)
    const typed = typedOf(sheet.answers[i])
    const back = sheet.misses && factsNow()[sheet.op]?.missFrom === 'return' ? '' : t('Asked again after the others, until right.')
    return [
      outcome({ right: !right && !typed ? null : right, wrote: typed, answer: a, when: right ? '' : back }),
      right && h('ol', { key: 'line', class: 'lrn-ss-lines', 'aria-label': t('Solution') }, h('li', { class: 'lrn-ss-line' }, h('span', { class: 'lrn-ss-text' }, maths(q, a)))),
      actionsAs('told', choice({ primary: true, label: t('Next'), onPress: () => this.#next() }))
    ]
  }

  /**
   * A checked sheet: what was right and wrong, its time and rate against the last, its missed
   * facts, and what is next.
   * @param {import('../../../kernel/facts.logic.js').Sheet} sheet
   * @param {import('../../../kernel/facts.logic.js').SheetResult} r
   */
  #checked(sheet, r) {
    const all = factsNow()
    const rec = all[sheet.op]
    const perMin = sheet.timed ? rec?.timed?.at(-1)?.perMin : undefined
    const lastSeconds = r.last?.seconds
    const lastRate = r.last?.perMin
    const missed = sheetMisses(sheet.rows, sheet.answers)
    const wrong = new Set(missed.map(([i]) => i))
    const done = () => send({ t: 'sheet-done' })
    return dayEnd({
      right: sheet.rows.length - wrong.size,
      wrong: wrong.size,
      state: sheet.rows.map((_, i) => (wrong.has(i) ? 'x' : 'd')).join(''),
      notes: [
        ...(sheet.timed
          ? [
              lastSeconds === undefined
                ? t('Time: {time}.', { time: minSec(r.seconds) })
                : t('Time: {time}. Last time: {last}.', { time: minSec(r.seconds), last: minSec(lastSeconds) }),
              lastRate === undefined
                ? t('Rate: {rate} a minute.', { rate: perMin ?? '' })
                : t('Rate: {rate} a minute. Last time: {last} a minute.', { rate: perMin ?? '', last: lastRate })
            ]
          : []),
        nextSheet(rec)
      ].filter(Boolean),
      again: rec?.missFrom === 'return' ? t('Asked again tomorrow') : t('Asked again'),
      rows: missed.map(([i, q, a]) => {
        const typed = typedOf(sheet.answers[i])
        return { title: `${q} = ${a}`, note: typed ? t('you wrote {typed}', { typed }) : t('you wrote nothing') }
      }),
      onFinish: done,
      ...(FACT_KEYS.some(op => factStep(all, op, today())) ? { onMore: done } : {})
    })
  }

  /** @param {import('../../../kernel/facts.logic.js').Sheet} sheet */
  #sheetView(sheet) {
    if (sheet.result) return this.#checked(sheet, sheet.result)
    const i = this.#at(sheet)
    const told = i === this.#told || (sheet.answers[i] ?? '').trim() !== ''
    return step(
      [
        h('h3', { key: 'place', class: 'sr-only', tabindex: '-1' }, sheetTitle(sheet), '. ', this.#place(sheet)),
        h('p', { key: 'ask', class: 'q-ask' }, maths(sheet.rows[i]?.[0] ?? '')),
        told ? this.#verdict(sheet, i) : this.#working(sheet, i)
      ],
      { key: `fact-${i}` }
    )
  }

  view() {
    const sheet = this.#sheet()
    if (sheet) return this.#sheetView(sheet)
    const all = factsNow()
    const day = today()
    const first = FACT_KEYS.flatMap(op => {
      const s = factStep(all, op, day)
      return s ? [{ op, step: s }] : []
    })[0]
    return step([
      h('h3', { key: 'title' }, t('Number facts')),
      h(
        'ul',
        { key: 'plan', class: 'lrn-ss-plan lrn-ss-stands' },
        FACT_KEYS.map(op =>
          h('li', { key: op }, h('span', null, OPS[op]), h('span', null, standing(all, op, day)), times(all[op]))
        )
      ),
      first
        ? actionsAs(
            'start',
            choice({
              primary: true,
              label: (first.step === 'misses'
                ? DRILL_MISSED
                : first.step === 'untimed'
                  ? START_UNTIMED
                  : START_TIMED)[first.op],
              onPress: () => this.#begin(first.op)
            })
          )
        : h(
            'p',
            { class: 'lrn-ss-note' },
            allFactsPassed(all)
              ? t('Every sheet passed. Each comes back on its date.')
              : t('Nothing left today. Number facts continue tomorrow.')
          )
    ])
  }
}
customElements.define('arithmetic-fact-drill', ArithmeticFactDrill)

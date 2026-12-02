// Hides: the work list, one item at a time, in the order of the one next action
// (next.logic.js): what each screen shows in the paper's fixed words (Worked example, Trace item,
// Changed example, Parsons problem, Problem, Bug item, Result, Contest, Reading), which event each press sends
// (session.dom.js), and what the learner has typed, held here while the item is open and written
// to the record when they press Run or Check or leave the screen. Before the next item, a
// compiler the runner newly reports runs every reference solution (the runtime change step).
import { unreachable } from '../../../kernel/invariant.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { clock, today } from '../../../parts/clock.dom.js'
import { StepScreen, actionsAs, choice, say, step, verdict } from '../../../parts/study.dom.js'
import { h } from '../../../parts/view.dom.js'
import {
  bugForm,
  contestRows,
  formText,
  isBug,
  isTrace,
  parsonsForm,
  traceForm,
  zoneDay
} from '../core/decode.logic.js'
import {
  causeWords,
  faultyLines,
  groupAt,
  groupOf,
  linesCompared,
  shownTest
} from '../core/bug.logic.js'
import { callOf, catch2Cases, parsonsProgram } from '../core/judge.logic.js'
import {
  contestToday,
  nextAction,
  startGate,
  traceOn,
  untried,
  waitsForProblems
} from '../core/next.logic.js'
import { cutParsons, shuffleBy } from '../core/parsons.logic.js'
import { kindLine, runtimeChanged } from '../core/record.logic.js'
import { RUNNER_DOWN } from '../core/session.logic.js'
import { aboutRunner } from '../core/runner.dom.js'
import {
  NOT_LOADED,
  busy,
  cellRule,
  codeBlock,
  codeSpans,
  cppStore,
  cppView,
  errorText,
  examplesOf,
  filledTrace,
  heading,
  kindNow,
  kindsLoaded,
  label,
  markScroll,
  practice,
  printed,
  programBeside,
  rowSaid,
  stateTable,
  statement,
  why
} from '../core/screens.dom.js'
import { checkRuntime, runnerDown, send, settle } from '../core/session.dom.js'
import '../core/next-contest.element.js'
import './track-setup.element.js'
import { checking, contest, nothingLeft, pasteRecord, reading, setupFirst } from './contest.dom.js'
import { parsonsBoard } from './parsons.dom.js'
import {
  trackExample,
  trackFormOf,
  trackItem,
  trackKept,
  trackRunnerDown,
  trackWaits,
  readingGaps,
  unitOf
} from './track.dom.js'

/**
 * What the item open holds while it is answered: the program typed, the trace's cells and
 * output, the Parsons lines placed and blanks filled, a bug item's line pressed and cause picked,
 * a changed example's output typed and whether it was run, a pasted record, and the refusal said.
 * `key` names the item: a new item starts it afresh from what the record kept.
 * `track` is what is typed on a track item.
 * @typedef {{ key: string, code: string, cells: string[][], output: string, order: number[], fills: string[], line: number | null, cause: number | null, ran: boolean, paste: string, why: string, track: import('./track.dom.js').TrackForm }} Form
 */

/** @param {import('../core/next.logic.js').Action} a */
const keyOf = a =>
  `${a.step} ${'id' in a ? a.id : 'kind' in a ? a.kind : ''}${'right' in a ? ' judged' : ''}`

/**
 * The form of an item, from what the record kept of it.
 * @param {import('../core/next.logic.js').Action} a
 * @returns {Form}
 */
function formOf(a) {
  const kept = 'code' in a && !('right' in a) ? a.code : ''
  const trace = traceForm(kept)
  const parsons = parsonsForm(kept)
  const bug = 'id' in a && a.step !== 'track' && isBug(a.id) ? bugForm(kept) : null
  return {
    key: keyOf(a),
    track: trackFormOf(kept, unitOf(a)),
    code: bug
      ? bug.program
      : 'id' in a && a.step !== 'track' && !isTrace(a.id) && a.step !== 'parsons'
        ? kept
        : '',
    cells: trace.cells.map(r => [...r]),
    output: trace.output,
    order: [...parsons.order],
    fills: [...parsons.fills],
    line: bug?.line ?? null,
    cause: bug?.cause ?? null,
    ran: false,
    paste: '',
    why: ''
  }
}

/**
 * Whether "I already know this" stands on a kind's worked example: never begun that way, with a
 * never-tried problem to ask.
 * @param {import('../core/decode.logic.js').KindId} id
 */
function knownOpen(id) {
  const { course, record } = cppView()
  const kind = course.kinds.find(k => k.id === id)
  return Boolean(kind && !kindLine(record, id)?.known && untried(kind, record).length)
}

/** @param {() => void} onPress */
const next = onPress => actionsAs('next', choice({ primary: true, label: t('Next'), onPress }))

/**
 * The editor (Programming, Visuals: Editor): a plain text field in the code face. The tab key
 * indents one level, four spaces; Escape, then Tab, leaves the field. Nothing else is added.
 * @param {KeyboardEvent} e
 */
function tabKey(e) {
  const area = e.target
  if (!(area instanceof HTMLTextAreaElement)) return
  if (e.key === 'Escape') {
    area.dataset.leave = 'yes'
    return
  }
  const leave = area.dataset.leave === 'yes'
  delete area.dataset.leave
  if (e.key !== 'Tab' || leave || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return
  e.preventDefault()
  indent(area)
  area.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * One level of indent: four spaces at the caret, or before each line of a selection that spans
 * lines, the selection kept over the same text.
 * @param {HTMLTextAreaElement} area
 */
function indent(area) {
  const { value, selectionStart: from, selectionEnd: to } = area
  if (!value.slice(from, to).includes('\n')) {
    area.setRangeText('    ', from, to, 'end')
    return
  }
  const start = value.lastIndexOf('\n', from - 1) + 1
  // a selection that ends at the start of a line leaves that line as it is
  const end = value[to - 1] === '\n' ? to - 1 : to
  const lines = value.slice(start, end).split('\n')
  area.setRangeText(lines.map(l => `    ${l}`).join('\n'), start, end)
  area.setSelectionRange(from + 4, to + 4 * lines.length)
}

/**
 * @param {string} value
 * @param {(v: string) => void} onChange
 */
const editor = (value, onChange) =>
  h(
    'div',
    { key: 'editor' },
    h('label', { class: 'label', for: 'cpp-editor' }, t('Your program')),
    h('textarea', {
      id: 'cpp-editor',
      class: 'field cpp-editor',
      '.value': value,
      wrap: 'off',
      rows: 14,
      spellcheck: 'false',
      autocomplete: 'off',
      autocapitalize: 'none',
      autocorrect: 'off',
      'aria-describedby': 'cpp-editor-how',
      onkeydown: tabKey,
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLTextAreaElement) onChange(e.target.value)
      }
    }),
    h(
      'p',
      { id: 'cpp-editor-how', class: 'lrn-ss-note' },
      t('Tab indents 4 spaces. To leave the field, press Escape, then Tab.')
    )
  )

/**
 * The field for what a program prints, in the code face: by default, a trace's for its second input.
 * @param {string} value
 * @param {(v: string) => void} onChange
 * @param {string} [name] the field's label
 */
const printedField = (value, onChange, name = t('What the program prints for input 2')) =>
  h(
    'div',
    { key: 'output' },
    h('label', { class: 'label', for: 'cpp-output' }, name),
    h('textarea', {
      id: 'cpp-output',
      class: 'field cpp-editor cpp-printed',
      '.value': value,
      wrap: 'off',
      rows: 2,
      spellcheck: 'false',
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLTextAreaElement) onChange(e.target.value)
      }
    })
  )

/**
 * What the program printed on each example, beside what the example expects.
 * @param {readonly import('../core/decode.logic.js').Test[]} tests
 * @param {readonly import('../core/decode.logic.js').Output[]} runs
 */
const ran = (tests, runs) =>
  tests.map((test, i) => {
    const run = runs[i]
    const expected = t('Example {n}: expected', { n: i + 1 })
    const given = t('Example {n}: given', { n: i + 1 })
    return h(
      'div',
      { class: 'cpp-pair', key: `ran ${i}` },
      h('div', null, label(expected), printed(test.output, expected)),
      h('div', null, label(given), printed(run?.stdout ?? '', given))
    )
  })

/**
 * A function problem's example run: each assertion of its case as a call, with the value it
 * must give beside the value it gave; or what the case ended on.
 * @param {string} xml Catch2's report of the example case
 */
const ranCalls = xml => {
  const c = catch2Cases(xml)[0]
  if (!c) return errorText(t('The example did not finish.'), t('Error text'))
  return [
    c.assertions.map((a, i) => {
      const shown = callOf(a.type, a.original, a.expanded)
      return h(
        'div',
        { key: `ran ${i}` },
        label(t('Call')),
        printed(shown.call, t('Call')),
        h(
          'div',
          { class: 'cpp-pair' },
          h('div', null, label(t('Expected')), printed(shown.expected, t('Expected'))),
          h(
            'div',
            null,
            label(t('Given')),
            printed(a.ok ? shown.expected : shown.given, t('Given'))
          )
        )
      )
    }),
    c.error && errorText(c.error, t('Error text'))
  ]
}

/**
 * What a run wrote to its error stream, or the signal that ended it, as the program's own text.
 * @param {import('../core/decode.logic.js').Output} run
 */
const runError = run => `${run.stderr}${run.signal && run.finished ? run.signal : ''}`

/**
 * Each example run's error text, under the program, named by its example.
 * @param {readonly import('../core/decode.logic.js').Output[]} runs
 */
const runErrors = runs =>
  runs.map(
    (run, i) =>
      runError(run) && errorText(runError(run), t('Example {n}: error text', { n: i + 1 }))
  )

/**
 * The first failed test: its input, the output expected, the output given.
 * @param {import('../core/decode.logic.js').Failed} f
 */
const failed = (f, fn = false) => [
  label(fn ? t('Call') : t('Input')),
  printed(f.input, fn ? t('Call') : t('Input')),
  h(
    'div',
    { class: 'cpp-pair', key: 'failed' },
    h('div', null, label(t('Expected')), printed(f.expected, t('Expected'))),
    h('div', null, label(t('Given')), printed(f.given, t('Given')))
  )
]

/** A section test's item says so, and no more: not its kind, not its section. */
const testNote = () => h('p', { key: 'test', class: 'lrn-ss-note' }, t('Section test.'))

/**
 * Where a kind is taught, after a section test's miss: its place among the kinds and its name.
 * The kind's worked example has no page of its own to link.
 * @param {import('../core/decode.logic.js').KindId} kind
 */
function taughtIn(kind) {
  const { kinds } = cppView().course
  const at = kinds.findIndex(k => k.id === kind)
  return h(
    'p',
    { key: 'taught' },
    t('Where it is taught: kind {n}, {name}.', { n: at + 1, name: kinds[at]?.name ?? '' })
  )
}

/**
 * The Result screen: the verdict, the tests passed of how many, the first failed test or the
 * compiler's text under the program submitted, then the reference solution with its labels, and
 * after a section test's miss where its kind is taught (`taught`).
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {import('../../../parts/view.dom.js').Child} [taught]
 */
function result(item, problem, taught = null) {
  const v = item.verdict
  const stopped = v && !v.failed && !v.error && !item.right
  const error = v?.error || v?.failed?.error
  return [
    heading(t('Result')),
    verdict(item.right),
    v &&
      h(
        'p',
        { key: 'count' },
        stopped
          ? t('Stopped.')
          : t('{passed} of {total} tests passed.', { passed: v.passed, total: v.total })
      ),
    error && [
      label(t('Your program')),
      codeBlock({ lines: item.code.split('\n'), name: t('Your program') }),
      errorText(error, t('Error text'))
    ],
    v?.failed && failed(v.failed, Boolean(problem.fn)),
    label(t('The reference solution')),
    codeBlock({
      lines: problem.solution.lines,
      labels: problem.solution.labels,
      name: t('The reference solution')
    }),
    taught,
    next(() => send({ t: 'next' }))
  ]
}

/**
 * A trace item answered: the verdict, the table typed beside the run's own, and the output
 * typed beside what the program prints.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Trace} trace
 */
function traced(item, trace) {
  const typed = traceForm(item.code)
  const answered = item.code !== ''
  return [
    heading(t('Trace item')),
    verdict(item.right),
    codeBlock({ lines: trace.lines, numbered: true, name: t('The program') }),
    h(
      'div',
      { class: 'cpp-tables', key: 'tables' },
      answered &&
        h(
          'div',
          null,
          label(t('Your table')),
          stateTable({ columns: trace.columns, rows: typed.cells, name: t('Your table') })
        ),
      h(
        'div',
        null,
        label(t("The run's table")),
        stateTable({
          columns: trace.columns,
          rows: trace.rows.map(r => [String(r.line), ...r.values]),
          name: t("The run's table")
        })
      )
    ),
    label(t('Input 2')),
    printed(trace.inputs[1] ?? '', t('Input 2')),
    h(
      'div',
      { class: 'cpp-pair', key: 'outputs' },
      answered && h('div', null, label(t('You typed')), printed(typed.output, t('You typed'))),
      h('div', null, label(t('The program prints')), printed(trace.output, t('The program prints')))
    ),
    next(() => send({ t: 'next' }))
  ]
}

/**
 * A bug item answered: the verdict, the tests passed, the first failed test or the compiler's
 * text, then the cause, and the labelled group of the worked example the line at fault stands in.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Bug} bug
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {import('../core/decode.logic.js').Problem} example the kind's worked example
 */
function bugResult(item, bug, problem, example) {
  const v = item.verdict
  const program = bugForm(item.code).program
  const error = v?.error || v?.failed?.error
  const group = groupOf(example.solution, groupAt(problem.solution, bug.line))
  return [
    heading(t('Result')),
    verdict(item.right),
    v &&
      h(
        'p',
        { key: 'count' },
        // a wrong line or cause leaves every test passed: that check ran to its end
        !v.failed && !v.error && !item.right && v.passed < v.total
          ? t('Stopped.')
          : t('{passed} of {total} tests passed.', { passed: v.passed, total: v.total })
      ),
    error &&
      program && [
        label(t('Your program')),
        codeBlock({ lines: program.split('\n'), name: t('Your program') }),
        errorText(error, t('Error text'))
      ],
    v?.failed && failed(v.failed, Boolean(problem.fn)),
    label(t('The cause')),
    h('p', { key: 'cause' }, codeSpans(causeWords(bug.cause))),
    group && [
      label(t('Its group in the worked example')),
      codeBlock({
        lines: group.lines,
        labels: example.solution.labels
          .filter(
            l => l.level > 0 && l.at >= group.label.at && l.at < group.label.at + group.lines.length
          )
          .map(l => ({ ...l, at: l.at - group.label.at })),
        name: t('Its group in the worked example')
      })
    ],
    next(() => send({ t: 'next' }))
  ]
}

/**
 * A bug item's four causes, one press picking one.
 * @param {import('../core/decode.logic.js').Bug} bug
 * @param {(at: number) => void} onPick
 */
const causePick = (bug, onPick) => [
  h('p', { key: 'pick' }, t('Pick its cause.')),
  actionsAs(
    'causes',
    bug.causes.map((c, i) =>
      choice({ key: c, label: codeSpans(causeWords(c)), onPress: () => onPick(i) })
    )
  )
]

/**
 * One side of a prediction set line by line against what the program prints, each line that
 * differs marked at its edge; the sentence beneath names their numbers.
 * @param {ReturnType<typeof linesCompared>} compared
 * @param {0 | 1} side
 * @param {string} name
 */
const compareLines = (compared, side, name) =>
  h(
    'pre',
    { class: 'cpp-out cpp-scroll', 'data-name': name, key: `out ${name}` },
    compared.lines.map((pair, i) =>
      h(
        'span',
        { key: i, class: compared.differ.includes(i + 1) ? 'cpp-line cpp-marked' : 'cpp-line' },
        pair[side]
      )
    )
  )

/**
 * A changed example run: what it prints beside what you typed, and the lines that differ named.
 * @param {string} typed
 * @param {import('../core/decode.logic.js').Change} change
 */
function changeRan(typed, change) {
  const compared = linesCompared(typed, change.output)
  return [
    h(
      'div',
      { class: 'cpp-pair', key: 'outputs' },
      h('div', null, label(t('You typed')), compareLines(compared, 0, t('You typed'))),
      h(
        'div',
        null,
        label(t('The program prints')),
        compareLines(compared, 1, t('The program prints'))
      )
    ),
    h(
      'p',
      { key: 'differ', role: 'status' },
      compared.same
        ? t('Every line is the same.')
        : t('Lines that differ: {lines}.', { lines: compared.differ.join(', ') })
    )
  ]
}

/** How a trace item is filled in. */
const traceHow = () => [
  h('p', { key: 'how' }, t('Fill the state table for input 1, one row for each line as it runs.')),
  h('p', { key: 'row' }, t("Type the line's number first, then the value of each name after it."))
]

export class CppWorkList extends StepScreen {
  /** The item open's own state. */
  #f = formOf({ n: 6, step: 'nothing' })
  /** The kind whose worked example was asked for over "I already know this", until the page is left. @type {import('../core/decode.logic.js').KindId | null} */
  #exampleShown = null
  /** The item drawn last, whose typed text is kept when the screen is left. @type {import('../core/next.logic.js').Action | null} */
  #item = null
  /** The runtime change step: null when none runs, else how far it is or why it stopped. @type {{ version: string, at: { done: number, of: number } | string } | null} */
  #check = null

  setup() {
    this.watch(cppStore())
    this.watch(clock)
    this.watch(kindsLoaded)
    this.watch(runnerDown)
    const keep = () => {
      this.#keep()
      cppStore().flush()
    }
    const hidden = () => {
      if (document.visibilityState === 'hidden') keep()
    }
    addEventListener('pagehide', keep)
    document.addEventListener('visibilitychange', hidden)
    this.onLeave(() => {
      this.#keep()
      removeEventListener('pagehide', keep)
      document.removeEventListener('visibilitychange', hidden)
    })
    settle()
    void this.#runtime()
  }

  drawn() {
    super.drawn()
    markScroll(this)
  }

  /** The runtime change step, when the runner reports another compiler than the one stored. */
  async #runtime() {
    const { runtime } = cppView().record
    const about = await aboutRunner()
    if (!about.ok || !runtimeChanged(runtime, about.value)) return
    const version = about.value.version
    this.#check = { version, at: { done: 0, of: 0 } }
    this.update()
    const done = await checkRuntime(about.value, (n, of) => {
      this.#check = { version, at: { done: n, of } }
      this.update()
    })
    this.#check = done.ok
      ? null
      : { version, at: done.error === 'unanswered' ? RUNNER_DOWN : NOT_LOADED }
    this.update()
  }

  /** What is typed on the item open, written to the record when the screen is left. */
  #keep() {
    const item = this.#item
    if (!item || !('id' in item) || 'right' in item) return
    const f = this.#f
    if (item.step === 'track') {
      const typed = trackKept(f.track, item.unit)
      if (typed && typed !== ('code' in item ? item.code : ''))
        send({ t: 'track-kept', item, code: typed })
      return
    }
    const code =
      item.step === 'parsons'
        ? f.order.length || f.fills.some(Boolean)
          ? formText({ order: f.order, fills: f.fills })
          : ''
        : isTrace(item.id)
          ? f.cells.some(r => r.some(Boolean)) || f.output
            ? formText({ cells: f.cells, output: f.output })
            : ''
          : f.code
    const typed = isBug(item.id)
      ? f.line !== null || f.code
        ? formText({ line: f.line, cause: f.cause, program: f.code })
        : ''
      : code
    const kept = 'code' in item ? item.code : ''
    if (typed && typed !== kept) send({ t: 'code-kept', item, code: typed })
  }

  /**
   * Change the item open's state, and redraw.
   * @param {Partial<Form>} change
   */
  #set(change) {
    Object.assign(this.#f, change)
    this.update()
  }

  view() {
    const { course, record } = cppView()
    const day = today()
    if (this.#check) return step(checking(this.#check.version, this.#check.at), { key: 'check' })
    const server = record.server
    // the contest's day is read in the stored zone; on it the contest is the whole plan, and an
    // item open stays open for the next day
    const zoned = server ? zoneDay(clock.get(), server.zone) : day
    if (server && contestToday(course, record, day))
      return step(contest(server), { key: 'contest' })
    const item = nextAction(course, record, day, zoned)
    if (this.#f.key !== keyOf(item)) this.#f = formOf(item)
    this.#item = item
    const ahead = server && server.next.slice(0, 10) > zoned && startGate(course, record)
    const waits = waitsForProblems(course, record)
    return [
      ahead && step(contest(server), { key: 'contest' }),
      waits &&
        step(
          h(
            'p',
            null,
            t('{name} opens again once Eruko adds new problems to it.', { name: waits.name })
          ),
          { key: 'waits' }
        ),
      step(this.#screen(item, record, day), { key: `item ${this.#f.key}` })
    ]
  }

  /**
   * What the item open shows.
   * @param {import('../core/next.logic.js').Action} item
   * @param {import('../core/decode.logic.js').CppRecord} record
   * @param {string} day
   * @returns {import('../../../parts/view.dom.js').Child}
   */
  #screen(item, record, day) {
    switch (item.step) {
      case 'setup':
        return setupFirst()
      case 'nothing':
        return nothingLeft(record, day)
      case 'reading':
        return reading(record, () => send({ t: 'next' }))
      case 'practice':
        return practice(() => send({ t: 'practice-accepted', day }))
      case 'next-contest':
        return h('cpp-next-contest', null)
      case 'record':
        return this.#record(record)
      case 'track-example':
        return trackExample(cppView().course, item.kind, day)
      case 'track-waits':
        return [
          trackWaits(cppView().course, item.kind),
          item.kind === 'reading' && readingGaps(cppView().course)
        ]
      case 'track-setup':
        return h('cpp-track-setup', null)
      case 'track': {
        const running = 'running' in item && item.running === 'submit'
        const set = (/** @type {Partial<import('./track.dom.js').TrackForm>} */ change) => {
          Object.assign(this.#f.track, change)
          this.update()
        }
        return [
          runnerDown.get() && trackRunnerDown(),
          trackItem(cppView().course, item, { form: this.#f.track, set, running, day })
        ]
      }
      case 'start':
      case 'example':
      case 'change':
      case 'recall':
      case 'mixed':
      case 'trace':
      case 'parsons':
      case 'alone':
      case 'bug':
      case 'test':
        return this.#study(item, day)
      default:
        return unreachable(item)
    }
  }

  /**
   * The record pasted the day after a contest, read for the rated contests of the series.
   * @param {import('../core/decode.logic.js').CppRecord} record
   */
  #record(record) {
    const { server } = record
    if (!server) return setupFirst()
    const f = this.#f
    return pasteRecord(server, {
      paste: f.paste,
      why: f.why,
      onPaste: text => this.#set({ paste: text }),
      onStore: e => {
        e.preventDefault()
        const rows = contestRows(f.paste, server.series, server.zone)
        if (!rows.ok) return this.#set({ why: rows.error })
        send({ t: 'record-pasted', rows: rows.value, day: today() })
      }
    })
  }

  /**
   * A study item: its kind's content, once its file has arrived, then its screen.
   * @param {Exclude<Extract<import('../core/next.logic.js').Action, { kind: unknown }>, { step: 'track' | 'track-example' | 'track-waits' }>} item
   * @param {string} day
   */
  #study(item, day) {
    const content = kindNow(item.kind)
    if (content === 'failed') return h('p', null, NOT_LOADED)
    if (!content) return null
    if (item.step === 'start') return this.#start(content.start, day)
    // Before a new kind's worked example, nothing of it shown: "I already know this", or the example.
    if (item.step === 'example' && this.#exampleShown !== item.kind && knownOpen(item.kind))
      return [
        heading(t('A new kind')),
        h('p', null, cppView().course.kinds.find(k => k.id === item.kind)?.name ?? ''),
        actionsAs(
          'known',
          choice({
            label: t('I already know this'),
            onPress: () => send({ t: 'known-start', kind: item.kind, day })
          }),
          choice({
            primary: true,
            label: t('Show the worked example'),
            onPress: () => {
              this.#exampleShown = item.kind
              this.update()
            }
          })
        )
      ]
    if (item.step === 'example')
      return [
        heading(t('Worked example')),
        statement(content.example),
        codeBlock({
          lines: content.example.solution.lines,
          labels: content.example.solution.labels,
          name: t('The worked example')
        }),
        next(() => send({ t: 'example-read', kind: item.kind, day }))
      ]
    if (item.step === 'change') return this.#change(item.kind, content, day)
    if (!('id' in item)) return null
    if (isBug(item.id)) return this.#bugItem(item, content, day)
    if (isTrace(item.id)) {
      const trace = traceOn(content, cppView().record.recall[item.id], day)
      return 'right' in item ? traced(item, trace) : this.#trace(item, trace, day)
    }
    const problem = content.problems[item.id]
    if (!problem) return h('p', null, NOT_LOADED)
    if ('right' in item)
      return [
        item.step === 'test' && testNote(),
        result(item, problem, item.step === 'test' && !item.right ? taughtIn(item.kind) : null)
      ]
    return [
      item.step === 'test' && testNote(),
      item.step === 'parsons'
        ? this.#parsons(item, problem, day)
        : this.#problem(item, problem, day)
    ]
  }

  /**
   * A bug item: its screen, or its result once answered.
   * @param {import('../core/decode.logic.js').Judged | import('../core/decode.logic.js').Asked} item
   * @param {NonNullable<Exclude<ReturnType<typeof kindNow>, 'failed'>>} content
   * @param {string} day
   */
  #bugItem(item, content, day) {
    const bug = content.bugs.find(b => b.id === item.id)
    const problem = bug && content.problems[bug.problem]
    if (!bug || !problem) return h('p', null, NOT_LOADED)
    return 'right' in item
      ? bugResult(item, bug, problem, content.example)
      : this.#bug(item, bug, problem, day)
  }

  /**
   * The first kind's filled trace, its rows shown one a press, each said as it appears.
   * @param {import('../core/decode.logic.js').StartTrace | null} start
   * @param {string} day
   */
  #start(start, day) {
    if (!start) return h('p', null, NOT_LOADED)
    const { shown } = cppView().record.position
    const onRow = () => {
      say(rowSaid(start, shown))
      send({ t: 'start-row' })
    }
    return filledTrace(start, shown, { onRow, onNext: () => send({ t: 'start-read', day }) })
  }

  /**
   * A trace item asked: the numbered program beside the state table with its rows blank, the
   * first input, then the second input and a field for what the program prints for it.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Trace} trace
   * @param {string} day
   */
  #trace(item, trace, day) {
    const f = this.#f
    const width = trace.columns.length + 1
    // Check stays locked while nothing is typed: an empty answer is no try ("No further step" is)
    const traced = () => Boolean(f.output.trim()) || f.cells.some(r => r.some(c => c.trim()))
    f.cells = trace.rows.map((_, r) =>
      Array.from({ length: width }, (_, c) => f.cells[r]?.[c] ?? '')
    )
    return [
      heading(t('Trace item')),
      ...traceHow(),
      label(t('Input 1')),
      printed(trace.inputs[0] ?? '', t('Input 1')),
      cellRule(),
      programBeside(
        trace.lines,
        stateTable({
          columns: trace.columns,
          rows: f.cells,
          name: t('Your state table'),
          edit: (r, c, v) => {
            const was = traced()
            const row = f.cells[r]
            if (row) row[c] = v
            if (was !== traced()) this.update()
          }
        })
      ),
      label(t('Input 2')),
      printed(trace.inputs[1] ?? '', t('Input 2')),
      printedField(f.output, v => {
        const was = traced()
        f.output = v
        if (was !== traced()) this.update()
      }),
      actionsAs(
        'answer',
        choice({
          label: t('No further step'),
          onPress: () => send({ t: 'no-further-step', item, code: '', day })
        }),
        choice({
          primary: true,
          label: t('Check'),
          disabled: !traced(),
          why: t('Fill the state table first.'),
          onPress: () =>
            send({ t: 'trace-answered', item, trace, cells: f.cells, output: f.output, day })
        })
      )
    ]
  }

  /**
   * The open kind's changed example: the program with its changed line named, or its input
   * changed; a field for what you expect it to print, then "Run"; once run, what it prints beside
   * what you typed, the lines that differ named, and "Next". It writes no line.
   * @param {import('../core/decode.logic.js').KindId} kind
   * @param {import('../core/decode.logic.js').KindContent} content
   * @param {string} day
   */
  #change(kind, content, day) {
    const change = content.change
    const f = this.#f
    if (!change) return next(() => send({ t: 'change-read', kind, day }))
    return [
      heading(t('Changed example')),
      h('p', { key: 'what' }, t('This is the worked example with one change.')),
      change.at >= 0 && [
        h('p', { key: 'at' }, t('Line {n} is changed. Before, it read:', { n: change.at + 1 })),
        printed(change.was, t('Line {n} before', { n: change.at + 1 }))
      ],
      codeBlock({
        lines: change.lines,
        numbered: true,
        name: t('The program'),
        marked: change.at
      }),
      change.at < 0 && [
        h('p', { key: 'at' }, t('Its input is changed. Before, it read:')),
        printed(change.was, t('Input before'))
      ],
      change.input && [label(t('Input')), printed(change.input, t('Input'))],
      !f.ran
        ? [
            printedField(
              f.output,
              v => {
                const was = Boolean(f.output.trim())
                f.output = v
                if (was !== Boolean(v.trim())) this.update()
              },
              t('What you expect it to print')
            ),
            actionsAs(
              'run',
              choice({
                primary: true,
                label: t('Run'),
                disabled: !f.output.trim(),
                why: t('Type what you expect it to print first.'),
                onPress: () => this.#set({ ran: true })
              })
            )
          ]
        : [changeRan(f.output, change), next(() => send({ t: 'change-read', kind, day }))]
    ]
  }

  /**
   * A bug item: the failing test, the program to press the line at fault in; once pressed, the
   * line at fault and its four causes; once picked, the cause and the program in the editor, with
   * "Check" and "No further step". A wrong press shows the right line or cause, and goes on.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Bug} bug
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {string} day
   */
  #bug(item, bug, problem, day) {
    const f = this.#f
    const lines = faultyLines(problem, bug)
    return [
      heading(t('Bug item')),
      h('p', { key: 'what' }, t('This program has one fault. It fails the test below.')),
      statement(problem),
      failed({ ...shownTest(bug.test), error: '' }, Boolean(problem.fn)),
      f.line === null
        ? [
            h('p', { key: 'press' }, t('Press the line at fault.')),
            codeBlock({
              lines,
              name: t('The program'),
              onLine: at => {
                // the first press stands, a reload included
                this.#set({ line: at })
                this.#keep()
                this.focusSoon('h3')
              }
            })
          ]
        : [
            // once the cause is picked, the program stands in the editor alone
            f.cause === null && codeBlock({ lines, numbered: true, name: t('The program') }),
            verdict(f.line === bug.line, t('Line {n} is at fault.', { n: bug.line + 1 }), 'line'),
            f.cause === null
              ? causePick(bug, i => {
                  this.#set({ cause: i, code: f.code || `${lines.join('\n')}\n` })
                  this.#keep()
                })
              : this.#bugFix(item, bug, problem, day)
          ]
    ]
  }

  /**
   * A bug item's fix, its line pressed and its cause picked: the cause's verdict, the program in
   * the editor, "Check" and "No further step"; while the program runs, "Stop".
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Bug} bug
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {string} day
   */
  #bugFix(item, bug, problem, day) {
    const f = this.#f
    const open = this.#working(item)
    const tests = [...problem.examples, ...problem.tests]
    const form = () => formText({ line: f.line, cause: f.cause, program: f.code })
    return [
      verdict(bug.causes[f.cause ?? -1] === bug.cause, codeSpans(causeWords(bug.cause)), 'cause'),
      h('p', { key: 'fix' }, t('Fix the program, then press Check.')),
      editor(f.code, v => {
        const was = !f.code.trim()
        f.code = v
        if (was !== !v.trim()) this.update()
      }),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, tests.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('No further step'),
            onPress: () => send({ t: 'no-further-step', item, code: form(), day })
          }),
          choice({
            primary: true,
            label: t('Check'),
            disabled: !f.code.trim(),
            why: t('Write your program first.'),
            onPress: () => send({ t: 'submit', item, code: form(), tests, bug })
          })
        )
    ]
  }

  /**
   * The runs under way and the last run on the examples of the item open, as the record holds them.
   * @param {import('../core/decode.logic.js').Asked} item
   */
  #working(item) {
    const open = cppView().record.position.open
    return open && 'running' in open && open.step === item.step && open.id === item.id ? open : null
  }

  /**
   * A problem: the statement, its examples, the editor; "Run on the examples", "Check", and
   * beside them "No further step"; while a program runs, "Stop". The compiler's text stands
   * under the program, and each example's output beside what it expects.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {string} day
   */
  #problem(item, problem, day) {
    const f = this.#f
    const open = this.#working(item)
    const all = [...problem.examples, ...problem.tests]
    const last = open?.ran
    return [
      heading(t('Problem')),
      statement(problem),
      examplesOf(problem),
      editor(f.code, v => {
        const was = !f.code.trim()
        f.code = v
        if (was !== !v.trim()) this.update()
      }),
      last && !last.compiled && errorText(last.error, t('Error text')),
      last && last.compiled && !problem.fn && runErrors(last.runs),
      last &&
        last.compiled &&
        (problem.fn ? ranCalls(last.runs[0]?.stdout ?? '') : ran(problem.examples, last.runs)),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, all.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('No further step'),
            onPress: () => send({ t: 'no-further-step', item, code: f.code, day })
          }),
          choice({
            label: t('Run on the examples'),
            disabled: !f.code.trim(),
            why: t('Write your program first.'),
            onPress: () => send({ t: 'run-examples', item, code: f.code, tests: problem.examples })
          }),
          choice({
            primary: true,
            label: t('Check'),
            disabled: !f.code.trim(),
            why: t('Write your program first.'),
            onPress: () => send({ t: 'submit', item, code: f.code, tests: all })
          })
        )
    ]
  }

  /**
   * While a program runs: what runs, and "Stop"; else nothing.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {'examples' | 'submit' | null} running
   * @param {number} total
   * @param {string} day
   */
  #running(item, running, total, day) {
    if (!running) return null
    return [
      busy(
        running === 'submit' ? t('The hidden tests run.') : t('The program runs on the examples.')
      ),
      actionsAs(
        'stop',
        choice({ label: t('Stop'), onPress: () => send({ t: 'stop', item, total, day }) })
      )
    ]
  }

  /**
   * A Parsons problem: the statement, its examples, the shuffled lines to put in order with their
   * blanks to fill, and "Check"; beside it "No further step".
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {string} day
   */
  #parsons(item, problem, day) {
    const f = this.#f
    const parsons = cutParsons(problem, shuffleBy(problem.id))
    const open = this.#working(item)
    const all = [...problem.examples, ...problem.tests]
    const submit = () =>
      send({
        t: 'submit',
        item,
        code: parsonsProgram(problem.solution, f.order, f.fills),
        tests: all
      })
    return [
      heading(t('Parsons problem')),
      statement(problem),
      examplesOf(problem),
      h(
        'p',
        { key: 'how' },
        t(
          'Press each line in the order it runs: it goes to the next empty place. Then fill each blank.'
        )
      ),
      parsonsBoard({
        parsons,
        order: f.order,
        fills: f.fills,
        onPlace: at => {
          this.#set({ order: [...f.order, at] })
          // the next line to place, or once all are placed, the first blank
          this.focusSoon(f.order.length < parsons.lines.length ? '.cpp-pool-line' : '.cpp-blank')
        },
        onTake: slot => this.#set({ order: f.order.filter((_, k) => k !== slot) }),
        onFill: (blank, text) => {
          f.fills[blank] = text
        }
      }),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, all.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('No further step'),
            onPress: () => send({ t: 'no-further-step', item, code: '', day })
          }),
          choice({
            primary: true,
            label: t('Check'),
            onPress: submit,
            disabled: f.order.length < parsons.lines.length,
            why: t('Put every line in its place first.')
          })
        )
    ]
  }
}
customElements.define('cpp-work-list', CppWorkList)

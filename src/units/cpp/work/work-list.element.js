// Hides: the work list, one item at a time, in the order of the one next action
// (next.logic.js): what each screen shows in the paper's fixed words (Worked example, Trace item,
// Changed example, Parsons problem, Problem, Bug item, Result, Contest, Reading), which event each press sends
// (session.dom.js), and what the learner has typed, held here while the item is open and written
// to the record when they press Run or Check or leave the screen. Before the next item, a
// compiler the runner newly reports runs every reference solution (the runtime change step).
import { unreachable } from '../../../kernel/invariant.logic.js'
import { returns } from '../../../kernel/days.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { clock, today } from '../../../parts/clock.dom.js'
import { chevron } from '../../../parts/icons.dom.js'
import { fitUnits } from '../../../parts/lesson-fit.dom.js'
import { standAt } from '../../../parts/letter.dom.js'
import { named, outcome, pair } from '../../../parts/outcome.dom.js'
import { StepScreen, actionsAs, choice, say, step, verdict } from '../../../parts/study.dom.js'
import { h } from '../../../parts/view.dom.js'
import {
  bugForm,
  bugKey,
  contestRows,
  formText,
  isBug,
  isTrace,
  kindKey,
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
  itemPlace,
  nextAction,
  startGate,
  traceOn,
  untried,
  waitsForProblems
} from '../core/next.logic.js'
import { UNIT } from '../core/entry.logic.js'
import { errorLine, stepsOf } from '../core/miss.logic.js'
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
  givenInput,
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
  stopInView,
  why
} from '../core/screens.dom.js'
import { checkRuntime, runnerDown, send, settle } from '../core/session.dom.js'
import '../core/next-contest.element.js'
import './track-setup.element.js'
import { checking, contest, nothingLeft, pasteRecord, reading, setupFirst } from './contest.dom.js'
import { answers, ask, asks, laidOut, noted, program, showLit, solutionNotes, value } from './miss.dom.js'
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
 * `track` is what is typed on a track item; `part` is the first line of the explanation's part in view.
 * `stage` is where a trace item stands: how to fill the table, the table, then what is printed; one begun opens on the table.
 * @typedef {{ key: string, code: string, cells: string[][], output: string, order: number[], fills: string[], line: number | null, cause: number | null, ran: boolean, paste: string, why: string, part: number, stage: 0 | 1 | 2, track: import('./track.dom.js').TrackForm }} Form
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
    why: '',
    part: 0,
    stage: kept ? 1 : 0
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

/**
 * What stands at the right on a monitor, beside the words: the program, or where it is written.
 * @param {import('../../../parts/view.dom.js').Child[]} children
 */
const beside = (...children) => h('div', { key: 'beside', class: 'cpp-beside' }, children)

/**
 * An answer's explanation, in parts where it is longer than the card (`drawn`).
 * @param {import('../../../parts/view.dom.js').Child[]} children
 */
const inParts = (...children) => h('div', { key: 'parts', class: 'cpp-parts' }, children)

/**
 * What a worked example solves, closed in one row, for the parts on a phone that no longer show it.
 * @param {import('../core/decode.logic.js').Problem} problem
 */
const taskRow = problem =>
  h(
    'ul',
    { key: 'task', class: 'rows cpp-task' },
    h('li', null, h('details', null, h('summary', null, h('span', null, h('b', null, t('The task'))), chevron()), statement(problem)))
  )

/**
 * The lines of an explanation in reading order: a program line by line, all else whole. A label is
 * none, a group's in a program too: it stands while what it names does (unit.css), as each part is measured too. On a monitor the words stand beside every part of the
 * program, where the card holds them.
 * @param {HTMLElement} box
 */
function unitsOf(box) {
  const side = box.querySelector('.cpp-beside')
  const leaves = (/** @type {Element} */ el) => (el.matches('.cpp-code') ? [...el.children] : [el])
  const program = [...(side?.children ?? [])].flatMap(leaves)
  const lines = (/** @type {Element[]} */ all) =>
    all.flatMap(el => (el instanceof HTMLElement && !el.matches('.label, .cpp-label') ? [el] : []))
  // A table to fill is cut between its rows, the program beside every part.
  const rows = [...box.querySelectorAll('.cpp-table tr:has(input)')]
  if (rows.length) return lines(rows)
  const all = lines([...box.children].flatMap(el => (el === side ? program : [el])))
  if (!side || !matchMedia('(min-width: 62.5em)').matches) return all
  for (const el of all) el.hidden = program.includes(el)
  return box.scrollHeight <= box.clientHeight + 1 ? lines(program) : all
}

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

/** @param {Readonly<{ passed: number, total: number }>} v */
const passedOf = v => t('{passed} of {total} tests passed.', { passed: v.passed, total: v.total })

/**
 * A problem right: the verdict, the tests passed and when it returns, then the reference solution
 * with its labels.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {string} when it comes back
 */
const solved = (item, problem, when) => [
  verdict(true, [item.verdict && passedOf(item.verdict), ' ', when]),
  beside(
    label(t('The reference solution')),
    codeBlock({ lines: problem.solution.lines, labels: problem.solution.labels, name: t('The reference solution') })
  )
]

/**
 * What a judged program missed: the first failed test as a question, what the program gave and what
 * it must give; where the compiler or the run ended it, that text.
 * @param {import('../core/decode.logic.js').Verdict | null} v null after "I do not know"
 * @param {boolean} fn
 * @param {string} when it comes back
 */
function testMissed(v, fn, when) {
  if (!v) return outcome({ right: null, when })
  const f = v.error ? null : v.failed
  const error = v.error || f?.error
  return [
    f && (fn ? ask(t('What does {call} give?'), { call: f.input }) : ask(t('What does it print for {input}?'), { input: f.input })),
    outcome({
      right: false,
      reason: v.failed || v.error ? passedOf(v) : t('Stopped.'),
      ...(f ? { wrote: value(f.given), answer: value(f.expected) } : {}),
      when
    }),
    error && errorText(error, t('Error text'))
  ]
}

/** The learner's program, the line at fault lit where the error text names one. @param {string} code @param {import('../core/decode.logic.js').Verdict} v @returns {import('./miss.dom.js').Shown} */
function ownProgram(code, v) {
  const at = errorLine(v.error || v.failed?.error || '')
  return { name: t('Your program'), lines: code.trimEnd().split('\n'), ...(at === null ? {} : { lit: [at] }) }
}
/** What stands over the learner's program on a phone. */
const yours = () => h('p', { key: 'yours', class: 'cpp-named' }, named(t('Your program')))

/**
 * A problem missed: what its program gave, beside the program, then the reference solution one
 * label at a time, and after a section test where its kind is taught (`taught`).
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {string} when it comes back
 * @param {import('../../../parts/view.dom.js').Child} taught
 */
function unsolved(item, problem, when, taught) {
  const v = item.verdict
  const solution = solutionNotes(problem.solution, t('The reference solution'))
  const last = solution.pop()
  return laidOut(
    [
      {
        say: [asks(problem), testMissed(v, Boolean(problem.fn), when)],
        shown: v && item.code ? ownProgram(item.code, v) : { name: t('The reference solution'), lines: problem.solution.lines }
      },
      ...solution,
      ...(last ? [{ ...last, say: [last.say, taught] }] : [])
    ],
    v && item.code && yours()
  )
}

/**
 * A trace item right: the verdict, the table typed beside the run's own, and the output.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Trace} trace
 * @param {string} when it comes back
 */
const traced = (item, trace, when) => [
  outcome({ right: true, answer: trace.output, when }),
  h(
    'div',
    { class: 'cpp-pair', key: 'inputs' },
    h('div', null, label(t('Input 1')), printed(trace.inputs[0] ?? '', t('Input 1'))),
    h('div', null, label(t('Input 2')), printed(trace.inputs[1] ?? '', t('Input 2')))
  ),
  beside(
    codeBlock({ lines: trace.lines, numbered: true, name: t('The program') }),
    h(
      'div',
      { class: 'cpp-tables', key: 'tables' },
      h(
        'div',
        null,
        label(t('Your table')),
        stateTable({ columns: trace.columns, rows: traceForm(item.code).cells, name: t('Your table') })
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
    )
  )
]

/**
 * What a row of the run asks, its line as the program reads.
 * @param {import('../core/miss.logic.js').Step} step
 * @param {import('../core/decode.logic.js').Trace} trace
 */
function rowAsks({ at, before, next }, trace) {
  const input = trace.inputs[0] ?? ''
  const line = (/** @type {number} */ n) => trace.lines[n]?.trim() ?? ''
  if (!next) return ask(t('What does the program hold after {line} runs, for {input}?'), { line: line(at), input })
  return before === null
    ? ask(t('Which line runs first for {input}?'), { input })
    : ask(t('Which line runs after {line}, for {input}?'), { line: line(before), input })
}

/**
 * A trace item missed: the first row the learner missed, its line lit with what it leaves, then
 * each other, then the output if that was missed too; after "I do not know" the output, then every
 * row of the run.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Trace} trace
 * @param {string} when it comes back
 */
function untraced(item, trace, when) {
  const typed = traceForm(item.code)
  const answered = item.code !== ''
  const steps = stepsOf(trace, answered ? typed.cells : [])
  const { same } = linesCompared(typed.output, trace.output)
  const all = { name: t('The program'), lines: trace.lines }
  /** @param {import('../core/miss.logic.js').Step} step */
  const shown = step => ({ ...all, lit: [step.at], holds: step.holds })
  const printsAsk = ask(t('What does it print for {input}?'), { input: trace.inputs[1] ?? '' })
  const output = { wrote: value(typed.output), answer: value(trace.output) }
  const rows = steps.map(step => ({
    say:
      step.wrote === undefined
        ? h('p', { key: 'runs', class: 'cpp-note' }, t('The program runs this line.'))
        : [rowAsks(step, trace), pair(value(step.wrote), value(step.answer ?? ''))],
    shown: shown(step)
  }))
  const [first] = steps
  if (!answered)
    return laidOut([{ say: [printsAsk, outcome({ right: null, answer: output.answer, when })], shown: all }, ...rows])
  if (!first?.wrote)
    return laidOut([{ say: [printsAsk, outcome({ right: false, ...output, when })], shown: all }], pair(output.wrote, output.answer))
  return laidOut(
    [
      {
        say: [
          rowAsks(first, trace),
          outcome({
            right: false,
            reason: same && t('The output is right, the table is not.'),
            wrote: value(first.wrote),
            answer: value(first.answer ?? ''),
            when
          })
        ],
        shown: shown(first)
      },
      ...rows.slice(1),
      ...(same ? [] : [{ say: [printsAsk, pair(output.wrote, output.answer)], shown: all }])
    ],
    pair(value(first.wrote), value(first.answer ?? ''))
  )
}

/**
 * A bug item right: the verdict, the tests passed and when it returns, then the cause, and the
 * labelled group of the worked example the line at fault stands in.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Bug} bug
 * @param {ReturnType<typeof groupOf>} group
 * @param {import('../core/decode.logic.js').Problem} example the kind's worked example
 * @param {string} when it comes back
 */
const bugFound = (item, bug, group, example, when) => [
  verdict(true, [item.verdict && passedOf(item.verdict), ' ', when]),
  label(t('The cause')),
  h('p', { key: 'cause' }, codeSpans(causeWords(bug.cause))),
  beside(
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
    ]
  )
]

/**
 * A bug item missed: what the fix gave beside it, or the line or cause picked where the fix passed;
 * then the line at fault lit, with how it must read, and its cause; then its group of the worked example.
 * @param {import('../core/decode.logic.js').Judged} item
 * @param {import('../core/decode.logic.js').Bug} bug
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {ReturnType<typeof groupOf>} group
 * @param {import('../core/decode.logic.js').Problem} example the kind's worked example
 * @param {string} when it comes back
 */
function bugMissed(item, bug, problem, group, example, when) {
  const v = item.verdict
  const form = bugForm(item.code)
  const lines = faultyLines(problem, bug)
  const cause = codeSpans(causeWords(bug.cause))
  const fault = { name: t('The program'), lines, lit: [bug.line], holds: problem.solution.lines[bug.line]?.trim() ?? '' }
  const rest = [
    { say: answers(h('p', { key: 'cause', class: 'cpp-note' }, cause)), shown: fault },
    ...(group
      ? [
          {
            say: [
              h('p', { key: 'group', class: 'cpp-named' }, named(t('Its group in the worked example'))),
              h('p', { key: 'label', class: 'cpp-note' }, codeSpans(group.label.text))
            ],
            shown: {
              name: t('The worked example'),
              lines: example.solution.lines,
              lit: group.lines.flatMap((l, i) => (l.trim() ? [group.label.at + i] : []))
            }
          }
        ]
      : [])
  ]
  if (!v) return laidOut([{ say: [asks(problem), testMissed(v, false, when)], shown: { ...fault, lit: [], holds: '' } }, ...rest])
  if (v.passed < v.total || v.error)
    return laidOut([{ say: [asks(problem), testMissed(v, Boolean(problem.fn), when)], shown: ownProgram(form.program, v) }, ...rest], yours())
  const picked = bug.causes[form.cause ?? -1]
  const pick =
    form.line === bug.line
      ? { wrote: picked && codeSpans(causeWords(picked)), answer: cause }
      : { wrote: value(lines[form.line ?? -1]?.trim() ?? ''), answer: value(bug.wrong.trim()) }
  return laidOut(
    [{ say: [asks(problem), outcome({ right: false, reason: passedOf(v), ...pick, when })], shown: fault }, ...rest],
    pair(pick.wrote, pick.answer)
  )
}

/** A bug item's line or cause picked wrong: the pick, the verdict and the right one. @param {string} key @param {import('../../../parts/view.dom.js').Child} wrote @param {import('../../../parts/view.dom.js').Child} answer */
const missed = (key, wrote, answer) => h('div', { key }, outcome({ right: false, wrote, answer }))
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
 * A changed example run: every line as you typed it, or what it prints for its input beside what
 * you typed, the changed line lit with how it read before.
 * @param {string} typed
 * @param {import('../core/decode.logic.js').Change} change
 */
function changeMissed(typed, change) {
  const [wrote, answer] = [value(typed), value(change.output)]
  return laidOut(
    [
      {
        say: [
          change.input
            ? ask(t('What does it print for {input}?'), { input: change.input })
            : h('p', { key: 'ask', class: 'cpp-ask' }, t('What does it print?')),
          outcome({
            right: false,
            reason: t('Lines that differ: {lines}.', { lines: linesCompared(typed, change.output).differ.join(', ') }),
            wrote,
            answer
          })
        ],
        shown: {
          name: t('The program'),
          lines: change.lines,
          ...(change.at >= 0 ? { lit: [change.at], holds: t('Before: {line}', { line: change.was.trim() }) } : {})
        }
      }
    ],
    pair(wrote, answer)
  )
}

/** How a trace item is filled in. */
const traceHow = () => [
  h('p', { key: 'how' }, t('Fill the state table for input 1, one row for each line as it runs.')),
  h('p', { key: 'row' }, t("Type the line's number first, then the value of each name after it."))
]

/**
 * The keys an item is dated under: a trace's own, its kind's bug item's, a problem's own and its kind's.
 * @param {Readonly<{ id: import('../core/decode.logic.js').ItemId, kind: import('../core/decode.logic.js').KindId }>} item
 */
const itemKeys = ({ id, kind }) =>
  isTrace(id) ? [id] : isBug(id) ? [bugKey(kind)] : [id, kindKey(kind)]

/** An explanation the card holds whole. @type {ReturnType<typeof fitUnits>} */
const ONE_PART = { pieces: [[0, 1]], at: 0 }

export class CppWorkList extends StepScreen {
  /** The item open's own state. */
  #f = formOf({ n: 6, step: 'nothing' })
  /** The kind whose worked example was asked for over "I already know this", until the page is left. @type {import('../core/decode.logic.js').KindId | null} */
  #exampleShown = null
  /** The item drawn last, whose typed text is kept when the screen is left. @type {import('../core/next.logic.js').Action | null} */
  #item = null
  /** Where the item in hand stands, said in the bar: read as it is asked, and kept over its answer. */
  #place = ''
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
    // Another size cuts the parts of an explanation elsewhere.
    const again = () => {
      if (this.querySelector('[data-part]')) this.update()
    }
    addEventListener('resize', again)
    addEventListener('pagehide', keep)
    document.addEventListener('visibilitychange', hidden)
    this.onLeave(() => {
      this.#keep()
      removeEventListener('resize', again)
      removeEventListener('pagehide', keep)
      document.removeEventListener('visibilitychange', hidden)
    })
    settle()
    void this.#runtime()
  }

  drawn() {
    super.drawn()
    markScroll(this)
    const box = this.querySelector('.cpp-parts')
    const parts = box instanceof HTMLElement ? fitUnits(box, unitsOf(box), this.#f.part) : (this.#notes ?? ONE_PART)
    showLit(this)
    if (box instanceof HTMLElement) {
      // A line taller than the card is reached by the arrow keys.
      if (box.scrollHeight > box.clientHeight + 1) box.tabIndex = 0
      else box.removeAttribute('tabindex')
      stopInView(box)
      box.dataset.part = `${parts.at + 1} of ${parts.pieces.length}`
    }
    const changed = JSON.stringify(parts) !== JSON.stringify(this.#parts)
    this.#parts = parts
    // A question keeps its place before and after its answer; a teaching step says its part.
    const place = this.#place || UNIT.title
    standAt(
      this.#item?.step === 'example' && parts.pieces.length > 1
        ? t('{title}, part {part} of {parts}', { title: place, part: parts.at + 1, parts: parts.pieces.length })
        : place
    )
    if (changed) this.update()
  }

  /** The parts of the explanation in view, and which is shown. */
  #parts = ONE_PART
  /** A wrong answer's notes as parts, counted as they are drawn; null on any other screen. @type {ReturnType<typeof fitUnits> | null} */
  #notes = null

  /** A wrong answer's screen: its note in view and the way on. @param {string} name @param {readonly import('./miss.dom.js').Note[]} notes @param {() => void} [on] */
  #noted(name, notes, on) {
    const at = Math.min(this.#f.part, notes.length - 1)
    this.#notes = this.#parts = { pieces: notes.map((_, i) => [i, i + 1]), at }
    return [h('h3', { tabindex: '-1', key: `h ${name}`, class: 'sr-only' }, name), noted(notes, at), this.#onward(on)]
  }

  /** A right answer's screen, in parts where it is longer than the card. @param {string} name @param {import('../../../parts/view.dom.js').Child} children */
  #told(name, children) {
    return [heading(name), inParts(children), this.#onward()]
  }

  /**
   * The way on: the next part, then the next item. `before` goes back from the first part, and
   * `beside` is what else may be pressed.
   * @param {() => void} [on]
   * @param {{ before?: () => void, beside?: import('../../../parts/view.dom.js').Child }} [more]
   */
  #onward(on = () => send({ t: 'next' }), { before: out, beside: also } = {}) {
    const { pieces, at } = this.#parts
    const turn = (/** @type {number} */ part) => {
      this.#set({ part })
      this.focusSoon('h3')
    }
    const before = pieces[at - 1]
    const after = pieces[at + 1]
    return actionsAs(
      'next',
      (before || out) && choice({ label: t('Back'), onPress: () => (before ? turn(before[0]) : out?.()) }),
      also,
      choice({
        primary: true,
        label: t('Next'),
        onPress: () => (after ? turn(after[0]) : on())
      })
    )
  }

  /** The runtime change step, when the runner reports another compiler than the one stored. */
  async #runtime() {
    const { runtime } = cppView().record
    if (!runtime) return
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
    this.#notes = null
    const { course, record } = cppView()
    const day = today()
    if (this.#check) return step(checking(this.#check.version, this.#check.at), { key: 'check' })
    const server = record.server
    // the contest's day is read in the stored zone; on it the contest is the whole plan, and an
    // item open stays open for the next day
    const zoned = server ? zoneDay(clock.get(), server.zone) : day
    if (server && contestToday(course, record, day)) {
      this.#place = t('Contest')
      return step(contest(server), { key: 'contest' })
    }
    const item = nextAction(course, record, day, zoned)
    if (this.#f.key !== keyOf(item)) this.#f = formOf(item)
    if (!('right' in item) || !this.#item || !('id' in this.#item) || this.#item.id !== item.id) this.#place = itemPlace(course, record, item, day)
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
          trackItem(cppView().course, item, {
            form: this.#f.track,
            set,
            running,
            day,
            noted: (name, notes) => this.#noted(name, notes)
          })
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
   * A new kind, named, before its worked example: "I already know this", or the example.
   * @param {import('../core/decode.logic.js').KindId} kind
   * @param {string} day
   */
  #newKind(kind, day) {
    return [
      heading(t('A new kind')),
      h('p', { class: 'lrn-ask' }, cppView().course.kinds.find(k => k.id === kind)?.name ?? ''),
      actionsAs(
        'known',
        choice({
          label: t('I already know this'),
          rare: true,
          onPress: () => send({ t: 'known-start', kind, day })
        }),
        choice({
          primary: true,
          label: t('Show the worked example'),
          onPress: () => {
            this.#exampleShown = kind
            this.update()
          }
        })
      )
    ]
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
      return this.#newKind(item.kind, day)
    if (item.step === 'example')
      return [
        heading(t('Worked example')),
        taskRow(content.example),
        inParts(
          statement(content.example),
          beside(
            codeBlock({
              lines: content.example.solution.lines,
              labels: content.example.solution.labels,
              name: t('The worked example')
            })
          )
        ),
        this.#onward(() => send({ t: 'example-read', kind: item.kind, day }))
      ]
    if (item.step === 'change') return this.#change(item.kind, content, day)
    if (!('id' in item)) return null
    const when = returns(cppView().record, itemKeys(item), day)
    if (isBug(item.id)) return this.#bugItem(item, content, day, when)
    if (isTrace(item.id)) {
      const lines = cppView().record.recall[item.id]
      // An answer left open past midnight still stands beside the program it was given for.
      const trace = traceOn(content, lines, 'right' in item ? (lines?.at(-1)?.date ?? day) : day)
      if (!('right' in item)) return this.#trace(item, trace, day)
      const name = t('Trace item')
      return item.right ? this.#told(name, traced(item, trace, when)) : this.#noted(name, untraced(item, trace, when))
    }
    const problem = content.problems[item.id]
    if (!problem) return h('p', null, NOT_LOADED)
    if ('right' in item && !item.right)
      return this.#noted(t('Result'), unsolved(item, problem, when, item.step === 'test' && taughtIn(item.kind)))
    if ('right' in item)
      return [item.step === 'test' && testNote(), this.#told(t('Result'), solved(item, problem, when))]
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
   * @param {string} when it comes back
   */
  #bugItem(item, content, day, when) {
    const bug = content.bugs.find(b => b.id === item.id)
    const problem = bug && content.problems[bug.problem]
    if (!bug || !problem) return h('p', null, NOT_LOADED)
    if (!('right' in item)) return this.#bug(item, bug, problem, day)
    const { example } = content
    const group = groupOf(example.solution, groupAt(problem.solution, bug.line))
    return item.right
      ? this.#told(t('Result'), bugFound(item, bug, group, example, when))
      : this.#noted(t('Result'), bugMissed(item, bug, problem, group, example, when))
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
    const onHow = () => {
      this.#set({ stage: 1 })
      this.focusSoon('h3')
    }
    return filledTrace(start, shown, { how: this.#f.stage === 0 && shown < 2, onHow, onRow, onNext: () => send({ t: 'start-read', day }) })
  }

  /**
   * A trace item asked, in three parts: how the table is filled; the first input over the numbered
   * program and the state table with its rows blank; the second input over the program and a field
   * for what it prints.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Trace} trace
   * @param {string} day
   */
  #trace(item, trace, day) {
    const f = this.#f
    const width = trace.columns.length + 1
    f.cells = trace.rows.map((_, r) =>
      Array.from({ length: width }, (_, c) => f.cells[r]?.[c] ?? '')
    )
    const turn = (/** @type {Form['stage']} */ stage) => {
      this.#set({ stage, part: 0 })
      this.focusSoon('h3')
    }
    if (f.stage === 0)
      return [
        heading(t('Trace item')),
        ...traceHow(),
        cellRule(),
        actionsAs('next', choice({ primary: true, label: t('Next'), onPress: () => turn(1) }))
      ]
    const unknown = choice({
      label: t('I do not know'),
      onPress: () => send({ t: 'no-further-step', item, code: '', day })
    })
    if (f.stage === 1)
      return [
        inParts(
          givenInput(t('Trace item'), t('Input 1'), trace.inputs[0] ?? ''),
          programBeside(
            trace.lines,
            stateTable({
              columns: trace.columns,
              rows: f.cells,
              name: t('Your state table'),
              edit: (r, c, v) => {
                const row = f.cells[r]
                if (row) row[c] = v
              }
            })
          )
        ),
        this.#onward(() => turn(2), { before: () => turn(0), beside: unknown })
      ]
    return this.#printed(item, trace, day, { back: () => turn(1), unknown })
  }

  /**
   * The last part of a trace item: the second input, the program and the field for what it prints.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Trace} trace
   * @param {string} day
   * @param {{ back: () => void, unknown: import('../../../parts/view.dom.js').Child }} more
   */
  #printed(item, trace, day, { back, unknown }) {
    const f = this.#f
    // Check stays locked while nothing is typed: an empty answer is no try ("I do not know" is)
    const traced = () => Boolean(f.output.trim()) || f.cells.some(r => r.some(c => c.trim()))
    return [
      givenInput(t('Trace item'), t('Input 2'), trace.inputs[1] ?? ''),
      programBeside(
        trace.lines,
        printedField(f.output, v => {
          const was = traced()
          f.output = v
          if (was !== traced()) this.update()
        })
      ),
      actionsAs(
        'answer',
        choice({ label: t('Back'), onPress: back }),
        unknown,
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

  /** "Run" on a changed example: whether every line came as typed, said and shown. @param {import('../core/decode.logic.js').Change} change */
  #ranChange(change) {
    this.#set({ ran: true })
    say(linesCompared(this.#f.output, change.output).same ? t('Every line is the same.') : t('Wrong.'))
    this.focusSoon('h3')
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
    const on = () => send({ t: 'change-read', kind, day })
    if (!change) return next(on)
    const { same } = linesCompared(f.output, change.output)
    if (f.ran && !same) return this.#noted(t('Changed example'), changeMissed(f.output, change), on)
    return [
      heading(t('Changed example')),
      h('p', { key: 'what' }, t('This is the worked example with one change.')),
      change.at >= 0 && [
        h('p', { key: 'at' }, t('Line {n} is changed. Before, it read:', { n: change.at + 1 })),
        printed(change.was, t('Line {n} before', { n: change.at + 1 }))
      ],
      beside(
        codeBlock({
          lines: change.lines,
          numbered: true,
          name: t('The program'),
          marked: change.at
        })
      ),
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
                onPress: () => this.#ranChange(change)
              })
            )
          ]
        : [
            label(t('The program prints')),
            printed(change.output, t('The program prints')),
            h('p', { key: 'same' }, t('Every line is the same.')),
            next(on)
          ]
    ]
  }

  /**
   * A bug item: the failing test, the program to press the line at fault in; once pressed, the
   * line at fault and its four causes; once picked, the cause and the program in the editor, with
   * "Check" and "I do not know". A wrong press shows the right line or cause, and goes on.
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {import('../core/decode.logic.js').Bug} bug
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {string} day
   */
  #bug(item, bug, problem, day) {
    const f = this.#f
    const lines = faultyLines(problem, bug)
    const picked = bug.causes[f.cause ?? -1]
    return [
      heading(t('Bug item')),
      // what was picked is judged at the top, over the problem it is read against
      f.line !== null &&
        (f.line === bug.line
          ? verdict(true, t('Line {n} is at fault.', { n: bug.line + 1 }), 'line')
          : missed('line', value(lines[f.line]?.trim() ?? ''), value(bug.wrong.trim()))),
      picked &&
        (picked === bug.cause
          ? verdict(true, codeSpans(causeWords(bug.cause)), 'cause')
          : missed('cause', codeSpans(causeWords(picked)), codeSpans(causeWords(bug.cause)))),
      f.cause !== null && h('p', { key: 'fix' }, t('Fix the program, then press Check.')),
      h('p', { key: 'what' }, t('This program has one fault. It fails the test below.')),
      statement(problem),
      failed({ ...shownTest(bug.test), error: '' }, Boolean(problem.fn)),
      f.line === null
        ? [
            h('p', { key: 'press' }, t('Press the line at fault.')),
            beside(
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
            )
          ]
        : [
            // once the cause is picked, the program stands in the editor alone
            f.cause === null &&
              beside(
                f.line === bug.line
                  ? codeBlock({ lines, numbered: true, name: t('The program') })
                  : program({ lines, name: t('The program'), lit: [bug.line] }, [])
              ),
            f.cause === null
              ? causePick(bug, i => {
                  this.#set({ cause: i, code: f.code || `${lines.join('\n')}\n` })
                  this.#keep()
                  this.focusSoon('h3')
                })
              : this.#bugFix(item, bug, problem, day)
          ]
    ]
  }

  /**
   * A bug item's fix, its line pressed and its cause picked: the program in
   * the editor, "Check" and "I do not know"; while the program runs, "Stop".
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
      beside(
        editor(f.code, v => {
          const was = !f.code.trim()
          f.code = v
          if (was !== !v.trim()) this.update()
        })
      ),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, tests.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('I do not know'),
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
   * beside them "I do not know"; while a program runs, "Stop". The compiler's text stands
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
      beside(
        editor(f.code, v => {
          const was = !f.code.trim()
          f.code = v
          if (was !== !v.trim()) this.update()
        }),
        last && !last.compiled && errorText(last.error, t('Error text')),
        last && last.compiled && !problem.fn && runErrors(last.runs),
        last &&
          last.compiled &&
          (problem.fn ? ranCalls(last.runs[0]?.stdout ?? '') : ran(problem.examples, last.runs))
      ),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, all.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('Run on the examples'),
            disabled: !f.code.trim(),
            why: t('Write your program first.'),
            onPress: () => send({ t: 'run-examples', item, code: f.code, tests: problem.examples })
          }),
          choice({
            label: t('I do not know'),
            onPress: () => send({ t: 'no-further-step', item, code: f.code, day })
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
   * blanks to fill, and "Check"; beside it "I do not know".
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
      beside(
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
        })
      ),
      runnerDown.get() && why(RUNNER_DOWN, 'cpp-runner-why'),
      this.#running(item, open?.running ?? null, all.length, day) ??
        actionsAs(
          'answer',
          choice({
            label: t('I do not know'),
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

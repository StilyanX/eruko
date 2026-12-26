// Hides: the language track's screens on the work list: the worked example, the verdict item
// with a verdict for each level, the count item's table, the item alone and the witness, and what
// each shows once answered: the course's two lines with "levels" or "counts" in place of "tests",
// the first wrong level or count with your answer and the stored one, and the clause under it.
// What is typed is held by the work list's form; each press sends one event (session.dom.js).
import { t } from '../../../kernel/text.logic.js'
import { returns } from '../../../kernel/days.logic.js'
import { named, outcome, pair } from '../../../parts/outcome.dom.js'
import { actionsAs, choice, verdict } from '../../../parts/study.dom.js'
import { coded, h } from '../../../parts/view.dom.js'
import {
  NOT_LOADED,
  busy,
  codeBlock,
  codeSpans,
  cppView,
  errorText,
  examples,
  heading,
  label,
  printed,
  trackItemNow,
  trackKindNow,
  why
} from '../core/screens.dom.js'
import { errorLine } from '../core/miss.logic.js'
import { send } from '../core/session.dom.js'
import { RUNNER_DOWN } from '../core/session.logic.js'
import { VERDICTS, aloneAsks, slotsTyped, witnessAsks } from '../core/track.logic.js'
import { firstOf, partsOf, unitKey } from '../core/track-decode.logic.js'
import { tasksOf } from '../core/track-decode.logic.js'
import { answers, ask, asks, laidOut, value as codeOf } from './miss.dom.js'

/**
 * What the track's form holds while an item is answered: the verdict typed at each level, the
 * count table's cells, the program or witness typed.
 * @typedef {{ levels: Record<string, import('../core/track.logic.js').LevelAnswer>, cells: string[][], code: string, lines: string }} TrackForm
 */

/**
 * The track's form, from what the record kept of the item open.
 * @param {string} kept
 * @param {import('../core/track-decode.logic.js').Unit | ''} unit
 * @returns {TrackForm}
 */
export function trackFormOf(kept, unit) {
  /** @type {TrackForm} */
  const form = { levels: {}, cells: [], code: '', lines: '' }
  if (unit === 'alone' || unit === 'witness' || unit === 'bound') return { ...form, code: kept }
  try {
    const raw = JSON.parse(kept || 'null')
    if (unit === 'verdict' && raw && typeof raw === 'object') form.levels = raw
    if (unit === 'count' && Array.isArray(raw))
      form.cells = raw.map(r => (Array.isArray(r) ? r.map(String) : []))
  } catch {
    return form
  }
  return form
}

/**
 * The text the record keeps of what is typed on a track item.
 * @param {TrackForm} f
 * @param {import('../core/track-decode.logic.js').Unit} unit
 */
export const trackKept = (f, unit) =>
  unit === 'alone' || unit === 'witness' || unit === 'bound'
    ? f.code
    : unit === 'verdict'
      ? Object.keys(f.levels).length
        ? JSON.stringify(f.levels)
        : ''
      : f.cells.some(r => r.some(Boolean))
        ? JSON.stringify(f.cells)
        : ''

/** @param {() => void} onPress */
const next = onPress => actionsAs('next', choice({ primary: true, label: t('Next'), onPress }))

/**
 * The clause a verdict rests on, by its stable names: each N4950 name links to the draft at it,
 * since its text is not stored; a guide's section is shown by its name.
 * @param {readonly string[]} names
 */
const clause = names =>
  h(
    'div',
    { key: 'clause' },
    label(t('The clause')),
    h(
      'p',
      null,
      names.map((n, i) => [
        i > 0 && ', ',
        /^\[[\w.:-]+\]$/.test(n)
          ? h(
              'a',
              {
                href: `https://timsong-cpp.github.io/cppwp/n4950/${n.slice(1, -1)}`,
                target: '_blank',
                rel: 'noreferrer',
                key: n
              },
              n
            )
          : n
      ])
    )
  )

/**
 * A track kind's place, as one line above its screens.
 * @param {import('../core/decode.logic.js').Course} course
 * @param {string} kind
 */
const kindLine = (course, kind) => {
  const task = course.reading.find(x => x.id === kind)
  const round = task ? tasksOf(course.reading, task.round ?? 0) : []
  if (task)
    return h(
      'p',
      { class: 'lrn-ss-note', key: 'kind' },
      coded(t('The reading, task {n} of {total}: {name}.', {
        n: round.indexOf(task) + 1,
        total: round.length,
        name: task.name
      }))
    )
  const k = course.track.find(x => x.id === kind)
  return (
    k &&
    h(
      'p',
      { class: 'lrn-ss-note', key: 'kind' },
      coded(t('Track kind {n} of {total}: {name}.', {
        n: course.track.indexOf(k) + 1,
        total: course.track.length,
        name: k.name
      }))
    )
  )
}

/**
 * The open track kind's worked example: its lines in groups under their labels, and its clause.
 * @param {import('../core/decode.logic.js').Course} course
 * @param {string} kind
 * @param {string} day
 */
export function trackExample(course, kind, day) {
  const content = trackKindNow(kind)
  const k = course.track.find(x => x.id === kind)
  if (content === 'failed' || !k) return h('p', null, NOT_LOADED)
  if (!content) return null
  return [
    heading(t('Worked example')),
    kindLine(course, kind),
    stageRules(course, k),
    codeBlock({
      lines: content.example.lines,
      labels: content.example.labels,
      name: t('The worked example')
    }),
    clause(k.clause),
    next(() => send({ t: 'track-example-read', kind, day }))
  ]
}

/**
 * When a stage that lists its rules opens (stage 7), the list, above its first kind's example.
 * @param {import('../core/decode.logic.js').Course} course
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 */
function stageRules(course, k) {
  const rules = course.stages.find(s => s.n === k.stage)?.rules
  const first = course.track.find(x => x.stage === k.stage) === k
  return (
    rules &&
    first && [
      label(t('The rules of this stage')),
      h(
        'ul',
        { key: 'rules' },
        rules.map(r => h('li', { key: r }, r.replace(/^- /, '')))
      )
    ]
  )
}

/**
 * The open track kind waits for a fresh item Eruko has not written yet.
 * @param {import('../core/decode.logic.js').Course} course
 * @param {string} kind
 */
export const trackWaits = (course, kind) => {
  const name = course.track.find(x => x.id === kind)?.name
  return h(
    'p',
    null,
    kind === 'reading'
      ? t('The next reading opens once Eruko adds its new tasks.')
      : name
        ? t('{name} opens again once Eruko adds new items to it.', { name })
        : t('This kind opens again once Eruko adds new items to it.')
  )
}

/**
 * The gap rule: each task of the reading for which nothing passed its entry check, by name; it is
 * not read and is left out of the claim.
 * @param {import('../core/decode.logic.js').Course} course
 */
export const readingGaps = (course, round = 0) => {
  const gaps = course.readingGaps.filter(g => (g.round ?? 0) === round)
  return (
    gaps.length > 0 && [
      label(t('Not read')),
      h(
        'ul',
        { key: 'gaps' },
        gaps.map(g =>
          h(
            'li',
            { key: g.n },
            t('Task {n}, {task}: no task passed its entry check, so the reading leaves it out.', {
              n: g.n,
              task: g.task
            })
          )
        )
      )
    ]
  )
}

/** `noted` draws a wrong answer's notes with the way on (work-list.element.js). @typedef {{ form: TrackForm, set: (change: Partial<TrackForm>) => void, running: boolean, day: string, noted: (name: string, notes: readonly import('./miss.dom.js').Note[]) => import('../../../parts/view.dom.js').Child }} Ctx */

/** A note of a name over its words, beside the program again. @param {string} name @param {import('../../../parts/view.dom.js').Child} words @param {import('./miss.dom.js').Shown} [shown] @returns {import('./miss.dom.js').Note} */
const noteOf = (name, words, shown) => ({ say: [h('p', { key: `n ${name}`, class: 'cpp-named' }, named(name)), words], shown })
/** @param {readonly string[]} lines @param {string} [name] @returns {import('./miss.dom.js').Shown} */
const plain = (lines, name = t('The program')) => ({ name, lines })

/**
 * When an answered track item comes back, by its own key and its unit's.
 * @param {Readonly<{ id: string, kind: string, unit: import('../core/track-decode.logic.js').Unit }>} item
 * @param {string} day
 */
const backOf = ({ id, kind, unit }, day) =>
  returns(cppView().record, unit === 'bound' ? [id] : [id, unitKey(kind, unit)], day)

/**
 * A track item: asked, or judged until "Next".
 * @param {import('../core/decode.logic.js').Course} course
 * @param {import('../core/track-decode.logic.js').TrackAsked | import('../core/decode.logic.js').TrackJudged | import('../core/decode.logic.js').TrackWorking} item
 * @param {Ctx} ctx
 */
export function trackItem(course, item, ctx) {
  const task = course.reading.find(x => x.id === item.kind)
  if (task && item.unit === 'bound' && 'right' in item && !item.right)
    return ctx.noted(TITLES.bound, boundMissed(item, task, backOf(item, ctx.day)))
  if (task && item.unit === 'bound')
    return [
      heading(TITLES.bound),
      kindLine(course, item.kind),
      tasksOf(course.reading, task.round ?? 0)[0] === task &&
        !('right' in item) &&
        readingGaps(course, task.round ?? 0),
      boundScreen(item, task, ctx)
    ]
  const content = trackItemNow(item)
  const k = course.track.find(x => x.id === item.kind) ?? task
  if (!k) return h('p', null, NOT_LOADED)
  if (!content) return trackKindNow(item.kind) === 'failed' ? h('p', null, NOT_LOADED) : null
  const judged = 'right' in item ? item : null
  const when = backOf(item, ctx.day)
  const missed = judged && !judged.right && missedNotes(judged, content, k, when)
  if (missed) return ctx.noted(TITLES[item.unit], missed)
  const head = [heading(TITLES[item.unit]), kindLine(course, item.kind)]
  if (item.unit === 'verdict' && 'levels' in content)
    return [head, judged ? verdictJudged(judged, content, k, when) : verdictAsked(item, content, ctx)]
  if (item.unit === 'count' && 'rows' in content)
    return [head, judged ? countJudged(judged, content, k, when) : countAsked(item, content, ctx)]
  if ('reference' in content)
    return [head, judged ? aloneJudged(judged, content, k, when) : aloneAsked(item, content, ctx)]
  return h('p', null, NOT_LOADED)
}

/**
 * A track item missed, as notes; null where the content is another unit's.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {NonNullable<ReturnType<typeof trackItemNow>>} content
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when
 */
function missedNotes(item, content, k, when) {
  if (item.unit === 'verdict' && 'levels' in content) return verdictMissed(item, content, k, when)
  if (item.unit === 'count' && 'rows' in content) return countMissed(item, content, k, when)
  if (!('reference' in content)) return null
  return item.unit === 'witness' ? witnessMissed(item, content, k, when) : aloneMissed(item, content, k, when)
}

/**
 * A bound missed: the count asked, what was typed and what it is, then where it comes from and its derivations.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').ReadingTask} task
 * @param {string} when
 * @returns {import('./miss.dom.js').Note[]}
 */
const boundMissed = (item, task, when) => [
  {
    say: [
      h('p', { key: 'ask', class: 'cpp-ask' }, t('State {count}.', { count: task.bound.count })),
      outcome({ right: false, wrote: item.code, answer: task.bound.answer, when })
    ]
  },
  noteOf(t('Where it comes from'), h('p', { key: 'source', class: 'cpp-note' }, task.bound.source)),
  ...task.bound.derivations.map(d => noteOf(t('Two derivations, written apart'), h('p', { key: d, class: 'cpp-note' }, d)))
]

/** The screens' names, by unit. */
const TITLES = {
  verdict: t('Verdict item'),
  count: t('Count item'),
  alone: t('Item alone'),
  witness: t('Witness'),
  bound: t('The bound')
}

/**
 * A reading task's bound: the task in plain words and the count it bounds, typed before any run;
 * once answered, the stored count, the library file it comes from and its two derivations.
 * @param {import('../core/track-decode.logic.js').TrackAsked | import('../core/decode.logic.js').TrackJudged | import('../core/decode.logic.js').TrackWorking} item
 * @param {import('../core/track-decode.logic.js').ReadingTask} task
 * @param {Ctx} ctx
 */
function boundScreen(item, task, ctx) {
  const intro = task.intro.map(line => h('p', { key: line }, line))
  if ('right' in item)
    return [
      intro,
      outcome({ right: true, answer: task.bound.answer, when: backOf(item, ctx.day) }),
      label(t('Where it comes from')),
      h('p', { key: 'source' }, task.bound.source),
      label(t('Two derivations, written apart')),
      task.bound.derivations.map((d, i) => h('p', { key: `d${i}` }, d)),
      next(() => send({ t: 'next' }))
    ]
  return [
    intro,
    h(
      'div',
      { key: 'bound' },
      h(
        'label',
        { class: 'label', for: 'cpp-bound' },
        t('State {count}.', { count: task.bound.count })
      ),
      h('input', {
        id: 'cpp-bound',
        class: 'field',
        inputmode: 'numeric',
        autocomplete: 'off',
        '.value': ctx.form.code,
        oninput: (/** @type {Event} */ e) => {
          if (e.target instanceof HTMLInputElement) ctx.form.code = e.target.value
        }
      })
    ),
    actionsAs(
      'answer',
      choice({
        primary: true,
        label: t('Check'),
        onPress: () => send({ t: 'track-bound', item, typed: ctx.form.code, day: ctx.day })
      })
    )
  ]
}

/** The six verdicts, in the paper's order. */
const SIX = Object.entries(VERDICTS)

/**
 * A verdict item asked: the numbered program, then for each level a verdict, with the lines of
 * the diagnostics for an ill-formed one and the set of results for an unspecified one.
 * @param {import('../core/track-decode.logic.js').TrackAsked} item
 * @param {import('../core/track-decode.logic.js').VerdictItem} v
 * @param {Ctx} ctx
 */
function verdictAsked(item, v, ctx) {
  const f = ctx.form
  const at = (/** @type {string} */ lv) => f.levels[lv] ?? { verdict: '', lines: [], results: [] }
  const put = (
    /** @type {string} */ lv,
    /** @type {Partial<import('../core/track.logic.js').LevelAnswer>} */ change
  ) => ctx.set({ levels: { ...f.levels, [lv]: { ...at(lv), ...change } } })
  return [
    h(
      'p',
      { key: 'how' },
      v.device
        ? t('Say the verdict on this program, its launch and the pin before any run.')
        : t(
            'Say the verdict at each level before any run. g++ 16 compiles every level with -pedantic-errors.'
          )
    ),
    codeBlock({ lines: v.lines, numbered: true, name: t('The program') }),
    v.levels.map(lv => levelField(lv, at(lv), v.device, change => put(lv, change))),
    actionsAs(
      'answer',
      choice({
        primary: true,
        label: t('Check'),
        onPress: () => send({ t: 'track-verdict', item, content: v, typed: f.levels, day: ctx.day })
      })
    )
  ]
}

/**
 * One level's verdict, with the lines of the diagnostics for an ill-formed one and the set of
 * results for an unspecified one.
 * @param {string} lv
 * @param {import('../core/track.logic.js').LevelAnswer} a
 * @param {boolean} device
 * @param {(change: Partial<import('../core/track.logic.js').LevelAnswer>) => void} put
 */
function levelField(lv, a, device, put) {
  const id = `cpp-v-${lv.replaceAll('+', 'p')}`
  return h(
    'div',
    { class: 'cpp-level', key: lv },
    h(
      'label',
      { class: 'label', for: id },
      device ? t('The verdict') : t('Level {level}', { level: lv })
    ),
    h(
      'select',
      {
        id,
        class: 'field',
        '.value': a.verdict,
        onchange: (/** @type {Event} */ e) =>
          e.target instanceof HTMLSelectElement && put({ verdict: e.target.value })
      },
      h('option', { value: '' }, t('Choose a verdict')),
      SIX.map(([s, words]) => h('option', { value: s, key: s }, words))
    ),
    a.verdict === 'ill-formed' && linesField(id, a, put),
    a.verdict === 'unspecified' && setField(id, a, put)
  )
}

/**
 * The lines of an ill-formed verdict's diagnostics.
 * @param {string} id
 * @param {import('../core/track.logic.js').LevelAnswer} a
 * @param {(change: Partial<import('../core/track.logic.js').LevelAnswer>) => void} put
 */
const linesField = (id, a, put) =>
  h(
    'div',
    { key: 'lines' },
    h(
      'label',
      { class: 'label', for: `${id}-lines` },
      t('The lines of the diagnostics, such as 7, 9')
    ),
    h('input', {
      id: `${id}-lines`,
      class: 'field',
      inputmode: 'numeric',
      '.value': a.lines.join(', '),
      oninput: (/** @type {Event} */ e) =>
        e.target instanceof HTMLInputElement &&
        put({
          lines: e.target.value
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(Number)
        })
    })
  )

/**
 * The set of results an unspecified verdict permits, one on each line.
 * @param {string} id
 * @param {import('../core/track.logic.js').LevelAnswer} a
 * @param {(change: Partial<import('../core/track.logic.js').LevelAnswer>) => void} put
 */
const setField = (id, a, put) =>
  h(
    'div',
    { key: 'set' },
    h(
      'label',
      { class: 'label', for: `${id}-set` },
      t('Every result the clause permits, one on each line')
    ),
    h('textarea', {
      id: `${id}-set`,
      class: 'field cpp-editor',
      rows: 3,
      '.value': a.results.join('\n'),
      oninput: (/** @type {Event} */ e) =>
        e.target instanceof HTMLTextAreaElement &&
        put({ results: e.target.value.split('\n').filter(l => l.trim()) })
    })
  )

/**
 * What g++ and the sanitizer gave at one level when the item entered, in plain words.
 * @param {import('../core/track-decode.logic.js').Seen} s
 */
const seenLine = s =>
  !s.compiled
    ? s.errors.length
      ? t('Rejected, errors at {lines}.', {
          lines: s.errors.map(e => t('line {n}', { n: e })).join(', ')
        })
      : t('Rejected, errors at no line of the program.')
    : s.report
      ? t('Accepted. The sanitizer reports {kind} at line {line}.', {
          kind: s.report.kind,
          line: s.report.line
        })
      : s.stdout
        ? t('Accepted. It runs clean and prints what is shown.')
        : t('Accepted. It runs clean.')

/**
 * The passed and total counts of a judged item's verdict, as gaps.
 * @param {Readonly<Record<string, unknown>> | null} r
 */
const counted = r => ({ passed: field(r, 'passed'), total: field(r, 'total') })

/**
 * A field of a judged item's verdict, as text.
 * @param {Readonly<Record<string, unknown>> | null} v
 * @param {string} name
 */
const field = (v, name) => (v && typeof v[name] === 'number' ? Number(v[name]) : 0)

/**
 * What the compiler gave at one level, and what it printed or said.
 * @param {import('../core/track-decode.logic.js').VerdictItem} v
 * @param {string} lv
 */
function seenAt(v, lv) {
  const s = v.seen[lv]
  return (
    s && [
      h(
        'p',
        { key: 'seen' },
        v.device ? t('nvcc: {seen}', { seen: seenLine(s) }) : t('g++ at {level}: {seen}', { level: lv, seen: seenLine(s) })
      ),
      s.compiled && s.stdout && printed(s.stdout, t('What it prints at {level}', { level: lv })),
      !s.compiled && errorText(s.said, t('Error text at {level}', { level: lv }))
    ]
  )
}

/**
 * A verdict item right: the verdict, what the compiler gave at each level, and the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').VerdictItem} v
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 */
const verdictJudged = (item, v, k, when) => [
  outcome({ right: true, reason: t('{passed} of {total} levels right.', counted(item.verdict)), when }),
  codeBlock({ lines: v.lines, numbered: true, name: t('The program') }),
  label(t('The check')),
  v.levels.map(lv => h('div', { key: `seen ${lv}` }, seenAt(v, lv))),
  v.derivations && [
    label(t('Two derivations, written apart')),
    v.derivations.map((d, i) => h('p', { key: `d${i}` }, d))
  ],
  clause(k.clause),
  next(() => send({ t: 'next' }))
]

/**
 * A verdict item missed: the first wrong level, the line its check names lit; then what the
 * compiler gave at each level, the derivations and the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').VerdictItem} v
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 * @returns {readonly import('./miss.dom.js').Note[]}
 */
function verdictMissed(item, v, k, when) {
  const first = firstOf(item.verdict)
  /** @param {string} lv @returns {import('./miss.dom.js').Shown} */
  const shown = lv => {
    const s = v.seen[lv]
    const at = s?.errors[0] ?? s?.report?.line
    return { ...plain(v.lines), ...(at ? { lit: [at - 1] } : {}) }
  }
  const answer = first ? { wrote: String(first.given), answer: String(first.stored) } : {}
  const level = String(first?.level ?? '')
  return laidOut(
    [
      {
        say: [
          h(
            'p',
            { key: 'ask', class: 'cpp-ask' },
            v.device ? t('What is the verdict on this program?') : t('What is the verdict on this program at {level}?', { level })
          ),
          outcome({ right: false, reason: t('{passed} of {total} levels right.', counted(item.verdict)), ...answer, when })
        ],
        shown: shown(level)
      },
      ...v.levels.map(lv => noteOf(t('The check'), seenAt(v, lv), shown(lv))),
      ...(v.derivations ?? []).map(d =>
        noteOf(t('Two derivations, written apart'), h('p', { key: d, class: 'cpp-note' }, d), shown(level))
      ),
      { say: clause(k.clause), shown: shown(level) }
    ],
    first && pair(answer.wrote, answer.answer)
  )
}

/**
 * A count item asked: the numbered program and the table, one row for each line that moves a
 * count, filled before the program runs.
 * @param {import('../core/track-decode.logic.js').TrackAsked} item
 * @param {import('../core/track-decode.logic.js').CountItem} c
 * @param {Ctx} ctx
 */
function countAsked(item, c, ctx) {
  const f = ctx.form
  f.cells = c.rows.map((_, r) => c.columns.map((__, j) => f.cells[r]?.[j] ?? ''))
  return [
    h(
      'p',
      { key: 'how' },
      t('Fill each row before the program runs: how many times its line moves each count.')
    ),
    codeBlock({ lines: c.lines, numbered: true, name: t('The program') }),
    countTable(c, f.cells, (r, j, value) => {
      const row = f.cells[r]
      if (row) row[j] = value
    }),
    actionsAs(
      'answer',
      choice({
        primary: true,
        label: t('Check'),
        onPress: () => send({ t: 'track-count', item, content: c, typed: f.cells, day: ctx.day })
      })
    )
  ]
}

/**
 * The count table: the line, then a cell per count, each a field where `edit` is given.
 * @param {import('../core/track-decode.logic.js').CountItem} c
 * @param {readonly (readonly string[])[]} cells
 * @param {(row: number, column: number, value: string) => void} [edit]
 * @param {string} [name]
 */
const countTable = (c, cells, edit, name = t('Your table')) =>
  h(
    'div',
    { class: 'cpp-table cpp-scroll', 'data-name': name, key: `table ${name}` },
    h(
      'table',
      null,
      h('caption', { class: 'sr-only' }, name),
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, t('Line')),
          c.columns.map(col => h('th', { scope: 'col', key: col }, h('code', null, col)))
        )
      ),
      h(
        'tbody',
        null,
        c.rows.map((row, r) =>
          h(
            'tr',
            { key: r },
            h('th', { scope: 'row' }, row.line),
            c.columns.map((col, j) =>
              h(
                'td',
                { key: col },
                edit
                  ? h('input', {
                      class: 'field cpp-cell',
                      inputmode: 'numeric',
                      'aria-label': t('Line {line}, {name}', { line: row.line, name: col }),
                      '.value': cells[r]?.[j] ?? '',
                      oninput: (/** @type {Event} */ e) =>
                        e.target instanceof HTMLInputElement && edit(r, j, e.target.value)
                    })
                  : h('code', null, cells[r]?.[j] ?? '')
              )
            )
          )
        )
      )
    )
  )

/**
 * A count item right: the verdict, the program and the run's table.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').CountItem} c
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 */
const countJudged = (item, c, k, when) => [
  outcome({ right: true, reason: t('{passed} of {total} counts right.', counted(item.verdict)), when }),
  codeBlock({ lines: c.lines, numbered: true, name: t('The program') }),
  label(t("The run's table")),
  countTable(c, c.rows.map(row => row.values.map(String)), undefined, t("The run's table")),
  clause(k.clause),
  next(() => send({ t: 'next' }))
]

/**
 * A count item missed: each line whose counts were missed, lit with what it moves, one at a time;
 * then the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').CountItem} c
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 * @returns {readonly import('./miss.dom.js').Note[]}
 */
function countMissed(item, c, k, when) {
  const typed = trackFormOf(item.code, 'count').cells
  const rows = c.rows.flatMap((row, r) => {
    const off = row.values.flatMap((v, j) => ((typed[r]?.[j] ?? '').trim() === String(v) ? [] : [j]))
    const said = (/** @type {readonly number[]} */ those, /** @type {(j: number) => string} */ of) =>
      those.map(j => {
        const [name, value] = [c.columns[j] ?? '', of(j)]
        return value ? t('{name} {value}', { name, value }) : t('{name} empty', { name })
      }).join(', ')
    const value = (/** @type {number} */ j) => String(row.values[j] ?? '')
    return off.length
      ? [{
          line: c.lines[row.line - 1]?.trim() ?? '',
          wrote: said(off, j => (typed[r]?.[j] ?? '').trim()),
          answer: said(off, value),
          shown: { ...plain(c.lines), lit: [row.line - 1], holds: said(row.values.map((_, j) => j), value) }
        }]
      : []
  })
  const asked = (/** @type {string} */ line) => ask(t('How many times does {line} move each count?'), { line })
  const [first, ...rest] = rows
  const reason = t('{passed} of {total} counts right.', counted(item.verdict))
  const end = { say: clause(k.clause), shown: plain(c.lines) }
  if (!first) return laidOut([{ say: outcome({ right: false, reason, when }), shown: plain(c.lines) }, end])
  return laidOut(
    [
      {
        say: [asked(first.line), outcome({ right: false, reason, wrote: codeOf(first.wrote), answer: codeOf(first.answer), when })],
        shown: first.shown
      },
      ...rest.map(r => ({ say: [asked(r.line), pair(codeOf(r.wrote), codeOf(r.answer))], shown: r.shown })),
      end
    ],
    pair(codeOf(first.wrote), codeOf(first.answer))
  )
}

/**
 * What the witness asks for, by its kind.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 */
const witnessHow = a =>
  a.witness.kind === 'scan'
    ? t(
        "Write a program on which this rule's scan is silent. The scan is loud on the rule's bad example below."
      )
    : a.witness.kind === 'input'
      ? t(
          'Write an input on which the right program and a program that gets this part wrong give different results.'
        )
      : t(
          'Write lines to add at the end of the program: the right version and a version that gets this part wrong must not both accept them, or both reject them.'
        )

/**
 * An item alone or a witness asked: the statement, its examples, then the editor for the
 * program, or the field for the witness; "Check", and "Stop" while it runs.
 * @param {import('../core/track-decode.logic.js').TrackAsked} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {Ctx} ctx
 */
function aloneAsked(item, a, ctx) {
  const witness = item.unit === 'witness'
  return [
    h(
      'div',
      { key: 'statement' },
      a.statement.map(line => h('p', { key: line }, codeSpans(line)))
    ),
    examples(a.examples),
    probesShown(a),
    witness && [h('p', { key: 'witness-how' }, witnessHow(a)), witnessGiven(item, a)],
    !witness && a.form === 'orders' ? ordersFields(a, ctx) : editorField(a, witness, ctx),
    !witness && linesAsked(a) && linesTyped(a, ctx),
    submitRow(item, a, ctx)
  ]
}

/**
 * What a witness is written against: the right version, or for a stage 7 kind the rule's own
 * bad example, which its scan flags.
 * @param {import('../core/track-decode.logic.js').TrackAsked} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 */
function witnessGiven(item, a) {
  const k = trackKindNow(item.kind)
  if (a.witness.kind === 'scan') {
    const bad = k && k !== 'failed' ? (k.scan?.bad ?? []) : []
    return [
      label(t("The rule's bad example")),
      codeBlock({ lines: bad, numbered: true, name: t("The rule's bad example") })
    ]
  }
  return [
    label(t('The right version')),
    codeBlock({ lines: a.reference, numbered: true, name: t('The right version') })
  ]
}

/**
 * A probes item's probe lines and what each must do.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 */
const probesShown = a =>
  a.form === 'probes' &&
  a.probes && [
    label(t('The probe lines')),
    codeBlock({ lines: a.probes.lines, numbered: true, name: t('The probe lines') }),
    h(
      'p',
      { key: 'probe-how' },
      t(
        'Lines {accept} must be accepted; lines {reject} must each be rejected at their own line.',
        {
          accept: a.probes.accept.join(', '),
          reject: a.probes.reject.join(', ')
        }
      )
    )
  ]

/**
 * The field for the program or the witness, in the code face.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {boolean} witness
 * @param {Ctx} ctx
 */
const editorField = (a, witness, ctx) =>
  h(
    'div',
    { key: 'editor' },
    h(
      'label',
      { class: 'label', for: 'cpp-track-editor' },
      witness && a.witness.kind !== 'scan'
        ? a.witness.kind === 'input'
          ? t('Your input')
          : t('Your lines')
        : t('Your program')
    ),
    h('textarea', {
      id: 'cpp-track-editor',
      class: 'field cpp-editor',
      '.value': ctx.form.code,
      wrap: 'off',
      rows: witness && a.witness.kind !== 'scan' ? 4 : 14,
      spellcheck: 'false',
      autocomplete: 'off',
      autocapitalize: 'none',
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLTextAreaElement) ctx.form.code = e.target.value
      }
    })
  )

/**
 * Whether an item alone asks lines typed with the program: a flag item's rejected lines, or the
 * lines of a reading task's program that use c++23.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 */
const linesAsked = a => a.form === 'flag' || Boolean(a.newer?.length)

/** @param {string} text "7, 9" */
const lineNumbers = text =>
  text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)
    .filter(n => Number.isInteger(n) && n > 0)

/**
 * The lines typed with the program, before the run.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {Ctx} ctx
 */
const linesTyped = (a, ctx) =>
  h(
    'div',
    { key: 'lines' },
    h(
      'label',
      { class: 'label', for: 'cpp-track-lines' },
      a.form === 'flag'
        ? t('The lines where the compiler rejects your program, such as 7, 9')
        : t('The lines of your program that use C++23, such as 7, 9')
    ),
    h('input', {
      id: 'cpp-track-lines',
      class: 'field',
      inputmode: 'numeric',
      autocomplete: 'off',
      '.value': ctx.form.lines,
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLInputElement) ctx.form.lines = e.target.value
      }
    })
  )

/**
 * "Check", or while the checks run, what runs and "Stop".
 * @param {import('../core/track-decode.logic.js').TrackAsked} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {Ctx} ctx
 */
function submitRow(item, a, ctx) {
  const witness = item.unit === 'witness'
  if (ctx.running)
    return [
      busy(witness ? t('Both versions run.') : t('The checks run.')),
      actionsAs(
        'stop',
        choice({ label: t('Stop'), onPress: () => send({ t: 'track-stop', item, day: ctx.day }) })
      )
    ]
  const asks = () => (witness ? witnessAsks(a, ctx.form.code) : aloneAsks(a, ctx.form.code))
  return actionsAs(
    'answer',
    choice({
      primary: true,
      label: t('Check'),
      onPress: () =>
        send({
          t: 'track-submit',
          item,
          code: ctx.form.code,
          ...(!witness && linesAsked(a) ? { lines: lineNumbers(ctx.form.lines) } : {}),
          content: a,
          asks: asks()
        })
    })
  )
}

/** The memory orders and the thread scopes a slot may take, strongest first. */
const ORDERS = ['seq_cst', 'acq_rel', 'acquire', 'release', 'relaxed']
const SCOPES = ['system', 'device', 'block', 'thread']

/**
 * An orders item: its program with each atomic operation's order (and scope, on the device) left
 * as ORDER_n and SCOPE_n, and a choice for each.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {Ctx} ctx
 */
function ordersFields(a, ctx) {
  const typed = slotsTyped(a, ctx.form.code)
  const put = (
    /** @type {number} */ n,
    /** @type {'order' | 'scope'} */ what,
    /** @type {string} */ value
  ) => {
    const next = Object.fromEntries(
      typed.map(x => [String(x.n), { order: x.order, scope: x.scope }])
    )
    next[String(n)] = { order: '', scope: '', ...next[String(n)], [what]: value }
    ctx.set({ code: JSON.stringify(next) })
  }
  /** @param {number} n @param {'order' | 'scope'} what @param {readonly string[]} options @param {string} value */
  const pick = (n, what, options, value) => {
    const id = `cpp-slot-${n}-${what}`
    return h(
      'div',
      { key: id },
      // Kept: program text, the slot's name in the program
      h('label', { class: 'label', for: id }, `${what === 'order' ? 'ORDER' : 'SCOPE'}_${n}`),
      h(
        'select',
        {
          id,
          class: 'field',
          '.value': value,
          onchange: (/** @type {Event} */ e) =>
            e.target instanceof HTMLSelectElement && put(n, what, e.target.value)
        },
        h(
          'option',
          { value: '' },
          what === 'order' ? t('Choose the order') : t('Choose the scope')
        ),
        options.map(o => h('option', { value: o, key: o }, o))
      )
    )
  }
  return h(
    'div',
    { key: 'orders' },
    h(
      'p',
      null,
      a.device
        ? t(
            'Type the weakest memory order and the narrowest thread scope each atomic operation needs.'
          )
        : t('Type the weakest memory order each atomic operation needs.')
    ),
    codeBlock({ lines: a.template ?? [], numbered: true, name: t('The program') }),
    typed.map(x => [
      pick(x.n, 'order', ORDERS, x.order),
      a.device && pick(x.n, 'scope', SCOPES, x.scope)
    ])
  )
}

/**
 * The spoken name of the box of what a version gave: the record's key, as it always read.
 * @param {'right' | 'wrong'} side
 */
const gaveName = side =>
  side === 'right'
    ? t('right_gave', undefined, 'the spoken name of the box of what the right version gave')
    : t('wrong_gave', undefined, 'the spoken name of the box of what the wrong version gave')

/**
 * A witness right: what each version gave, the witness, both versions, the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 */
function witnessJudgedView(item, a, k, when) {
  const r = item.verdict ?? {}
  if (a.witness.kind === 'scan') return scanWitnessJudged(item, k, r, when)
  return [
    label(t('Your witness')),
    printed(item.code, t('Your witness')),
    outcome({ right: true, when }),
    gave(r),
    scanLine(r),
    h(
      'div',
      { class: 'cpp-pair', key: 'versions' },
      h(
        'div',
        null,
        label(t('The right version')),
        codeBlock({ lines: a.reference, numbered: true, name: t('The right version') })
      ),
      h(
        'div',
        null,
        label(t('The wrong version')),
        codeBlock({ lines: a.wrong, numbered: true, name: t('The wrong version') })
      )
    ),
    clause(k.clause),
    next(() => send({ t: 'next' }))
  ]
}

/** What each version gave on the witness. @param {Readonly<Record<string, unknown>>} r */
function gave(r) {
  const show = (/** @type {string} */ key, /** @type {string} */ name) =>
    printed(typeof r[key] === 'string' ? r[key] : '', name)
  return h(
    'div',
    { class: 'cpp-pair', key: 'gave' },
    h('div', null, label(t('The right version gave')), show('right_gave', gaveName('right'))),
    h('div', null, label(t('The wrong version gave')), show('wrong_gave', gaveName('wrong')))
  )
}

/**
 * A witness missed: what it asks, the witness written, and what each version gave on it; then each
 * version, or for a scan the rule's own examples; then the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 * @returns {readonly import('./miss.dom.js').Note[]}
 */
function witnessMissed(item, a, k, when) {
  const r = item.verdict ?? {}
  const scan = a.witness.kind === 'scan'
  const own = trackKindNow(k.id)
  const ex = own && own !== 'failed' ? own.scan : undefined
  const error = typeof r.error === 'string' ? r.error : ''
  const at = errorLine(error)
  /** @type {readonly (readonly [string, readonly string[]])[]} */
  const versions = scan
    ? [[t("The rule's bad example"), ex?.bad ?? []], [t("The rule's good example"), ex?.good ?? []]]
    : [[t('The right version'), a.reference], [t('The wrong version'), a.wrong]]
  return laidOut(
    [
      {
        say: [
          h('p', { key: 'ask', class: 'cpp-ask' }, witnessHow(a)),
          outcome({ right: false, reason: r.stopped === true && t('Stopped.'), when }),
          scan ? error && errorText(error) : r.stopped !== true && gave(r),
          scanLine(r)
        ],
        shown: { ...plain(item.code.trimEnd().split('\n'), t('Your witness')), ...(at === null ? {} : { lit: [at] }) }
      },
      ...versions.map(([name, lines]) => noteOf(name, null, plain(lines, name))),
      { say: clause(k.clause) }
    ],
    h('p', { key: 'yours', class: 'cpp-named' }, named(t('Your witness')))
  )
}

/**
 * A stage 7 witness judged: whether it builds and its scan is silent, your program, and the
 * rule's own bad and good examples.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {Readonly<Record<string, unknown>>} r
 * @param {string} when it comes back
 */
function scanWitnessJudged(item, k, r, when) {
  const own = trackKindNow(k.id)
  const ex = own && own !== 'failed' ? own.scan : undefined
  return [
    outcome({ right: true, when }),
    scanLine(r),
    label(t('Your witness')),
    codeBlock({ lines: item.code.split('\n'), numbered: true, name: t('Your witness') }),
    h(
      'div',
      { class: 'cpp-pair', key: 'examples' },
      h(
        'div',
        null,
        label(t("The rule's bad example")),
        codeBlock({ lines: ex?.bad ?? [], numbered: true, name: t("The rule's bad example") })
      ),
      h(
        'div',
        null,
        label(t("The rule's good example")),
        codeBlock({ lines: ex?.good ?? [], numbered: true, name: t("The rule's good example") })
      )
    ),
    clause(k.clause),
    next(() => send({ t: 'next' }))
  ]
}

/**
 * The checks an item alone passed of how many, in its own words.
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {Readonly<Record<string, unknown>> | null} r
 */
function passedOf(a, r) {
  const count = counted(r)
  if (a.form === 'flag') return t('{passed} of {total} levels passed.', count)
  if (a.form === 'probes') return t('{passed} of {total} probes passed.', count)
  return a.result === 'output' ? t('{passed} of {total} tests passed.', count) : t('{passed} of {total} counts passed.', count)
}

/**
 * An item alone right: the verdict, the reference and the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 */
const aloneJudged = (item, a, k, when) =>
  item.unit === 'witness'
    ? witnessJudgedView(item, a, k, when)
    : [
        verdict(true, [passedOf(a, item.verdict), ' ', when]),
        scanLine(item.verdict ?? {}),
        label(t('The reference')),
        codeBlock({ lines: a.reference, numbered: true, name: t('The reference') }),
        clause(k.clause),
        next(() => send({ t: 'next' }))
      ]

/**
 * An item alone missed: what it asks and its first failed check beside the program written, the
 * line at fault lit where the error text names one; then the reference; then the clause.
 * @param {import('../core/decode.logic.js').TrackJudged} item
 * @param {import('../core/track-decode.logic.js').AloneItem} a
 * @param {import('../core/track-decode.logic.js').TrackKind} k
 * @param {string} when it comes back
 * @returns {readonly import('./miss.dom.js').Note[]}
 */
function aloneMissed(item, a, k, when) {
  const r = item.verdict ?? {}
  const first = firstOf(r)
  const error = (typeof r.error === 'string' && r.error) || first?.error || ''
  const at = errorLine(error)
  const yours = t('Your program')
  return laidOut(
    [
      {
        say: [
          asks(a),
          first?.input !== undefined && ask(t('What does it print for {input}?'), { input: first.input }),
          outcome({
            right: false,
            reason: r.stopped === true ? t('Stopped.') : passedOf(a, r),
            ...(first ? { wrote: codeOf(first.given ?? ''), answer: codeOf(first.expected ?? '') } : {}),
            when
          }),
          first?.level && h('p', { key: 'level' }, t('Level {level}.', { level: first.level })),
          first?.probe && h('p', { key: 'probe' }, t('Probe {probe}.', { probe: first.probe })),
          first?.report && h('p', { key: 'report' }, t('The sanitizer reports {report}.', { report: first.report })),
          scanLine(r),
          error && errorText(error, t('Error text'))
        ],
        shown: { ...plain(item.code.trimEnd().split('\n'), yours), ...(at === null ? {} : { lit: [at] }) }
      },
      { say: answers(), shown: plain(a.reference, t('The reference')) },
      { say: clause(k.clause), shown: plain(a.reference, t('The reference')) }
    ],
    h('p', { key: 'yours', class: 'cpp-named' }, named(yours))
  )
}

/**
 * A scan's hit on the answer: the rule's number and the line.
 * @param {Readonly<Record<string, unknown>>} r
 */
const scanLine = r =>
  typeof r.scan === 'string' &&
  h('p', { key: 'scan' }, t('The scan of rule {rule}.', { rule: r.scan }))

/** What the screen says while the runner does not answer. */
export const trackRunnerDown = () => why(RUNNER_DOWN, 'cpp-runner-why')

/**
 * The unit of an action, or '' for one that is not a track item.
 * @param {import('../core/next.logic.js').Action} a
 * @returns {import('../core/track-decode.logic.js').Unit | ''}
 */
export const unitOf = a => (a.step === 'track' ? partsOf(a.id).unit : '')

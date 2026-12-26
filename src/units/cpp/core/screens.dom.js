// Hides: the pieces every C++ screen shares and the one way a screen reads the C++ record (it
// writes it only by sending an event, session.dom.js): the course, a kind's content loaded when a
// screen first needs it, a program as text under its labels, a statement and its examples, a
// printed text, the state table, the filled trace of the Start screen, the practice submission,
// the contest by its series and start, and the lines that say why an answer was refused or what
// is being waited on. Code is set in the code face, in one text colour, and never wrapped: a box
// wider than its column scrolls sideways and is named so (`markScroll`).
import { CPP_PART, UNIT } from './entry.logic.js'
import { KINDS, SECTIONS } from './course.gen.js'
import { READING, READING_GAPS, STAGES, TRACK } from './track.gen.js'
import { partsOf, stageOf } from './track-decode.logic.js'
import { linesOf, piecesOf } from './terms.logic.js'
import { courseFrom, kindContentOf } from './decode.logic.js'
import { recordOf } from './record.logic.js'
import { createStore, persistedStore } from '../../../record/store.js'
import { actionsAs, choice } from '../../../parts/study.dom.js'
import { fill, h } from '../../../parts/view.dom.js'
import { languageNow, t, contentIn } from '../../../kernel/text.logic.js'

/** The unit page's address. */
export const HOME = `/${UNIT.slug}`

/** The course the record is read against. */
const COURSE = courseFrom(SECTIONS, KINDS, TRACK, STAGES, READING, READING_GAPS)

/** The C++ record's store: one copy in memory for every screen. */
export const cppStore = () => persistedStore(CPP_PART.key)

/** The record as the unit's functions read it, with the course it runs on. */
export const cppView = () => ({ course: COURSE, record: recordOf(cppStore().get(), COURSE) })

/** @typedef {import('./decode.logic.js').KindContent | 'failed'} Loaded A kind's content, or 'failed' when its file did not arrive */

/** Each kind's content once its file has arrived. @type {Map<number, Loaded>} */
const loaded = new Map()
/** @type {Map<number, Promise<Loaded>>} */
const loading = new Map()

/** Changes each time a kind's file arrives, so a screen waiting on one draws again. */
export const kindsLoaded = createStore(0)

/**
 * A kind's content, from its own file (content/k<NN>.gen.js), loaded once.
 * @param {import('./decode.logic.js').KindId} id
 * @returns {Promise<Loaded>}
 */
export function loadKind(id) {
  const held = loading.get(id)
  if (held) return held
  /** @type {Promise<Loaded>} */
  const made = import(`../content/${contentIn('cpp')}k${String(id).padStart(2, '0')}.gen.js`)
    .then(kindContentOf, () => /** @type {const} */ ('failed'))
    .then(k => {
      loaded.set(id, k)
      kindsLoaded.set(n => n + 1)
      return k
    })
  loading.set(id, made)
  return made
}

/**
 * A kind's content if its file has arrived, else null, its load begun.
 * @param {import('./decode.logic.js').KindId} id
 */
export function kindNow(id) {
  const k = loaded.get(id)
  if (!k) void loadKind(id)
  return k ?? null
}

/** @typedef {Readonly<Record<string, import('./track-decode.logic.js').TrackContent>> | 'failed'} StageLoaded A stage's kinds, or 'failed' */
/** @type {Map<number, StageLoaded>} */
const stages = new Map()
/** @type {Set<number>} */
const stageLoading = new Set()

/**
 * A track kind's content if its stage's file (content/t<stage>.gen.js) has arrived, else null,
 * its load begun; 'failed' when it did not arrive.
 * @param {string} kind
 * @returns {import('./track-decode.logic.js').TrackContent | 'failed' | null}
 */
export function trackKindNow(kind) {
  const stage = Number(kind.split('.')[0])
  const held = stages.get(stage)
  if (held === 'failed') return 'failed'
  if (held) return held[kind] ?? 'failed'
  if (!stageLoading.has(stage)) {
    stageLoading.add(stage)
    void import(`../content/${contentIn('cpp')}t${stage}.gen.js`)
      .then(stageOf, () => /** @type {const} */ ('failed'))
      .then(k => {
        stages.set(stage, k)
        kindsLoaded.set(n => n + 1)
      })
  }
  return null
}

/**
 * A track item's content once its stage has arrived: the verdict item, the count item, or the
 * item alone (a witness is written against its item alone's wrong version).
 * @param {Readonly<{ id: string }>} item
 */
export function trackItemNow(item) {
  const { kind, unit, n } = partsOf(item.id)
  const k = trackKindNow(kind)
  if (!k || k === 'failed') return null
  if (unit === 'verdict') return k.verdicts[n - 1] ?? null
  if (unit === 'count') return k.count
  return k.alones[n - 1] ?? null
}

/** What a screen says when a kind's file did not arrive. */
export const NOT_LOADED = t(
  'This part of the course did not load. Check your connection, then reload the page.'
)

/**
 * Name each box of code wider than its column as a region the keyboard can reach, which
 * "scrolls sideways"; a box that fits is plain text.
 * @param {Element} root
 */
export function markScroll(root) {
  for (const box of root.querySelectorAll('.cpp-scroll')) {
    if (!(box instanceof HTMLElement)) continue
    if (box.scrollWidth > box.clientWidth) {
      box.setAttribute('role', 'region')
      box.setAttribute(
        'aria-label',
        t('{name}, scrolls sideways', { name: box.dataset.name ?? '' })
      )
      box.tabIndex = 0
    } else {
      box.removeAttribute('role')
      box.removeAttribute('aria-label')
      box.removeAttribute('tabindex')
    }
  }
}

/**
 * A step's heading, the screen's name in the paper's fixed words; focus lands on it when the
 * step's control is gone.
 * @param {string} text
 */
export const heading = text => h('h3', { tabindex: '-1', key: `h ${text}` }, text)

/**
 * The name of the box under it.
 * @param {string} text
 */
export const label = text => h('p', { class: 'label cpp-name', key: `n ${text}` }, text)

/**
 * A link that opens the server's page in a new tab.
 * @param {string} href
 * @param {string} text
 */
export const away = (href, text) => h('a', { href, target: '_blank', rel: 'noreferrer' }, text)

/**
 * A label's text with each span between backticks in the code face, its terms in `group` (a
 * program's labels share the program's group).
 * @param {string} text
 * @param {{ first: boolean }} [group]
 */
export const codeSpans = (text, group = { first: true }) => {
  return text
    .split('`')
    .map((piece, i) =>
      i % 2
        ? h('code', { key: `s${i}` }, termed(piece.length ? piecesOf(piece) : [], group))
        : piece
    )
}

/** Each term's meaning once content/terms.gen.js has arrived; empty until then. @type {ReadonlyMap<string, string>} */
let meanings = new Map()
void import(`../content/${contentIn('cpp')}terms.gen.js`).then(
  m => {
    meanings = new Map(
      m.TERMS.map((/** @type {{ term: string, meaning: string }} */ x) => [x.term, x.meaning])
    )
    kindsLoaded.set(n => n + 1)
  },
  () => {}
)

/** A number for each term's box on the page. */
let boxes = 0

/**
 * A line's pieces, each term with a meaning as a button that opens its meaning in a box at the term
 *. Only the first term of a group is a Tab stop; the arrow keys
 * move between the rest (`moveTerm`).
 * @param {readonly (string | { term: string })[]} pieces
 * @param {{ first: boolean }} group
 */
export function termed(pieces, group) {
  return pieces.map((p, i) => {
    if (typeof p === 'string') return p
    const meaning = meanings.get(p.term)
    if (!meaning) return p.term
    const id = `cpp-term-${(boxes += 1)}`
    const stop = group.first
    group.first = false
    return [
      h(
        'button',
        {
          key: `t${i}`,
          type: 'button',
          class: 'cpp-term',
          popovertarget: id,
          tabindex: stop ? '0' : '-1'
        },
        p.term
      ),
      // The meaning is drawn from its attribute, so a closed box adds nothing to the code's text.
      h('span', {
        key: `b${i}`,
        id,
        popover: 'auto',
        class: 'cpp-term-box',
        'data-meaning': meaning
      })
    ]
  })
}

/**
 * Keeps a term's open box right under its term, or over it at the window's foot, inside the window, as it opens and as the page or
 * its box of code scrolls. Escape and a press elsewhere close it by the popover's own rules; Tab
 * closes it here.
 */
const openBoxes = () =>
  [...document.querySelectorAll('.cpp-term-box:popover-open')].filter(b => b instanceof HTMLElement)
/** @param {HTMLElement} box */
function place(box) {
  const term = box.previousElementSibling?.getBoundingClientRect()
  if (!term) return
  // the width the box may stand in: the window less the space kept for the scrollbar
  // (scrollbar-gutter), which no window measure leaves out, so the box measures it itself
  box.style.cssText = 'left: 0; width: 100%; max-width: none'
  const width = box.offsetWidth
  box.style.cssText = ''
  box.style.left = `${Math.max(8, Math.min(term.left, width - box.offsetWidth - 8))}px`
  const { offsetHeight: high } = box
  box.style.top = `${term.bottom + 4 + high > innerHeight - 8 ? term.top - 4 - high : term.bottom + 4}px`
}
// The box is placed as it opens, before the page is next drawn: beforetoggle comes while it is still
// hidden, so the place is set in the next frame's callback, which runs once it shows and before
// that frame is drawn, so its width can be measured.
document.addEventListener(
  'beforetoggle',
  e => {
    const box = e.target
    if (
      box instanceof HTMLElement &&
      box.matches('.cpp-term-box') &&
      e instanceof ToggleEvent &&
      e.newState === 'open'
    )
      requestAnimationFrame(() => place(box))
  },
  true
)
document.addEventListener('scroll', () => openBoxes().forEach(place), true)
document.addEventListener(
  'keydown',
  e => e.key === 'Tab' && openBoxes().forEach(b => b.hidePopover()),
  true
)

/** The step each arrow key takes through a group's term buttons. @type {Readonly<Record<string, number>>} */
const ARROWS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/** The terms in view: a program shown in parts hides the rest. @param {Element | null} group */
const termsShown = group => [...(group?.querySelectorAll('.cpp-term') ?? [])].filter(el => el.checkVisibility())

/** Gives each program of a box whose Tab stop stands in another part one that is in view. @param {Element} box */
export function stopInView(box) {
  for (const code of box.querySelectorAll('.cpp-code')) {
    const terms = termsShown(code)
    if (terms.some(el => el.matches('[tabindex="0"]'))) continue
    code.querySelector('.cpp-term[tabindex="0"]')?.setAttribute('tabindex', '-1')
    terms[0]?.setAttribute('tabindex', '0')
  }
}

/**
 * Moves the focus between the term buttons of one box of code with the arrow keys, Home and End,
 * the button left becoming the group's Tab stop.
 */
document.addEventListener('keydown', e => {
  const at = e.target
  if (!(at instanceof HTMLElement) || !at.matches('.cpp-term')) return
  const to = ARROWS[e.key]
  if (to === undefined && e.key !== 'Home' && e.key !== 'End') return
  const group = at.closest('.cpp-code') ?? at.closest('p, li, td') ?? at.parentElement
  const all = termsShown(group)
  const i = all.indexOf(at)
  const next =
    all[
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? all.length - 1
          : Math.max(0, Math.min(all.length - 1, i + (to ?? 0)))
    ]
  if (!(next instanceof HTMLElement)) return
  e.preventDefault()
  at.tabIndex = -1
  next.tabIndex = 0
  next.focus()
})

/** How far a line of code stands in, for what wraps to hang under it (unit.css). @param {string} text */
export const standsIn = text => `--in: ${text.length - text.trimStart().length}`

/**
 * A line's pieces with its spaces at the start apart, so a phone shows them narrower. The text stays
 * the source's own: what is copied or read aloud has every space.
 * @param {import('../../../parts/view.dom.js').Child[]} pieces
 * @returns {import('../../../parts/view.dom.js').Child[]}
 */
export function indented([first, ...rest]) {
  if (typeof first !== 'string' || !first.startsWith(' ')) return [first, ...rest]
  const text = first.trimStart()
  return [h('span', { key: 'in', class: 'cpp-in' }, first.slice(0, first.length - text.length)), text, ...rest]
}

/**
 * A program as text: each line in the code face, its number in the margin where a step cites its
 * lines, and each label above the line it stands over, a label inside a group one level in.
 * Given `onLine`, each line is pressed: its number is a button named by the line, and a press on
 * the line outside a term presses it too. The line `marked` carries a mark at its edge.
 * @param {{ lines: readonly string[], name: string, numbered?: boolean, labels?: readonly import('./decode.logic.js').Label[], onLine?: (at: number) => void, marked?: number }} p
 */
export const codeBlock = ({ lines, name, numbered = false, labels = [], onLine, marked }) => {
  const pieces = linesOf(lines)
  const group = { first: true }
  return h(
    'div',
    { class: 'cpp-code cpp-scroll', 'data-name': name, key: `code ${name}` },
    lines.map((line, at) => [
      labels
        .filter(l => l.at === at)
        .map((l, i) =>
          h(
            'p',
            { key: `l${at} ${i}`, class: l.level === 2 ? 'cpp-label cpp-label-in' : 'cpp-label' },
            codeSpans(l.text, group)
          )
        ),
      onLine
        ? h(
            'code',
            {
              key: `c${at}`,
              class: 'cpp-line cpp-press',
              style: standsIn(line),
              onclick: (/** @type {MouseEvent} */ e) => {
                if (!(e.target instanceof Element && e.target.closest('.cpp-term, .cpp-term-box')))
                  onLine(at)
              }
            },
            h(
              'button',
              {
                type: 'button',
                class: 'cpp-num',
                'aria-label': t('Line {n}', { n: at + 1 }),
                onclick: (/** @type {MouseEvent} */ e) => {
                  e.stopPropagation()
                  onLine(at)
                }
              },
              at + 1
            ),
            indented(termed(pieces[at] ?? [], group))
          )
        : h(
            'code',
            { key: `c${at}`, class: at === marked ? 'cpp-line cpp-marked' : 'cpp-line', style: standsIn(line) },
            numbered && h('span', { class: 'cpp-num' }, at + 1),
            indented(termed(pieces[at] ?? [], group))
          )
    ])
  )
}

/**
 * A text a program reads or prints, as it stands, in the code face; its last line end dropped.
 * @param {string} text
 * @param {string} name
 */
export const printed = (text, name) =>
  text
    ? h(
        'pre',
        { class: 'cpp-out cpp-scroll', 'data-name': name, key: `out ${name}` },
        text.replace(/\n$/, '')
      )
    : h('p', { class: 'lrn-ss-note', key: `out ${name}` }, t('Nothing printed.'))

/**
 * The compiler's or the program's error text, copied exactly, in the code face.
 * @param {string} text
 * @param {string} [name]
 */
export const errorText = (text, name = t('Error text')) =>
  h('pre', { class: 'cpp-out cpp-scroll', 'data-name': name, key: `error ${name}` }, text)

/**
 * A problem's statement, one paragraph a line.
 * @param {import('./decode.logic.js').Problem} problem
 */
export const statement = problem =>
  h(
    'div',
    { key: 'statement' },
    problem.statement.map(line => h('p', { key: line }, codeSpans(line))),
    problem.found && h('p', { class: 'lrn-ss-note', key: 'found' }, foundLine(problem.found))
  )

/**
 * Where a problem was found, and that its statement is rewritten; the contest's name is kept.
 * @param {NonNullable<import('./decode.logic.js').Problem['found']>} found
 */
function foundLine({ contest, year, problem, licence }) {
  const gaps = { year: String(year), problem: problem.toUpperCase(), licence }
  if (contest === 'nwerc' || contest === 'bapc')
    return t(
      'From {contest} {year}, problem {problem}, under {licence}; the statement is rewritten.',
      {
        ...gaps,
        contest: contest.toUpperCase()
      }
    )
  return t(
    'From the BAPC preliminaries {year}, problem {problem}, under {licence}; the statement is rewritten.',
    gaps
  )
}

/**
 * A problem's examples: a function problem's as calls with the value each must give, after the
 * example's own lines; else each an input and the output it must give.
 * @param {import('./decode.logic.js').Problem} problem
 */
export const examplesOf = problem =>
  problem.fn
    ? [
        h(
          'p',
          { key: 'whole' },
          t('Type the whole file {header}, as the tests include it.', { header: problem.fn.header })
        ),
        problem.fn.setup.length > 0 && [
          label(t('Example')),
          codeBlock({ lines: problem.fn.setup, name: t('Example') })
        ],
        problem.fn.calls.map((c, i) =>
          h(
            'div',
            { class: 'cpp-pair', key: `call ${i}` },
            h('div', null, label(t('Call')), printed(c.call, t('Call'))),
            h('div', null, label(t('Expected')), printed(c.expected, t('Expected')))
          )
        )
      ]
    : examples(problem.examples)

/**
 * A problem's examples, each an input and the output it must give.
 * @param {readonly import('./decode.logic.js').Test[]} examples
 */
export const examples = examples =>
  examples.map((test, i) => {
    const input = t('Example {n}: input', { n: i + 1 })
    const output = t('Example {n}: output', { n: i + 1 })
    return h(
      'div',
      { class: 'cpp-example', key: `example ${i}` },
      label(input),
      printed(test.input, input),
      label(output),
      printed(test.output, output)
    )
  })

/**
 * The state table: one column per name, one row per line run, the line's number first. Given
 * `edit`, each cell is a field the learner types in; else each holds its value as text.
 * @param {{ columns: readonly string[], rows: readonly (readonly string[])[], name: string, edit?: (row: number, cell: number, value: string) => void }} p
 */
export const stateTable = ({ columns, rows, name, edit }) =>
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
          columns.map(c => h('th', { scope: 'col', key: c }, h('code', null, c)))
        )
      ),
      h(
        'tbody',
        null,
        rows.map((row, r) =>
          h(
            'tr',
            { key: r },
            row.map((cell, c) =>
              h(
                'td',
                { key: c },
                edit ? cellField(r, c, cell, columns, edit) : h('code', null, cell)
              )
            )
          )
        )
      )
    )
  )

/**
 * One cell of the state table as a field, named by its row and its column.
 * @param {number} r
 * @param {number} c
 * @param {string} value
 * @param {readonly string[]} columns
 * @param {(row: number, cell: number, value: string) => void} edit
 */
const cellField = (r, c, value, columns, edit) =>
  h('input', {
    class: c === 0 ? 'field cpp-cell cpp-cell-line' : 'field cpp-cell',
    'aria-label':
      c === 0
        ? t('Row {n}, line', { n: r + 1 })
        : t('Row {n}, {name}', { n: r + 1, name: columns[c - 1] ?? '' }),
    '.value': value,
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: 'false',
    oninput: (/** @type {Event} */ e) => {
      if (e.target instanceof HTMLInputElement) edit(r, c, e.target.value)
    }
  })

/**
 * A traced program with its line numbers, as wide as its own longest line, and its state table
 * beside it where both fit the frame, else under it: so the whole program and the whole table
 * show together.
 * @param {readonly string[]} lines
 * @param {import('../../../parts/view.dom.js').Child} table or the field for what it prints
 */
export const programBeside = (lines, table) =>
  h(
    'div',
    { class: 'cpp-side', key: 'side' },
    h(
      'div',
      { style: `--cpp-columns: ${Math.max(0, ...lines.map(l => l.length))}` },
      codeBlock({ lines, numbered: true, name: t('The program') })
    ),
    h('div', null, table)
  )

/**
 * The heading of a trace with the input the program runs on, on one line.
 * @param {string} title
 * @param {string} name the input's
 * @param {string} input
 */
export const givenInput = (title, name, input) =>
  h('div', { class: 'cpp-given', key: `given ${name}` }, heading(title), h('div', { class: 'cpp-input' }, label(name), printed(input, name)))

/** What a cell of the state table holds, said once above every state table. */
const CELL_RULE = t(
  'Each cell holds what `std::println("{}", name)` prints for that name after its line runs; leave it empty while the name does not exist.'
)

/** The one fixed line above a state table, its code in the code face. */
export const cellRule = () => h('p', { key: 'cell-rule' }, codeSpans(CELL_RULE))

/**
 * The filled trace of the Start screen (Programming, Running it: Start from zero): the first
 * kind's own traced program, its input, and its state table, whose rows appear one at a time, each
 * as its line runs, by "Next" (SS: "row by row, read once"); once every row shows, the same
 * "Next" moves on. `shown` is how many rows show; `how` says first how the table is read.
 * @param {import('./decode.logic.js').StartTrace} trace
 * @param {number} shown
 * @param {{ how: boolean, onHow: () => void, onRow: () => void, onNext: () => void }} p
 */
export const filledTrace = (trace, shown, { how, onHow, onRow, onNext }) =>
  how
    ? [
        heading(t('A program traced line by line')),
        h('p', { key: 'how' }, t('Read the program and its input. Then read its state table, one row at a time.')),
        h('p', { key: 'rows' }, t('Each row is one line as it runs: its number, then the value of each name after it.')),
        cellRule(),
        actionsAs('start', choice({ key: 'go', primary: true, label: t('Next'), onPress: onHow }))
      ]
    : [
        givenInput(t('A program traced line by line'), t('Input'), trace.input),
        programBeside(
          trace.lines,
          stateTable({
            columns: trace.columns,
            rows: trace.rows.slice(0, shown).map(r => [String(r.line), ...r.values]),
            name: t('The state table')
          })
        ),
        // one control in one place: "Next" shows the next row until every row shows, then moves on
        actionsAs('start', choice({ key: 'go', primary: true, label: t('Next'), onPress: shown < trace.rows.length ? onRow : onNext }))
      ]

/**
 * A row of the filled trace as a screen reader says it when it appears: "Line 6: price 0,
 * count empty, total empty."
 * @param {import('./decode.logic.js').StartTrace} trace
 * @param {number} at
 */
export function rowSaid(trace, at) {
  const row = trace.rows[at]
  if (!row) return ''
  const cells = trace.columns.map((c, i) =>
    row.values[i]
      ? t('{name} {value}', { name: c, value: row.values[i] })
      : t('{name} empty', { name: c })
  )
  // the cells are a list of a name and its value each, parted by commas as in the state table
  return t('Line {n}: {cells}.', { n: row.line, cells: cells.join(', ') })
}

/**
 * The practice submission: one answer to the server's practice contest, then "Accepted".
 * @param {() => void} onAccepted
 */
export const practice = onAccepted => [
  heading(t('Practice contest')),
  h(
    'p',
    { key: 'what' },
    fill(
      t(
        "Submit one answer to {contest}, which AtCoder never rates. Write it in the contest page's own editor."
      ),
      {
        contest: away('https://atcoder.jp/contests/practice', t("AtCoder's practice contest"))
      }
    )
  ),
  h('p', { key: 'when' }, t('Press Accepted once the page shows your submission accepted.')),
  actionsAs('practice', choice({ primary: true, label: t('Accepted'), onPress: onAccepted }))
]

/** The contest series by their prefixes, as the server names them. @type {Readonly<Record<string, string>>} */
const SERIES = {
  // Kept: a name
  abc: 'AtCoder Beginner Contest',
  // Kept: a name
  arc: 'AtCoder Regular Contest',
  // Kept: a name
  agc: 'AtCoder Grand Contest',
  // Kept: a name
  ahc: 'AtCoder Heuristic Contest'
}

/**
 * A series by its prefix: its name where the server's list names it, else the prefix.
 * @param {string} series
 */
export const seriesName = series => SERIES[series] ?? t('the AtCoder series {series}', { series })

/**
 * A start as typed in the stored zone ("2026-11-07T13:00"), as the learner reads it:
 * "Saturday 7 November, 13:00".
 * @param {string} next
 */
export const startText = next =>
  `${new Date(`${next.slice(0, 10)}T12:00:00`).toLocaleDateString(
    languageNow() === 'en' ? 'en-GB' : languageNow(),
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }
  )}, ${next.slice(11, 16)}`

/**
 * What is being waited on, in words, for as long as the wait lasts.
 * @param {import('../../../parts/view.dom.js').Child} children
 */
export const busy = children =>
  children ? h('p', { class: 'lrn-ss-note', role: 'status', key: 'busy' }, children) : null

/**
 * Why an answer was refused, said at once; nothing when there is no reason.
 * @param {string} text
 * @param {string} id
 */
export const why = (text, id) =>
  text ? h('p', { class: 'why', id, role: 'alert', key: id }, text) : null

/**
 * A field with its label above it.
 * @param {{ id: string, label: string, value: string, onChange: (v: string) => void, why?: string, whyId?: string, type?: string, short?: boolean }} p
 */
export const field = p =>
  h(
    'div',
    { key: p.id },
    h('label', { class: 'label', for: p.id }, p.label),
    h('input', {
      id: p.id,
      class: p.short ? 'field field-short' : 'field',
      type: p.type ?? 'text',
      '.value': p.value,
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLInputElement) p.onChange(e.target.value)
      },
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      'aria-describedby': p.why ? p.whyId : undefined
    })
  )

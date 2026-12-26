// Hides: the work list, one item at a time, in the order of the four steps: what each item shows,
// which event each answer sends (session.dom.js), and what waits beside it (the engine down, a
// challenge posted, the engine's pass). The page's sheet reads each item
// among the step's siblings (.lrn-ss > :first-child, .lrn p:last-child),
// so each item is drawn by a method here. Its refusal and its wait live in this element, cleared
// when the item changes; its typed text is kept in the record too, until it is answered.
import { assert, unreachable } from '../../../kernel/invariant.logic.js'
import { askEngine } from '../core/engine.dom.js'
import { isRulesItem, readCount, readGameNumber, readMove } from '../core/decode.logic.js'
import {
  areaParts,
  boardBefore,
  colours,
  diagramOf,
  gameOf,
  ratedCount
} from '../core/game.logic.js'
import {
  RESULT_WORDS,
  typedWord,
  formLack,
  NO_GAMES,
  gameToday,
  itemPlace,
  noGames,
  isRight,
  nextAction,
  noKindBegun,
  pointLack,
  restOf,
  sameAnswer,
  setUpLack,
  titled
} from '../core/next.logic.js'
import { UNIT } from '../core/entry.logic.js'
import { endLevelLines, readingLines, readingSummary } from '../core/readings.logic.js'
import { kindLine } from '../core/record.logic.js'
import { lossOf, points, queryFor, typedLoss } from '../core/review.logic.js'
import { BLACK, WHITE, parseCoord, place as placeStone } from '../core/rules.logic.js'
import { readEnded, readGame, readPlayer, serverSays } from '../core/server.dom.js'
import { dayName, studyDay } from '../../../kernel/days.logic.js'
import { clock, today } from '../../../parts/clock.dom.js'
import { linkTo } from '../../../parts/links.dom.js'
import { standAt } from '../../../parts/letter.dom.js'
import { outcome } from '../../../parts/outcome.dom.js'
import { say } from '../../../parts/say.dom.js'
import { actions, actionsAs, choice, step } from '../../../parts/study.dom.js'
import { Screen, fill, h } from '../../../parts/view.dom.js'
import { t } from '../../../kernel/text.logic.js'
import { Background, ServerRead, afterRedraw } from '../core/background.dom.js'
import { board } from '../core/board.dom.js'
import {
  RESULTS,
  HOME,
  POINT_WHY,
  QUESTION,
  READING_SERVER,
  SIDE,
  answerOf,
  answering,
  asked,
  check,
  bankOf,
  field,
  goStore,
  goView,
  judged,
  moveLine,
  named,
  next,
  firstMoves,
  ogs,
  passLine,
  solution,
  tryFirst,
  task,
  toggled,
  why
} from '../core/screens.dom.js'
import { send } from '../core/session.dom.js'
import { postedText, practiceText, rankText, ratedList, ratedText } from './game.dom.js'

/** Why Game ended waits while the server is read. */
const WAIT_SERVER = t('Wait for Eruko to read the server.')

/** A rules item's word answer as the screen shows it; the record and the check keep the English word. @type {Readonly<Record<string, string>>} */
const ANSWER_SHOWN = { yes: t('yes'), no: t('no'), none: t('none') }

/** @typedef {{ why: string, busy: boolean }} Wait a refusal said and a read under way: "Game ended" */
/**
 * What the item open holds while it is answered: the fields typed, the refusal, the engine's
 * read of a typed review move ('' not asked, 'reading', 'failed'), "Game ended"'s own state, and
 * the part of a missed problem shown (0 the answer, 1 its solution). `key` names the item: a new item starts it afresh.
 * @typedef {{ key: string, move: string, result: string, typed: string, number: string, why: string, part: number, loss: '' | 'reading' | 'failed', ended: Wait }} Form
 */

/**
 * A new item's state, with what the record kept typed for it.
 * @param {string} key
 * @param {import('../core/decode.logic.js').Draft} [draft]
 * @returns {Form}
 */
const blank = (key, draft) => ({
  key,
  move: '',
  result: '',
  typed: '',
  number: '',
  ...(draft?.key === key ? draft : {}),
  why: '',
  part: 0,
  loss: '',
  ended: { why: '', busy: false }
})

/**
 * The name of the item open: a new item starts its form afresh.
 * @param {import('../core/decode.logic.js').Item} item
 */
const keyOf = item =>
  `${item.step}${'id' in item ? item.id : 'game' in item ? item.game : ''}${'index' in item ? item.index : ''}`

/**
 * "Right." or "Wrong." said and kept, for the item open; after Wrong, `answer` is said.
 * @param {import('../core/decode.logic.js').Asked} item
 * @param {string} day
 * @param {string} answer the right answer, in a sentence
 */
const judger = (item, day, answer) => (/** @type {boolean} */ right, /** @type {string} */ given) =>
  send({ t: 'answer', item, right, given, day, answer })

/** The work list. `problems` is the bank and `items` the rules items, each by id. */

/**
 * Where a kind is taught: a link to its own page, its worked example and its problems.
 * @param {import('../core/own.logic.js').Course} course
 * @param {import('../core/decode.logic.js').KindId} kind
 */
const taught = (course, kind) =>
  h(
    'p',
    { key: 'taught' },
    t('Where it is taught:'),
    ' ',
    h('a', { href: linkTo(`${HOME}/work?kind=${kind}`) }, titled(course.kinds.find(k => k.id === kind)?.name ?? t('Kind')))
  )

/**
 * Why a typed move cannot be played on a board, or '' when it can.
 * @param {import('../core/rules.logic.js').Board} before
 * @param {import('../core/decode.logic.js').Colour | undefined} mover
 * @param {string} m
 */
function moveLack(before, mover, m) {
  const p = parseCoord(m)
  if (!p) return POINT_WHY
  const [x, y] = p
  if (x >= before.w || y >= before.h) return t('That point is not on this board.')
  const at = y * before.w + x
  if (before.cells[at]) return t('A stone stands on that point.')
  if (!placeStone(before, mover === 'black' ? BLACK : WHITE, at))
    return t('That move is not legal, because the stone would have no liberty.')
  return ''
}

export class GoWorkList extends Screen {
  /** @type {Readonly<Record<string, import('../core/decode.logic.js').Problem>>} */
  problems = {}
  /** @type {Readonly<Record<string, import('../core/decode.logic.js').RulesItem>>} */
  items = {}
  /** The part or the kind opened from its row. @type {import('../core/decode.logic.js').WorkAddress | undefined} */
  from = undefined
  /** The item open's own state. */
  #f = blank('')
  /** The item in hand and where it stands, said in the bar: read as it is asked, and kept over its answer. */
  #place = { key: '', words: '' }
  /** Whether the item open follows another and is still to be said. */
  #told = false
  /** The kind whose worked example was asked for over "I already know this", until the page is left. @type {import('../core/decode.logic.js').KindId | null} */
  #exampleShown = null
  /** A posted challenge's "Game ended", while it shows. @type {Wait | null} */
  #posted = null
  #bg = new Background(
    () => this.update(),
    () => this.problems
  )
  #server = new ServerRead(() => this.update())
  #sync = afterRedraw(this, () => {
    this.#tell()
    this.#server.sync(today())
    this.#bg.sync()
  })

  setup() {
    this.watch(goStore())
    this.watch(clock)
    this.onLeave(() => {
      this.#bg.stop()
      this.#server.stop()
    })
  }

  connectedCallback() {
    super.connectedCallback()
    this.#sync()
  }

  update() {
    super.update()
    this.#sync()
  }

  /** A new item that follows another, once drawn, says its question, else its first line outside a board's caption. */
  #tell() {
    if (!this.#told) return
    this.#told = false
    const first =
      this.querySelector(`#${QUESTION}`) ?? this.querySelector('.lrn-ss p:not(figcaption p)')
    if (first instanceof HTMLElement && first.innerText) say(first.innerText)
  }

  /**
   * Change the item open's state, and redraw.
   * @param {object} state
   * @param {object} change
   */
  #set(state, change) {
    Object.assign(state, change)
    this.update()
  }

  /**
   * A field of the item open typed: kept in the record until the item is answered.
   * @param {Form} f
   * @param {Partial<Form>} change
   */
  #type(f, change) {
    Object.assign(f, change)
    const { key, move, result, typed, number } = f
    send({ t: 'draft', draft: { key, move, result, typed, number } })
  }

  view() {
    const { record, course } = goView()
    const day = today()
    const item = nextAction(course, record, day, this.from)
    const key = keyOf(item)
    // A new item starts with what the record kept typed for it, else nothing; one that follows
    // another says its first sentence once drawn.
    if (this.#f.key !== key) {
      this.#told = this.#f.key !== ''
      this.#f = blank(key, record.position.draft)
    }
    if (!('right' in item) || this.#place.key !== key) this.#place = { key, words: itemPlace(course, record, item, day) }
    standAt(this.#place.words || UNIT.title)
    const posting = Boolean(gameToday(course, record, day)?.waiting && item.step !== 'game')
    if (!posting) this.#posted = null
    else this.#posted ??= { why: '', busy: false }
    const posted = this.#posted
    return [
      passLine(record, this.#bg.stalled),
      step(this.#screen(item, record, course, day), { key: `item ${key}` }),
      posted && step(this.#postedScreen(posted, day), { key: 'posted' })
    ]
  }

  /**
   * What the item open shows.
   * @param {import('../core/decode.logic.js').Item} item
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/own.logic.js').Course} course
   * @param {string} day
   * @returns {import('../../../parts/view.dom.js').Child}
   */
  #screen(item, record, course, day) {
    switch (item.step) {
      case 'nothing':
        return nothingLeft(course, record, day)
      case 'review':
        return this.#review(record, item)
      case 'game':
        return this.#game(record, item, day)
      case 'count':
        return this.#count(record, item, day)
      case 'reading':
        // a reading after 15 rated games: one plain line, the end level's lines, its numbers behind Details
        return [
          h('p', { key: 'summary' }, readingSummary(record)),
          ...endLevelLines(record).map(line => h('p', { key: line }, line)),
          h(
            'details',
            { class: 'lrn-ss-list', key: 'details' },
            h('summary', null, t('Details')),
            readingLines(record).map(line => h('p', { key: line }, line))
          ),
          next(() => send({ t: 'next' }))
        ]
      case 'note':
        return [h('p', { key: 'note' }, item.text), next(() => send({ t: 'next' }))]
      case 'example':
        return this.#exampleShown === item.kind || !knownOpen(course, record, item.kind)
          ? example(this.#problem(record, item.id), item, day, course, record)
          : knownChoice(course, item.kind, day, () => {
              this.#exampleShown = item.kind
              this.update()
            })
      case 'recall':
      case 'mixed':
      case 'new':
      case 'rules':
      case 'test':
        return isRulesItem(item.id)
          ? this.#rules(this.#entry(item), record, item, day)
          : this.#problemScreen(this.#problem(record, item.id), record, item, day, course)
      default:
        return unreachable(item)
    }
  }

  /**
   * The case of a rules item asked: in step 1 the case its return draws, else its first; the
   * course holds every rules item the record names.
   * @param {import('../core/decode.logic.js').Asked} item
   */
  #entry(item) {
    const entry = this.items[item.id]
    const asked = entry?.cases[item.step === 'recall' ? (item.case ?? 0) : 0]
    assert(entry && asked, `The course holds every rules item the record names: ${item.id}`)
    return { ...asked, rule: entry.rule }
  }

  /**
   * A problem by its id, from the bank or the learner's own games.
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {string} id
   */
  #problem(record, id) {
    const problem = bankOf(this.problems, record)[id]
    assert(problem, `The bank holds every problem the record names: ${id}`)
    return problem
  }

  /**
   * A problem asked, then its verdict and solution, which after a miss is the next part. Nothing of
   * the solution shows until an answer is given.
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Asked | import('../core/decode.logic.js').Judged} item
   * @param {string} day
   * @param {import('../core/own.logic.js').Course} course
   */
  #problemScreen(problem, record, item, day, course) {
    // a section test's item says so, and a miss links the kind's own page, where it is taught
    const test = item.step === 'test' && h('p', { key: 'test', class: 'lrn-ss-note' }, t('Section test.'))
    if ('right' in item) {
      const f = this.#f
      const [question, position] = asked(problem)
      const solved = solution(problem, course, false)
      if (item.right) return [test, question, judged(item, answerOf(problem), day), solved, next(() => send({ t: 'next' }))]
      if (!f.part)
        return [
          test,
          question,
          // over the board, so a phone shows it whole; a monitor keeps the board at the right
          judged(item, answerOf(problem), day),
          position,
          next(() => {
            this.#set(f, { part: 1 })
            scrollTo(0, 0)
            const first = problem.solution.lines[0]?.moves[0]
            if (first) say(moveLine(first, 1))
          })
        ]
      return [
        question,
        solved,
        item.step === 'test' && taught(course, item.kind),
        actionsAs(
          'next',
          choice({ key: 'back', label: t('Back'), onPress: () => this.#set(f, { part: 0 }) }),
          choice({ key: 'go', primary: true, label: t('Next'), onPress: () => send({ t: 'next' }) })
        )
      ]
    }
    return [test, this.#answerForm(problem, record, item, day)]
  }

  /**
   * A problem's board and fields, before an answer.
   * @param {import('../core/decode.logic.js').Problem} problem
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Asked} item
   * @param {string} day
   */
  #answerForm(problem, record, item, day) {
    const f = this.#f
    const judge = judger(item, day, firstMoves(problem))
    /** @param {SubmitEvent} e */
    const submit = e => {
      e.preventDefault()
      const m = readMove(f.move)
      const r = typedWord(f.result).toLowerCase()
      if (!m) return this.#set(f, { why: POINT_WHY })
      const lack = pointLack(problem, m)
      if (lack) return this.#set(f, { why: lack })
      if (!RESULT_WORDS.some(w => w === r))
        return this.#set(f, { why: t('Type the result as one word: lives, dies, ko, or seki.') })
      judge(isRight(problem, m, r), `${m}, ${r}`)
    }
    /** @param {string} at */
    const pick = at => {
      if (problem.black.includes(at) || problem.white.includes(at)) return
      this.#type(f, { move: at, why: '' })
    }
    return [
      tryFirst(record),
      asked(problem, { onPoint: pick, chosen: named(f.move, problem).slice(0, 1) }),
      h(
        'form',
        { key: 'form', onsubmit: submit, novalidate: true },
        h(
          'div',
          { class: 'go-fields' },
          field({
            id: 'go-move',
            label: t('The first move: click its point, or type it, such as D4'),
            value: f.move,
            onChange: v => this.#type(f, { move: v }),
            why: f.why,
            capitals: true,
            asked: true
          }),
          field({
            id: 'go-result',
            label: t('The result: lives, dies, ko, or seki'),
            value: f.result,
            onChange: v => this.#type(f, { result: v }),
            why: f.why,
            asked: true
          })
        ),
        why(f.why),
        answering(() => judge(false, ''), Boolean(f.move.trim() && f.result.trim()))
      )
    ]
  }

  /**
   * A rules item: the diagram, the question, a typed answer, then the answer and the rule's words.
   * @param {import('../core/decode.logic.js').RulesCase & { rule: string }} entry
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Asked | import('../core/decode.logic.js').Judged} item
   * @param {string} day
   */
  #rules(entry, record, item, day) {
    const f = this.#f
    // an answer of points may be given by clicking them, each click adding a point or taking it out
    const pointed = !/^\d+$/.test(entry.answer) && entry.answer !== 'yes' && entry.answer !== 'no'
    const open = !('right' in item) && pointed
    const shown = ANSWER_SHOWN[entry.answer] ?? entry.answer
    // the question sits over the board, and describes its field
    const question = [
      h('p', { id: QUESTION, class: 'lrn-ask' }, entry.question),
      board({
        diagram: entry.position,
        ...(open
          ? {
              onPoint: (/** @type {string} */ at) => this.#type(f, { typed: toggled(f.typed, at) }),
              chosen: named(f.typed, entry.position)
            }
          : {})
      })
    ]
    if ('right' in item)
      return [
        question[0],
        // over the board, so a phone shows it whole; a monitor keeps the board at the right
        judged(item, shown, day, entry.rule),
        question[1],
        (item.right || !item.given) && h('p', { key: 'rule' }, entry.rule),
        next(() => send({ t: 'next' }))
      ]
    const judge = judger(item, day, t('The answer is {answer}.', { answer: shown }))
    /** @param {SubmitEvent} e */
    const submit = e => {
      e.preventDefault()
      const lack = formLack(f.typed, entry.answer)
      if (lack) return this.#set(f, { why: lack })
      judge(sameAnswer(f.typed, entry.answer), f.typed.trim())
    }
    return [
      tryFirst(record),
      question,
      h(
        'form',
        { key: 'form', onsubmit: submit, novalidate: true },
        h(
          'div',
          { class: 'go-fields' },
          field({
            id: 'go-rule',
            label: pointed ? t('Your answer: click the points, or type them') : t('Your answer'),
            value: f.typed,
            onChange: v => this.#type(f, { typed: v }),
            why: f.why,
            asked: true
          })
        ),
        why(f.why),
        answering(() => judge(false, ''), Boolean(f.typed.trim()))
      )
    ]
  }

  /**
   * The engine's loss for a typed review move, asked once its line shows and kept when the
   * answer comes, on this page or after it.
   * @param {Form} f
   * @param {import('../core/decode.logic.js').Game} game
   * @param {number} index
   * @param {import('../core/decode.logic.js').Entry} entry
   */
  async #lossOf(f, game, index, entry) {
    say(t('The engine is reading your move {move}.', { move: entry.typed }))
    const { engine } = goView().record
    const answer =
      engine &&
      (await askEngine(engine.address, queryFor(engine, game, entry.move - 1, entry.typed)))
    if (answer && answer.ok) {
      const lossPts = typedLoss(game, entry, entry.typed, answer.value.scoreLead)
      send({ t: 'review-loss', game: game.id, index, typed: entry.typed, lossPts })
    } else if (this.#f === f) {
      this.#set(f, { loss: 'failed' })
      say(
        t("Your move {move}: the engine did not answer, so the move's loss is not known.", {
          move: entry.typed
        })
      )
    }
  }

  /**
   * A review position: the whole board before the learner's move, a field for the move, and only
   * then the engine's line as a still diagram with the points each move loses. The line shows at
   * once; the typed move's own loss follows when the engine has read it.
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Review | import('../core/decode.logic.js').Reviewed} item
   */
  #review(record, item) {
    const { index } = item
    const game = record.games.find(g => g.id === item.game)
    const entry = game?.list?.[index]
    const before = entry && game ? boardBefore(game, entry.move - 1) : null
    // A position whose game does not replay is left out, and the list moves on.
    if (!before || !game || !entry)
      return [
        h('p', null, t('The game record does not replay, so Eruko leaves this position out.')),
        next(() =>
          send(entry && game ? { t: 'review-left-out', game: game.id, index } : { t: 'next' })
        )
      ]
    const mover = colours(game)[entry.move - 1]
    const gaps = { day: dayName(game.date), n: entry.move, side: SIDE[mover ?? ''] ?? '' }
    const head = h(
      'p',
      { class: 'lrn-ask' },
      'shown' in item
        ? t('Game of {day} · move {n} · {side} plays.', gaps)
        : t('Game of {day} · move {n} · {side} plays. Click or type your move.', gaps)
    )
    return 'shown' in item
      ? this.#reviewLine(head, game, index, entry, diagramOf(before), mover)
      : this.#reviewAsk(head, item, game, entry, before, mover)
  }

  /**
   * A review position answered: the engine's line on a still diagram, the typed move's loss once
   * read, and the game move's.
   * @param {import('../../../parts/view.dom.js').Child} head
   * @param {import('../core/decode.logic.js').Game} game
   * @param {number} index
   * @param {import('../core/decode.logic.js').Entry} entry
   * @param {import('../core/diagram.logic.js').Diagram} diagram the board before the learner's move
   * @param {import('../core/decode.logic.js').Colour | undefined} mover
   */
  #reviewLine(head, game, index, entry, diagram, mover) {
    const f = this.#f
    /** @type {{ side: 'B' | 'W', at: string | null }[]} */
    const line = entry.line.map((at, i) => {
      const colour = i % 2 ? (mover === 'black' ? 'white' : 'black') : mover
      return { side: colour === 'black' ? 'B' : 'W', at: at === 'pass' ? null : at }
    })
    const loss = lossOf(entry)
    if (entry.typed !== 'none' && loss === null && !f.loss) {
      f.loss = 'reading'
      void this.#lossOf(f, game, index, entry)
    }
    return [
      head,
      h('go-line-pages', {
        key: `line ${game.id} ${entry.move}`,
        '.position': diagram,
        '.moves': line,
        '.lines': line.map((m, i) =>
          m.at
            ? t('{n}. {side} {at}.', { n: i + 1, side: SIDE[m.side] ?? '', at: m.at })
            : t('{n}. {side} passes.', { n: i + 1, side: SIDE[m.side] ?? '' })
        )
      }),
      h(
        'p',
        { key: 'typed' },
        entry.typed === 'none'
          ? t('You skipped this position.')
          : loss !== null
            ? t('Your move {move}: {points} points lost.', {
                move: entry.typed,
                points: points(loss)
              })
            : f.loss === 'failed'
              ? t("Your move {move}: the engine did not answer, so the move's loss is not known.", {
                  move: entry.typed
                })
              : t('Your move {move}: the engine is reading it.', { move: entry.typed })
      ),
      h(
        'p',
        { key: 'game' },
        t('Game move {move}: {points} points lost.', {
          move: entry.game,
          points: points(entry.gameLoss)
        })
      ),
      next(() => send({ t: 'next' }))
    ]
  }

  /**
   * A review position asked: the board before the learner's move, the last move marked, and the
   * field for the move, which must be legal there.
   * @param {import('../../../parts/view.dom.js').Child} head
   * @param {import('../core/decode.logic.js').Review} item
   * @param {import('../core/decode.logic.js').Game} game
   * @param {import('../core/decode.logic.js').Entry} entry
   * @param {import('../core/rules.logic.js').Board} before
   * @param {import('../core/decode.logic.js').Colour | undefined} mover
   */
  #reviewAsk(head, item, game, entry, before, mover) {
    const f = this.#f
    const diagram = diagramOf(before)
    // the opponent's move just played, marked and said first
    const previous = game.moves[entry.move - 2]
    const last = previous && previous !== 'pass' ? previous : undefined
    /**
     * @param {string} typed
     * @param {number | null} lossPts
     */
    const keep = (typed, lossPts) => send({ t: 'review-move', item, typed, lossPts })
    /** @param {SubmitEvent} e */
    const submit = e => {
      e.preventDefault()
      const m = readMove(f.typed)
      const lack = m ? moveLack(before, mover, m) : POINT_WHY
      if (!m || lack) return this.#set(f, { why: lack })
      // the engine's own move loses nothing; any other is read once its line shows
      keep(m, m === entry.best ? 0 : null)
    }
    /** @param {string} at */
    const pick = at => {
      const p = parseCoord(at)
      if (!p || before.cells[p[1] * before.w + p[0]]) return
      this.#type(f, { typed: at, why: '' })
    }
    return [
      head,
      board({
        diagram,
        plays: t('{side} plays.', { side: SIDE[mover ?? ''] ?? '' }),
        onPoint: pick,
        chosen: named(f.typed, diagram).slice(0, 1),
        last
      }),
      h(
        'form',
        { key: 'form', onsubmit: submit, novalidate: true },
        h(
          'div',
          { class: 'go-fields' },
          field({
            id: 'go-review',
            label: t('Your move: click its point, or type it'),
            value: f.typed,
            onChange: v => this.#type(f, { typed: v }),
            why: f.why,
            capitals: true
          })
        ),
        why(f.why),
        actions(
          choice({ label: t('Skip this position'), onPress: () => keep('none', null) }),
          check(Boolean(f.typed.trim()))
        )
      )
    ]
  }

  /**
   * The games "Game ended" reads: a practice game by its number, else every game of the player's
   * ended since set-up that the record does not hold. A sentence when none can be read.
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Server} server
   * @param {import('../core/decode.logic.js').GameId | null} number
   * @returns {Promise<import('../core/decode.logic.js').GameDetail[] | string>}
   */
  async #endedGames(record, server, number) {
    const known = new Set(record.games.map(g => g.id))
    // Only games ended since set-up are read: what the account played before is not this course's.
    const ended = number === null ? await readEnded(server.id) : null
    if (ended && !ended.ok) return serverSays(ended.error)
    const wanted = ended
      ? ended.value
          .filter(
            g =>
              !known.has(g.id) && (!server.since || studyDay(Date.parse(g.ended)) >= server.since)
          )
          .map(g => g.id)
      : number === null
        ? []
        : [number]
    const details = await Promise.all(wanted.map(n => readGame(n)))
    const failed = details.find(d => !d.ok)
    if (failed && !failed.ok) return serverSays(failed.error)
    return details.flatMap(d =>
      d.ok && d.value.ended && (d.value.black === server.id || d.value.white === server.id)
        ? [d.value]
        : []
    )
  }

  /**
   * "Game ended": the server's record is read, and the game kept. `number` is a practice game's own.
   * @param {Wait} wait
   * @param {string} day
   * @param {boolean} practice
   * @param {string} [typed]
   */
  async #ended(wait, day, practice, typed = '') {
    this.#set(wait, { why: '' })
    const number = readGameNumber(typed)
    if (practice && number === null)
      return this.#set(wait, {
        why: t(
          "Type the game number, or paste the game's address. The number is the digits at the end of the address."
        )
      })
    this.#set(wait, { busy: true })
    const read = await this.#readEnded(practice ? number : null)
    if (typeof read === 'string') this.#set(wait, { why: read })
    else if (!read.games.length)
      this.#set(wait, {
        why: practice
          ? t('The server shows no ended game of yours with that number.')
          : t(
              'Eruko has read every game of yours that has ended since set-up. Press again once the game has ended.'
            )
      })
    else send({ t: 'games-ended', games: read.games, player: read.player, day, practice })
    this.#set(wait, { busy: false })
  }

  /**
   * The player and the games "Game ended" reads, or why they cannot be read.
   * @param {import('../core/decode.logic.js').GameId | null} number a practice game's number
   * @returns {Promise<string | { player: import('../core/decode.logic.js').Player, games: import('../core/decode.logic.js').Game[] }>}
   */
  async #readEnded(number) {
    const { record } = goView()
    const { server } = record
    if (!server) return t('No server is set up.')
    const player = await readPlayer(server.user)
    if (!player.ok) return serverSays(player.error)
    const mine = await this.#endedGames(record, server, number)
    return typeof mine === 'string'
      ? mine
      : { player: player.value, games: mine.map(d => gameOf(d, server.id)) }
  }

  /**
   * The settings of a rated game, as the server's challenge form names them: listed in full
   * until one rated game is on the record, and after it folded behind the rank range, which
   * moves with the rating while the server keeps the rest from the last challenge.
   * @param {import('../core/decode.logic.js').GoRecord} record
   */
  #ratedSettings(record) {
    const server = this.#server
    const { read } = record.position
    const first = ratedCount(record) === 0
    const rank = rankText(read, server.busy)
    const ranged = read && Number.isFinite(read.rating)
    return [
      first
        ? ratedList(rank, first)
        : [
            h('p', { key: 'same' }, t('Same settings as last time, with the {rank}.', { rank })),
            h(
              'details',
              { class: 'lrn-ss-list', key: 'all' },
              h('summary', null, t('All the settings')),
              ratedList(rank, first)
            )
          ],
      !ranged &&
        !server.busy &&
        h(
          'div',
          { class: 'actions', key: 'again' },
          choice({
            label: t('Read the server again'),
            onPress: () => {
              say(READING_SERVER)
              server.again()
            }
          })
        )
    ]
  }

  /**
   * The game: what to post, then "Game ended", which reads the record.
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').GameStep} item
   * @param {string} day
   */
  #game(record, item, day) {
    const f = this.#f
    const wait = f.ended
    const skip = choice({
      label: t('Skip the game today'),
      onPress: () => send({ t: 'skip-game', day })
    })
    // set-up comes once, when the first game comes; the rest of the work list runs meanwhile
    if (setUpLack(record)) return setUpFirst(skip)
    const ended = () =>
      choice({
        primary: true,
        // a practice game's Game ended submits the form of its number, so Enter there presses it
        ...(item.practice
          ? { type: /** @type {const} */ ('submit') }
          : { onPress: () => void this.#ended(wait, day, false) }),
        disabled: wait.busy,
        why: WAIT_SERVER,
        label: t('Game ended')
      })
    const submit = (/** @type {SubmitEvent} */ e) => (
      e.preventDefault(),
      void this.#ended(wait, day, true, f.number)
    )
    if (item.practice)
      return [
        practiceText(),
        h(
          'form',
          { key: 'form', onsubmit: submit, novalidate: true },
          h(
            'div',
            { class: 'go-fields' },
            field({
              id: 'go-number',
              label: t("The game's number or address, when the game has ended"),
              value: f.number,
              onChange: v => this.#type(f, { number: v }),
              why: wait.why
            })
          ),
          why(wait.why),
          actions(skip, ended())
        )
      ]
    const first = ratedCount(record) === 0
    return [
      ratedAsk(first),
      this.#ratedSettings(record),
      ratedText(first),
      why(wait.why),
      h(
        'div',
        { class: 'actions', key: 'ways' },
        skip,
        choice({ label: t('Challenge posted'), onPress: () => send({ t: 'post-game', day }) }),
        ended()
      )
    ]
  }

  /**
   * A posted challenge no one has accepted: the list goes on, and this stays under the item open.
   * @param {Wait} wait
   * @param {string} day
   */
  #postedScreen(wait, day) {
    return [
      postedText(),
      why(wait.why, 'go-posted-why'),
      actions(
        choice({ label: t('Challenge withdrawn'), onPress: () => send({ t: 'skip-game', day }) }),
        choice({
          onPress: () => void this.#ended(wait, day, false),
          disabled: wait.busy,
          why: WAIT_SERVER,
          label: t('Game ended')
        })
      )
    ]
  }

  /**
   * The practice game's count: the final board, a field for the learner's area count, then
   * Eruko's count of the server's final board. A wrong count may be counted again on the same
   * board, or Eruko's count shown.
   * @param {import('../core/decode.logic.js').GoRecord} record
   * @param {import('../core/decode.logic.js').Count | import('../core/decode.logic.js').Counted | import('../core/decode.logic.js').CountShown} item
   * @param {string} day
   */
  #count(record, item, day) {
    const game = record.games.find(g => g.id === item.game)
    // the decoder keeps a count open only on a game the record holds
    if (!game)
      return [
        h('p', null, t('That game is no longer on the record.')),
        next(() => send({ t: 'next' }))
      ]
    if ('right' in item) return counted(game, item)
    const f = this.#f
    /** @param {SubmitEvent} e */
    const submit = e => {
      e.preventDefault()
      const typed = readCount(f.typed)
      if (typed === null) return this.#set(f, { why: t('Type your count as a whole number.') })
      send({ t: 'counted', game: game.id, typed, day })
    }
    return h(
      'form',
      { key: 'form', onsubmit: submit, novalidate: true },
      h(
        'p',
        null,
        t(
          'Game {id} · you played {side}. Count the final board below by area. The crossed stones are dead, so take them off first. Your area is your stones on the board plus the empty points that reach only your colour.',
          { id: game.id, side: SIDE[game.colour] ?? '' }
        )
      ),
      finalBoard(game),
      h(
        'div',
        { class: 'go-fields' },
        field({
          id: 'go-count',
          label: t('Your area count'),
          value: f.typed,
          onChange: v => this.#type(f, { typed: v }),
          why: f.why
        })
      ),
      !record.start.counted &&
        h(
          'p',
          { class: 'lrn-ss-note', key: 'opens' },
          t('Your first count opens rated games, right or wrong.')
        ),
      why(f.why),
      actions(check(Boolean(f.typed.trim())))
    )
  }
}
customElements.define('go-work-list', GoWorkList)

/**
 * A practice game's count judged: the verdict, the count typed, and Eruko's count, kept back
 * after a wrong count until the learner asks for it.
 * @param {import('../core/decode.logic.js').Game} game
 * @param {import('../core/decode.logic.js').Counted | import('../core/decode.logic.js').CountShown} item
 */
function counted(game, item) {
  const checked = item.count !== null
  const hidden = checked && !item.right && !('shown' in item)
  return [
    checked
      ? outcome({ right: item.right, wrote: item.typed, answer: hidden ? '' : item.count })
      : h('p', { key: 'count' }, t('Your count: {n}.', { n: item.typed })),
    hidden
      ? [
          finalBoard(game),
          actions(
            choice({
              label: t("Show Eruko's count"),
              onPress: () => send({ t: 'open', item: { ...item, shown: true } })
            }),
            choice({
              primary: true,
              label: t('Count again'),
              onPress: () => send({ t: 'open', item: { n: 3, step: 'count', game: game.id } })
            })
          )
        ]
      : [
          !checked &&
            h('p', { key: 'aether' }, t('Eruko cannot check this count because the game record does not replay.')),
          checked && !item.right && parts(game),
          next(() => send({ t: 'next' }))
        ]
  ]
}

/**
 * The final board of a practice game, with the stones the server took off as dead marked;
 * nothing when the record does not replay.
 * @param {import('../core/decode.logic.js').Game} game
 */
function finalBoard(game) {
  const before = boardBefore(game)
  return (
    before && board({ diagram: diagramOf(before), dead: game.removed.filter(p => p !== 'pass') })
  )
}

/**
 * Eruko's count in its two parts, so a wrong count shows whether the stones or the empty points
 * were off; nothing when the record does not replay.
 * @param {import('../core/decode.logic.js').Game} game
 */
function parts(game) {
  const p = areaParts(game)
  return (
    p &&
    h(
      'p',
      { key: 'parts' },
      t(
        'That is {stones} of your stones on the board and {empty} empty points that reach only your colour.',
        p
      )
    )
  )
}

/**
 * The open kind's first problem, shown solved: a worked example, read and never asked.
 * @param {import('../core/decode.logic.js').Problem} problem
 * @param {import('../core/decode.logic.js').Example} item
 * @param {string} day
 * @param {import('../core/own.logic.js').Course} course
 * @param {import('../core/decode.logic.js').GoRecord} record
 */
function example(problem, item, day, course, record) {
  const kind = course.kinds.find(k => k.id === item.kind)
  const first = noKindBegun(course, record)
  return [
    first &&
      h(
        'p',
        { class: 'lrn-ss-note', key: 'how' },
        t('Read the first problem of each kind with its solution.')
      ),
    task(problem),
    solution(problem, course),
    kind?.term && h('p', { key: 'term' }, kind.term),
    first && RESULTS.map(line => h('p', { key: line }, line)),
    next(() => send({ t: 'example-read', kind: item.kind, day }))
  ]
}

/**
 * Whether a kind's worked example waits on "I already know this": a kind of two or more problems
 * whose first run was never begun that way. A kind of one problem has only its example.
 * @param {import('../core/own.logic.js').Course} course
 * @param {import('../core/decode.logic.js').GoRecord} record
 * @param {import('../core/decode.logic.js').KindId} id
 */
function knownOpen(course, record, id) {
  const kind = course.kinds.find(k => k.id === id)
  return Boolean(kind && kind.problems.length > 1 && !kindLine(record, id)?.known)
}

/**
 * Before a new kind's worked example, nothing of it shown: "I already know this", which asks one
 * of its problems alone, or the worked example.
 * @param {import('../core/own.logic.js').Course} course
 * @param {import('../core/decode.logic.js').KindId} id
 * @param {string} day
 * @param {() => void} onShow
 */
function knownChoice(course, id, day, onShow) {
  const kind = course.kinds.find(k => k.id === id)
  return [
    h('p', { key: 'new-kind', class: 'lrn-ask' }, t('A new kind: {name}.', { name: kind?.name ?? '' })),
    actionsAs(
      'known',
      choice({
        label: t('I already know this'),
        rare: true,
        onPress: () => send({ t: 'known-start', kind: id, day })
      }),
      choice({ primary: true, label: t('Show the worked example'), onPress: onShow })
    )
  ]
}

/**
 * What a rated game asks: one game on the server, posted as an open challenge, with its settings listed on the first.
 * @param {boolean} first whether no rated game is on the record yet
 */
const ratedAsk = first =>
  h(
    'p',
    null,
    fill(
      first
        ? t(
            'Play one rated game on {server} when you have an hour free. Post an open challenge with these settings:'
          )
        : t('Play one rated game on {server} when you have an hour free. Post an open challenge.'),
      { server: ogs() }
    )
  )

/**
 * The game before Start's set-up is done: the one missing act, the way to Start, and Skip.
 * @param {import('../../../parts/view.dom.js').Child} skip
 */
const setUpFirst = skip => [
  h(
    'p',
    { key: 'set-up' },
    fill(
      t(
        'Set up Go on the {start} first: choose the network file, check the engine, and type your OGS user name.'
      ),
      {
        start: h('a', { href: linkTo(`${HOME}/start`) }, t('Start page'))
      }
    )
  ),
  actions(skip)
]

/**
 * Nothing left: the sentence, then why. The page's foot leads to the unit page.
 * @param {import('../core/own.logic.js').Course} course
 * @param {import('../core/decode.logic.js').GoRecord} record
 * @param {string} day
 */
function nothingLeft(course, record, day) {
  const { later } = restOf(course, record, day)
  return [
    h('p', null, t('Nothing left.')),
    later &&
      h('p', { key: 'later' }, t('The next item comes back on {day}.', { day: dayName(later) })),
    noGames(record) && h('p', { key: 'games' }, NO_GAMES),
    setUpLack(record) &&
      !noGames(record) &&
      h(
        'p',
        { key: 'start' },
        fill(t('Games and their review wait on {start}.'), {
          start: h('a', { href: linkTo(`${HOME}/start`) }, t('Start'))
        })
      )
  ]
}

// Hides: the end level's round on the life's page: drawn when it opens (session.logic.js), then
// one screen per part, Gaps, Witnesses, Footing and the Reading, the Reading one passage to a
// screen, paged, each passage followed by the list of sentences to choose from; Done after the last;
// then, on the day it was done, the key of every Gaps, Witnesses and Footing entry and the
// round's line. What is typed and chosen is kept in the record as it is (the round's `answers`),
// so a reload lands on the same screen with nothing lost.
import { dayName } from '../../../kernel/days.logic.js'
import { t, tn } from '../../../kernel/text.logic.js'
import { today } from '../../../parts/clock.dom.js'
import { choice, step, turn, verdict, whereIn } from '../../../parts/study.dom.js'
import { h } from '../../../parts/view.dom.js'
import { lifeId } from '../core/decode.logic.js'
import {
  FOOTINGS,
  WITNESSES,
  footingOf,
  gapsKey,
  listPages,
  markRound,
  passagePages,
  soleWitness,
  stem
} from '../core/end.logic.js'
import { ORIGINAL, endPools } from '../core/end-pools.logic.js'
import { record, send } from '../core/session.dom.js'
import { LifeScreen, lifeOf, typed } from '../core/screens.dom.js'

/**
 * Footing's classes as the screen names them, with what each means.
 * @type {Record<import('../core/end.logic.js').Footing, [string, string]>}
 */
const CLASSES = {
  disputed: [t('Disputed'), t("The main account's notes record a dispute over the sentence.")],
  staked: [
    t('Staked'),
    t('No dispute, and every part of the evidence names the Res Gestae, Velleius or Nicolaus.')
  ],
  unstaked: [
    t('Unstaked'),
    t('No dispute, and a part of the evidence names Cassius Dio, Appian, Suetonius or Plutarch.')
  ]
}

/**
 * The round in hand: the end level it belongs to, the round, the life and the pools.
 * @typedef {{ end: import('../core/decode.logic.js').End, round: import('../core/decode.logic.js').Round,
 *   life: import('../core/decode.logic.js').Life, pools: import('../core/end.logic.js').Pools }} Now
 */

/**
 * A witness as the screen names it: the record keeps the English name, "the Res Gestae" with its
 * article.
 * @param {string} w
 */
const witnessName = w => (w === 'the Res Gestae' ? t('the Res Gestae') : w)

/** @param {boolean} ok */
const word = ok => (ok ? t('Right.') : t('Wrong.'))

/**
 * A Footing entry after Done: the sentence, its class, the class chosen, and the mark.
 * @param {import('../core/end.logic.js').Pools} pools
 * @param {string} id
 * @param {string | undefined} given
 * @param {boolean} ok
 */
function footingKey(pools, id, given, ok) {
  const s = pools.byId.get(id)
  const f = s ? footingOf(s) : null
  const footing = f ? CLASSES[f][0] : ''
  const chosen = FOOTINGS.find(c => c === given)
  return h(
    'div',
    { key: id, class: 'lrn-bio-entry' },
    h('p', null, s?.text),
    h(
      'p',
      { class: 'lrn-ss-note' },
      chosen
        ? t('Its footing: {footing}. You chose {chosen}.', { footing, chosen: CLASSES[chosen][0] })
        : t('Its footing: {footing}. You chose none.', { footing }),
      ' ',
      word(ok)
    )
  )
}

/**
 * A Gaps entry's key after Done: the years to the next decision and what was typed.
 * @param {number} n the years
 * @param {string} typed
 */
const gapKey = (n, typed) =>
  // one form in English, as it always read; the plural is for languages whose noun changes
  typed
    ? tn('Then {n} years. You typed {typed}.', 'Then {n} years. You typed {typed}.', { n, typed })
    : tn('Then {n} years. You typed nothing.', 'Then {n} years. You typed nothing.', { n })

/**
 * A Witnesses entry after Done: the sentence, the witness its evidence names, the one chosen,
 * and the mark.
 * @param {import('../core/end.logic.js').Pools} pools
 * @param {string} id
 * @param {string | undefined} given
 * @param {boolean} ok
 */
function witnessKey(pools, id, given, ok) {
  const witness = witnessName(soleWitness(pools.byId.get(id)?.evidence ?? '') ?? '')
  return h(
    'div',
    { key: id, class: 'lrn-bio-entry' },
    h('p', null, pools.byId.get(id)?.text),
    h(
      'p',
      { class: 'lrn-ss-note' },
      given
        ? t('The main account names: {witness}. You chose {chosen}.', {
            witness,
            chosen: witnessName(given)
          })
        : t('The main account names: {witness}. You chose none.', { witness }),
      ' ',
      word(ok)
    )
  )
}

/**
 * What a page of the Reading's list asks, with the page where the list has more than one.
 * @param {{ page: number, pages: number }} sc
 */
const listAsk = sc =>
  sc.pages > 1
    ? t('Choose the sentence whose evidence cites this passage. Page {n} of {total}.', {
        n: sc.page + 1,
        total: sc.pages
      })
    : t('Choose the sentence whose evidence cites this passage.')

/** The labels of the six gaps between the seven decisions, from the earliest to the latest. */
const GAP_LABELS = [
  t('Years from the earliest to the 2nd'),
  t('Years from the 2nd to the 3rd'),
  t('Years from the 3rd to the 4th'),
  t('Years from the 4th to the 5th'),
  t('Years from the 5th to the 6th'),
  t('Years from the 6th to the latest')
]

/**
 * One screen of the Reading: a page of a passage, or a page of the list of sentences for it.
 * @typedef {{ passage: number, chapter: number, page: number, pages: number, text?: string,
 *   ids?: readonly string[] }} ReadingScreen
 */

export class AugustusEndLevel extends LifeScreen {
  /** The life's id. */
  life = lifeId('')

  setup() {
    super.setup()
    // Drawn on arrival when no round is open; a round open is kept as it stands.
    queueMicrotask(() => send({ t: 'end-open', life: this.life }))
  }

  /**
   * The round in the record, with the life it belongs to.
   * @returns {Now | null}
   */
  #now() {
    const end = record().lives[this.life]?.end
    const round = end?.round
    return round ? { end, round, life: lifeOf(this.life), pools: endPools() } : null
  }

  view() {
    const now = this.#now()
    if (!now) return null
    if (now.round.done) return now.round.done === today() ? this.#result(now) : null
    const reading = this.#readingScreens(now.round.draw)
    const count = 3 + reading.length
    const at = Math.min(now.round.part < 3 ? now.round.part : 3 + now.round.screen, count - 1)
    /** @param {number} n */
    const go = n => {
      send({ t: 'end-go', life: this.life, part: Math.min(n, 3), screen: Math.max(n - 3, 0) })
      this.focusHead()
    }
    const views = [() => this.#gaps(now), () => this.#witnesses(now), () => this.#footing(now)]
    return step([
      // a new heading for each part, so focus put on it after a turn is never the node that held it
      h('h3', { key: `head-${at}`, tabindex: '-1' }, t('The end level')),
      at < 3 ? views[at]?.() : this.#reading(now, reading, at - 3),
      turn({
        label: t('The parts of the round'),
        at,
        count,
        onTurn: go,
        primary: true,
        last: choice({
          primary: true,
          label: t('Done'),
          onPress: () => {
            send({ t: 'end-done', life: this.life })
            this.focusHead()
          }
        })
      })
    ])
  }

  /**
   * Gaps: the seven decisions as their stems, in no order, and the six years to type.
   * @param {Now} now
   */
  #gaps({ round, life }) {
    const typedNow = round.answers.gaps
    return [
      h('h4', null, t('Gaps')),
      h(
        'p',
        null,
        t(
          'Work out the order these seven decisions happened in. Type the years from each to the next, from the earliest to the latest. Count from the year of one to the year of the next. There is no year 0, so 12 BC to AD 4 is 15 years.'
        )
      ),
      h(
        'ul',
        null,
        round.draw.gaps.map(i => h('li', { key: i }, stem(life.lessons[i]?.question?.text ?? '')))
      ),
      Array.from({ length: 6 }, (_, k) => [
        h('label', { key: `l${k}`, class: 'label', for: `au-gap-${k}` }, GAP_LABELS[k]),
        h('input', {
          key: `i${k}`,
          id: `au-gap-${k}`,
          class: 'field field-short',
          inputmode: 'numeric',
          '.value': typedNow[k] ?? '',
          oninput: (/** @type {Event} */ e) =>
            send({ t: 'end-gap', life: this.life, gap: k, text: typed(e) })
        })
      ])
    ]
  }

  /**
   * Witnesses: each sentence alone, in no order, and the witness to choose.
   * @param {Now} now
   */
  #witnesses({ round, pools }) {
    return [
      h('h4', null, t('Witnesses')),
      h(
        'p',
        null,
        t('For each sentence, choose the witness the main account names as its evidence.')
      ),
      round.draw.witnesses.map((id, k) =>
        h(
          'div',
          { key: id, class: 'lrn-bio-entry' },
          h('p', { id: `au-w-${k}` }, pools.byId.get(id)?.text),
          h('label', { class: 'label', for: `au-wit-${k}` }, t('The witness')),
          h(
            'select',
            {
              id: `au-wit-${k}`,
              class: 'field',
              'aria-describedby': `au-w-${k}`,
              '.value': round.answers.witnesses[id] ?? '',
              onchange: (/** @type {Event} */ e) =>
                e.target instanceof HTMLSelectElement &&
                send({ t: 'end-witness', life: this.life, sentence: id, witness: e.target.value })
            },
            h('option', { value: '' }, t('Choose a witness')),
            WITNESSES.map(w => h('option', { value: w, key: w }, witnessName(w)))
          )
        )
      )
    ]
  }

  /**
   * Footing: each sentence alone, in no order, and its class to choose.
   * @param {Now} now
   */
  #footing({ round, pools }) {
    return [
      h('h4', null, t('Footing')),
      h('p', null, t('For each sentence, choose its footing. Take the first that applies.')),
      h(
        'dl',
        null,
        FOOTINGS.map(f => [
          h('dt', { key: `t${f}` }, h('strong', null, CLASSES[f][0])),
          h('dd', { key: `d${f}` }, CLASSES[f][1])
        ])
      ),
      round.draw.footing.map(id =>
        h(
          'fieldset',
          { key: id, class: 'lrn-bio-entry' },
          h('legend', null, pools.byId.get(id)?.text),
          FOOTINGS.map(f =>
            h(
              'label',
              { key: f, class: 'radio' },
              h('input', {
                type: 'radio',
                name: `au-foot-${id}`,
                '.checked': round.answers.footing[id] === f,
                onchange: () =>
                  send({ t: 'end-footing', life: this.life, sentence: id, footing: f })
              }),
              CLASSES[f][0]
            )
          )
        )
      )
    ]
  }

  /**
   * The Reading's screens in order: for each passage, its pages, then the pages of the list of sentences.
   * @param {import('../core/decode.logic.js').Draw} draw
   * @returns {ReadingScreen[]}
   */
  #readingScreens(draw) {
    const pools = endPools()
    const list = draw.list.map(id => ({ id, text: pools.byId.get(id)?.text ?? '' }))
    const listed = listPages(list)
    return draw.chapters.flatMap((chapter, passage) => {
      const c = ORIGINAL.chapters.find(x => x.n === chapter)
      const latin = draw.latin.includes(chapter)
      const pages = passagePages((latin ? c?.latin : c?.greek) ?? '', !latin)
      return [
        ...pages.map((text, page) => ({ passage, chapter, page, pages: pages.length, text })),
        ...listed.map((ids, page) => ({ passage, chapter, page, pages: listed.length, ids }))
      ]
    })
  }

  /**
   * A screen of the Reading: a page of the passage, or a page of the list to choose from.
   * @param {Now} now
   * @param {readonly ReadingScreen[]} screens
   * @param {number} k
   */
  #reading({ round, pools }, screens, k) {
    const sc = screens[k]
    if (!sc) return null
    const passages = round.draw.chapters.length
    const head = [
      h('h4', null, t('Reading')),
      whereIn(t('Passage {n} of {total}', { n: sc.passage + 1, total: passages }))
    ]
    if (sc.text !== undefined)
      return [
        ...head,
        sc.page === 0 &&
          h('p', null, t('Read the passage with no dictionary, grammar or translation beside it.')),
        sc.pages > 1 &&
          h(
            'p',
            { class: 'lrn-ss-note' },
            t('Page {n} of {total}', { n: sc.page + 1, total: sc.pages })
          ),
        h(
          'p',
          { class: 'lrn-bio-text', lang: round.draw.latin.includes(sc.chapter) ? 'la' : 'grc' },
          sc.text
        )
      ]
    const chosen = round.answers.reading
    return [
      ...head,
      h(
        'fieldset',
        { class: 'lrn-bio-entry' },
        h('legend', { class: 'label' }, listAsk(sc)),
        (sc.ids ?? []).map(id => {
          const other = round.draw.chapters.findIndex(
            (c, i) => i !== sc.passage && chosen[c] === id
          )
          return h(
            'label',
            { key: id, class: 'radio' },
            h('input', {
              type: 'radio',
              name: `au-read-${sc.passage}`,
              '.checked': chosen[sc.chapter] === id,
              onchange: () =>
                send({ t: 'end-reading', life: this.life, chapter: sc.chapter, sentence: id })
            }),
            pools.byId.get(id)?.text,
            other >= 0 &&
              h(
                'span',
                { class: 'lrn-ss-note' },
                ' ',
                t('Chosen for passage {n}.', { n: other + 1 })
              )
          )
        })
      )
    ]
  }

  /**
   * After Done: the key of every Gaps, Witnesses and Footing entry beside what was given, then
   * the round's line. A Reading entry shows no key and no mark.
   * @param {Now} now
   */
  #result({ end, round, life, pools }) {
    const marks = markRound(life, pools, round.draw, round.answers)
    const order = [...round.draw.gaps].sort((a, b) => a - b)
    const key = gapsKey(life, round.draw.gaps)
    const right = end.lines.at(-1)?.right === true
    const next = end.lines.at(-1)?.next
    return step([
      h('h3', { tabindex: '-1' }, t('The end level: the keys')),
      h('h4', null, t('Gaps')),
      h(
        'ol',
        null,
        order.map((i, k) =>
          h(
            'li',
            { key: i },
            stem(life.lessons[i]?.question?.text ?? ''),
            k < 6 &&
              h(
                'p',
                { class: 'lrn-ss-note' },
                gapKey(key[k] ?? 0, round.answers.gaps[k]?.trim() ?? ''),
                ' ',
                word(marks.gaps[k] === true)
              )
          )
        )
      ),
      h('h4', null, t('Witnesses')),
      round.draw.witnesses.map((id, k) =>
        witnessKey(pools, id, round.answers.witnesses[id], marks.witnesses[k] === true)
      ),
      h('h4', null, t('Footing')),
      round.draw.footing.map((id, k) =>
        footingKey(pools, id, round.answers.footing[id], marks.footing[k] === true)
      ),
      h('h4', null, t('The round')),
      verdict(right, next ? t('The round comes back on {day}.', { day: dayName(next) }) : undefined)
    ])
  }
}
customElements.define('augustus-end-level', AugustusEndLevel)

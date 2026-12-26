// Hides: recall of a whole life: the telling, then the record beside it, one item a part, each marked,
// and after a miss only the items marked wrong. A round all right opens what comes next at once
// (session.logic.js). The telling and its marks are kept in the record (`telling`), so a reload
// or the end of a session loses none of them.
import { unreachable } from '../../../kernel/invariant.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { claimVerdict, claimWhy, learningNow, recallItems, yearName } from '../core/next.logic.js'
import { tellingOf } from '../core/session.logic.js'
import { nameSoFar } from '../core/unit.logic.js'
import { lifeId } from '../core/decode.logic.js'
import { record, send } from '../core/session.dom.js'
import { standAt } from '../../../parts/letter.dom.js'
import { actions, choice, mark, step } from '../../../parts/study.dom.js'
import { h } from '../../../parts/view.dom.js'
import { LifeScreen, lifeOf, typed } from '../core/screens.dom.js'

/** @typedef {ReturnType<typeof recallItems>[number]} Told An item recall asks back. */

/**
 * A contested claim's label, with its lesson's year and the reason, where it has them.
 * @param {string | undefined} year
 * @param {string} why
 */
const contestedLabel = (year, why) =>
  year
    ? why
      ? t('Claim · {year} · contested: {why}', { year, why })
      : t('Claim · {year} · contested', { year })
    : why
      ? t('Claim · contested: {why}', { why })
      : t('Claim · contested')

/**
 * What counts as right for one record item, in the words gate 1 checks it by: its label, its
 * fields as [name, text] lines, and the test for Right. The label names the year of the item's
 * lesson, the one cue left when the item is told again before it is shown.
 * @param {Told} i
 * @param {import('../core/decode.logic.js').LifeId} life
 * @returns {{ what: string, say: [string, string | undefined][], by: string }}
 */
function counts(i, life) {
  const y =
    i.kind === 'rule' ? undefined : lifeOf(life).lessons.find(l => l.id === i.lesson)?.date.y
  const year = y === undefined ? undefined : yearName(y)
  switch (i.kind) {
    case 'forecast':
      return {
        what: i.unsure
          ? t('Decision · {year} · I do not know', { year: yearName(i.lifeDate?.y ?? 0) })
          : i.known
            ? t('Decision · {year} · I already know this', { year: yearName(i.lifeDate?.y ?? 0) })
            : t('Decision · {year}', { year: yearName(i.lifeDate?.y ?? 0) }),
        say: [
          [t('Question'), i.question],
          [t('What happened'), i.answer ? t('Yes.') : t('No.')]
        ],
        by: t('Right when you told the decision and what he did.')
      }
    case 'claim':
      return claimVerdict(i) === 'contested'
        ? {
            what: contestedLabel(year, claimWhy(i)),
            say: [[t('Claim'), i.text]],
            by: t('Right when you told the fact, its year if it has one, and the word contested.')
          }
        : {
            what: year ? t('Claim · {year}', { year }) : t('Claim'),
            say: [[t('Claim'), i.text]],
            by: t('Right when you told the fact, with its year if it has one.')
          }
    case 'setback':
      return {
        what: year ? t('Setback · {year}', { year }) : t('Setback'),
        say: [
          [t('Setback'), i.setback],
          [t('Cost'), i.cost],
          [t('Next move'), i.next]
        ],
        by: t('Right when you told all three: the setback, its cost, and the next move.')
      }
    case 'rule':
      return { what: t('Rule'), say: [[t('Rule'), i.text]], by: t('Right when you told the rule.') }
    default:
      return unreachable(i)
  }
}

/**
 * How to tell the life, with how much of it the telling covers while it is learned.
 * @param {boolean} learning
 * @param {number} n the lessons done
 * @param {number} total
 */
const howToTell = (learning, n, total) =>
  learning
    ? t(
        'Tell everything in your record from memory and in your own words, before you look at it again. Tell it aloud, on paper, or type it here. It covers {n} of {total} lessons.',
        { n, total }
      )
    : t(
        'Tell everything in your record from memory and in your own words, before you look at it again. Tell it aloud, on paper, or type it here.'
      )

/**
 * What a telling holds, with the word for a contested claim when the record has one.
 * @param {boolean} contested
 * @param {string} name the person as named so far
 */
const whatToTell = (contested, name) =>
  contested
    ? t(
        'For each decision, say what it was and what {name} did. Add the claims you kept, the setbacks and your rules. Say "contested" for a contested claim. Leave out what your record does not hold.',
        { name }
      )
    : t(
        'For each decision, say what it was and what {name} did. Add the claims you kept, the setbacks and your rules. Leave out what your record does not hold.',
        { name }
      )

/** How a round's items are marked. @param {boolean} retry */
const howToMark = retry =>
  retry
    ? t('For each item, tell it from memory, aloud or on paper, then show it and mark it.')
    : t(
        'Compare your telling with each item of your record. Mark Right where you said the same thing in your own words. Mark Wrong where you left it out or said something else.'
      )

export class AugustusRecall extends LifeScreen {
  /** The life told. */
  life = lifeId('')
  /** The item in view, and the round it is of. */
  #at = 0
  #round = ''

  view() {
    const telling = tellingOf(record(), this.life)
    switch (telling.phase) {
      case 'tell':
        return this.#tell(telling)
      case 'judge':
      case 'retry':
        return this.#judge(telling)
      default:
        return unreachable(telling.phase)
    }
  }

  /**
   * The telling, typed here or told aloud or on paper.
   * @param {import('../core/decode.logic.js').Telling} telling
   */
  #tell(telling) {
    standAt(t('Tell the whole life'))
    const s = record()
    const life = this.life
    const r = s.recall[life]
    const items = recallItems(s, life)
    // The first day a life is in recall it is told until it is right three times.
    const learning = learningNow(r)
    return step([
      h('h3', { tabindex: '-1' }, t('Tell the whole life')),
      h(
        'p',
        null,
        howToTell(learning, (s.lives[life]?.lastLesson ?? -1) + 1, lifeOf(life).lessons.length)
      ),
      h(
        'p',
        null,
        whatToTell(
          items.some(i => i.kind === 'claim' && claimVerdict(i) === 'contested'),
          nameSoFar(life, s) ?? ''
        )
      ),
      learning &&
        h(
          'p',
          null,
          t(
            'You tell it right three times today. A telling with misses counts once you have told the missed items right again. Then the next lesson opens. You have told it right {n} of 3 times.',
            { n: r.learning }
          )
        ),
      // The app never reads the telling: it is shown beside the record only when typed.
      h('label', { class: 'label', for: 'au-told' }, t('Your telling, if you type it')),
      h('textarea', {
        id: 'au-told',
        class: 'field',
        rows: '12',
        '.value': telling.text,
        oninput: (/** @type {Event} */ e) => send({ t: 'tell-text', life, text: typed(e) })
      }),
      actions(
        choice({
          primary: true,
          label: t('Show the record'),
          onPress: () => {
            send({ t: 'tell-show', life })
            // Every item is marked Wrong or Right: focus goes to the heading, never to a mark, so
            // no Enter marks by habit.
            this.focusHead()
          }
        })
      )
    ])
  }

  /**
   * One item at a time judged against what was told; after a miss, only the wrong ones come back.
   * A round opens on the first item with no mark, and nothing is marked before the learner does.
   * @param {import('../core/decode.logic.js').Telling} telling
   */
  #judge(telling) {
    const life = this.life
    const items = recallItems(record(), life)
    const retry = telling.phase === 'retry'
    const shownItems = retry ? items.filter(i => telling.retry?.includes(i.id)) : items
    const firstUnmarked = shownItems.findIndex(i => telling.marks[i.id] === undefined)
    const round = [life, telling.phase, ...shownItems.map(i => i.id)].join(' ')
    if (round !== this.#round) {
      this.#round = round
      this.#at = Math.max(0, firstUnmarked)
    }
    const at = this.#at
    const item = shownItems[at]
    const last = at === shownItems.length - 1
    const waits = last ? firstUnmarked : item && telling.marks[item.id] === undefined ? at : -1
    standAt(t('Question {n} of {total}', { n: at + 1, total: shownItems.length }))
    const turn = (/** @type {number} */ to) => {
      this.#at = to
      this.update()
      this.focusHead()
    }
    return step([
      h(
        'h3',
        { tabindex: '-1' },
        retry ? t('Tell again only the items marked wrong') : t('Check it against the record')
      ),
      (retry || at === 0) && h('p', null, howToMark(retry)),
      this.#besideTold(telling, item, retry),
      actions(
        at > 0 && choice({ key: 'previous', label: t('Back'), onPress: () => turn(at - 1) }),
        choice({
          key: 'next',
          primary: true,
          disabled: waits >= 0,
          why: t('Mark every item, from item {n}.', { n: waits + 1 }),
          label: last ? t('Done') : t('Next'),
          onPress: () => (last ? send({ t: retry ? 'retry-done' : 'judge', life }) : turn(at + 1))
        })
      )
    ])
  }

  /**
   * The item in view with the telling beside it, or above it on a narrow screen.
   * @param {import('../core/decode.logic.js').Telling} telling
   * @param {Told | undefined} item
   * @param {boolean} retry
   */
  #besideTold(telling, item, retry) {
    const told = !retry && telling.text.trim()
    return h(
      'div',
      { class: told ? 'lrn-bio-cols' : undefined },
      told &&
        h(
          'div',
          {
            class: 'lrn-bio-told-col',
            role: 'region',
            'aria-labelledby': 'au-told-name',
            tabindex: '0'
          },
          h('p', { class: 'lrn-ss-note', id: 'au-told-name' }, t('What you told')),
          h('p', { class: 'lrn-bio-told' }, telling.text)
        ),
      h('ol', { class: 'lrn-bio-items' }, item && this.#item(telling, item, retry))
    )
  }

  /**
   * One item of the record to mark; told again, it stays covered until the learner has told it
   * and asks to see it.
   * @param {import('../core/decode.logic.js').Telling} telling
   * @param {Told} i
   * @param {boolean} retry
   */
  #item(telling, i, retry) {
    const life = this.life
    const c = counts(i, life)
    if (retry && !telling.shown?.includes(i.id))
      return h(
        'li',
        { key: i.id },
        h('p', { class: 'lrn-ss-note' }, c.what),
        actions(
          choice({
            label: [t('Show the item'), h('span', { class: 'sr-only' }, ': ', c.what)],
            onPress: () => {
              send({ t: 'retry-show', life, item: i.id })
              this.focusSoon(`#au-said-${CSS.escape(i.id)}`)
            }
          })
        )
      )
    const marks = mark({
      when: c.by,
      name: `mark-${i.id}`,
      labelledBy: `au-said-${i.id} au-say-${i.id}`,
      value: telling.marks[i.id] ?? null,
      onChange: right => send({ t: 'mark', life, item: i.id, right })
    })
    return h(
      'li',
      { key: i.id },
      h('p', { class: 'lrn-ss-note', id: `au-said-${i.id}`, tabindex: '-1' }, c.what),
      c.say.map(([field, text], k) =>
        h(
          'p',
          { key: field, class: 'lrn-bio-say', id: k ? undefined : `au-say-${i.id}` },
          t('{field}: {text}', { field, text: text ?? '' })
        )
      ),
      marks
    )
  }
}
customElements.define('augustus-recall', AugustusRecall)

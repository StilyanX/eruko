// Hides: the life's page and which screen it shows. It shows the item the work list names, under
// the last telling's mark while it may still be changed. The page's title is the life's, with the
// lesson in hand; its one section is named for a screen reader alone, since each screen has its own
// heading.
import { COURSE } from '../core/course.gen.js'
import { lifeId } from '../core/decode.logic.js'
import { UNIT } from '../core/entry.logic.js'
import { stepOf } from '../core/lesson.logic.js'
import { learningNow, lifeAction } from '../core/next.logic.js'
import { livesStore, record, send } from '../core/session.dom.js'
import { dayName } from '../../../kernel/days.logic.js'
import { unreachable } from '../../../kernel/invariant.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { clock, today } from '../../../parts/clock.dom.js'
import { placeSaid, standAt, standing } from '../../../parts/letter.dom.js'
import '../../../parts/study-page.element.js'
import { actions, choice } from '../../../parts/study.dom.js'
import { Screen, h } from '../../../parts/view.dom.js'
import './end-level.element.js'
import './lesson.element.js'
import './level-check.element.js'
import './next-life.element.js'
import './pair.element.js'
import './recall.element.js'
import './stuck.element.js'

/**
 * The item in hand, on the life's page.
 * @param {import('../core/next.logic.js').Action} action
 */
function todayView(action) {
  switch (action.kind) {
    case 'recall':
      return h('augustus-recall', { key: `recall-${action.life}`, '.life': action.life })
    case 'end':
      return h('augustus-end-level', { key: `end-${action.life}`, '.life': action.life })
    case 'lesson':
      return h('augustus-lesson', {
        key: `${action.life}-${action.lesson}`,
        '.life': action.life,
        '.n': action.lesson
      })
    case 'pair':
      return h('augustus-pair', { key: `pair-${action.shape}`, '.shape': action.shape })
    case 'stuck':
      return h('augustus-stuck', { '.life': action.life })
    // The level check is recorded on arrival; its result stays above the next-life checklist.
    case 'level':
    case 'next-life':
      return [
        // A life closed as stuck has no last lesson, so no level check.
        !record().lives[action.life]?.stuck &&
          h('augustus-level-check', { key: `level-${action.life}`, '.life': action.life }),
        h('augustus-next-life', { key: `next-${action.life}`, '.life': action.life })
      ]
    case 'none':
      return h(
        'p',
        null,
        t('No life is in hand, because your record names a life this course does not hold.')
      )
    default:
      return unreachable(action)
  }
}

/**
 * Over the next item, the telling last marked all right, with the date it set, and the way to
 * change the mark (session.logic.js), on its own day until the next item is answered. It is no
 * step of its own, so Enter and the focus after a press go to the item under it.
 * @param {import('../core/decode.logic.js').LivesRecord} s
 */
function lastMarkView(s) {
  const m = s.lastMark
  if (!m || m.day !== today()) return null
  const r = s.recall[m.life]
  const right =
    !learningNow(r) && r?.next
      ? t('Every item right. It comes back on {day}.', { day: dayName(r.next) })
      : t('Every item right.')
  return h(
    'div',
    { key: 'last-mark' },
    h('p', null, right),
    actions(
      choice({
        label: t('Change the last mark to Wrong'),
        onPress: () => send({ t: 'change-mark', life: m.life })
      })
    )
  )
}

/**
 * Over the next item, on the day it was done, the end level's round with its keys and its line.
 * @param {import('../core/decode.logic.js').LivesRecord} s
 * @param {import('../core/next.logic.js').Action} action
 */
function roundDoneView(s, action) {
  const life = lifeId(COURSE.lives[0]?.id ?? '')
  const round = s.lives[life]?.end?.round
  if (action.kind === 'end' || round?.done !== today()) return null
  return h('augustus-end-level', { key: `done-${life}`, '.life': life })
}

/**
 * Where the item in hand stands, in the bar and to who hears the page: the lesson with its step, or
 * what the screen is. Each screen read is a step, and so is each part of the work after them. A
 * telling says its own place, its items counted as they are judged (recall.element.js).
 * @param {import('../core/next.logic.js').Action} action
 */
function placeOf(action) {
  switch (action.kind) {
    case 'lesson': {
      const { n, total } = stepOf(record(), action)
      return t('{title}, step {n} of {total}', { title: t('Lesson {n}', { n: action.lesson + 1 }), n, total })
    }
    case 'recall':
      return placeSaid() || t('Tell the whole life')
    case 'end':
      return t('End level')
    case 'pair':
      return t('Compare two lives')
    case 'level':
    case 'next-life':
      return t('The next life')
    case 'stuck':
    case 'none':
      return UNIT.title
    default:
      return unreachable(action)
  }
}

/**
 * The page's one section: the item in hand.
 * @param {import('../core/next.logic.js').Action} action
 */
function configOf(action) {
  const name = placeOf(action)
  return {
    title: name,
    sections: [
      {
        id: 'au-today',
        title: name,
        content: [lastMarkView(record()), roundDoneView(record(), action), todayView(action)]
      }
    ]
  }
}

export class AugustusLife extends Screen {
  slug = ''

  setup() {
    this.watch(livesStore())
    this.watch(clock)
    this.watch(standing)
    // An older Eruko once put a sample in the record.
    if (record().sample) send({ t: 'drop-sample' })
  }

  view() {
    const action = lifeAction(record(), COURSE, today())
    const config = configOf(action)
    if (action.kind !== 'recall') standAt(config.title)
    return h('ae-study-page', { '.slug': this.slug, '.config': config })
  }
}
customElements.define('augustus-life', AugustusLife)

export const TAG = 'augustus-life'

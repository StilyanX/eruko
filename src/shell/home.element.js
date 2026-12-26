// Hides: Home: one course, one number and one button. The course the day goes on with (the unit
// begun with the fewest items due) stands with its sign, filled by the lessons done as on its page;
// the other courses with something due are rows. With nothing due it says when something comes back
// and starts the next lesson. Before any course is begun it offers the first
// one, the way to the others, answers kept elsewhere and the language.
import { UNITS } from './registry.js'
import { leastWork, lessonState, unitToday } from './unit-view.js'
import { DUE_FIRST, answeredToday, dayOf, firstReturn, lastDay, nextReturn, onDay, reviewWord } from './day.logic.js'
import { DAY } from '../kernel/days.logic.js'
import { clock, today } from '../parts/clock.dom.js'
import { bigSign, daySign, smallSign } from '../parts/sign.dom.js'
import { chevron } from '../parts/icons.dom.js'
import { Screen, coded, fill, h } from '../parts/view.dom.js'
import '../parts/plan.element.js'
import { t, tn } from '../kernel/text.logic.js'
import { recordState } from '../record/index.js'
import { health } from '../record/store.js'
import { recordsNow, watchRecords } from './records.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'
import { chips } from './cards.element.js'
import { viewOf } from './views.js'

/** @typedef {ReturnType<typeof unitToday> & { unit: import('../kernel/pages.logic.js').Unit }} UnitNow */

/**
 * The count in the sign: what is left of the day.
 * @param {{ now: number, more: number }} day
 */
const countOf = ({ now, more }) =>
  fill(more ? tn('{count} question for now', '{count} questions for now', { n: now }) : tn('{count} question left today', '{count} questions left today', { n: now }), { count: h('b', null, now) })

/**
 * What the main button does, in full, for who hears it without the picture beside it.
 * @param {string} course
 * @param {{ now: number, more: number } | null} day
 * @param {number} review how many it reviews
 */
function sayGo(course, day, review) {
  if (review) return `${reviewWord(review)}, ${course}`
  if (!day?.now) return t('Continue {course}', { course })
  const { now, more } = day
  if (more) return t('Continue {course}, {n} questions for now', { course, n: now })
  return tn('Continue {course}, {n} question left today', 'Continue {course}, {n} questions left today', { course, n: now })
}

/**
 * The courses begun, each as it stands today.
 * @param {ReturnType<typeof recordsNow>} records
 * @param {string} day
 * @returns {UnitNow[]}
 */
const begunNow = (records, day) => UNITS.map(unit => ({ unit, ...unitToday(viewOf(unit.slug), unit, records, day) })).filter(u => u.begun)

export class ShellHome extends Screen {
  setup() {
    watchRecords(this)
    this.watch(health)
    this.watch(clock)
  }

  view() {
    const records = recordsNow()
    const day = today()
    const begun = begunNow(records, day)
    if (!begun.length) return first(records, day)
    const lost = recordState().state === 'unsaved'
    const main = leastWork(begun)
    const shown = main ?? resting(begun, records, day)
    const { unit } = shown
    setTitle(t('Home'))
    const view = viewOf(unit.slug)
    const done = answeredToday(view, records, day)
    const ofDay = main && !lost ? dayOf(main.due + main.fresh, done) : null
    const review = main?.due ? (ofDay?.now ?? 0) : 0
    const rows = begun.filter(u => u !== shown && u.next && u.due + u.fresh > 0)
    const tested = begun.find(u => u.test)
    const way = main ? main.next : (shown.test ?? shown.next)
    const words = lost ? LOST() : main ? mainWords(ofDay, done, begun, main, records, day) : restWords(begun, day, Boolean(shown.test))
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st home' },
      h(
        'div',
        { class: 'st-lead' },
        titleOf(unit),
        words && h('p', null, words),
        !main && way && !shown.test && h('p', { class: 'st-what', lang: 'lang' in way ? way.lang : undefined }, coded(way.title))
      ),
      stage(unit, lessonState(view.rows(records, day)), ofDay, main ? way : null),
      h(
        'div',
        { class: 'st-more' },
        h(
          'ul',
          { class: 'rows' },
          rows.map(u => dueRow(u, lost)),
          main && tested?.test && rowTo(tested.test.to, tested.test.title, tested.unit.sign),
          shown.test && !main && shown.next && rowTo(shown.next.to, t('Start: {lesson}', { lesson: shown.next.title }))
        ),
        !ofDay?.now && !lost && h('ae-plan', { '.slug': unit.slug })
      ),
      h(
        'div',
        { class: 'st-act' },
        h(
          'a',
          {
            class: 'btn btn-primary',
            href: linkTo(way ? way.to : '/explore'),
            'aria-label': main ? sayGo(unit.title, ofDay, review) : undefined
          },
          review ? reviewWord(review) : main ? t('Continue') : !way ? t('Courses') : shown.test ? way.title : t('Start', undefined, 'begin a lesson')
        )
      )
    )
  }
}
customElements.define('shell-home', ShellHome)

/**
 * Home before any course is begun: the first course, one press away.
 * @param {ReturnType<typeof recordsNow>} records
 * @param {string} day
 */
function first(records, day) {
  setTitle(t('Home'))
  const [unit] = UNITS
  if (!unit) return h('main', { id: 'main', tabindex: '-1' })
  const way = unitToday(viewOf(unit.slug), unit, records, day).next ?? { to: `/${unit.slug}` }
  return h(
    'main',
    { id: 'main', tabindex: '-1', class: 'st home home-first' },
    h('div', { class: 'st-lead' }, h('h1', null, unit.title), h('p', null, unit.line)),
    h(
      'div',
      { class: 'st-stage', 'aria-hidden': 'true' },
      h('a', { class: 'day', href: linkTo(way.to), tabindex: '-1' }, bigSign(unit.sign, '.', 1))
    ),
    h('div', { class: 'st-more' }, h('ul', { class: 'rows' }, rowTo('/explore', t('Choose another course'))), chips()),
    h('div', { class: 'st-act' }, h('a', { class: 'btn btn-primary', href: linkTo(way.to) }, t('Start', undefined, 'begin a lesson')))
  )
}

/** Home says a record that cannot be saved itself, so the note above the page is hidden here. */
const LOST = () =>
  t('Your progress cannot be saved on this device. You can still study, but your answers will not be kept after you close Eruko.')

/**
 * What stands under the course's name while something is due: the day's 20 are done, or another
 * course is done and the day goes on here.
 * @param {ReturnType<typeof dayOf> | null} ofDay
 * @param {number} done
 * @param {UnitNow[]} begun
 * @param {UnitNow} main
 * @param {import('../kernel/pages.logic.js').UnitRecords} records
 * @param {string} day
 */
function mainWords(ofDay, done, begun, main, records, day) {
  if (ofDay && !ofDay.now) return t('{n} done. The rest can wait.', { n: done })
  if (done) return null
  const over = begun.find(u => u !== main && !(u.due + u.fresh) && answeredToday(viewOf(u.unit.slug), records, day))
  if (over) return t('{course} is done for today.', { course: over.unit.title })
  return firstReturn(main.unit, records, day) && main.due > 0 ? DUE_FIRST : null
}

/**
 * The panel: the course's sign, filled by its lessons done, and a second way to go on. The button says it,
 * so the panel is hidden from who hears the page.
 * @param {import('../kernel/pages.logic.js').Unit} unit
 * @param {string} state
 * @param {ReturnType<typeof dayOf> | null} ofDay
 * @param {{ to: string } | null} way
 */
function stage(unit, state, ofDay, way) {
  const picture = ofDay?.now
    ? daySign(unit.sign, state, h('p', { class: 'day-left' }, countOf(ofDay)))
    : bigSign(unit.sign, state, 'course')
  return h(
    'div',
    { class: 'st-stage', 'aria-hidden': 'true' },
    way ? h('a', { class: 'day', href: linkTo(way.to), tabindex: '-1' }, picture) : h('div', { class: 'day' }, picture)
  )
}

/** Another course with something due. @param {UnitNow} now @param {boolean} lost no counts: nothing can be saved */
const dueRow = ({ unit, due, fresh, next }, lost) => {
  const n = Math.min(DAY, due + fresh)
  const label = lost ? unit.title : tn('{course}, {n} question for today', '{course}, {n} questions for today', { course: unit.title, n })
  return h(
    'li',
    { key: unit.slug },
    h(
      'a',
      { href: linkTo(next?.to ?? `/${unit.slug}`), 'aria-label': label },
      smallSign(unit.sign),
      h(
        'span',
        null,
        h('b', null, unit.title),
        !lost && [' ', h('i', null, due + fresh > DAY ? t('{n} for now', { n }) : t('{n} due', { n }))]
      ),
      chevron()
    )
  )
}

/** The course's name, which opens its page. @param {import('../kernel/pages.logic.js').Unit} unit */
const titleOf = ({ slug, title }) =>
  h('h1', null, h('a', { href: linkTo(`/${slug}`), 'aria-label': t('{course}, the course', { course: title }) }, title))

/** @param {string} to @param {string} text @param {import('../kernel/pages.logic.js').Sign} [sign] */
const rowTo = (to, text, sign) =>
  h('li', { key: to }, h('a', { href: linkTo(to) }, sign && smallSign(sign), h('span', null, h('b', null, coded(text))), chevron()))

/**
 * The course Home shows with nothing due: one with a section test open, else the one studied last.
 * @param {UnitNow[]} begun
 * @param {import('../kernel/pages.logic.js').UnitRecords} records
 * @param {string} day
 */
function resting(begun, records, day) {
  const last = (/** @type {UnitNow} */ u) => lastDay(records[u.unit.parts[0]?.name ?? ''], day)
  const open = begun.filter(u => u.next || u.test)
  const [first = begun[0]] = open
    .slice()
    .sort((a, b) => Number(Boolean(b.test)) - Number(Boolean(a.test)) || (last(b) > last(a) ? 1 : last(b) < last(a) ? -1 : 0))
  if (!first) throw new Error('Home rests only with a course begun.')
  return first
}

/**
 * Nothing due: said, with what comes back next and when.
 * @param {UnitNow[]} begun
 * @param {string} day
 * @param {boolean} test
 */
function restWords(begun, day, test) {
  const back = nextReturn(
    begun.flatMap(u => u.dated),
    day
  )
  const none = test ? t('No daily questions due.') : t('Nothing due today.')
  return back
    ? `${none} ${tn('{n} question comes back {day}.', '{n} questions come back {day}.', { n: back.n, day: onDay(back.day, day) })}`
    : none
}

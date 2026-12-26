// Hides: a course's page, the same for every course: its name, its sign filled by the lessons
// done, and one button: review what is due, or start the next lesson. Its query names what else
// it shows: `?view=all` every lesson and what the course has beside them (lessons.dom.js), an address,
// so Back leads out of it.
import { unitBySlug } from './registry.js'
import { DUE_FIRST, answeredToday, dayOf, firstReturn, reviewWord } from './day.logic.js'
import { besideLessons, doneOf, lessonsOf, lessonState, unitToday } from './unit-view.js'
import { clock, today } from '../parts/clock.dom.js'
import { chevron } from '../parts/icons.dom.js'
import { bigSign } from '../parts/sign.dom.js'
import { Screen, coded, h } from '../parts/view.dom.js'
import { t, tn } from '../kernel/text.logic.js'
import { recordsNow, watchRecords } from './records.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'
import { viewOf } from './views.js'
import { failure } from './failure.element.js'
import { lessonList } from './lessons.dom.js'

/**
 * A row that opens a place.
 * @param {{ to: string, name: string, before?: string, state?: string | undefined, lang?: string | undefined }} row
 */
const row = ({ to, name, before, state, lang }) =>
  h(
    'li',
    { key: name },
    h(
      'a',
      { href: linkTo(to) },
      h('span', null, before && [h('i', null, before), ' '], h('b', { lang }, coded(name)), state && [' ', h('i', null, state)]),
      chevron()
    )
  )

/**
 * The main button's word: the day's part of what waits there, else a lesson, else the rest of the pile.
 * @param {number} now
 * @param {number} due
 * @param {boolean} lesson
 */
function wayWord(now, due, lesson) {
  if (now) return reviewWord(now)
  return lesson || !due ? t('Start', undefined, 'begin a lesson') : t('Review')
}

/** A page's one main button. @param {string} to @param {string} words */
const go = (to, words) => h('a', { class: 'btn btn-primary', href: linkTo(to) }, words)

export class ShellCourse extends Screen {
  slug = ''

  setup() {
    watchRecords(this)
    this.watch(clock)
  }

  /** The address changed its query: another view of the same course. */
  reread() {
    this.update()
    requestAnimationFrame(() => {
      const h1 = this.querySelector('h1')
      if (!h1) return
      scrollTo(0, 0)
      h1.tabIndex = -1
      h1.focus({ preventScroll: true })
    })
  }

  view() {
    const unit = unitBySlug[this.slug]
    if (!unit) return h('div', { ref: (/** @type {Element} */ el) => el.replaceWith(failure('not-found')) })
    const view = viewOf(this.slug)
    const records = recordsNow()
    const day = today()
    const rows = view.rows(records, day)
    const now = unitToday(view, unit, records, day)
    const shown = new URL(location.href).searchParams.get('view')
    const sections = rows.sections ?? unit.sections ?? []
    if (shown === 'all' && sections.length)
      return lessonList(unit, { ...rows, sections }, now.next, besideLessons(unit, rows, now.dated, day))
    return this.#course(unit, view, records, rows, now)
  }

  /**
   * @param {import('../kernel/pages.logic.js').Unit} unit
   * @param {import('../kernel/pages.logic.js').View} view
   * @param {import('../kernel/pages.logic.js').UnitRecords} records
   * @param {import('../kernel/pages.logic.js').Rows} rows
   * @param {ReturnType<typeof unitToday>} now
   */
  #course(unit, view, records, rows, { due, fresh, next, test }) {
    setTitle(unit.title)
    const { items } = rows
    const done = doneOf(items)
    const n = lessonsOf(rows)
    const lesson = lessonAhead(rows)
    // The day's part of what is due; that done, the next lesson, and with none left the rest.
    const answered = answeredToday(view, records, today())
    const { now } = dayOf(due, answered)
    const way = now ? next : (lesson ?? next)
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st course' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/explore') }, chevron(), t('Courses')),
        h('h1', null, unit.title),
        !now && way && h('p', { class: 'st-what', lang: way.lang }, coded(way.title))
      ),
      h(
        'div',
        { class: 'st-stage' },
        bigSign(unit.sign, lessonState(rows), 'course'),
        h(
          'p',
          { class: 'course-count' },
          n ? tn('{done} of {n} lesson done', '{done} of {n} lessons done', { done, n }) : view.place(records)
        )
      ),
      h(
        'div',
        { class: 'st-more' },
        h(
          'ul',
          { class: 'rows' },
          now > 0 &&
            lesson &&
            row({
              to: lesson.to,
              before: t('Next:', undefined, 'the lesson to do next, before its name'),
              name: lesson.title,
              lang: lesson.lang
            }),
          test && row({ to: test.to, name: test.title }),
          items.length > 0 && row({ to: `/${unit.slug}?view=all`, name: t('All lessons') })
        ),
        [
          t('Not yet checked by anyone outside Eruko.'),
          rows.missing,
          now > 0 && lesson && firstReturn(unit, records, today()) && DUE_FIRST,
          unit.note
        ].map(line => line && h('p', { key: line, class: 'st-note' }, line))
      ),
      way && h('div', { class: 'st-act' }, go(way.to, wayWord(now && dayOf(due + fresh, answered).now, due, lesson !== null)))
    )
  }
}
customElements.define('shell-course', ShellCourse)

/**
 * The next lesson: the page the course needs first, else the first row of the course that opens,
 * is not done and is not a look; none while the row in hand has nothing to take today.
 * @param {import('../kernel/pages.logic.js').Rows} rows
 */
function lessonAhead({ lead, items }) {
  const it = lead && !lead.done ? lead : items.find(x => x.to && !x.done && !x.look)
  return it?.to && !it.idle ? { to: it.to, title: it.title, lang: it.lang } : null
}

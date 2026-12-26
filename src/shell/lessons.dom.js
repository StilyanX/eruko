// Hides: every lesson of a course: its parts in one list, and the open part's lessons on the panel
// beside it, on a phone in place under it. Up and Down walk a list, Right goes into a part, Left
// comes back, and Escape returns to the course. The open part is kept in
// the history entry, so Back from a lesson returns to it.
import { doneOf, lessonsOf, lockNote, testName } from './unit-view.js'
import { chevron } from '../parts/icons.dom.js'
import { coded, h } from '../parts/view.dom.js'
import { t, tn } from '../kernel/text.logic.js'
import { entryState, keepInEntry, linkTo } from './router.js'
import { setTitle } from './title.js'

const monitor = matchMedia('(min-width: 62.5em)')

/**
 * One lesson: its name, and at its end that it is next, what it is waiting for, or its own word.
 * @param {import('../kernel/pages.logic.js').Item} it
 * @param {boolean} next
 * @param {number} before
 */
function lesson(it, next, before) {
  const state = next ? t('Next', undefined, 'the row to do next') : (it.state ?? lockNote(it, before))
  const words = [h('span', { lang: it.lang }, coded(it.title)), state && h('i', null, ` ${state}`)]
  const fresh = it.done ? 'lessons-done' : next || it.begun ? undefined : 'lessons-fresh'
  return h(
    'li',
    { key: it.key },
    it.to
      ? h(
          'a',
          {
            href: linkTo(it.to),
            class: next ? 'lessons-next' : fresh,
            'aria-current': next ? 'step' : null
          },
          words
        )
      : h('p', { class: fresh }, words)
  )
}

/** Mark which edges of a scrolling list have more behind them. @param {Element} list */
function edges(list) {
  list.toggleAttribute('data-up', list.scrollTop > 2)
  list.toggleAttribute('data-down', list.scrollTop + list.clientHeight < list.scrollHeight - 2)
}

/** The open part and the next lesson stand in the middle of their lists. @param {Element} details */
function settle(details) {
  const list = details.querySelector('ul')
  /** @type {[Element | null, Element | null][]} */
  const pairs = [
    [details.parentElement, details.firstElementChild],
    [list, details.querySelector('.lessons-next')]
  ]
  for (const [box, at] of pairs)
    if (box && at && monitor.matches)
      box.scrollTop +=
        at.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + at.getBoundingClientRect().height / 2
  for (const [box] of pairs) if (box) edges(box)
}

/** @param {ToggleEvent & { currentTarget: Element }} e */
function opened({ currentTarget: details }) {
  if (!details.hasAttribute('open')) return
  const [box, list] = [details.parentElement, details.querySelector('ul')]
  if (box) edges(box)
  if (list) edges(list)
  keepInEntry({ part: Number(details.id.slice('part-'.length)) })
  if (monitor.matches) return
  const top = details.getBoundingClientRect().top
  if (top < 0) scrollBy(0, top)
}

/** @param {KeyboardEvent} e */
function walk(e) {
  const main = e.currentTarget
  const at = document.activeElement
  if (!(main instanceof Element) || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape')
    return void main.querySelector('.st-back')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  const details = at?.closest('details')
  if (!at || !details) return
  const part = at.matches('summary')
  const list = [...(part ? main.querySelectorAll('summary') : details.querySelectorAll('.lessons-open a'))]
  const i = list.indexOf(at)
  /** @type {Record<string, Element | null | undefined>} */
  const to = {
    ArrowDown: list[i + 1],
    ArrowUp: list[i - 1],
    Home: list[0],
    End: list.at(-1),
    ...(part
      ? {
          ArrowRight: details.querySelector('.lessons-next') ?? details.querySelector('.lessons-open a')
        }
      : { ArrowLeft: details.querySelector('summary') })
  }
  const next = to[e.key]
  if (!(next instanceof HTMLElement)) return
  e.preventDefault()
  if (part && e.key === 'ArrowRight') details.open = true
  next.focus()
  if (next.matches('summary') && monitor.matches && next.parentElement instanceof HTMLDetailsElement) next.parentElement.open = true
}

/**
 * One part of the list: its lessons, numbered on from `before`, and what stands after them.
 * @typedef {{ title: string, before: number, own: readonly import('../kernel/pages.logic.js').Item[], ends: readonly import('../kernel/pages.logic.js').Item[], lead?: import('../kernel/pages.logic.js').Item | undefined, later?: number, state?: string | undefined }} Part
 */

/**
 * One part: its row in the list of parts, and its lessons on the panel.
 * @param {Part} part
 * @param {number} i
 * @param {import('../kernel/pages.logic.js').Item | undefined} next
 * @param {boolean} open
 */
function part({ title, before, own, ends, lead, later = 0, state }, i, next, open) {
  const done = doneOf(own)
  const here = next !== undefined && (next === lead || own.includes(next))
  // A part with no lesson of the course has nothing to count: it says what waits there.
  const count = own.length ? t('{done} of {n} done', { done, n: own.length + later }) : state
  return h(
    'details',
    {
      key: i,
      id: `part-${i + 1}`,
      name: 'part',
      ref: (/** @type {Element} */ el) => {
        if (!open) return
        el.setAttribute('open', '')
        void document.fonts.ready.then(() => requestAnimationFrame(() => settle(el)))
      },
      ontoggle: opened
    },
    h(
      'summary',
      {
        class: own.some(it => it.done || it.begun) || !own.length ? undefined : 'lessons-fresh',
        // On a monitor one part is always open.
        onclick: (/** @type {MouseEvent} */ e) => {
          if (monitor.matches && e.currentTarget instanceof Element && e.currentTarget.parentElement?.hasAttribute('open'))
            e.preventDefault()
        }
      },
      h('h2', null, title),
      count && h('i', { class: 'lessons-count' }, count),
      here && h('i', { class: 'lessons-here' }, t('Next', undefined, 'the row to do next')),
      chevron()
    ),
    h(
      'div',
      { class: 'lessons-open' },
      h('p', { class: 'lessons-name', 'aria-hidden': 'true' }, title, own.length > 0 && [' ', h('i', null, count)]),
      h(
        'ul',
        {
          onscroll: (/** @type {Event} */ e) => e.currentTarget instanceof Element && edges(e.currentTarget),
          // The toggle event comes late: a lesson opened at once would leave before the part is kept.
          onclick: () => keepInEntry({ part: i + 1 })
        },
        lead && lesson(lead, lead === next, 0),
        own.map((it, j) => lesson(it, it === next, before + j)),
        later > 0 &&
          h(
            'li',
            { key: 'later' },
            h('p', null, tn('{n} more. Each opens after the one before.', '{n} more. Each opens after the one before.', { n: later }))
          ),
        ends.map(it => lesson(it, false, before + own.length))
      )
    )
  )
}

/**
 * The list of every lesson, as the course's page shows it at `?view=all`.
 * @param {import('../kernel/pages.logic.js').Unit} unit
 * @param {import('../kernel/pages.logic.js').Rows & { sections: readonly import('../kernel/pages.logic.js').Section[] }} rows
 * @param {{ to: string } | null} way where the course goes on
 * @param {ReturnType<typeof import('./unit-view.js').besideLessons>} beside what the course has beside its lessons
 */
export function lessonList(unit, rows, way, { facts, last }) {
  const { lead, items, ends = {}, later = 0, sections } = rows
  /** @param {import('../kernel/pages.logic.js').Section} s @param {number} i */
  const testsOf = (s, i) => (ends[i] ?? []).map(it => ({ ...it, title: testName(it.title, s.title) }))
  /** @type {Part[]} */
  const parts = [
    ...(facts
      ? [
          {
            title: facts.title,
            before: 0,
            own: [],
            ends: [{ ...facts, title: t('Addition, subtraction, multiplication, division') }],
            state: facts.state
          }
        ]
      : []),
    ...sections.map((s, i) => ({
      title: s.title,
      before: s.first - 1,
      own: items.slice(s.first - 1, s.last),
      lead: i ? undefined : lead,
      ...(i === sections.length - 1 ? { later, ends: [...testsOf(s, i), ...last] } : { ends: testsOf(s, i) })
    }))
  ]
  setTitle(t('All lessons'), unit.title)
  const next =
    lead && !lead.done
      ? lead
      : (items.find(it => it.to && it.to === way?.to && !it.done) ?? items.find(it => it.to && !it.done && !it.look))
  const asked = Number(entryState().part ?? 0) - 1
  const at = parts[asked]
    ? asked
    : Math.max(
        facts ? 1 : 0,
        parts.findIndex(p => p.own.some(it => it === next))
      )
  return h(
    'main',
    { id: 'main', key: 'all', tabindex: '-1', class: 'lessons', onkeydown: walk },
    h('a', { class: 'st-back', href: linkTo(`/${unit.slug}`) }, chevron(), unit.title),
    h('h1', null, t('All lessons')),
    h(
      'p',
      { class: 'lessons-total' },
      tn('{done} of {n} lesson done', '{done} of {n} lessons done', {
        done: doneOf(items),
        n: lessonsOf(rows)
      })
    ),
    h(
      'div',
      {
        class: 'lessons-parts',
        onscroll: (/** @type {Event} */ e) => e.currentTarget instanceof Element && edges(e.currentTarget)
      },
      parts.map((p, i) => part(p, i, next, i === at))
    )
  )
}

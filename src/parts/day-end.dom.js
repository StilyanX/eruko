// Hides: how a day of questions ends: what was right and wrong, the course's sign filled by it, what
// is asked again tomorrow, and the one way on, Home; beside it, for who
// wants more, the course's mixed practice. It is the only screen of a course's pages with
// the large sign. A day with nothing to ask is a line in its place.
import { t } from '../kernel/text.logic.js'
import { chevron } from './icons.dom.js'
import { linkTo } from './links.dom.js'
import { pageAt } from './page-index.dom.js'
import { practiceOf } from './maths-steps.dom.js'
import { bigSign } from './sign.dom.js'
import { actionsAs, choice, slugNow, studyStore } from './study.dom.js'
import { fill, h } from './view.dom.js'
import './plan.element.js'

/** The mark of a state beside its count, as the sign shows it. @param {'d' | 'x'} state */
const swatch = state =>
  h(
    'svg',
    { class: 'q-swatch', viewBox: '0 0 30 30', 'aria-hidden': 'true' },
    state === 'd'
      ? h('path', { d: 'M0 0H30V30H0z', class: 'sign-kept' })
      : h('path', { d: 'M-4 14 14 -4M-4 29 29 -4M1 34 34 1M16 34 34 16', class: 'sign-line' }),
    h('path', { d: 'M0 0H30V30H0z', class: 'sign-line' })
  )

/**
 * The way to more questions, never the main button: on with this page (`onMore`), named after the
 * practice where the page is that; else, once a lesson is done, the course's mixed practice.
 * @param {(() => void) | undefined} onMore
 */
function moreWay(onMore) {
  const to = `${pageAt(slugNow())?.unit.slug}/mixed-practice`
  const title = pageAt(to)?.title
  const here = slugNow() === to
  if (onMore) return choice({ label: (here && title) || t('Go on'), onPress: onMore })
  const begun = Object.keys(practiceOf(studyStore()).retired ?? {}).length > 0
  return title && !here && begun && h('a', { class: 'btn', href: linkTo(`/${to}`) }, title)
}

/**
 * `notes` are further lines under the counts, the first of them the heading where nothing was
 * counted; `rows` what is asked again, each leading to its lesson where it has one, under `again`.
 * @param {{
 *   right: number,
 *   wrong: number,
 *   state: import('./sign.dom.js').State,
 *   notes?: readonly string[],
 *   rows?: readonly Readonly<{ to?: string, title: string, note?: string }>[],
 *   again?: string,
 *   onMore?: (() => void) | undefined,
 *   onFinish?: () => void
 * }} p
 */
export function dayEnd({ right, wrong, state, notes = [], rows = [], again = t('Asked again tomorrow'), onMore, onFinish }) {
  const unit = pageAt(slugNow())?.unit
  const list = [...new Map(rows.map(r => [r.to ?? r.title, r])).values()]
  const said = right + wrong ? notes : notes.slice(1)
  return h(
    'div',
    { key: 'end', class: 'lrn-ss q-end' },
    h(
      'h2',
      { tabindex: '-1', 'data-end': '' },
      !(right + wrong) && notes[0],
      right > 0 && h('span', null, swatch('d'), t('{n} right.', { n: right })),
      wrong > 0 && h('span', null, swatch('x'), t('{n} wrong.', { n: wrong }))
    ),
    said.map(n => h('p', { key: n, class: 'q-note' }, n)),
    h('div', { class: 'q-sign', 'aria-hidden': 'true' }, unit && bigSign(unit.sign, state, 1 - 1 / (state.length || 1))),
    list.length > 0 && [
      h('h3', { key: 'again' }, again),
      h(
        'ul',
        { key: 'rows', class: 'rows' },
        list.map(({ to, title, note }) =>
          h(
            'li',
            { key: to ?? title },
            to ? h('a', { href: linkTo(to) }, h('span', null, title), chevron()) : h('p', { class: 'row' }, h('span', null, title, note && [' ', h('i', null, note)]))
          )
        )
      )
    ],
    unit && h('ae-plan', { key: 'plan', '.slug': unit.slug }),
    actionsAs(
      'end',
      moreWay(onMore),
      h('a', { class: 'btn btn-primary lrn-ss-primary', href: linkTo('/'), onclick: onFinish }, t('Finish'))
    )
  )
}

/**
 * The line that stands for a day with nothing asked yet: started, or with nothing yet to practise.
 * @param {import('../kernel/practice.logic.js').PracticeRecord} record
 */
export function emptyDay(record) {
  // A learner who has answered a problem or finished a kind has begun: the empty page says so.
  const started = Object.keys(record.list ?? {}).length > 0 || Object.keys(record.retired ?? {}).length > 0
  const unit = pageAt(slugNow())?.unit
  return h(
    'p',
    { key: 'empty', class: 'q-ask', tabindex: '-1', 'data-end': '' },
    started
      ? t('Nothing left today. Each kind comes back on its date.')
      : t('Nothing to practise now. Problems of a kind come here after you solve that kind alone. Each kind comes back on its date.'),
    !started && unit && [' ', fill(t('Open {unit}.'), { unit: h('a', { href: linkTo(`/${unit.slug}`) }, unit.title) })]
  )
}

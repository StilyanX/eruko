// Hides: the work list's screens that are no study item: the Contest screen (the next rated
// contest's name and start in the learner's own time, and on its day the whole plan), the record
// pasted the day after, the Reading screen of gate 2, Setup still to do, the runtime change step
// under way, and nothing left.
import { linkTo } from '../../../parts/links.dom.js'
import { actionsAs, choice } from '../../../parts/study.dom.js'
import { fill, h } from '../../../parts/view.dom.js'
import { dayName } from '../../../kernel/days.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { NO_PROGRAMS, laterDate, readsOnly } from '../core/next.logic.js'
import { readingLines } from '../core/readings.logic.js'
import { HOME, away, cppView, heading, seriesName, startText } from '../core/screens.dom.js'

/**
 * The Contest screen: the series, its start in the stored zone, and the server's list of
 * contests, where its page is (the record holds no contest number).
 * @param {import('../core/decode.logic.js').Server} server
 */
export const contest = server => [
  heading(t('Contest')),
  h(
    'p',
    { key: 'when' },
    t('{series}: {start}, in your time zone, {zone}.', {
      series: seriesName(server.series),
      start: startText(server.next),
      zone: server.zone
    })
  ),
  h(
    'p',
    { key: 'page' },
    fill(t('Its page is on {link}.'), {
      link: away('https://atcoder.jp/contests/', t("AtCoder's list of contests"))
    })
  )
]

/**
 * The record to paste: the server's public record of the learner's contests, opened in a new tab.
 * @param {import('../core/decode.logic.js').Server} server
 * @param {{ paste: string, why: string, onPaste: (text: string) => void, onStore: (e: SubmitEvent) => void }} p
 */
export const pasteRecord = (server, p) => [
  heading(t('Contest')),
  h(
    'p',
    { key: 'open' },
    fill(
      t(
        'Open {link}, copy all of its text, and paste it here. Paste it also if you did not sit the contest.'
      ),
      {
        link: away(
          `https://atcoder.jp/users/${encodeURIComponent(server.user)}/history/json`,
          t('your contest record')
        )
      }
    )
  ),
  h(
    'form',
    { class: 'form', key: 'paste', onsubmit: p.onStore, novalidate: true },
    h(
      'div',
      null,
      h('label', { class: 'label', for: 'cpp-paste' }, t('Paste your record')),
      h('textarea', {
        id: 'cpp-paste',
        class: 'field cpp-editor',
        '.value': p.paste,
        wrap: 'off',
        rows: 4,
        spellcheck: 'false',
        'aria-describedby': p.why ? 'cpp-paste-why' : undefined,
        oninput: (/** @type {Event} */ e) => {
          if (e.target instanceof HTMLTextAreaElement) p.onPaste(e.target.value)
        }
      })
    ),
    p.why && h('p', { class: 'why', id: 'cpp-paste-why', role: 'alert' }, p.why),
    actionsAs('store', choice({ primary: true, type: 'submit', label: t('Store') }))
  )
]

/**
 * The Reading screen: gate 2's two lines, each beside the last, and what they mean.
 * @param {import('../core/decode.logic.js').CppRecord} record
 * @param {() => void} onNext
 */
export const reading = (record, onNext) => [
  heading(t('Reading')),
  readingLines(record).map(line => h('p', { key: line }, line)),
  actionsAs('next', choice({ primary: true, label: t('Next'), onPress: onNext }))
]

/** Setup still to do: the Start page, which stores it. */
export const setupFirst = () => [
  heading(t('Set-up')),
  h(
    'p',
    { key: 'setup' },
    fill(t('Store your AtCoder account and check the runner on the {link} first.'), {
      link: h('a', { href: linkTo(`${HOME}/start`) }, t('Start page'))
    })
  )
]

/**
 * The runtime change step under way, or stopped.
 * @param {string} version what the runner now reports
 * @param {{ done: number, of: number } | string} at how far it is, or why it stopped
 */
export const checking = (version, at) => [
  heading(t('New compiler')),
  h(
    'p',
    { key: 'new' },
    t(
      'The runner now reports {version}. Each reference solution runs through it before the next item.',
      { version }
    )
  ),
  typeof at === 'string'
    ? h('p', { class: 'why', role: 'alert', key: 'why' }, at)
    : h(
        'p',
        { class: 'lrn-ss-note', role: 'status', key: 'at' },
        t('{done} of {total} done.', { done: at.done, total: at.of })
      )
]

/**
 * Nothing left: the paper's words, the day the next item comes back, and where to go.
 * @param {import('../core/decode.logic.js').CppRecord} record
 * @param {string} day
 */
export function nothingLeft(record, day) {
  const later = laterDate(cppView().course, record, day)
  return [
    h('p', { key: 'none' }, t('Nothing left.')),
    later &&
      h('p', { key: 'later' }, t('The next item comes back on {day}.', { day: dayName(later) })),
    readsOnly(record) && h('p', { key: 'programs' }, NO_PROGRAMS),
    !(record.runtime && record.server) &&
      !readsOnly(record) &&
      h(
        'p',
        { key: 'start' },
        fill(t('The runner and the contests wait on {link}.'), {
          link: h('a', { href: linkTo(`${HOME}/start`) }, t('Start'))
        })
      )
  ]
}

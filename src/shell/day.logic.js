// Hides: a day of questions, worked out from the record alone, so it stays right after the app is
// closed or the page loaded again: what was answered today is what waited this morning (the record
// without today's answers) less what waits now. A day asks 20 questions of a course; the rest can
// wait. Pure functions, tested beside.
import { DAY, addDays, datedView, daysBetween, dayName } from '../kernel/days.logic.js'
import { isRecord } from '../kernel/decode.logic.js'
import { languageNow, t } from '../kernel/text.logic.js'

/**
 * A stored value without the answers given on `today`.
 * @param {unknown} v
 * @param {string} today
 * @returns {unknown}
 */
function morning(v, today) {
  if (Array.isArray(v)) return v.filter(x => !(isRecord(x) && x.date === today && 'right' in x)).map(x => morning(x, today))
  if (!isRecord(v)) return v
  return Object.fromEntries(Object.entries(v).flatMap(([k, x]) => (k === 'again' ? [] : [[k, morning(x, today)]])))
}

/**
 * How many questions a course was asked today.
 * @param {{ dated: (r: import('../kernel/pages.logic.js').UnitRecords, today: string) => import('../kernel/days.logic.js').DatedGroup[] }} view
 * @param {import('../kernel/pages.logic.js').UnitRecords} records
 * @param {string} today
 */
export function answeredToday(view, records, today) {
  const due = (/** @type {import('../kernel/pages.logic.js').UnitRecords} */ r) => datedView(view.dated(r, today), today).dueCount
  const before = Object.fromEntries(
    Object.entries(records).map(([k, v]) => [
      k,
      Object.fromEntries(Object.entries(v ?? {}).map(([f, x]) => [f, f === 'again' ? undefined : morning(x, today)]))
    ])
  )
  return Math.max(0, due(before) - due(records))
}

/**
 * The day's questions, of `left` waiting once `done` were answered: how many are for today, and how
 * many wait beyond the day's 20.
 * @param {number} left
 * @param {number} done
 */
export function dayOf(left, done) {
  const now = left + done > DAY ? Math.max(0, DAY - done) : left
  return { now, more: left - now, done }
}

/** The button that opens what is due, the same on Home and on the course's page. @param {number} n */
export const reviewWord = n => t('Review {n}', { n })

/**
 * The next day something comes back, and how many questions do.
 * @param {readonly import('../kernel/days.logic.js').DatedGroup[]} dated
 * @param {string} today
 * @returns {{ day: string, n: number } | null}
 */
export function nextReturn(dated, today) {
  const ahead = dated
    .flatMap(g => (g.away ? [] : g.dates))
    .filter(d => d > today)
    .sort()
  const [day] = ahead
  return day ? { day, n: ahead.filter(d => d === day).length } : null
}

/**
 * A day to come as the learner reads it, inside a sentence: "tomorrow", "on Monday", "on 3 Feb".
 * @param {string} day
 * @param {string} today
 */
export function onDay(day, today) {
  if (day === addDays(today, 1)) return t('tomorrow', undefined, 'the day something comes back')
  const name =
    daysBetween(today, day) < 7
      ? new Date(`${day}T12:00:00`).toLocaleDateString(languageNow() === 'en' ? 'en-GB' : languageNow(), { weekday: 'long' })
      : dayName(day)
  return t('on {day}', { day: name }, 'the day something comes back: a weekday or a date')
}

/** Said once, when something first comes back. */
export const DUE_FIRST = t('What is due comes before new lessons.')

/**
 * Whether what is due today is the first of a course to come back: its record knows one day before
 * this one.
 * @param {Pick<import('../kernel/pages.logic.js').Unit, 'parts'>} unit
 * @param {import('../kernel/pages.logic.js').UnitRecords} records
 * @param {string} today
 */
export const firstReturn = ({ parts }, records, today) =>
  new Set((JSON.stringify(parts.map(p => records[p.name])).match(/\d{4}-\d\d-\d\d/g) ?? []).filter(d => d < today)).size === 1

/**
 * The last day a record says anything of, or ''.
 * @param {unknown} record
 * @param {string} today
 */
export const lastDay = (record, today) =>
  (JSON.stringify(record ?? '').match(/\d{4}-\d\d-\d\d/g) ?? []).reduce((a, d) => (d > a && d <= today ? d : a), '')

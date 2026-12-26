// Hides: how two copies of the record become one that keeps every answer of both: the copy in a
// file and what is here now. Pure functions over plain data, tested beside.
import { isRecord } from './decode.logic.js'

/** An answer on a dated list. @param {unknown} v */
const isAnswer = v => isRecord(v) && typeof v.date === 'string' && typeof v.right === 'boolean'

/** The answers one day's line stands for: one, or its tally of right and wrong. @param {unknown} v */
const answersIn = v =>
  isAnswer(v)
    ? 1
    : isRecord(v) && typeof v.date === 'string' && typeof v.right === 'number' && typeof v.wrong === 'number'
      ? v.right + v.wrong
      : 0

/**
 * Every answer a stored value holds.
 * @param {unknown} v
 * @returns {number}
 */
export const countAnswers = v =>
  Array.isArray(v)
    ? v.reduce((n, x) => n + (answersIn(x) || countAnswers(x)), 0)
    : isRecord(v)
      ? Object.values(v).reduce((/** @type {number} */ n, x) => n + countAnswers(x), 0)
      : 0

/**
 * When a stored value last changed, as far as it says: its newest day.
 * @param {unknown} v
 */
const newest = v => (JSON.stringify(v ?? '').match(/\d{4}-\d\d-\d\d/g) ?? []).reduce((a, d) => (d > a ? d : a), '')

/** When a thing in a list happened, for its place in the order. @param {unknown} x */
const whenOf = x => {
  const at = isRecord(x) ? (x.date ?? x.day ?? x.time) : ''
  return typeof at === 'string' ? at : ''
}

/**
 * Two lists as one: a list of answers to one item keeps one answer a day; any other list keeps
 * everything both hold, once.
 * @param {readonly unknown[]} a the newer
 * @param {readonly unknown[]} b
 */
function joinLists(a, b) {
  const answers =
    a.length + b.length > 0 && [...a, ...b].every(x => isAnswer(x) && isRecord(x) && 'next' in x && !('id' in x) && !('kind' in x))
  const keyOf = (/** @type {unknown} */ x) => (answers ? whenOf(x) : JSON.stringify(x))
  const held = new Set(a.map(keyOf))
  const all = [...a, ...b.filter(x => !held.has(keyOf(x)))]
  return all.every(x => whenOf(x)) ? all.slice().sort((x, y) => (whenOf(x) < whenOf(y) ? -1 : whenOf(x) > whenOf(y) ? 1 : 0)) : all
}

/**
 * Two versions of one part of the record as one. What only one holds is kept; a list keeps
 * the entries of both; anything else both hold differently (a lesson half done, a setting) is
 * taken whole from the version changed last, so no half of one is put on half of the other.
 * @param {import('./decode.logic.js').JsonRecord} here
 * @param {import('./decode.logic.js').JsonRecord} copy
 * @returns {import('./decode.logic.js').JsonRecord}
 */
export function joinPart(here, copy) {
  const [first, second] = newest(copy) > newest(here) ? [copy, here] : [here, copy]
  return joinRecords(first, second, 2)
}

/**
 * @param {import('./decode.logic.js').JsonRecord} a
 * @param {import('./decode.logic.js').JsonRecord} b
 * @param {number} deep how many levels down an entry is still a list of entries by their names
 * @returns {import('./decode.logic.js').JsonRecord}
 */
function joinRecords(a, b, deep) {
  return Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])].map(key => {
      const [x, y] = [a[key], b[key]]
      if (x === undefined || y === undefined) return [key, x ?? y]
      if (Array.isArray(x) && Array.isArray(y)) return [key, joinLists(x, y)]
      if (deep > 1 && isRecord(x) && isRecord(y)) return [key, joinRecords(x, y, deep - 1)]
      return [key, x]
    })
  )
}

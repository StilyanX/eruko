// Hides: which value the ideas of two lessons ask for, and the true drawing each is asked beside.
// The rule of kernel/gap.logic.js finds a value in a formula; these cases say theirs in words, so
// each is written here, cut from the lesson's own words, and is used only while the lesson says
// the same (cases.test.js holds each to its lesson, and each drawing's numbers to its words).
import { gapOf, numberOf } from '../../../kernel/gap.logic.js'
import { unreachable } from '../../../kernel/invariant.logic.js'
import { CASES } from '../content/cases.js'

/**
 * A text as one plain string, its gap filled, so a case is known by the lesson's own words.
 * @param {string} text
 * @param {string | null} value
 */
const plain = (text, value) => {
  const v = value ?? ''
  return text
    .replace(/⟦(\d+)⟧/g, `${v}$1`)
    .replace(/⟦⟧|\\square/g, v.replace('/', ''))
    .replace(/\\[dt]?frac|\\,|\{,\}|[${}\s]/g, '')
}

const BY_WORDS = new Map(CASES.map(c => [plain(c.text, c.value), c]))

/**
 * The case written here for an idea's words, or undefined.
 * @param {string} concrete
 * @returns {import('../content/cases.js').Case | undefined}
 */
export const caseOf = concrete => BY_WORDS.get(plain(concrete, null))

/**
 * The value an idea of Arithmetic asks for.
 * @param {string} concrete
 * @returns {import('../../../kernel/gap.logic.js').Gap | null}
 */
export function arithmeticGap(concrete) {
  const own = caseOf(concrete)
  if (!own) return gapOf(concrete)
  return own.value === null ? null : { text: own.text, value: own.value }
}

/**
 * The value the numbers of a drawing give, for the check that a drawing says what its words say.
 * @param {import('../content/cases.js').Pic} pic
 * @returns {number | null}
 */
function valueDrawn(pic) {
  const sum = (/** @type {readonly number[]} */ list) => list.reduce((a, b) => a + b, 0)
  switch (pic.k) {
    case 'points':
      return pic.to
    case 'place':
      return pic.n / pic.d
    case 'multiple':
      return pic.whole * pic.d
    case 'parts':
      return pic.d
    case 'hundredths':
      return pic.n / 100
    case 'pounds':
      return pic.whole / pic.parts
    case 'halves':
      return null
    case 'same':
    case 'order':
      return pic.b[0]
    case 'counts':
      return sum(pic.rows[0] ?? [])
    case 'rods':
      return sum(pic.first)
    case 'area':
      return sum(pic.parts)
    default:
      return unreachable(pic)
  }
}

/** Whether a drawing gives the value its case asks for. @param {import('../content/cases.js').Case} c */
export const agrees = c => {
  const drawn = valueDrawn(c.pic)
  return c.value === null ? drawn === null : drawn !== null && Math.abs(drawn - numberOf(c.value)) < 1e-9
}

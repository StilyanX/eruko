// Hides: the cases of two lessons whose value is asked for in words: each cut from the lesson's own
// sentence, with its value and the numbers of its drawing (core/cases.logic.js reads them).

/**
 * A drawing of a case, by its numbers.
 * @typedef {Readonly<
 *   | { k: 'points', to: number }
 *   | { k: 'place', to: number, n: number, d: number }
 *   | { k: 'multiple', whole: number, d: number }
 *   | { k: 'parts', n: number, d: number }
 *   | { k: 'hundredths', n: number }
 *   | { k: 'pounds', whole: number, parts: number }
 *   | { k: 'halves' }
 *   | { k: 'same', a: readonly [number, number], b: readonly [number, number] }
 *   | { k: 'order', a: readonly [number, number], b: readonly [number, number] }
 *   | { k: 'counts', rows: readonly (readonly number[])[] }
 *   | { k: 'rods', first: readonly number[], then: readonly number[] }
 *   | { k: 'area', high: number, parts: readonly number[] }
 * >} Pic
 */
/** @typedef {Readonly<{ text: string, value: string | null, pic: Pic }>} Case */

/** @type {readonly Case[]} */
// prettier-ignore
export const CASES = [
  { text: 'Mark equally spaced points to the right of $0$ as $1$, $2$, ⟦⟧, and so on. Each whole number is then a point on the line.', value: '3', pic: { k: 'points', to: 3 } },
  { text: 'Divide the segment $[0,1]$ into 3 equal parts. Mark the first division point to the right of 0 as $\\frac{1}{3}$. The point 5 copies of $\\frac{1}{3}$ to the right of 0 is ⟦⟧.', value: '5/3', pic: { k: 'place', to: 2, n: 5, d: 3 } },
  { text: 'The whole number 3 equals $\\frac{\\square}{3}$. The fraction $\\frac{\\square}{3}$ is the ⟦⟧th multiple of $\\frac{1}{3}$, the same point as the 3rd multiple of 1.', value: '9', pic: { k: 'multiple', whole: 3, d: 3 } },
  { text: 'In the fraction $\\frac{5}{7}$, 5 is the numerator and ⟦⟧ is the denominator.', value: '7', pic: { k: 'parts', n: 5, d: 7 } },
  { text: 'The fraction $\\frac{16}{17}$ is proper, since $16<$⟦⟧.', value: '17', pic: { k: 'parts', n: 16, d: 17 } },
  { text: 'The fraction $\\frac{1\\,489}{10^2}$ is ⟦⟧ in decimal-point notation, with 2 decimal digits.', value: '14.89', pic: { k: 'hundredths', n: 1489 } },
  { text: 'If the unit 1 is a weight of 3 pounds, $\\frac{1}{3}$ of the unit represents ⟦⟧ pound.', value: '1', pic: { k: 'pounds', whole: 3, parts: 3 } },
  { text: 'Two congruent triangles cut from the same square have equal area.', value: null, pic: { k: 'halves' } },
  { text: 'The equality $\\frac{1}{3}=$⟦6⟧ holds because both fraction symbols denote the same point on the number line.', value: '2', pic: { k: 'same', a: [1, 3], b: [2, 6] } },
  { text: 'The inequality $\\frac{2}{3}<$⟦6⟧ holds because $\\frac{2}{3}$ lies to the left of $\\frac{\\square}{6}$ on the number line.', value: '5', pic: { k: 'order', a: [2, 3], b: [5, 6] } },
  { text: 'Counting $5$ more from $4$ and counting $7$ more from $2$ both reach ⟦⟧. So the sum $4+5$ equals the sum $2+7$.', value: '9', pic: { k: 'counts', rows: [[4, 5], [2, 7]] } },
  { text: 'The sum $(32+25)+28+55$ equals the sum $(25+55)+28+32$, both equal to ⟦⟧.', value: '140', pic: { k: 'rods', first: [32, 25, 28, 55], then: [25, 55, 28, 32] } },
  { text: 'The product $3\\times(2+4)$ equals the sum $(3\\times2)+(3\\times4)$. A rectangle with vertical side $3$ and horizontal side ⟦⟧ splits into a $3$-by-$2$ piece and a $3$-by-$4$ piece.', value: '6', pic: { k: 'area', high: 3, parts: [2, 4] } }
]

// Hides: how a typed answer is shown back: set as mathematics where it reads as one expression, as
// typed anywhere else. The one formula of the app set while it runs; every other is set ahead.
import { parse, strip } from '../kernel/answer-syntax.logic.js'
import { unreachable } from '../kernel/invariant.logic.js'
import { h } from './view.dom.js'

/** @typedef {Parameters<typeof strip>[0]} Node */

const op = (/** @type {string} */ sign) => `<mo>${sign}</mo>`
const row = (/** @type {string} */ inside) => `<mrow>${inside}</mrow>`

/** The leftmost leaf: a product whose right side opens with a digit needs its sign. @param {Node} n @returns {Node} */
const first = n => ('a' in n && n.t !== 'grp' && n.t !== 'sqrt' && n.t !== 'neg' ? first(n.a) : n)

/**
 * A tree as MathML, as typed: nothing is simplified. Names are the reader's own letters, so
 * nothing typed is ever read as HTML.
 * @param {Node} n
 * @returns {string}
 */
function mathmlOfTree(n) {
  switch (n.t) {
    case 'num':
      return `<mn>${n.text}</mn>`
    case 'var':
      return `<mi>${n.name === 'pi' ? 'π' : n.name}</mi>`
    case 'neg':
      return op('−') + mathmlOfTree(n.a)
    case 'add':
      return mathmlOfTree(n.a) + op('+') + mathmlOfTree(n.b)
    case 'sub':
      return mathmlOfTree(n.a) + op('−') + mathmlOfTree(n.b)
    case 'mul': {
      const sign = first(n.b).t === 'num' || n.b.t === 'neg' ? op('×') : ''
      return mathmlOfTree(n.a) + sign + mathmlOfTree(n.b)
    }
    case 'div':
      return `<mfrac>${row(mathmlOfTree(strip(n.a)))}${row(mathmlOfTree(strip(n.b)))}</mfrac>`
    case 'pow':
      return `<msup>${row(mathmlOfTree(n.a))}${row(mathmlOfTree(strip(n.b)))}</msup>`
    case 'sqrt':
      return `<msqrt>${mathmlOfTree(strip(n.a))}</msqrt>`
    case 'grp':
      return op('(') + mathmlOfTree(n.a) + op(')')
    default:
      return unreachable(n)
  }
}

/**
 * What was typed, as it is shown back.
 * @param {string} text
 * @returns {import('./view.dom.js').Child}
 */
export function typedShown(text) {
  // A word of four letters is a word, not a product of four letters.
  const tree = /[a-z]{4}/i.test(text.replace(/sqrt/g, '')) ? null : parse(text)
  return tree?.ok
    ? h('span', { key: `typed-${text}`, class: 'lrn-piece', '.innerHTML': `<math>${row(mathmlOfTree(tree.value))}</math>` })
    : text
}

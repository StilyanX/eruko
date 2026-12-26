// Hides: how a quantity keeps its colour from line to line of an example (kernel/links.logic.js says
// which): the same run of signs is found wherever it stands in the lines' formulas, and marked.
import { formulaPieces } from '../kernel/maths-text.logic.js'
import { knows, mathmlOf } from './mathml.dom.js'

/** The parts of a formula, its rows opened. @param {Element} n @returns {Element[]} */
const kids = n => [...n.children].flatMap(c => (c.localName === 'mrow' ? kids(c) : [c]))

/** A formula as one string of signs. @param {Element} n @returns {string} */
function signs(n) {
  const [a, b] = n.children
  if (n.localName === 'msqrt') return `√(${kids(n).map(signs).join('')})`
  if (n.localName === 'mfrac' && a && b) return `(${signs(a)}/${signs(b)})`
  if (n.localName === 'msup' && a && b) return `${signs(a)}^${signs(b)}`
  return n.children.length ? kids(n).map(signs).join('') : (n.textContent ?? '').replace(/\s/g, '')
}

/** The signs of a stretch of TeX. @param {string} tex */
function signsOf(tex) {
  const holder = document.createElement('template')
  holder.innerHTML = formulaPieces(tex.trim().replace(/^(\d)(\d{3})$/, '$1\\,$2'))
    .flat()
    .map(p => (knows(p) ? mathmlOf(p) : `<mn>${p.replace(/\\times/g, '×').replace(/[{}\s<&]/g, '')}</mn>`))
    .join('')
  return [...holder.content.children]
    .map(e => (e.children.length ? kids(e).map(signs).join('') : (e.textContent ?? '')))
    .join('')
    .replace(/^[=≥≤]/, '')
}

/** The rows a formula's signs stand in: its own, then each fraction's, root's and power's. @param {Element} box */
function rowsOf(box) {
  const rows = [[...box.querySelectorAll('math')].flatMap(kids)]
  for (const e of box.querySelectorAll('mfrac, msqrt, msup, mtd'))
    for (const c of e.localName === 'msqrt' ? [e] : e.children)
      rows.push(c === e || c.localName === 'mrow' ? kids(c) : [c])
  return rows
}

/** @param {readonly Element[]} row @param {string} want @param {string} mark */
function paintRow(row, want, mark) {
  for (let i = 0; i < row.length; i++) {
    let got = ''
    let j = i
    while (j < row.length && got.length < want.length) {
      const next = row[j++]
      got += next ? signs(next) : ''
    }
    const run = row.slice(i, j)
    if (got !== want || run.some(e => e.closest('.lesson-k1, .lesson-k2, .lesson-k3'))) continue
    for (const e of run) e.classList.add(mark)
    i = j - 1
  }
}

/** The same numbers in the words of a line. @param {Element} line @param {ReadonlyMap<string, number>} colours */
function paintWords(line, colours) {
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
  /** @type {Text[]} */
  const texts = []
  while (walk.nextNode())
    if (walk.currentNode instanceof Text && !walk.currentNode.parentElement?.closest('math, .lesson-k1, .lesson-k2')) texts.push(walk.currentNode)
  for (const text of texts) {
    const parts = text.data.split(/(\d+)/)
    if (!parts.some(p => colours.has(p))) continue
    text.replaceWith(...parts.map(p => {
      const n = colours.get(p)
      if (n === undefined) return p
      const span = document.createElement('span')
      span.className = `lesson-k${n}`
      span.textContent = p
      return span
    }))
  }
}

/**
 * Mark the quantities that keep a colour in a step's question and its lines.
 * @param {Element} root
 * @param {{ words: boolean, tint: readonly import('../kernel/links.logic.js').Tint[] }} links
 */
export function paint(root, { words, tint }) {
  const boxes = root.querySelectorAll(
    ':is(.lesson-q, .lesson-line, .q-tied ~ .q-parts .lrn-ss-text) :is(.lrn-piece, .lrn-whole)'
  )
  for (const [tex, colour] of tint) {
    const want = signsOf(tex)
    if (want) for (const box of boxes) for (const row of rowsOf(box)) paintRow(row, want, `lesson-k${colour}`)
  }
  if (words) for (const line of root.querySelectorAll('.lesson-line')) paintWords(line, new Map(tint))
}

// Hides: how words too long for their card are split into parts (`fitUnits` for any run of lines,
// `fitIdea` for an idea and its rule on one sheet). Together where both fit; else in pieces that
// each fit, never scrolling: a piece begins at the rule, at a table and after it, between
// paragraphs, and inside a long one between sentences. The drawing keeps its place from piece to
// piece. Each piece's words are shown or hidden here alone.

/** The verdict of an answer is asked for, or the last piece. */
export const VERDICT = -1
export const LAST = Number.MAX_SAFE_INTEGER

/** A block of the words: its sentences (or itself), and what kind it is. @typedef {{ el: HTMLElement, parts: HTMLElement[], rule: boolean, table: boolean, result: boolean }} Block */

/** @param {Element} root @returns {Block[]} */
const blocksOf = root =>
  [...root.querySelectorAll('.lesson-unit')].flatMap(el => {
    if (!(el instanceof HTMLElement)) return []
    const own = [...el.querySelectorAll('.lesson-sn')].filter(s => s instanceof HTMLElement)
    return {
      el,
      parts: own.length ? own : [el],
      rule: el.closest('.lesson-rule') !== null,
      table: el.matches('.lesson-table'),
      result: el.matches('.lesson-result')
    }
  })

/** Show the sentences from `a` to before `b`, and the blocks that hold one. @param {HTMLElement} cols @param {readonly Block[]} blocks @param {number} a @param {number} b */
function show(cols, blocks, a, b) {
  let k = 0
  for (const block of blocks) {
    for (const s of block.parts) {
      s.hidden = k < a || k >= b
      k++
    }
    if (block.parts[0] !== block.el) block.el.hidden = block.parts.every(s => s.hidden)
  }
  for (const box of cols.querySelectorAll('.lesson-case, .lesson-rule'))
    if (box instanceof HTMLElement)
      box.hidden = [...box.querySelectorAll('.lesson-unit')].every(u => u instanceof HTMLElement && u.hidden)
  cols.toggleAttribute('data-ruled', blocks.every(x => x.rule || x.el.hidden))
}

/** Where the pieces are cut: each as long as fits. @param {readonly Block[]} blocks @param {(a: number, b: number) => boolean} fits @returns {[number, number][]} */
function cutPieces(blocks, fits) {
  /** @type {[number, number][]} */
  const pieces = []
  let a = 0
  let start = 0
  const cut = (/** @type {number} */ k) => {
    if (k > a) {
      pieces.push([a, k])
      a = k
    }
  }
  blocks.forEach((block, i) => {
    const before = blocks[i - 1]
    const end = start + block.parts.length
    if (before && (block.table || before.table || (block.rule && !before.rule))) cut(start)
    if (!fits(a, end)) {
      // The verdict keeps the sentence it judges with it.
      cut(block.result && start - 1 > a ? start - 1 : start)
      if (!fits(a, end)) for (let j = start; j < end; j++) if (!fits(a, j + 1)) cut(j)
    }
    start = end
  })
  cut(start)
  return pieces
}

/**
 * Any run of lines, laid in its box in parts that each fit: a solution, an explanation, notes.
 * Each unit (a line with its reason) is shown whole or not at all. Call it after each draw with the
 * unit the reader has come to; the next part starts at `pieces[at][1]`. A unit taller than the box
 * is a part of its own, and only then does the box scroll.
 * @param {HTMLElement} box what must not scroll, its height set by its place
 * @param {readonly HTMLElement[]} units in reading order, all of the text that may be hidden
 * @param {number} from
 * @param {number} [apart] the unit that always starts a part: a missed question's solution
 * @returns {{ pieces: readonly (readonly [number, number])[], at: number }}
 */
export function fitUnits(box, units, from, apart = -1) {
  box.scrollTop = 0
  return fitBlocks(box, box, units.map(el => ({ el, parts: [el], rule: false, table: false, result: false })), from, apart)
}

/** @param {HTMLElement} sheet @param {HTMLElement} cols @param {readonly Block[]} blocks @param {number} from @param {number} apart */
function fitBlocks(sheet, cols, blocks, from, apart) {
  const n = blocks.reduce((sum, b) => sum + b.parts.length, 0)
  const fits = (/** @type {number} */ a, /** @type {number} */ b) => {
    if (a < apart && b > apart) return false
    show(cols, blocks, a, b)
    return sheet.scrollHeight <= sheet.clientHeight + 1
  }
  /** @type {[number, number][]} */
  const pieces = n === 0 || fits(0, n) ? [[0, n]] : cutPieces(blocks, fits)
  const at = Math.max(0, pieces.findIndex(p => Math.min(from, n - 1) < p[1]))
  const [a, b] = pieces[at] ?? [0, n]
  show(cols, blocks, a, b)
  return { pieces, at }
}

/**
 * Lay an idea out on its sheet and show the piece that holds the sentence `from`.
 * @param {HTMLElement} sheet the box that must not scroll
 * @param {number} from a sentence, VERDICT or LAST
 * @param {boolean} wide a monitor, where the drawing stands beside the words
 * @returns {{ pieces: readonly (readonly [number, number])[], at: number }}
 */
export function fitIdea(sheet, from, wide) {
  const cols = sheet.querySelector('.lesson-cols')
  if (!(cols instanceof HTMLElement)) return { pieces: [[0, 1]], at: 0 }
  const blocks = blocksOf(cols)
  const all = blocks.flatMap(b => b.parts.map(() => b))
  const n = all.length
  sheet.scrollTop = 0
  show(cols, blocks, 0, n)
  cols.style.setProperty('--drop', '0px')
  const above = cols.getBoundingClientRect().top - sheet.getBoundingClientRect().top
  const room = sheet.clientHeight - above - parseFloat(getComputedStyle(sheet).paddingBottom) - 1
  cols.style.setProperty('--room', `${room}px`)
  const verdict = Math.max(0, all.findIndex(b => b.result))
  // After a miss the rule waits for the next part, as a solution does.
  const missed = cols.querySelector('.q-pair') !== null
  const { pieces, at } = fitBlocks(sheet, cols, blocks, from === VERDICT ? verdict : from, missed ? all.findIndex(b => b.rule) : -1)
  const picture = cols.querySelector('.lesson-picture')
  const words = cols.querySelector('.lesson-words')
  if (wide && picture instanceof HTMLElement && words instanceof HTMLElement) {
    const tallest = Math.max(...pieces.map(([a, b]) => {
      show(cols, blocks, a, b)
      return words.offsetHeight
    }))
    // The drawing stands at the middle of the words, and stays there from piece to piece.
    cols.style.setProperty('--drop', `${Math.max(0, (tallest - picture.offsetHeight) / 2)}px`)
  }
  const [a, b] = pieces[at] ?? [0, n]
  show(cols, blocks, a, b)
  return { pieces, at }
}

/**
 * An exercise missed: what was wrong on one part, its working on the next. Any other step is one part.
 * @param {HTMLElement} sheet @param {number} from
 * @returns {{ pieces: readonly (readonly [number, number])[], at: number }}
 */
export function fitMissed(sheet, from) {
  const steps = sheet.querySelector('.lesson-steps')
  const result = sheet.querySelector('.lesson-result')
  if (!(steps instanceof HTMLElement && steps.firstElementChild && result instanceof HTMLElement)) return { pieces: [[0, 1]], at: 0 }
  const at = from > 0 ? 1 : 0
  steps.hidden = at === 0
  result.hidden = at === 1
  return { pieces: [[0, 1], [1, 2]], at }
}

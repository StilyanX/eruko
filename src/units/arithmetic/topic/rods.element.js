// Hides: how the addends of a sum are laid in any order: a row of rods as long as their numbers,
// over it the row the sum was given in. The lower row's length cannot change, whatever its order.
// A rod is moved by a press and a press on its new place, by a drag, or by the arrow keys.
import { t } from '../../../kernel/text.logic.js'
import { Screen, h } from '../../../parts/view.dom.js'

/** How far a press moves before it is a drag, in pixels. */
const DRAG = 6
/** The room of a new place while a rod is picked, in pixels. */
const SLOT = 44

export class ArithmeticRods extends Screen {
  /** The numbers in the order the sum is given in. @type {readonly number[]} */
  first = []
  /** The numbers of the lower row, as it starts. @type {readonly number[]} */
  then = []
  /** The sum is told. */
  told = false
  /** The lower row as it is laid. @type {readonly number[]} */
  order = []
  /** The number picked, waiting for its place. @type {number | null} */
  picked = null
  /** A rod held: where the press began, where the rod stood, how far it is moved. @type {{ v: number, x: number, left: number, dx: number, on: boolean } | null} */
  held = null

  setup() {
    this.order = this.then
    const later = () => this.update()
    addEventListener('resize', later)
    this.onLeave(() => removeEventListener('resize', later))
  }

  /** @param {number} v @param {number} to its new place in the row */
  #move(v, to) {
    const rest = this.order.filter(x => x !== v)
    const at = Math.min(rest.length, Math.max(0, to))
    this.order = [...rest.slice(0, at), v, ...rest.slice(at)]
    this.update()
  }

  /** @param {number} v @param {MouseEvent} e */
  #press(v, e) {
    const from = this.picked
    if (from === null || from === v) this.picked = from === null ? v : null
    else {
      // A press on another number: the place beside it, on the side pressed.
      const box = e.currentTarget instanceof Element ? e.currentTarget.getBoundingClientRect() : null
      const at = this.order.filter(x => x !== from).indexOf(v)
      const before = box !== null && e.detail > 0 && e.clientX < box.left + box.width / 2
      this.picked = null
      this.#move(from, before ? at : at + 1)
    }
    this.update()
  }

  /** @param {number} v @param {KeyboardEvent} e */
  #key(v, e) {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (by) {
      e.preventDefault()
      this.#move(v, this.order.indexOf(v) + by)
    } else if (e.key === 'Escape' && this.picked !== null) {
      e.preventDefault()
      this.picked = null
      this.update()
    }
  }

  /** The lower row's width, in pixels. */
  #width() {
    return this.querySelector('.rods-free')?.clientWidth ?? 0
  }

  /** @param {PointerEvent} e */
  #drag(e) {
    const held = this.held
    if (!held) return
    held.dx = e.clientX - held.x
    if (!held.on) {
      if (Math.abs(held.dx) < DRAG) return
      held.on = true
      this.picked = null
      if (e.currentTarget instanceof Element) e.currentTarget.setPointerCapture(e.pointerId)
    }
    const unit = this.#width() / this.#total()
    const middle = held.left + held.dx + (held.v * unit) / 2
    let x = 0
    let at = 0
    for (const v of this.order.filter(o => o !== held.v)) {
      if (middle > x + (v * unit) / 2) at++
      x += v * unit
    }
    this.#move(held.v, at)
  }

  #total() {
    return this.first.reduce((a, b) => a + b, 0)
  }

  /** The colour a number keeps in both rows. @param {number} v */
  #colour(v) {
    return `rod c${this.first.indexOf(v) + 1}`
  }

  /** The places a picked rod can go, and every rod, laid out by their numbers. */
  #laid() {
    const from = this.picked === null ? -1 : this.order.indexOf(this.picked)
    const total = this.#total()
    const slots = from < 0 ? 0 : this.order.length - 1
    const share = (/** @type {number} */ v) => `calc((100% - ${slots * SLOT}px) * ${v / total})`
    /** @type {import('../../../parts/view.dom.js').Child[]} */
    const row = []
    const place = (/** @type {number} */ i) => {
      const v = this.picked
      if (v === null || i === from || i === from + 1) return
      const before = this.order[i - 1]
      row.push(h('button', { key: `to-${i}`, type: 'button', class: 'rod-place', style: `width:${SLOT}px`,
        'aria-label': before === undefined ? t('Put {n} first', { n: v }) : t('Put {n} after {m}', { n: v, m: before }),
        onclick: () => {
          this.picked = null
          this.#move(v, i > from ? i - 1 : i)
        } }))
    }
    this.order.forEach((v, i) => {
      place(i)
      const held = this.held?.on && this.held.v === v
      row.push(h('button', { key: `rod-${v}`, type: 'button', class: this.#colour(v),
        style: `width:${share(v)}`, 'aria-pressed': String(this.picked === v), 'data-held': held ? '' : null,
        onclick: (/** @type {MouseEvent} */ e) => {
          const dragged = this.held?.on
          this.held = null
          if (dragged) this.update()
          else this.#press(v, e)
        },
        onkeydown: (/** @type {KeyboardEvent} */ e) => this.#key(v, e),
        onpointerdown: (/** @type {PointerEvent} */ e) => {
          const el = e.currentTarget
          if (el instanceof HTMLElement) this.held = { v, x: e.clientX, left: el.offsetLeft, dx: 0, on: false }
        },
        onpointermove: (/** @type {PointerEvent} */ e) => this.#drag(e),
        onpointercancel: () => {
          this.held = null
          this.update()
        } }, String(v)))
    })
    place(this.order.length)
    return row
  }

  view() {
    const order = this.order.join(', ')
    return h('div', { class: 'rods-all', role: 'group', 'aria-label': t('The same numbers in two orders') },
      h('div', { class: 'rods', role: 'img', 'aria-label': this.first.join(', ') },
        this.first.map(v => h('span', { key: v, class: this.#colour(v), style: `width:${(v / this.#total()) * 100}%` }, String(v)))),
      h('p', { class: 'rods-how' }, t('Tap a number, then tap where it should go.')),
      h('div', { class: 'rods rods-free' }, this.#laid()),
      h('p', { class: 'sr-only', role: 'status' },
        this.told ? t('{order}. Still {n}.', { order, n: this.#total() }) : `${order}.`))
  }
}
customElements.define('arithmetic-rods', ArithmeticRods)

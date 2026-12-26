// Hides: Your answers: what this browser keeps, saved as one file, brought back from one, or
// erased. A copy brought back is joined with what is here, so every answer of both is kept; what it
// comes to is shown before it is done, and it can be undone. A file that cannot be read changes
// nothing.
import { UNITS, PARTS } from './registry.js'
import { allRecords, restore } from '../record/backup.js'
import { damagedRecords, forgetDamaged, health, persistedStore } from '../record/store.js'
import { backupName, decodeBackup } from '../kernel/backup.logic.js'
import { countAnswers, joinPart } from '../kernel/join.logic.js'
import { unreachable } from '../kernel/invariant.logic.js'
import { KEYS } from '../kernel/storage.logic.js'
import { backupFile, download, downloadBackup } from './download.js'
import { chevron } from '../parts/icons.dom.js'
import { smallSign } from '../parts/sign.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { languageNow, t, tn } from '../kernel/text.logic.js'
import { recordsNow } from './records.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'

/**
 * What the screen shows: the answers kept, a copy just saved, a copy read and not yet joined, a
 * copy joined, or a file that could not be read.
 * @typedef {{ at: 'kept', erased?: boolean }
 *   | { at: 'saved', name: string, said?: string }
 *   | { at: 'read', copy: import('../kernel/backup.logic.js').Records, joined: import('../kernel/backup.logic.js').Records, here: import('../kernel/backup.logic.js').Records }
 *   | { at: 'joined', before: import('../kernel/backup.logic.js').Records, n: number }
 *   | { at: 'bad', why: string }} State
 */

/** Why a file cannot be brought back. @type {Record<import('../kernel/backup.logic.js').BackupError, string>} */
const WHY = {
  'not-backup': t('This file is not an Eruko copy, or it is damaged.'),
  newer: t('This copy comes from a newer Eruko. Load the page again to update, then choose it again.'),
  empty: t('This copy holds no answers.')
}

/** @param {string} iso */
const dateOf = iso =>
  new Date(iso).toLocaleDateString(languageNow() === 'en' ? 'en-GB' : languageNow(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })

/**
 * What is kept: when a copy was last saved, then every course with answers and how many. A part of
 * the record two courses share is counted with the first of them, so the rows add up.
 */
function list() {
  const { saved } = persistedStore(KEYS.backup).get()
  const records = recordsNow()
  const counted = new Set()
  const rows = UNITS.map(u => {
    const own = u.parts.filter(p => !counted.has(p.key))
    for (const p of own) counted.add(p.key)
    return { u, n: countAnswers(own.map(p => records[p.name])) }
  }).filter(({ n }) => n > 0)
  return h(
    'div',
    { class: 'answers-list' },
    h('p', null, typeof saved === 'string' ? t('Last copy: {date}', { date: dateOf(saved) }) : t('Last copy: never')),
    h(
      'ul',
      { class: 'rows' },
      rows.map(({ u, n }) =>
        h(
          'li',
          { key: u.slug },
          h('p', { class: 'row' }, smallSign(u.sign), h('span', null, u.title), ' ', h('i', null, tn('{n} answer', '{n} answers', { n })))
        )
      ),
      rows.length === 0 && h('li', { key: 'none' }, h('p', { class: 'row' }, t('No answers yet.')))
    )
  )
}

/**
 * How many answers a copy holds, how many are here, how many are in both and what they come to, on one scale.
 * @param {Extract<State, { at: 'read' }>} state
 */
function bars({ copy, here, joined }) {
  const [a, b, all] = [copy, here, joined].map(countAnswers)
  if (a === undefined || b === undefined || !all) return list()
  const both = Math.max(0, a + b - all)
  /** @type {(name: string, n: number, from: number, cls?: string) => import('../parts/view.dom.js').Node} */
  const bar = (name, n, from, cls) =>
    h(
      'li',
      { key: name, class: cls },
      h('p', null, h('span', null, name), ' ', h('b', null, n)),
      h('i', { style: `margin-inline-start:${(100 * from) / all}%;width:${(100 * n) / all}%` })
    )
  return h(
    'ul',
    { class: 'answers-bars' },
    bar(t('This copy'), a, 0),
    bar(t('Here now'), b, a - both),
    bar(t('In both'), both, a - both, 'answers-thin'),
    bar(t('Joined'), all, 0, 'answers-sum')
  )
}

export class ShellAnswers extends Screen {
  /** @type {State} */
  state = { at: 'kept' }
  /** Whether Erase my answers is open, when the main button keeps them. */
  erasing = false

  setup() {
    this.watch(health)
    this.watch(persistedStore(KEYS.backup))
  }

  /**
   * Show another state, and take focus to its title.
   * @param {State} state
   */
  show(state) {
    this.state = state
    this.erasing = false
    this.update()
    requestAnimationFrame(() => this.querySelector('h1')?.focus())
  }

  #save() {
    this.show({ at: 'saved', name: downloadBackup() })
  }

  async #send() {
    const file = backupFile()
    const said = (/** @type {string} */ text) => {
      if (this.state.at === 'saved') this.show({ ...this.state, said: text })
    }
    if (!navigator.canShare?.({ files: [file] })) return said(t('This browser cannot send files. Send it from your files.'))
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) said(t('Not sent. Try again.'))
    }
  }

  /** @param {Event} e */
  async #read(e) {
    const input = e.target
    if (!(input instanceof HTMLInputElement)) return
    const picked = input.files?.[0]
    input.value = ''
    if (!picked) return
    const read = decodeBackup(await picked.text(), PARTS)
    if (!read.ok) return this.show({ at: 'bad', why: WHY[read.error] })
    const here = allRecords(PARTS)
    const copy = read.value.records
    const joined = Object.fromEntries(PARTS.map(({ key }) => [key, joinPart(here[key] ?? {}, copy[key] ?? {})]))
    this.show({ at: 'read', copy, here, joined })
  }

  // The text of a record Eruko could not read, as it was stored: the one copy, so it is forgotten
  // only once the learner erases everything here.
  #saveDamaged() {
    const text = JSON.stringify({ app: 'eruko', unreadable: damagedRecords() }, null, 1)
    download(new Blob([text], { type: 'application/json' }), backupName(new Date(), 'unreadable'))
  }

  #erase() {
    restore({}, [...PARTS, { name: 'plans', key: KEYS.plans, title: '' }, { name: 'backup', key: KEYS.backup, title: '' }])
    forgetDamaged()
    this.show({ at: 'kept', erased: true })
  }

  /**
   * The screen's words, its picture, its rows and its buttons, the main one first.
   * @returns {{ title: string, words?: string, picture: import('../parts/view.dom.js').Child, more?: import('../parts/view.dom.js').Child, act: import('../parts/view.dom.js').Child[] }}
   */
  #parts() {
    const { state } = this
    const go = (/** @type {string} */ text, /** @type {() => void} */ onclick) =>
      h('button', { key: 'main', type: 'button', class: 'btn btn-primary', onclick }, text)
    const quiet = (/** @type {string} */ text, /** @type {() => void} */ onclick) =>
      h('button', { key: 'quiet', type: 'button', class: 'btn btn-quiet', onclick }, text)
    const back = () => this.show({ at: 'kept' })
    const pick = () => {
      const input = this.querySelector('input[type=file]')
      if (input instanceof HTMLInputElement) input.click()
    }
    switch (state.at) {
      case 'saved':
        return {
          title: t('Copy saved.'),
          words: state.said ?? state.name,
          picture: list(),
          act: [go(t('Done', undefined, 'leave this screen'), back), quiet(t('Send it somewhere else'), () => void this.#send())]
        }
      case 'bad':
        return {
          title: t('Nothing was changed.'),
          words: state.why,
          picture: list(),
          act: [go(t('Choose another'), pick), quiet(t('Cancel'), back)]
        }
      case 'read':
        return {
          title: t('Bring back a copy'),
          words: t('Every answer from both is kept.'),
          picture: bars(state),
          act: [
            go(t('Join them'), () => {
              restore(state.joined, PARTS)
              this.show({ at: 'joined', before: state.here, n: countAnswers(state.joined) })
            }),
            quiet(t('Cancel'), back)
          ]
        }
      case 'joined':
        return {
          title: tn('Joined. {n} answer.', 'Joined. {n} answers.', { n: state.n }),
          picture: list(),
          act: [
            go(t('Done', undefined, 'leave this screen'), back),
            quiet(t('Undo'), () => {
              restore(state.before, PARTS)
              back()
            })
          ]
        }
      case 'kept':
        return this.#kept(state.erased === true, go, pick)
      default:
        return unreachable(state)
    }
  }

  /**
   * @param {boolean} erased
   * @param {(text: string, onclick: () => void) => import('../parts/view.dom.js').Node} go
   * @param {() => void} pick
   */
  #kept(erased, go, pick) {
    return {
      title: t('Your answers'),
      words: erased ? t('Nothing is kept here now.') : t('Only in this browser.'),
      picture: list(),
      more: h(
        'ul',
        { class: 'rows' },
        h('li', null, h('button', { type: 'button', onclick: pick }, h('span', null, t('Bring back a copy')), chevron())),
        // Read from what is kept aside, which outlives the visit that found it.
        Object.keys(damagedRecords()).length > 0 &&
          h(
            'li',
            { key: 'damaged' },
            h(
              'button',
              { type: 'button', onclick: () => this.#saveDamaged() },
              h('span', null, t('Save the answers Eruko could not read')),
              chevron()
            )
          ),
        this.#eraseRow(erased)
      ),
      act: [
        this.erasing
          ? go(t('Keep them'), () => this.querySelector('details[name=erase]')?.removeAttribute('open'))
          : go(t('Save a copy'), () => this.#save())
      ]
    }
  }

  /** Erase my answers: what it removes, a copy first, and the button that does it. @param {boolean} erased */
  #eraseRow(erased) {
    return h(
      'li',
      { key: 'erase' },
      erased
        ? h('p', { class: 'row', role: 'status' }, t('Erased.'))
        : h(
            'details',
            {
              name: 'erase',
              ontoggle: (/** @type {Event} */ e) => {
                this.erasing = e.currentTarget instanceof HTMLDetailsElement && e.currentTarget.open
                this.update()
                if (this.erasing) this.querySelector('.answers-erase')?.scrollIntoView({ block: 'nearest' })
              }
            },
            h('summary', null, h('span', null, t('Erase my answers')), chevron()),
            h(
              'div',
              { class: 'answers-erase' },
              h(
                'p',
                null,
                t(
                  'This removes your answers, dates, texts and programs from this browser. It cannot be undone. Copies you saved are not erased. Delete those files too.'
                )
              ),
              h(
                'div',
                { class: 'actions' },
                h('button', { type: 'button', class: 'btn', onclick: () => this.#save() }, t('Save a copy first')),
                h('button', { type: 'button', class: 'btn', onclick: () => this.#erase() }, t('Erase'))
              )
            )
          )
    )
  }

  view() {
    const { title, words, picture, more, act } = this.#parts()
    setTitle(title)
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st st-read answers' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/settings') }, chevron(), t('Settings')),
        h('h1', { tabindex: '-1' }, title),
        words && h('p', { role: 'status' }, words)
      ),
      h('div', { class: 'st-stage' }, picture),
      h('div', { class: 'st-more' }, more),
      h('div', { class: 'st-act' }, act),
      h('input', {
        type: 'file',
        accept: '.json,application/json',
        hidden: true,
        onchange: (/** @type {Event} */ e) => void this.#read(e)
      })
    )
  }
}
customElements.define('shell-answers', ShellAnswers)

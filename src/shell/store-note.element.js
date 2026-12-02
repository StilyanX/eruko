// Hides: what the learner must know about the saved record, on every page until it is resolved:
// a part that could not be read (its text kept for Settings to save), and a record that is no
// longer saved: opened read-only after its check found damage, or stopped after a write failed;
// and another tab holding the record that does not answer. A record no longer saved carries its
// own button to save a backup file. A browser that lets the site store nothing (a private window)
// gets the same button, with a note that nothing is saved.
// Empty, it shows nothing; it stays on the page so a screen reader hears it change.
import { health } from '../record/store.js'
import { recordState } from '../record/index.js'
import { PARTS } from './registry.js'
import { downloadBackup } from './download.js'
import { Screen, h } from '../parts/view.dom.js'
import { t, tn } from '../kernel/text.logic.js'

/** @param {string} key */
const nameOf = key => PARTS.find(p => p.key === key)?.title ?? key

/**
 * The notes that hold now, each a paragraph's text; false for one that does not.
 * @param {{ names: string[], stopped: boolean, waiting: boolean, readOnly: boolean, kept: boolean, unsaved: boolean }} now
 */
const notesNow = ({ names, stopped, waiting, readOnly, kept, unsaved }) => [
  kept &&
    t(
      'Eruko could not move your record to its new store, so it keeps using the old one. Nothing is lost. Eruko tries again when you next open it.'
    ),
  names.length > 0 &&
    tn(
      'Eruko could not read your saved {names} record, so it starts empty here. Eruko keeps the old text. Open Settings to save that text as a file.',
      'Eruko could not read your saved {names} records, so they start empty here. Eruko keeps the old text. Open Settings to save that text as a file.',
      { n: names.length, names: names.reduce((a, b) => t('{a} and {b}', { a, b })) }
    ),
  waiting &&
    t(
      'Another Eruko tab is not answering. That tab holds your record. Eruko keeps your changes here and saves them once that tab answers. Switch to it, or close it.'
    ),
  stopped &&
    readOnly &&
    t(
      'Eruko opened your record read-only, because it found damage when it checked the record. Eruko saves nothing here. Save a backup file now.'
    ),
  stopped &&
    !readOnly &&
    t(
      'Eruko has stopped saving, because a save failed. Your work since then is still on this page. Save a backup file before you close the page.'
    ),
  unsaved &&
    t(
      'This is a private window, so Eruko cannot save anything. You can still study, but your work is gone when you close the tab. Save a backup file to keep it.'
    )
]

export class ShellStoreNote extends Screen {
  /** What the backup button said once pressed: the download is the browser's, which may refuse it. */
  said = ''

  setup() {
    this.watch(health)
  }

  // The backup file, saved from the note itself: the learner needs it now, not after a search
  // through Settings.
  #backupButton() {
    return h(
      'p',
      null,
      h(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: () => {
            downloadBackup()
            this.said = t('Download started. Look in your downloads folder.')
            this.update()
          }
        },
        t('Save a backup file')
      ),
      this.said && ` ${this.said}`
    )
  }

  view() {
    const { damaged, stopped, waiting } = health.get()
    const names = damaged.map(nameOf)
    const readOnly = recordState().state === 'read-only'
    const kept = recordState().kept !== ''
    const unsaved = recordState().state === 'unsaved'
    return h(
      'div',
      { class: 'page sys-note', role: 'status' },
      (names.length > 0 || stopped || waiting || kept || unsaved) &&
        h(
          'div',
          { class: 'page-col' },
          notesNow({ names, stopped, waiting, readOnly, kept, unsaved }).map(
            text => text && h('p', null, text)
          ),
          (stopped || unsaved) && this.#backupButton()
        )
    )
  }
}
customElements.define('shell-store-note', ShellStoreNote)

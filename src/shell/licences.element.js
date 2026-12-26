// Hides: the licences, every text whole, read from the files the app ships, so they open with no
// connection.
import { MANIFESTS } from './registry.js'
import { chevron } from '../parts/icons.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { t } from '../kernel/text.logic.js'
import { linkTo } from './router.js'
import { setTitle } from './title.js'

const SOURCE = 'https://github.com/StilyanX/eruko'

/** Every licence with its file; a course's own notice is read from its folder. @type {() => [title: string, file: string][]} */
const texts = () => [
  [t('Eruko: MIT and CC BY-SA 4.0'), 'shell/licences/LICENSE'],
  [t('CC BY-SA 4.0, the full text'), 'shell/licences/cc-by-sa-4.0.txt'],
  [t('Notices'), 'shell/licences/NOTICE'],
  ...Object.entries(MANIFESTS)
    .filter(([, m]) => m.UNIT.notice)
    .map(
      /** @returns {[string, string]} */ ([folder, m]) => [
        t('Notice for {course}', { course: m.UNIT.title }),
        `units/${folder}/content/NOTICE`
      ]
    ),
  [t('Icons: Phosphor'), 'shell/licences/phosphor.txt'],
  ['Piper, ONNX Runtime', 'shell/licences/voice.txt'], // Kept: names
  ['eSpeak NG: GPL 3.0', 'shell/licences/gpl-3.0.txt'], // Kept: a name
  ['Speech Rule Engine: Apache 2.0', 'shell/speech/speech-rule-engine-4.1.5/LICENSE'], // Kept: a name
  [t('Font: {name}', { name: 'Schibsted Grotesk' }), 'style/fonts/schibsted-grotesk-1.100/LICENSE'], // Kept: a name
  [t('Font: {name}', { name: 'Vollkorn' }), 'style/fonts/eruko-maths-letters-5.001/LICENSE'], // Kept: a name
  [t('Font: {name}', { name: 'IBM Plex Mono' }), 'style/fonts/ibm-plex-mono-2.3/LICENSE'], // Kept: a name
  [t('Font: {name}', { name: 'Eruko Maths Signs' }), 'style/fonts/eruko-maths-signs-1.005/LICENSE'] // Kept: a name
]

/**
 * A plain text file as paragraphs: every word, the lines broken for an 80-column file joined, a
 * list's items and a heading each on a line of their own.
 * @param {string} text
 */
const paragraphs = text =>
  text.split(/\n[ \t%]*\n/).flatMap(block => {
    /** @type {string[]} */
    const lines = []
    for (const raw of block.split('\n')) {
      const line = raw.replace(/^% ?/, '')
      if (/^[ %=-]*$/.test(line)) continue
      const last = lines.at(-1)
      if (last === undefined || last.startsWith('#') || /^ *(-|\d+[.)]|[a-z][.)]|https?:|#) ?/.test(line)) lines.push(line.trim())
      else lines[lines.length - 1] = `${last} ${line.trim()}`
    }
    return lines.map(line => (line.startsWith('#') ? h('h3', null, line.replace(/^#+ */, '')) : h('p', null, line)))
  })

export class ShellLicences extends Screen {
  /** Each file's text once opened. @type {Map<string, string>} */
  #read = new Map()

  /** @param {string} file */
  async #open(file) {
    if (this.#read.has(file)) return
    const text = await fetch(file)
      .then(r => (r.ok ? r.text() : Promise.reject(new Error(r.statusText))))
      .catch(() => '')
    this.#read.set(file, text || t('This text did not load. Check your connection, then open it again.'))
    this.update()
    if (!text) this.#read.delete(file)
  }

  view() {
    setTitle(t('Licences'))
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'st st-read about' },
      h(
        'div',
        { class: 'st-lead' },
        h('a', { class: 'st-back', href: linkTo('/about') }, chevron(), t('About Eruko')),
        h('h1', null, t('Licences'))
      ),
      h(
        'div',
        { class: 'st-stage' },
        h(
          'ul',
          { class: 'rows about-rows about-licences' },
          texts().map(([title, file]) =>
            h(
              'li',
              { key: file },
              h(
                'details',
                {
                  ontoggle: (/** @type {Event} */ e) =>
                    e.currentTarget instanceof HTMLDetailsElement && e.currentTarget.open && void this.#open(file)
                },
                h('summary', null, h('span', null, title), chevron()),
                h('div', { class: 'about-text', lang: 'en' }, paragraphs(this.#read.get(file) ?? ''))
              )
            )
          ),
          h(
            'li',
            { key: 'source' },
            h('a', { href: SOURCE, target: '_blank', rel: 'noopener' }, h('span', null, t('Source code')), chevron())
          )
        )
      )
    )
  }
}
customElements.define('shell-licences', ShellLicences)

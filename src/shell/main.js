// Hides: how the app starts. The record opens first, so every part is in memory at the first
// paint; then the shell takes the page. A record that could not be opened leaves one plain note
// instead, and so, until it answers, does another tab holding the record that does not answer. Last,
// the service worker is registered, so the app opens offline after the first visit.
import { onRecord, openRecords, recordState } from '../record/index.js'
import { setLanguage, t } from '../kernel/text.logic.js'
import { LOAD, OPEN } from './languages.gen.js'
import { language, languageUnasked, setLanguage as keepLanguage } from './language.js'
import { LANGUAGES, TRANSLATED } from './languages.logic.js'

const found = document.getElementById('root')
if (!found) throw new Error('The page has no #root.')
const root = found

/**
 * A note's title and text, read when it is shown.
 * @param {string} state
 * @returns {[string, string] | null}
 */
const noteOf = state =>
  state === 'waiting'
    ? [
        t('Another Eruko tab is not answering'),
        t('That tab holds your record. Switch to it, or close it, and this page opens.')
      ]
    : state === 'failed'
      ? [
          t('Eruko could not open your record'),
          t(
            'Eruko deleted nothing. Reload the page. If this note comes back, check that your browser lets this site store data.'
          )
        ]
      : null

/**
 * Show a plain note in place of the app.
 * @param {string} state
 */
function showNote(state) {
  const note = noteOf(state)
  if (!note) return
  const main = document.createElement('main')
  main.id = 'main'
  main.className = 'page'
  const col = document.createElement('div')
  col.className = 'page-col'
  const h1 = document.createElement('h1')
  h1.textContent = note[0]
  const p = document.createElement('p')
  p.textContent = note[1]
  col.append(h1, p)
  if (state === 'failed' && recordState().why) {
    const why = document.createElement('p')
    why.className = 'lrn-ss-note'
    // The record's own reason, in English whatever the language.
    why.lang = 'en'
    why.textContent = recordState().why
    col.append(why)
  }
  main.append(col)
  root.replaceChildren(main)
}

const stopWaiting = onRecord(e => {
  if (e.type === 'answering' && !e.ok) showNote('waiting')
})
const state = await openRecords(new URL('record/', document.baseURI).pathname)
stopWaiting()
/**
 * The first screen when the device's languages match none listed: the listed languages, each
 * named in itself; a pick is kept and the page opens in it.
 */
function askLanguage() {
  const main = document.createElement('main')
  main.id = 'main'
  main.className = 'page'
  const col = document.createElement('div')
  col.className = 'page-col'
  for (const [tag, name] of LANGUAGES.filter(([tag]) => TRANSLATED.includes(tag))) {
    const b = document.createElement('button')
    b.className = 'btn'
    b.lang = tag
    b.textContent = name
    b.addEventListener('click', () => keepLanguage(tag))
    col.append(b)
  }
  main.append(col)
  root.replaceChildren(main)
}

if (state === 'failed') showNote(state)
else if (languageUnasked) askLanguage()
else {
  // The chosen language's lines are in place before any screen is drawn.
  const tag = language.get()
  const load = LOAD[tag]
  if (load) setLanguage(tag, (await load()).default, OPEN[tag] ?? [])
  document.documentElement.lang = tag
  await import('./app.js')
}

// The app keeps what it has downloaded (sw.js), so every page opens with no connection after the
// first visit. A browser with no module service worker runs the app all the same. Coming back to
// the tab looks for a new version, which waits until every Eruko tab is closed (sw.js).
// The owner's own copy (port 9999, his Super+S, also reached through Tailscale on port 8448) keeps
// nothing: a reload always shows the newest files, with no forced reload. Any worker it kept before
// is removed.
const ownCopy =
  (location.hostname === '127.0.0.1' && location.port === '9999') ||
  (location.hostname.endsWith('.ts.net') && location.port === '8448')
if ('serviceWorker' in navigator && ownCopy) {
  navigator.serviceWorker
    .getRegistrations()
    .then(list => Promise.all(list.map(r => r.unregister())))
    .then(() => caches.delete('eruko'))
    .catch(() => {})
} else if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker
  sw.register(new URL('sw.js', document.baseURI), { type: 'module', updateViaCache: 'none' })
    .then(registration =>
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {})
      })
    )
    .catch(() => {})
}

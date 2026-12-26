// Hides: how the app and the courses opened get kept for use with no connection, a pack at a time. The service
// worker keeps files only when asked (sw.js), since a browser stops a worker that runs for long: the
// page asks, waits a second, and asks again until none is left. When the host says it is busy, or
// cannot be reached, the page rests a minute, twice as long each time up to a quarter of an hour, or
// as long as the host names. One tab asks for all; a closed one leaves the rest to the next visit.
import { languageNow } from '../kernel/text.logic.js'

const PAUSE_MS = 1000
const REST_MS = 60_000
const LONGEST_REST_MS = 15 * REST_MS
// A worker the browser stopped never answers.
const ANSWER_MS = 60_000

/** @typedef {{ left: number, stopped: boolean, pause: number }} Answer */

/** @param {number} ms */
const sleep = ms => new Promise(done => setTimeout(done, ms))

/**
 * Ask the worker to keep the next files; null when it does not answer.
 * @param {ServiceWorker} worker
 * @param {readonly string[]} packs
 * @returns {Promise<Answer | null>}
 */
const ask = (worker, packs) =>
  new Promise(done => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = e => done(e.data)
    setTimeout(() => done(null), ANSWER_MS)
    worker.postMessage({ keep: packs }, [port2])
  })

/**
 * Keep the app's own files, those of `packs` and of every course opened before, resting whenever the
 * host asks for it.
 * @param {readonly string[]} [packs] shell/packs.logic.js
 */
export const keepOffline = (packs = []) =>
  navigator.locks.request('eruko-keep-offline', async () => {
    let rest = REST_MS
    for (;;) {
      const { active } = await navigator.serviceWorker.ready
      const answer = active && (await ask(active, packs))
      if (answer && !answer.left) return
      if (answer && !answer.stopped) {
        rest = REST_MS
        await sleep(PAUSE_MS)
      } else {
        await sleep(Math.max(rest, (answer?.pause ?? 0) * 1000))
        rest = Math.min(2 * rest, LONGEST_REST_MS)
      }
    }
  })

/** The courses this page asked for. @type {Set<string>} */
const opened = new Set()

/**
 * Keep a course once it is opened: the packs of every unit it has a page of, and the chosen
 * language's.
 * @param {import('../kernel/pages.logic.js').Unit} unit
 */
export function keepCourse({ slug, pages }) {
  // A page with no worker keeps nothing.
  if (opened.has(slug) || !navigator.serviceWorker?.controller) return
  opened.add(slug)
  const folders = [...new Set(pages.map(p => p.file.split('/')[0] ?? ''))]
  const tag = languageNow()
  keepOffline(tag === 'en' ? folders : folders.flatMap(f => [f, `${f}-${tag}`])).catch(() => {})
}

// Hides: what the app keeps for use with no connection, and when a new version takes over. A
// module worker: its list of files, each with the start of its SHA-256, is the generated
// sw-manifest.gen.js, so a changed file is a new list and a new worker. It waits until every
// Eruko tab is closed before taking over: a new version never changes or reloads a page that is
// open.
//
// - A host may limit how many files it sends a visitor (GitHub Pages answers 429, "Rate limits
//   exceeded"), so the files come in packs (scripts/packs.mjs, shell/packs.logic.js), each one
//   request: unpacked as it arrives, every file checked against the list's hash. A pack the host does
//   not have, or a few files that changed, come one by one, four at a time.
// - A first visit installs what the first screen needs, the pack `first`; the page waits for it
//   (index.html), then asks for the rest of the shell, and for a course when it is opened
//   (shell/keep-offline.js). What is kept stays kept, so a stopped download goes on at the next
//   visit. A mark in the cache (PARTIAL) says the kept packs are not whole yet.
// - What is kept: the shell, and every course some file of which is kept.
// - A new version over a whole one installs whole: until every file of the kept packs is there the
//   old worker goes on, so an app that opens offline never stops doing so. Over one not whole it
//   takes over at once.
// - A file kept by an earlier worker with the same hash is not fetched again; a file whose bytes do
//   not match the list's hash is not kept.
// - A file of the list comes from the worker's copy once kept. Not kept yet, it is fetched and kept,
//   and asked for again a moment later when the host says it is busy.
// - A page is fetched from the network first, so a new version shows on the next open; offline, or
//   when the host is busy, the last page fetched is used, and every file kept still loads.
// - A script's font face is on no list: a page asks only for the faces of the scripts it shows, so
//   each face is kept once a page first fetches it, and served from that copy after.
// - The read-aloud engine and voices (shell/speech/) are on no list either: over 300 MB, fetched
//   only by a learner who presses Read aloud, each kept once fetched. Each sits in a folder that
//   names its version, so a kept copy never goes stale.
// - A new worker, taking over, drops the copies its list no longer names.
import { FILES } from './sw-manifest.gen.js'
import { packOf } from './shell/packs.logic.js'

/** The worker's own scope: sw.js runs only as a service worker. */
const worker = (
  /** @returns {ServiceWorkerGlobalScope} */ () => {
    if (self instanceof ServiceWorkerGlobalScope) return self
    throw new Error('sw.js runs as a service worker.')
  }
)()

const BASE = new URL('./', worker.location.href).pathname
const CACHE = 'eruko'
const SHELL = `${BASE}index.html`
const LISTED = new Map(Object.entries(FILES))
// The faces of the scripts the text is set in, each kept once first fetched.
const FACE = /^style\/fonts\/[^?#]+\.woff2$/
// The read-aloud engine and voices, each kept once first fetched.
const SPEECH = /^shell\/speech\/[^?#]+$/

/**
 * The key a file of the list is kept under: its address with its hash, so each version of a
 * file is its own copy.
 * @param {string} path the file's path inside the app
 */
const keyOf = path => `${BASE}${path}?sha=${LISTED.get(path)}`

/**
 * The start of a body's SHA-256, as the list writes it.
 * @param {ArrayBuffer} bytes
 */
async function hashOf(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...digest.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Keep a response under a file's key when its bytes are the listed ones; true when kept.
 * @param {Cache} cache
 * @param {string} path
 * @param {Response} response
 */
async function keep(cache, path, response) {
  if (!response.ok || response.redirected) return false
  if ((await hashOf(await response.clone().arrayBuffer())) !== LISTED.get(path)) return false
  await cache.put(keyOf(path), response)
  return true
}

/** The host asks for a pause: too many requests, or it cannot answer now. @param {Response} r */
const busy = r => r.status === 429 || r.status >= 500

/** The pause a busy host names, in seconds; 0 when it names none. @param {Response} r */
const pauseOf = r => Number(r.headers.get('retry-after')) || 0

/**
 * Fetch a file of the list and keep it: from the browser's own copy when that has the listed bytes,
 * else past it (a host may let the browser keep a file for minutes). A busy host is asked again
 * after each of `pauses`, in seconds.
 * @param {Cache} cache
 * @param {string} path
 * @param {number[]} [pauses]
 * @returns {Promise<{ response: Response, kept: boolean }>}
 */
async function get(cache, path, pauses = []) {
  const ask = (/** @type {RequestCache} */ mode) => fetch(`${BASE}${path}`, { cache: mode })
  let response = await ask('default')
  for (const s of pauses) {
    if (!busy(response)) break
    await new Promise(done => setTimeout(done, s * 1000))
    response = await ask('default')
  }
  if (response.ok && !(await keep(cache, path, response.clone()))) {
    const fresh = await ask('no-cache')
    if (!fresh.ok) return { response: busy(fresh) ? fresh : response, kept: false }
    return { response: fresh, kept: await keep(cache, path, fresh.clone()) }
  }
  return { response, kept: response.ok }
}

const AT_ONCE = 4
/** Files kept one by one in one go, and the rest between two goes: about 30 files a second at most. */
const BATCH = 40
const PAUSE_MS = 1000

/**
 * Keep `paths`, four at a time, and stop at the first the host is too busy for or that cannot be
 * reached. `done` are the files kept, or that the host does not have as listed.
 * @param {Cache} cache
 * @param {string[]} paths
 */
async function keepEach(cache, paths) {
  /** @type {Set<string>} */
  const done = new Set()
  const queue = [...paths]
  let stopped = false
  let pause = 0
  const run = async () => {
    for (let path = queue.shift(); path !== undefined && !stopped; path = queue.shift())
      try {
        const { response } = await get(cache, path)
        if (busy(response)) {
          stopped = true
          pause = Math.max(pause, pauseOf(response))
          return
        }
        done.add(path)
      } catch {
        // No connection, or no room: tried again later.
        stopped = true
      }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, run))
  return { done, stopped, pause }
}

/** The mark that the shell is not whole yet. */
const PARTIAL = `${BASE}?partial`

/** The files the host does not have as listed, and how often a pack broke off, since the worker woke. */
const refused = new Set()
/** @type {Map<string, number>} */
const broken = new Map()

/**
 * The files not kept yet, by their pack: those of `packs`, in that order, and with `held` those of
 * every pack that has a file kept.
 * @param {Cache} cache
 * @param {readonly string[]} packs
 * @param {boolean} held
 * @returns {Promise<Map<string, string[]>>}
 */
async function missingFrom(cache, packs, held) {
  const kept = new Set((await cache.keys()).map(r => r.url))
  // The page names every module its first screen loads (scripts/gen/preload.mjs).
  const page = (await (await cache.match(SHELL))?.text()) ?? ''
  const wanted = new Set(packs)
  /** @type {Map<string, string[]>} */
  const missing = new Map(packs.map(name => [name, []]))
  for (const path of LISTED.keys()) {
    const name = packOf(path, page)
    if (kept.has(new URL(keyOf(path), worker.location.href).href)) {
      if (held) wanted.add(name)
    } else if (!refused.has(path)) {
      const own = missing.get(name) ?? []
      missing.set(name, own)
      own.push(path)
    }
  }
  return new Map([...missing].filter(([name, files]) => wanted.has(name) && files.length))
}

/**
 * A reader of a stream's bytes, so many at a time.
 * @param {ReadableStream<Uint8Array<ArrayBuffer>>} stream
 */
function reading(stream) {
  const reader = stream.getReader()
  let rest = new Uint8Array()
  /** @param {number} length */
  return async length => {
    const bytes = new Uint8Array(length)
    for (let at = 0; at < length; ) {
      if (!rest.length) {
        const { done, value } = await reader.read()
        if (done) throw new Error('The pack is cut short.')
        rest = value
      }
      const some = rest.subarray(0, length - at)
      bytes.set(some, at)
      at += some.length
      rest = rest.subarray(some.length)
    }
    return bytes
  }
}

/**
 * Keep the files of a pack, each as it arrives; the pause a busy host names, or undefined when it
 * is not busy.
 * @param {Cache} cache
 * @param {string} name
 * @param {ReadonlySet<string>} missing the files of it to keep
 */
async function unpack(cache, name, missing) {
  const response = await fetch(`${BASE}packs/${name}.pack`, { cache: 'no-cache' }).catch(() => null)
  // No connection: a stop like a busy host's.
  if (!response) return 0
  if (busy(response)) return pauseOf(response)
  // No such pack.
  if (!response.ok || !response.body) return undefined
  const next = reading(response.body.pipeThrough(new DecompressionStream('gzip')))
  const length = new DataView((await next(4)).buffer).getUint32(0)
  /** @type {[string, number, string][]} */
  const index = JSON.parse(new TextDecoder().decode(await next(length)))
  for (const [path, size, type] of index) {
    const bytes = await next(size)
    if (missing.has(path)) await keep(cache, path, new Response(bytes, { headers: { 'content-type': type } }))
  }
  return undefined
}

/** From how many files of a pack missing the pack is asked for in their place. */
const PACK_FROM = 40

/**
 * Keep the next of the files missing: a whole pack, or a few files one by one, where the host has no
 * pack or it broke off twice. Whether the host stopped it, and the pause it named in seconds.
 * @param {Cache} cache
 * @param {Map<string, string[]>} missing
 */
async function keepNext(cache, missing) {
  const [name, files] = [...missing].find(([p, own]) => own.length >= PACK_FROM && (broken.get(p) ?? 0) < 2) ?? []
  if (!name || !files) {
    const { done, stopped, pause } = await keepEach(cache, [...missing.values()].flat().slice(0, BATCH))
    for (const path of done) refused.add(path)
    return { stopped, pause }
  }
  try {
    const pause = await unpack(cache, name, new Set(files))
    if (pause !== undefined) return { stopped: true, pause }
    // What it did not bring comes one by one.
    broken.set(name, 2)
  } catch {
    broken.set(name, (broken.get(name) ?? 0) + 1)
  }
  return { stopped: false, pause: 0 }
}

/** The page itself, past the browser's own copy. Not reached now, it is kept on a later visit. @param {Cache} cache */
const keepShell = cache =>
  cache.add(new Request(SHELL, { cache: 'no-cache' })).then(
    () => true,
    () => false
  )

worker.addEventListener('install', event => event.waitUntil(install()))

async function install() {
  const cache = await caches.open(CACHE)
  const whole = worker.registration.active && !(await cache.match(PARTIAL))
  if (!whole) {
    await cache.put(PARTIAL, new Response(''))
    await keepShell(cache)
  }
  for (;;) {
    const missing = await missingFrom(cache, whole ? SHELL_PACKS : ['first'], Boolean(whole))
    if (!missing.size) break
    const { stopped } = await keepNext(cache, missing)
    // Over a whole version: this one waits its turn whole, or is tried again on a later visit.
    if (stopped && whole) throw new Error('Not every file was reached.')
    if (stopped) break
    if (whole) await new Promise(done => setTimeout(done, PAUSE_MS))
  }
  if (whole) await keepShell(cache)
  else await worker.skipWaiting()
}

/** What every page may need: the first screen's files, then the rest outside the units. */
const SHELL_PACKS = ['first', 'shell']

/**
 * Keep the next files: how many are left, whether the host stopped it, and the pause it named in
 * seconds.
 * @param {string[]} opened the packs of the course opened
 */
async function keepMore(opened) {
  const cache = await caches.open(CACHE)
  const find = () => missingFrom(cache, [...SHELL_PACKS, ...opened], true)
  const missing = await find()
  const r = missing.size ? await keepNext(cache, missing) : { stopped: false, pause: 0 }
  const after = missing.size ? await find() : missing
  if (!SHELL_PACKS.some(name => after.has(name))) await cache.delete(PARTIAL)
  return { ...r, left: [...after.values()].flat().length }
}

/** One at a time: a page that waited too long asks again. @type {Promise<unknown>} */
let turn = Promise.resolve()

// shell/keep-offline.js asks, on a port the answer goes back on.
worker.addEventListener('message', event => {
  const opened = event.data?.keep
  if (!Array.isArray(opened)) return
  turn = turn.then(async () => event.ports[0]?.postMessage(await keepMore(opened))).catch(() => {})
  event.waitUntil(turn)
})

worker.addEventListener('activate', event => {
  const wanted = new Set([SHELL, PARTIAL, ...[...LISTED.keys()].map(keyOf)])
  /** @param {URL} url */
  const keptFace = url =>
    FACE.test(url.pathname.slice(BASE.length)) || SPEECH.test(url.pathname.slice(BASE.length))
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache =>
        cache.keys().then(requests =>
          Promise.all(
            requests
              .filter(r => {
                const url = new URL(r.url)
                return !wanted.has(`${url.pathname}${url.search}`) && !keptFace(url)
              })
              .map(r => cache.delete(r))
          )
        )
      )
      // The page's request starts while the worker wakes, not after.
      .then(() => worker.registration.navigationPreload?.enable())
      .then(() => worker.clients.claim())
  )
})

worker.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== worker.location.origin || !url.pathname.startsWith(BASE)) return
  const path = url.pathname.slice(BASE.length)
  if (request.mode === 'navigate') event.respondWith(page(event))
  else if (LISTED.has(path)) event.respondWith(file(path))
  else if (FACE.test(path) || SPEECH.test(path)) event.respondWith(face(request))
})

/** @param {FetchEvent} event */
async function page(event) {
  const cache = await caches.open(CACHE)
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request))
    // Only Eruko's own page is kept for offline: not a redirect, and not another network's
    // sign-in page answering in its place.
    if (response.ok && isPage(response) && !response.redirected) await cache.put(SHELL, response.clone())
    return (busy(response) && (await cache.match(SHELL))) || response
  } catch (err) {
    const shell = await cache.match(SHELL)
    if (shell) return shell
    throw err
  }
}

/** @param {string} path */
async function file(path) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(keyOf(path))
  if (hit) return hit
  // A page waits for it: a busy host is asked again after one, two and four seconds.
  return (await get(cache, path, [1, 2, 4])).response
}

/** @param {Response} response */
const isPage = response => (response.headers.get('content-type') ?? '').includes('text/html')

/**
 * A script's font face, or a read-aloud file: the copy kept when a page first fetched it, else
 * fetched and kept. Its folder names its version, so a kept copy never goes stale.
 * @param {Request} request
 */
async function face(request) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(request)
  // A host may answer a missing file with a page: never kept for the file, and one kept before goes.
  if (hit && !isPage(hit)) return hit
  // Offline, a face never used before is simply not there: the text keeps its fallback font, and
  // the page gets a plain "unavailable" instead of a failed fetch it would report as an error.
  const response = await fetch(request).catch(() => new Response(null, { status: 503 }))
  if (response.ok && !response.redirected && !isPage(response)) await cache.put(request, response.clone())
  return response
}

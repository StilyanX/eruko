// Hides: how a sentence becomes sound. A module worker, so the page never stalls while a voice
// speaks: eSpeak NG (inside piper-phonemize) turns the sentence into sounds, a Latin name taking
// its Latin sounds (speech-names.gen.js), and the language's
// Piper voice, run by ONNX Runtime as WebAssembly, turns those into samples. Nothing leaves the
// device. Each voice is fetched the first time its language is read, and the service worker keeps
// it after (sw.js); until then the worker reports how much has arrived.
//
// In:  { id, text, lang, stretch }  one sentence, in one of the VOICES languages; stretch slows
//      (above 1) or speeds (below 1) the voice
// Out: { id, samples, rate } | { id, error } | { loading: { loaded, total } }

// Sentences are spoken one at a time, in the order asked. The listener is in place before the
// engine loads, so a sentence sent at once is not lost; it waits until the engine is ready.
/** @type {() => void} */
let loaded = () => {}
let queue = new Promise(resolve => {
  loaded = () => resolve(undefined)
})
addEventListener('message', (/** @type {MessageEvent} */ e) => {
  const job = e.data
  queue = queue.then(() =>
    speak(job).catch(err => postMessage({ id: job.id, error: String(err?.message ?? err) }))
  )
})

import { NAMES } from './speech-names.gen.js'

const LATIN_NAMES = new Map(Object.entries(NAMES))

const here = (/** @type {string} */ path) => new URL(path, import.meta.url).href
const PHONEMIZE = here('./speech/piper-phonemize-1.0.0/piper_phonemize')
// Both are vendored as their makers ship them, untyped (shell/speech/*/VENDOR.json).
/** @type {any} */
const ort = await import(here('./speech/onnxruntime-web-1.18.0/ort.wasm-core.min.js'))
/** @type {{ createPiperPhonemize: (options: object) => Promise<{ callMain: (args: string[]) => void }> }} */
const { createPiperPhonemize } = await import(`${PHONEMIZE}.mjs`)

/** One voice per language the app is written in; each its folder under speech/voices/. */
const VOICES = /** @type {const} */ ({
  en: 'piper-en_GB-alba-medium-1.0.0',
  de: 'piper-de_DE-thorsten-medium-1.0.0',
  fr: 'piper-fr_FR-siwis-medium-1.0.0',
  it: 'piper-it_IT-paola-medium-1.0.0'
})

// One thread: more needs cross-origin isolation, which the app's host does not give.
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = here('./speech/onnxruntime-web-1.18.0/')

/**
 * A loaded voice: its model's session and its settings file.
 * @typedef {{ session: { run: (feeds: Record<string, unknown>) => Promise<Record<string, { data: Float32Array<ArrayBuffer> }>> }, config: any }} Voice
 */
/** @type {Map<string, Promise<Voice>>} */
const voices = new Map()

/**
 * A file's bytes, reporting each chunk as it arrives.
 * @param {string} url
 */
async function fetchBytes(url) {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`)
  const total = Number(response.headers.get('content-length') ?? 0)
  const reader = response.body.getReader()
  /** @type {Uint8Array[]} */
  const chunks = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    postMessage({ loading: { loaded, total } })
  }
  const bytes = new Uint8Array(loaded)
  let at = 0
  for (const c of chunks) {
    bytes.set(c, at)
    at += c.length
  }
  return bytes
}

/** @param {keyof typeof VOICES} lang */
function voiceOf(lang) {
  let voice = voices.get(lang)
  if (!voice) {
    const dir = here(`./speech/voices/${VOICES[lang]}/`)
    voice = (async () => {
      const config = await (await fetch(`${dir}model.onnx.json`)).json()
      const session = await ort.InferenceSession.create(await fetchBytes(`${dir}model.onnx`))
      return { session, config }
    })()
    // A failed fetch is tried again on the next sentence, not kept.
    voice.catch(() => voices.delete(lang))
    voices.set(lang, voice)
  }
  return voice
}

/**
 * Sounds for each piece of text, by the voice's eSpeak language, in order. A fresh module each
 * time: the program runs once per start.
 * @param {string[]} texts
 * @param {string} espeakVoice
 * @returns {Promise<string[][]>}
 */
async function espeakSounds(texts, espeakVoice) {
  /** @type {string[][]} */
  const sounds = []
  const module = await createPiperPhonemize({
    print: (/** @type {string} */ line) => {
      sounds.push([JSON.parse(line).phonemes].flat(2))
    },
    printErr: () => {},
    locateFile: (/** @type {string} */ f) =>
      f.endsWith('.wasm') ? `${PHONEMIZE}.wasm` : f.endsWith('.data') ? `${PHONEMIZE}.data` : f
  })
  module.callMain([
    '-l',
    espeakVoice,
    '--input',
    JSON.stringify(texts.map(text => ({ text }))),
    '--espeak_data',
    '/espeak-ng-data'
  ])
  if (sounds.length !== texts.length) throw new Error('No sounds for the sentence.')
  return sounds
}

const SPOKEN = /[\p{L}\p{N}]/u

/**
 * The sentence's sounds. In English, a Latin name the course holds (speech-names.gen.js) takes
 * the sounds of eSpeak's Latin rules, a possessive 's after it a "z"; the rest goes through the
 * voice's own rules, piece by piece, each piece keeping a comma or stop it starts with.
 * @param {string} text
 * @param {string} lang
 * @param {string} espeakVoice
 */
async function soundsOf(text, lang, espeakVoice) {
  /** @type {({ name: string[] } | { text: string })[]} */
  const parts = []
  let at = 0
  if (lang === 'en')
    for (const m of text.matchAll(/\b([A-Z][a-z]+)(['’]s)?\b/g)) {
      const sound = LATIN_NAMES.get(m[1] ?? '')
      if (!sound) continue
      parts.push({ text: text.slice(at, m.index) })
      parts.push({ name: [...Array.from(sound), ...(m[2] ? ['z'] : [])] })
      at = m.index + m[0].length
    }
  parts.push({ text: text.slice(at) })
  const spoken = parts.flatMap(p => ('text' in p && SPOKEN.test(p.text) ? [p.text] : []))
  const said = spoken.length ? await espeakSounds(spoken, espeakVoice) : []
  /** @type {string[]} */
  const sounds = []
  let k = 0
  for (const p of parts) {
    /** @type {string[]} */
    let piece
    if ('name' in p) piece = p.name
    else {
      const lead = /^\s*([,;:.!?])/.exec(p.text)?.[1]
      piece = [...(lead ? [lead] : []), ...(SPOKEN.test(p.text) ? (said[k++] ?? []) : [])]
      if (!SPOKEN.test(p.text) && !lead) piece = []
    }
    if (!piece.length) continue
    if (sounds.length) sounds.push(' ')
    sounds.push(...piece)
  }
  if (!sounds.length) throw new Error('No sounds for the sentence.')
  return sounds
}

/**
 * The ids the voice reads, as Piper 1.5 makes them: start, then each sound and a pause mark, then
 * end. A vowel pair the voice was trained on as one sound (its vowel_clusters, such as the "aɪ" of
 * "ideas") is one id; read as two, "the ideas" came out as "de dedias". A sound the voice does not
 * know is left out.
 * @param {string[]} sounds
 * @param {{ phoneme_id_map: Record<string, number[]> }} config
 */
function idsOf(sounds, { phoneme_id_map: map }) {
  const one = (/** @type {string} */ p) => map[p] ?? []
  const pad = one('_')
  /** @type {number[]} */
  const ids = [...one('^'), ...pad]
  for (let i = 0; i < sounds.length; i++) {
    const pair = `${sounds[i]}${sounds[i + 1] ?? ''}`
    const sound = map[pair] && sounds[i + 1] ? pair : (sounds[i] ?? '')
    if (sound === pair) i++
    const id = one(sound)
    if (id.length) ids.push(...id, ...pad)
  }
  return [...ids, ...one('$')]
}

/** @param {{ id: number, text: string, lang: keyof typeof VOICES, stretch?: number }} job */
async function speak({ id, text, lang, stretch = 1 }) {
  const { session, config } = await voiceOf(VOICES[lang] ? lang : 'en')
  const ids = idsOf(await soundsOf(text, lang, config.espeak.voice), config)
  const { noise_scale, length_scale, noise_w } = config.inference
  /** @type {Record<string, any>} */
  const feeds = {
    input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor(
      'float32',
      Float32Array.from([noise_scale, length_scale * stretch, noise_w]),
      [3]
    )
  }
  if (Object.keys(config.speaker_id_map ?? {}).length)
    feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1])
  const { output } = await session.run(feeds)
  if (!output) throw new Error('The voice made no sound.')
  const samples = output.data
  postMessage({ id, samples, rate: config.audio.sample_rate }, { transfer: [samples.buffer] })
}

// Every sentence asked for so far waits on this; the engine has loaded.
loaded()

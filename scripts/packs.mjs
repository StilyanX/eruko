// Hides: how the app's files are packed for the service worker (src/sw.js), so a first visit asks the
// host for one file a course and not for thousands: src/packs/<name>.pack, gzip of, in order, the
// length of the index in four bytes, the index (JSON: [path, size, type] a file) and the files' bytes.
// Which file is in which pack: src/shell/packs.logic.js. The packs are not kept in the repository:
// the host's build writes them before it uploads src/ (.github/workflows/pages.yml). Without them,
// or with old ones, the worker fetches the files one by one. A pack with nothing new is left alone.
// node scripts/packs.mjs
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { packOf } from '../src/shell/packs.logic.js'
import { filesOf } from './lib/sw-manifest.mjs'

const SRC = path.resolve(import.meta.dirname, '..', 'src')
const OUT = path.join(SRC, 'packs')
const MADE = path.join(OUT, 'made.json')

/** What each file is served as: a script of another type is refused by the browser. @type {Record<string, string>} */
const TYPES = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
}

/** @returns {Record<string, string>} */
function madeBefore() {
  try {
    return JSON.parse(readFileSync(MADE, 'utf8'))
  } catch {
    return {}
  }
}

const page = readFileSync(path.join(SRC, 'index.html'), 'utf8')
const hashes = filesOf()
/** @type {Map<string, string[]>} */
const packs = new Map()
for (const p of Object.keys(hashes)) packs.set(packOf(p, page), [...(packs.get(packOf(p, page)) ?? []), p])
mkdirSync(OUT, { recursive: true })
const before = madeBefore()
/** @type {Record<string, string>} */
const made = {}
let n = 0
for (const [name, files] of packs) {
  n++
  const hash = createHash('sha256').update(JSON.stringify(files.map(p => [p, hashes[p]]))).digest('hex')
  made[name] = hash
  if (before[name] === hash && readdirSync(OUT).includes(`${name}.pack`)) continue
  const bodies = files.map(p => readFileSync(path.join(SRC, p)))
  const index = Buffer.from(JSON.stringify(files.map((p, i) => [p, bodies[i]?.length, TYPES[path.extname(p)] ?? 'text/plain; charset=utf-8'])))
  const length = Buffer.alloc(4)
  length.writeUInt32BE(index.length)
  const pack = gzipSync(Buffer.concat([length, index, ...bodies]), { level: 9 })
  writeFileSync(path.join(OUT, `${name}.pack`), pack)
  console.log(`[${n}/${packs.size}] ${name}: ${files.length} files, ${(pack.length / 1e6).toFixed(2)} MB`)
}
for (const f of readdirSync(OUT)) if (f.endsWith('.pack') && !packs.has(f.slice(0, -5))) rmSync(path.join(OUT, f))
writeFileSync(MADE, JSON.stringify(made))

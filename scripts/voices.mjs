#!/usr/bin/env node
// Fetches the read-aloud voices into src/shell/speech/voices/.
// Each voice is some 60 MB, too large for the repository, so its folder holds only its VENDOR.json:
// where the model comes from and the SHA-256 of each file. A file already there with the right
// hash is kept; a file whose bytes do not match is refused and deleted.
//   node scripts/voices.mjs
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const DIR = path.resolve(import.meta.dirname, '..', 'src', 'shell', 'speech', 'voices')
/** @param {Uint8Array} bytes */
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

const voices = readdirSync(DIR).filter(d => existsSync(path.join(DIR, d, 'VENDOR.json')))
let failed = 0
for (const [i, voice] of voices.entries()) {
  const step = `[${i + 1}/${voices.length}] ${voice}`
  const vendor = JSON.parse(readFileSync(path.join(DIR, voice, 'VENDOR.json'), 'utf8'))
  for (const [file, want] of Object.entries(/** @type {Record<string, string>} */ (vendor.files))) {
    const out = path.join(DIR, voice, file)
    if (existsSync(out) && sha(readFileSync(out)) === want) {
      console.log(`${step}: ${file} already here`)
      continue
    }
    const url = file.endsWith('.json') ? `${vendor.source}.json` : vendor.source
    console.log(`${step}: fetching ${file}`)
    const response = await fetch(url)
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (!response.ok || sha(bytes) !== want) {
      console.error(
        `${step}: ${file} refused: ${response.ok ? 'its hash does not match' : response.status}`
      )
      rmSync(out, { force: true })
      failed++
      continue
    }
    writeFileSync(out, bytes)
    console.log(`${step}: ${file} done (${(bytes.length / 1e6).toFixed(0)} MB)`)
  }
}
if (failed) {
  console.error(`voices: ${failed} file(s) not fetched`)
  process.exit(1)
}
console.log('voices: every voice is here')

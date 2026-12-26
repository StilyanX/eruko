import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// The only outside code the app runs is vendored into src/: the
// record's SQLite, the two faces and the two maths faces cut for Eruko (scripts/maths-fonts.py), and what a unit vendors for itself in its core/ (a sound
// player), and the read-aloud engine and voices (shell/speech/). Each folder records its version and each file's SHA-256 in a VENDOR.json beside them;
// a changed, swapped, added or missing file fails here. A voice's model is too large for the
// repository and is fetched by scripts/voices.mjs, so a voice folder may lack it; once there it is
// checked like any other file.
const SRC = path.join(import.meta.dirname, '..', 'src')
const folders = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter(e => e.isFile() && e.name === 'VENDOR.json')
  .map(e => e.parentPath)
const byName = (/** @type {string} */ a, /** @type {string} */ b) => (a < b ? -1 : a > b ? 1 : 0)

test("the vendored code is SQLite, wa-sqlite, the read-aloud engine (ONNX Runtime, piper-phonemize, Speech Rule Engine) and its four voices, Schibsted Grotesk, IBM Plex Mono and the two maths faces cut from Vollkorn and TeX Gyre Bonum Math, and a unit's own in its core/, each in a folder named by its version", () => {
  const paths = folders.map(f => path.relative(SRC, f).split(path.sep).join('/')).sort(byName)
  assert.deepEqual(
    paths.filter(p => !p.startsWith('units/')),
    [
      'record/sqlite-3.54.0',
      'record/wa-sqlite-1.2.0',
      'shell/speech/onnxruntime-web-1.18.0',
      'shell/speech/piper-phonemize-1.0.0',
      'shell/speech/speech-rule-engine-4.1.5',
      'shell/speech/voices/piper-de_DE-thorsten-medium-1.0.0',
      'shell/speech/voices/piper-en_GB-alba-medium-1.0.0',
      'shell/speech/voices/piper-fr_FR-siwis-medium-1.0.0',
      'shell/speech/voices/piper-it_IT-paola-medium-1.0.0',
      'style/fonts/eruko-maths-letters-5.001',
      'style/fonts/eruko-maths-signs-1.005',
      'style/fonts/ibm-plex-mono-2.3',
      'style/fonts/schibsted-grotesk-1.100'
    ]
  )
  for (const p of paths.filter(p => p.startsWith('units/')))
    assert.match(p, /^units\/[^/]+\/core\/[^/]+$/)
})

for (const folder of folders)
  test(`${path.relative(SRC, folder)}: every file matches its recorded hash, and no other file is there`, () => {
    /** @type {{ version: string, files: Record<string, string> }} */
    const vendor = JSON.parse(readFileSync(path.join(folder, 'VENDOR.json'), 'utf8'))
    assert.ok(
      path.basename(folder).endsWith(`-${vendor.version}`),
      'the folder is named by the version'
    )
    const present = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter(e => e.isFile() && e.name !== 'VENDOR.json')
      .map(e => path.relative(folder, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
      .sort(byName)
    const fetched = folder.includes(`${path.sep}voices${path.sep}`)
    const recorded = Object.keys(vendor.files).sort(byName)
    assert.deepEqual(present, fetched ? recorded.filter(f => present.includes(f)) : recorded)
    for (const [name, sha] of Object.entries(vendor.files).filter(([f]) => present.includes(f)))
      assert.equal(
        createHash('sha256')
          .update(readFileSync(path.join(folder, name)))
          .digest('hex'),
        sha,
        name
      )
  })

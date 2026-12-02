#!/usr/bin/env node
// Hides: which files the C++ unit's sources become, and what each holds. From
// src/units/cpp/content/ (unit.md, labels.md, kinds/NN-slug/), after every check of
// scripts/lib/cpp-course.mjs has passed:
//   src/units/cpp/core/course.gen.js     the sections and each kind's name, plan, problem ids and
//                                        trace id (small: the unit page and the work list read it)
//   src/units/cpp/content/kNN.gen.js     one per kind folder: its worked example, its trace item
//                                        with the recorded table, its returning traces, its
//                                        problems with their tests
//   src/units/cpp/content/terms.gen.js   from content/terms.md: each term the course's code uses,
//                                        with its meaning; a
//                                        term with no meaning, or a meaning no code uses, fails
// Run after changing a source: node scripts/gen/cpp.mjs (needs g++, and gdb or nix-shell). While
// kinds are being written, --draft (or CPP_DRAFT=1) skips the one check that a kind holds 10
// problems; npm run gen runs without it.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { generated } from '../lib/generated.mjs'
import { CONTENT, buildCourse, courseShape } from '../lib/cpp-course.mjs'
import { buildTrack, checkKindFile } from '../lib/cpp-track.mjs'
import { termsIn } from '../../src/units/cpp/core/terms.logic.js'

const GEN = 'scripts/gen/cpp.mjs'
// --track-file <file>: check one track kind file alone, while its stage is written; write nothing
const one = process.argv.indexOf('--track-file')
if (one > 0) {
  try {
    const k = await checkKindFile(path.resolve(process.argv[one + 1] ?? ''))
    const c = k.content
    console.log(`${k.shape.id} ${k.shape.name}: passes its entry checks (${c.verdicts.length} verdict, ${c.count ? 1 : 0} count, ${c.alones.length} alone).`)
    process.exit(0)
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e))
    process.exit(1)
  }
}
const started = Date.now()
const draft = process.argv.includes('--draft') || process.env.CPP_DRAFT === '1'
/** @type {Awaited<ReturnType<typeof buildCourse>>} */
let built
try {
  built = await buildCourse(undefined, { draft })
} catch (e) {
  // A failed check names its file, line and rule; the stack would only hide it.
  console.error(e instanceof Error ? e.message : String(e))
  process.exit(1)
}
const { course, kinds } = built
const { sections, kinds: shape } = courseShape(course, kinds)

writeFileSync(
  path.join(CONTENT, '..', 'core', 'course.gen.js'),
  generated(
    GEN,
    `// From content/unit.md and content/kinds/. SECTIONS: the runs of kinds the unit page shows.
// KINDS: one per kind folder, in course order: its name, the kinds its plan uses, its plan (its
// first-level labels in order), its problem ids in course order, its trace item's id, its bug
// items' ids and whether it has a changed example.
// prettier-ignore
export const SECTIONS = ${JSON.stringify(sections)}
// prettier-ignore
export const KINDS = ${JSON.stringify(shape)}
`
  )
)

for (const kind of kinds)
  writeFileSync(
    path.join(CONTENT, `k${String(kind.id).padStart(2, '0')}.gen.js`),
    generated(
      GEN,
      `// From content/kinds/${String(kind.id).padStart(2, '0')}-*/. KIND: the worked example, the trace item (its
// program, inputs, columns, the table recorded for the first input and what the program prints
// for the second), its returning traces made the same way from its problems' reference
// solutions, its changed example (the program with its changed line, or -1 for a changed input,
// what stood there before, the input and what it prints), its bug items (the problem, the line at
// fault as it stands, the cause put in, the four causes shown, the failing test shown), and the
// problems, each with its hidden tests' outputs made by the reference.
// prettier-ignore
export const KIND = ${JSON.stringify(kind)}
`
    )
  )

/** @type {Awaited<ReturnType<typeof buildTrack>>} */
let track
try {
  track = await buildTrack()
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e))
  process.exit(1)
}
writeFileSync(
  path.join(CONTENT, '..', 'core', 'track.gen.js'),
  generated(
    GEN,
    `// From content/track/. STAGES: the nine stages, each with its book. TRACK: the language track's
// kinds in track order, each with its stage, part, the kinds it needs, its clauses, its levels and
// its items' ids. READING: the nine tasks of the track's reading, each with its bound and the kind
// each of its checks is tagged with (content/t0.gen.js holds their items).
/** @type {readonly import('./track-decode.logic.js').Stage[]} */
// prettier-ignore
export const STAGES = ${JSON.stringify(track.stages)}
/** @type {readonly import('./track-decode.logic.js').TrackKind[]} */
// prettier-ignore
export const TRACK = ${JSON.stringify(track.kinds)}
/** @type {readonly import('./track-decode.logic.js').ReadingTask[]} */
// prettier-ignore
export const READING = ${JSON.stringify(track.reading)}
// READING_GAPS: the tasks of the paper's nine for which nothing passed its entry check; each is
// shown by name, not read, and left out of the claim.
/** @type {readonly Readonly<{ n: number, task: string }>[]} */
// prettier-ignore
export const READING_GAPS = ${JSON.stringify(track.gaps)}
`
  )
)
for (const [stage, kindsOf] of Object.entries(track.content))
  writeFileSync(
    path.join(CONTENT, `t${stage}.gen.js`),
    generated(
      GEN,
      `// From content/track/${stage === '0' ? 'reading' : stage}/. KINDS: each kind of the stage by its id: its worked example, its
// verdict items with what g++ and the sanitizer gave at each level, its count item with the
// counts recorded, and its items alone with their wrong versions, each through its entry check.
// prettier-ignore
export const KINDS = ${JSON.stringify(kindsOf)}
`
    )
  )

// The terms: every code line the screens show, and every span between backticks in their words.
const CODE = new Set(['lines', 'reference', 'wrong', 'template', 'good', 'bad', 'setup', 'test', 'call'])
/** @type {Set<string>} */
const used = new Set()
/** @param {unknown} v @param {string} key */
const walk = (v, key) => {
  if (typeof v === 'string') {
    const code = CODE.has(key) ? [v] : [...v.matchAll(/`([^`]+)`/g)].map(m => m[1] ?? '')
    for (const c of code) for (const term of termsIn(c)) used.add(term)
  } else if (Array.isArray(v)) {
    // A program's lines are read whole, so a comment over several lines hides its words.
    if (CODE.has(key) && v.every(x => typeof x === 'string')) walk(v.join('\n'), key)
    else for (const x of v) walk(x, key)
  } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k)
}
walk([course, kinds, track], '')
const TERMS_FILE = path.join(CONTENT, 'terms.md')
const terms = readFileSync(TERMS_FILE, 'utf8')
  .split('\n')
  .filter(l => l.startsWith('`'))
  .map(l => {
    const m = /^`([^`]+)`: (.+)$/.exec(l)
    if (!m) throw new Error(`${TERMS_FILE}: not a term line: ${l}`)
    return { term: String(m[1]), meaning: String(m[2]) }
  })
const meant = new Set(terms.map(x => x.term))
const missing = [...used].filter(x => !meant.has(x)).sort((a, b) => a.localeCompare(b))
const spare = [...meant].filter(x => !used.has(x)).sort((a, b) => a.localeCompare(b))
if (missing.length || spare.length || meant.size !== terms.length) {
  if (missing.length) console.error(`${TERMS_FILE}: no meaning for ${missing.join(', ')}`)
  if (spare.length) console.error(`${TERMS_FILE}: no code uses ${spare.join(', ')}`)
  if (meant.size !== terms.length) console.error(`${TERMS_FILE}: a term is listed twice`)
  process.exit(1)
}
writeFileSync(
  path.join(CONTENT, 'terms.gen.js'),
  generated(
    GEN,
    `// From content/terms.md. TERMS: each keyword, standard, CUDA and CUB name the course's code uses,
// with its meaning in one sentence, shown in a box at the term.
// prettier-ignore
export const TERMS = ${JSON.stringify(terms)}
`
  )
)

const problems = kinds.reduce((n, k) => n + Object.keys(k.problems).length, 0)
const bugs = kinds.reduce((n, k) => n + k.bugs.length, 0)
// the kinds short of the paper's changed example or of two bug items, named so the report can list them
const fewBugs = kinds.filter(k => k.bugs.length < 2).map(k => `${k.id} (${k.bugs.length})`)
const noChange = kinds.filter(k => !k.change).map(k => k.id)
if (fewBugs.length) console.log(`C++: kinds with fewer than two bug items: ${fewBugs.join(', ')}.`)
if (noChange.length) console.log(`C++: kinds with no changed example: ${noChange.join(', ')}.`)
console.log(`C++: ${kinds.length} kinds, ${problems} problems, ${bugs} bug items; the track: ${track.kinds.length} kinds; ${terms.length} terms; in ${((Date.now() - started) / 1000).toFixed(1)} s.`)

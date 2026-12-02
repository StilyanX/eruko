#!/usr/bin/env node
// Writes src/shell/speech-names.gen.js: how Read aloud says the Latin names in the English text of
// the courses drawn from Roman sources (Augustus). The English voice's own rules say a name English has
// never taken in by its spelling, so Gaius came out "Gace" and Atia "Asher" to a speech
// recogniser. A name is read by eSpeak NG's Latin rules instead when it:
//   - is capitalised and English Wiktionary has no such word (scripts/speech/en-words.txt, from
//     WikiPron's English lists), and the courses never write it in lower case;
//   - ends as Latin names end (-us, -ius, -ia, -um, -ae, -ii, -i, -a) or as Greek ones (-os).
// A name English has made its own (Caesar, Augustus, Octavian) keeps its English sound.
// Needs espeak-ng on the PATH. Run after a course's English text changes:
//   node scripts/gen/augustus-speech-names.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { generated } from '../lib/generated.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
// The courses whose names are Latin: Augustus's life, from Roman sources.
const LATIN_UNITS = ['augustus'].map(u => path.join(ROOT, 'src', 'units', u))
const OUT = path.join(ROOT, 'src', 'shell', 'speech-names.gen.js')
const ENGLISH = new Set(
  readFileSync(path.join(ROOT, 'scripts', 'speech', 'en-words.txt'), 'utf8').split('\n')
)
const LATIN = /(us|ius|ia|ium|um|ae|ii|i|a|os)$/
// Only the English text: no translation, no formula, no figure.
const SKIP = /[/\\](de|fr|it|mathml|figures|coverage)[/\\]/

const text = LATIN_UNITS.flatMap(dir =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile() && /\.(js|json)$/.test(e.name))
    .map(e => path.join(e.parentPath, e.name))
    .filter(f => !SKIP.test(f))
    .map(f => readFileSync(f, 'utf8'))
).join('\n')
const words = new Set(text.match(/[A-Za-z]+/g) ?? [])
const names = [...words]
  .filter(
    w =>
      /^[A-Z][a-z]{2,}$/.test(w) &&
      !ENGLISH.has(w.toLowerCase()) &&
      !words.has(w.toLowerCase()) &&
      LATIN.test(w)
  )
  .sort()
// One name a sentence: eSpeak joins lines with no full stop into one clause.
const list = path.join(mkdtempSync(path.join(tmpdir(), 'speech-names-')), 'names.txt')
writeFileSync(list, names.map(n => `${n}.`).join('\n'))
const sounds = execFileSync('espeak-ng', ['-q', '--ipa', '-v', 'la', '-f', list], {
  encoding: 'utf8'
})
  .split('\n')
  .map(s => s.trim())
/**
 * Latin sounds as English says a Latin name (GUY-us, YOO-lee-a, BAL-bus): v for Latin w, a long
 * oo where Latin stresses u, the a of "cat" where it stresses a, the "uh" of English in an unstressed -us, -um or -a, one y between
 * vowels, and f, k and th for the Greek ph, ch and th.
 * @param {string} latin
 */
function english(latin) {
  return latin
    .replace(/[\s.]/g, '')
    .replace(/ː/g, '')
    .replace(/ʲ/g, '')
    .replace(/pʰ/g, 'f')
    .replace(/kʰ/g, 'k')
    .replace(/tʰ/g, 'θ')
    .replace(/ʰ/g, '')
    .replace(/(?<![kɡ])w/g, 'v')
    .replace(/[rɾ]/g, 'ɹ')
    .replace(/y/g, 'ɪ')
    .replace(/ajj/g, 'aɪ')
    .replace(/jj/g, 'j')
    .replace(/ˈʊ/g, 'ˈuː')
    .replace(/ʊ(?=[sm]$)/g, 'ə')
    .replace(/ˈa(?![ɪʊ])/g, 'ˈæ')
    .replace(/a$/g, 'ə')
    .replace(/ɪa$/g, 'ɪə')
}
const map = Object.fromEntries(
  names.map((n, i) => [n, english(sounds[i] ?? '')]).filter(([, s]) => s)
)

writeFileSync(
  OUT,
  generated(
    'scripts/gen/augustus-speech-names.mjs',
    `// NAMES: each Latin name in the courses' English text, with the sounds eSpeak NG's Latin rules
// give it, as English says them, in the symbols the Piper voices read.
// prettier-ignore
export const NAMES = ${JSON.stringify(map)}
`
  )
)
console.log(`speech-names: ${Object.keys(map).length} names`)

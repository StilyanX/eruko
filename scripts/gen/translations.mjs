// Hides: how the translator files become what the app reads (Other languages: Listed, Unit opens). Only approved lines are taken: a line with a
// translation and no fuzzy flag; a fuzzy line is never used.
//   src/shell/languages/<tag>.gen.js   one per language with any approved line: the frame's lines,
//                                      and the code's lines and course titles of each unit open in it
//   src/units/<unit>/content/<tag>/... the unit's content in the language, the same shape as the
//                                      English, once every line of the unit is approved
//   src/shell/languages.gen.js         LISTED, the languages whose frame lines are all approved (once
//                                      listed a language stays listed, and a line that later goes
//                                      fuzzy shows in English, marked); OPEN, per language, its units
// The region's decimal mark goes in here, never in a translator file (Other languages: Digits).
// Run after a translator file changes: node scripts/gen/translations.mjs (in `npm run gen`)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { generated } from '../lib/generated.mjs'
import { LANGUAGES, approved, walkContent } from '../lib/translated-fields.mjs'

const ME = 'scripts/gen/translations.mjs'
const DIR = 'translations'
const LISTED_FILE = 'src/shell/languages.gen.js'
/** The languages already listed, so a listed language stays listed. */
function listedBefore() {
  if (!existsSync(LISTED_FILE)) return []
  return JSON.parse(/LISTED = (\[[^\]]*\])/.exec(readFileSync(LISTED_FILE, 'utf8'))?.[1] ?? '[]')
}

/**
 * Writes one module of exports as JSON.
 * @param {string} file
 * @param {string} about
 * @param {Record<string, unknown>} exports
 * @param {string} [code] more exports, written as code
 */
function writeModule(file, about, exports, code = '') {
  mkdirSync(path.dirname(file), { recursive: true })
  const body = Object.entries(exports)
    .map(
      ([name, v]) =>
        `export ${name === 'default' ? 'default' : `const ${name} =`} ${JSON.stringify(v)}\n`
    )
    .join('')
  writeFileSync(file, generated(ME, `// ${about}\n// prettier-ignore\n${body}${code}`))
}

const names = existsSync(DIR)
  ? readdirSync(DIR)
      .filter(n => n !== 'frame')
      .sort()
  : []
const listed = new Set(['en', ...listedBefore()])
/** @type {Record<string, string[]>} */
const open = {}
for (const lang of LANGUAGES) {
  const frame = path.join(DIR, 'frame', `${lang}.po`)
  if (!existsSync(frame)) continue
  const own = approved(frame, lang)
  if (own.all) listed.add(lang)
  /** @type {Record<string, string | string[]>} */
  const lines = { ...own.code }
  open[lang] = []
  for (const unit of names) {
    const po = path.join(DIR, unit, `${lang}.po`)
    if (!existsSync(po)) continue
    const { code, content, all } = approved(po, lang)
    if (!all) continue
    open[lang].push(unit)
    Object.assign(lines, code)
    // a content line outside content/ (a course title) is read through t(data), so it joins the lines
    const visit = (
      /** @type {string} */ text,
      /** @type {string} */ where,
      /** @type {boolean | undefined} */ kept
    ) => {
      if (content[text] && (kept || !where.includes('/content/'))) lines[text] = content[text]
      return content[text]
    }
    for (const { file, exports } of await walkContent(unit, visit)) {
      const inContent = file.split(`${unit}/content/`)[1]
      if (inContent)
        writeModule(
          path.join('src/units', unit, 'content', lang, inContent),
          `${unit}'s content in ${lang}, from ${DIR}/${unit}/${lang}.po.`,
          exports
        )
    }
  }
  writeModule(
    `src/shell/languages/${lang}.gen.js`,
    `The app's lines in ${lang}, from ${DIR}/*/${lang}.po.`,
    { default: lines }
  )
}
writeModule(
  LISTED_FILE,
  `The languages listed, per language the units open in it, and its lines' loader, from ${DIR}/.`,
  {
    LISTED: [...listed].sort((a, b) => a.localeCompare(b))
  },
  `/** @type {Record<string, string[]>} */\nexport const OPEN = ${JSON.stringify(open)}\n/** @type {Record<string, () => Promise<{ default: Record<string, string | string[]> }>>} */\nexport const LOAD = {${Object.keys(
    open
  )
    .map(l => `\n  ${JSON.stringify(l)}: () => import('./languages/${l}.gen.js')`)
    .join(',')}\n}\n`
)

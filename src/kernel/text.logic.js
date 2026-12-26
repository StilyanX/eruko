// Hides: how a line of the app's own text reaches the learner's language. Each line is written once, in English, inside `t()`; the chosen language's table, loaded
// before any screen is drawn, gives its translation. A line the table lacks comes back in English
// and is remembered, so the screen can mark it as English.

/**
 * A language's lines: the English line (after its note and U+0004, when it has one) to its
 * translation, or to its plural forms in the language's own order.
 * @typedef {Readonly<Record<string, string | readonly string[]>>} Lines
 */

/** The values that fill a line's gaps; `n` picks the plural form. @typedef {Readonly<Record<string, string | number>>} Gaps */

let tag = 'en'
/** @type {Lines} */
let lines = {}
/** @type {ReadonlySet<string>} */
let open = new Set()
// ponytail: every English line given back in another language is kept for the page's life; a
// WeakRef cache if a session ever shows more distinct lines than memory likes.
/** @type {Set<string>} */
const english = new Set()

/**
 * Choose the language every later `t()` answers in.
 * @param {string} language its BCP 47 tag
 * @param {Lines} table
 * @param {readonly string[]} [units] the folders of the units whose content is in this language
 */
export function setLanguage(language, table, units = []) {
  tag = language
  lines = table
  open = new Set(units)
  english.clear()
}

/** The chosen language's tag. */
export const languageNow = () => tag

/**
 * Whether a text is an English line shown because the chosen language lacks it.
 * @param {string} text
 */
export const isEnglish = text => english.has(text)

/**
 * The folder of a unit's content in the chosen language, from its `content/`: `de/` once the unit
 * is open in the language of tag `de`, and nothing while it is read in English.
 * @param {string} unit the unit's folder
 */
export const contentIn = unit => (open.has(unit) ? `${tag}/` : '')

/**
 * A number as the learner's region writes it: its digits and its decimal mark, with no grouping
 * mark.
 * @param {number} n
 * @param {number} [places] the decimal places shown; as many as the number has when left out
 */
export const numeral = (n, places) =>
  new Intl.NumberFormat(tag, {
    useGrouping: false,
    minimumFractionDigits: places ?? 0,
    maximumFractionDigits: places ?? 20
  }).format(n)

/** @type {Intl.LDMLPluralRule[]} */
const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other']

/**
 * Which plural form a count takes: the place of its CLDR category among the language's own,
 * which is the order a PO file lists a language's forms in.
 * @param {number} n
 */
function formOf(n) {
  const rules = new Intl.PluralRules(tag)
  const own = CATEGORIES.filter(c => rules.resolvedOptions().pluralCategories.includes(c))
  return own.indexOf(rules.select(n))
}

/**
 * @param {string} text
 * @param {Gaps | undefined} gaps
 * @param {boolean} found whether the chosen language holds the line
 */
function filled(text, gaps, found) {
  const out = gaps
    ? text.replace(/\{(\w+)\}(\.?)/g, (gap, name, stop) => {
        const value = gaps[name]
        if (value === undefined) return gap
        // A value that ends in its own full stop ("29. Dez.") ends the sentence with it.
        return typeof value === 'number' ? numeral(value) + stop : value.endsWith('.') ? value : value + stop
      })
    : text
  if (!found && tag !== 'en') english.add(out)
  return out
}

/**
 * A line of a unit's content read outside its content files (a page's title from its course file),
 * in the chosen language when the language has it, else as written. It is not marked as English:
 * a unit not open in the language is in English as a whole.
 * @param {string} text
 */
export const contentLine = text => {
  const found = lines[text]
  return typeof found === 'string' ? found : text
}

/** @param {string} line @param {string} [note] */
const keyOf = (line, note) => (note ? `${note}\u0004${line}` : line)

/**
 * One line of the app's text in the chosen language.
 * @param {string} line the English line; a gap for a value is written `{name}`
 * @param {Gaps} [gaps] a gap with no value here is left as written, for the screen to fill
 * @param {string} [note] a short fixed note, where one English line needs two translations
 * @returns {string}
 */
export function t(line, gaps, note) {
  const found = lines[keyOf(line, note)]
  return filled(typeof found === 'string' ? found : line, gaps, typeof found === 'string')
}

/**
 * A line that changes with a count, written for one and for many; the count is the gap `n`.
 * @param {string} one
 * @param {string} many
 * @param {Gaps & { readonly n: number }} gaps
 * @param {string} [note]
 * @returns {string}
 */
export function tn(one, many, gaps, note) {
  const found = lines[keyOf(one, note)]
  const forms = typeof found === 'string' ? [found] : found
  const text = forms ? (forms[formOf(gaps.n)] ?? forms.at(-1)) : undefined
  return filled(text ?? (gaps.n === 1 ? one : many), gaps, text !== undefined)
}

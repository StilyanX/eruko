// Hides: the languages a reader may choose, each a BCP 47 tag with its name in itself, in tag order:
// a fixed order, the same in every language, that needs no one script's alphabet; which of them are
// listed; and which listed one a device's languages ask for (First
// visit).
import { LISTED } from './languages.gen.js'

/** The languages listed: every line of the frame read. Settings shows the list once there are two. */
export const TRANSLATED = LISTED

/**
 * The listed language a device asks for first, each of its tags completed with its likely script
 * and region before it is matched, so `zh-TW` finds traditional Chinese; null when none matches.
 * @param {readonly string[]} device the device's languages, most wanted first
 * @param {readonly string[]} listed
 */
export function deviceLanguage(device, listed) {
  /** @param {string} tag */
  const full = tag => {
    try {
      const l = new Intl.Locale(tag).maximize()
      return { language: l.language, script: l.script, region: l.region }
    } catch {
      return null
    }
  }
  for (const want of device) {
    const w = full(want)
    if (!w) continue
    const same = listed.filter(tag => {
      const l = full(tag)
      return l?.language === w.language && l.script === w.script
    })
    const best = same.find(tag => full(tag)?.region === w.region) ?? same[0]
    if (best) return best
  }
  return null
}

/** Whether Settings shows the language: only once the pages can be read in a second language. */
export const languageShown = () => TRANSLATED.length > 1

/** @type {[tag: string, name: string][]} */
export const LANGUAGES = [
  ['ar', 'العربية'], // Kept: a name
  ['bg', 'Български'], // Kept: a name
  ['de', 'Deutsch'], // Kept: a name
  ['el', 'Ελληνικά'], // Kept: a name
  ['en', 'English'], // Kept: a name
  ['es', 'Español'], // Kept: a name
  ['fr', 'Français'], // Kept: a name
  ['it', 'Italiano'], // Kept: a name
  ['ja', '日本語'], // Kept: a name
  ['ko', '한국어'], // Kept: a name
  ['pl', 'Polski'], // Kept: a name
  ['pt-BR', 'Português'], // Kept: a name
  ['ru', 'Русский'], // Kept: a name
  ['uk', 'Українська'], // Kept: a name
  ['zh-Hans', '简体中文'], // Kept: a name
  ['zh-Hant', '繁體中文'] // Kept: a name
]

// Hides: the reader's one setting besides the theme: the language, kept in the browser beside the
// theme, so it is there before the record opens. What is kept may be anything (an older Eruko's
// value, a hand edit): only a listed language is taken. With none kept, or "device" kept, the
// device's languages pick (Settings: Language); a language
// picked is kept and wins from then on. A change reloads the page, so every line is read again.
import { createStore } from '../record/store.js'
import { KEYS } from '../kernel/storage.logic.js'
import { TRANSLATED, deviceLanguage } from './languages.logic.js'
import { fullReload } from './router.js'

/** @returns {string | null} */
function keptLanguage() {
  try {
    return localStorage.getItem(KEYS.language)
  } catch {
    // Key store off: the device decides.
    return null
  }
}

const kept = keptLanguage()
const known = TRANSLATED.find(tag => tag === kept)

/** Whether the language is still to be asked: none kept, none of the device's listed, two listed. */
export const languageUnasked =
  !known &&
  kept !== 'device' &&
  !deviceLanguage(navigator.languages, TRANSLATED) &&
  TRANSLATED.length > 1

/** The language chosen, as a store. */
export const language = createStore(
  known ?? deviceLanguage(navigator.languages, TRANSLATED) ?? 'en'
)

/** What Settings shows as picked: a kept language, or "device" when the device decides. */
export const languagePick = known ?? 'device'

/** @param {string} tag a listed language, or "device" */
export function setLanguage(tag) {
  try {
    localStorage.setItem(KEYS.language, tag)
  } catch {
    // Key store off: the pick holds for this page only, so there is nothing to load again.
    return
  }
  fullReload()
}

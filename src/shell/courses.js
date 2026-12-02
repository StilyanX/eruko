// Hides: which courses this copy shows: every course, or only those everyone gets (the units
// units.gen.js sets aside are left out). Kept in the browser beside the theme; a change reloads.
import { KEYS } from '../kernel/storage.logic.js'
import { ASIDE } from './units.gen.js'

/** @returns {'all' | 'everyone'} */
function keptCourses() {
  try {
    return localStorage.getItem(KEYS.courses) === 'everyone' ? 'everyone' : 'all'
  } catch {
    // Key store off: every course.
    return 'all'
  }
}

/** Which courses show now. */
export const courses = keptCourses()

/** Whether Settings offers the choice: only where some course can be set aside. */
export const coursesShown = () => ASIDE.length > 0

/** @param {string} folder */
export const courseShown = folder => courses === 'all' || !ASIDE.includes(folder)

/** @param {string} pick */
export async function setCourses(pick) {
  try {
    localStorage.setItem(KEYS.courses, pick)
  } catch {
    // Key store off: nothing to keep.
    return
  }
  // The router is loaded only here: the registry, which reads this file, also runs in Node.
  const { fullReload } = await import('./router.js')
  fullReload()
}

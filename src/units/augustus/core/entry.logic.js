// Hides: Augustus's entry in the app's list of units: its title, address, sources,
// and pages.
// The shell lists every unit's entry (shell/registry.js), through the unit's manifest.
import { t } from '../../../kernel/text.logic.js'
import { SIGN } from './sign.logic.js'

/**
 * The unit's own part of the record.
 * @type {import('../../../kernel/pages.logic.js').RecordPart}
 */
// Kept: a name
export const LIVES_PART = { name: 'lives', key: 'aether-biography', title: 'Augustus' }

/** @type {import('../../../kernel/pages.logic.js').Unit} */
export const UNIT = {
  // Kept: a name
  title: 'Augustus',
  slug: 'explore/biography/augustus',
  line: t("The life of Rome's first emperor"),
  sign: SIGN,
  discipline: { id: 'biography', name: t('Biography') },
  order: 4,
  // The lives read under the Biography System: one record, every life.
  parts: [LIVES_PART],
  className: 'lrn-sheet lrn-bio',
  sources: [
    { title: 'Augustus (2nd edition, 2012)', author: 'Klaus Bringmann' }, // Kept: a source's title
    {
      // Kept: a source's title
      title: 'The Cambridge Ancient History X: The Augustan Empire, 43 B.C.–A.D. 69 (2nd ed.)',
      author: 'A. K. Bowman, E. Champlin and A. Lintott (eds.)'
    },
    { title: 'Res Gestae Divi Augusti', author: 'Augustus, translated by Thomas Bushnell' } // Kept: a source's title
  ],
  pages: [
    {
      title: t('The life of Augustus'),
      slug: 'life',
      file: 'augustus/life'
    }
  ]
}

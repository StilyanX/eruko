// Hides: the line under a translated page that reports a wrong translation. It says where it goes, then opens the public repository's issue form with the page,
// the language and the line the learner selected filled in. English pages have no such line.
import { languageNow, t } from '../kernel/text.logic.js'

const FORM = 'https://github.com/StilyanX/eruko/issues/new'

/** The report line, or null while the pages are read in English. */
export function reportLine() {
  if (languageNow() === 'en') return null
  const p = document.createElement('p')
  p.className = 'report-line'
  const a = document.createElement('a')
  a.textContent = t('Report a wrong translation')
  a.href = FORM
  a.target = '_blank'
  a.rel = 'noopener'
  // Read when pressed, so the page and the selected line are those of that moment.
  a.addEventListener('click', () => {
    const line = String(document.getSelection() ?? '').trim()
    const body = [
      `Page: ${location.href}`,
      `Language: ${languageNow()}`,
      `Line: ${line}`,
      '',
      'Better:',
      ''
    ]
    a.href = `${FORM}?${new URLSearchParams({ template: 'translation.md', labels: 'translation', title: `Wrong translation (${languageNow()})`, body: body.join('\n') })}`
  })
  p.append(
    a,
    ` ${t("This goes to the issue form of Eruko's public repository, with this page, the language and the line you selected filled in.")}`
  )
  return p
}

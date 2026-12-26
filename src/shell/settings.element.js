// Hides: Settings: light or dark, the spacing, the language and the added courses, each choice open
// to see, taken at once; then the ways to the learner's answers and to About Eruko. Text size and
// contrast are the device's own.
import { languageShown } from './languages.logic.js'
import { languages } from './cards.element.js'
import { language, setLanguage } from './language.js'
import { SPACINGS, setSpacing, setTheme, spacing, theme } from './theme.js'
import { courses, coursesShown, setCourses } from './courses.js'
import { chevron, tick } from '../parts/icons.dom.js'
import { Screen, h } from '../parts/view.dom.js'
import { t } from '../kernel/text.logic.js'
import { linkTo } from './router.js'
import { MANIFESTS, unitBySlug } from './registry.js'
import { recordsNow, watchRecords } from './records.js'
import { persistedStore } from '../record/store.js'
import { KEYS } from '../kernel/storage.logic.js'
import { keepPlan, planField } from '../parts/plan.element.js'
import { setTitle } from './title.js'

/**
 * One choice, open: its options side by side, each with what it looks like. A group and its heading,
 * no fieldset: Safari sets a legend on the edge of a box that is a flex container.
 * @template {string} T
 * @param {string} name
 * @param {string} title
 * @param {readonly { id: T, label: string, lang?: string, look?: import('../parts/view.dom.js').Child }[]} options
 * @param {T} value
 * @param {(id: T) => void} pick
 */
const choice = (name, title, options, value, pick) =>
  h(
    'div',
    { class: `set set-${name}`, role: 'group', 'aria-labelledby': `set-${name}` },
    h('h2', { id: `set-${name}` }, title),
    h(
      'div',
      { class: 'set-options' },
      options.map(({ id, label, lang, look }) =>
        h(
          'label',
          { key: id, lang },
          h('input', { type: 'radio', name, '.checked': id === value, onchange: () => pick(id) }),
          look,
          h('span', { class: 'set-name' }, tick(), h('span', null, label))
        )
      )
    )
  )

/** A small ground in each light. @param {string} cls */
const swatch = cls => h('i', { class: `set-swatch ${cls}`, 'aria-hidden': 'true' })
/** @param {boolean} wide */
const sample = wide =>
  h('span', { class: wide ? 'set-sample set-sample-wide' : 'set-sample', 'aria-hidden': 'true' }, t('The length\nstays the same.'))

/** Whether the courses only this copy has are shown. */
const coursesChoice = () =>
  choice(
    'courses',
    t('Added courses'),
    [
      { id: 'all', label: t('Shown', undefined, 'the added courses') },
      { id: 'everyone', label: t('Hidden', undefined, 'the added courses') }
    ],
    courses === 'all' ? 'all' : 'everyone',
    id => void setCourses(id)
  )

/**
 * A course's one choice, such as whether its proofs are shown: a field of the unit's own part, so it
 * holds on every device.
 * @param {import('../kernel/pages.logic.js').Manifest} course
 */
const ownChoice = ({ UNIT, view: { option } }) =>
  option &&
  choice(
    UNIT.parts[0]?.name ?? '',
    `${UNIT.title}: ${option.title}`,
    [
      { id: 'shown', label: t('Shown', undefined, 'the added courses') },
      { id: 'hidden', label: t('Hidden', undefined, 'the added courses') }
    ],
    option.on(recordsNow()) ? 'hidden' : 'shown',
    id =>
      persistedStore(option.key).set(json => {
        const { [option.field]: _, ...rest } = json
        return id === 'hidden' ? { ...rest, [option.field]: true } : rest
      })
  )

/** The learner's plans, once asked for (parts/plan.element.js), each changed or deleted in its line. */
function plans() {
  const kept = Object.entries(persistedStore(KEYS.plans).get())
  return (
    kept.length > 0 &&
    h(
      'div',
      { class: 'set set-plan', role: 'group', 'aria-labelledby': 'set-plan' },
      h('h2', { id: 'set-plan' }, t('Your plan')),
      kept.map(([slug, text]) =>
        h(
          'label',
          { key: slug },
          // An older Eruko kept one a course: only among several is each named.
          h('span', { class: kept.length > 1 ? '' : 'sr-only' }, (kept.length > 1 && unitBySlug[slug]?.title) || t('Your plan')),
          planField(typeof text === 'string' ? text : '', e => e.target instanceof HTMLInputElement && keepPlan(slug, e.target.value))
        )
      )
    )
  )
}

/** The ways on: the learner's answers, and what Eruko is. */
const ways = () =>
  h(
    'nav',
    { class: 'set-more', 'aria-label': t('More') },
    h('a', { href: linkTo('/answers') }, h('span', null, t('Your answers')), chevron()),
    h('a', { href: linkTo('/about') }, h('span', null, t('About Eruko')), chevron())
  )

export class ShellSettings extends Screen {
  /** False once the browser could not keep a choice. */
  kept = true

  setup() {
    this.watch(theme)
    this.watch(spacing)
    this.watch(language)
    this.watch(persistedStore(KEYS.plans))
    watchRecords(this)
  }

  /** @param {boolean} kept */
  #took(kept) {
    this.kept = kept
    this.update()
  }

  view() {
    setTitle(t('Settings'))
    // A theme kept as high contrast by an older Eruko shows as the light it is.
    const kept = theme.get()
    const light = kept === 'dark-more' ? 'dark' : kept === 'light-more' ? 'light' : kept
    return h(
      'main',
      { id: 'main', tabindex: '-1', class: 'settings' },
      h('h1', null, t('Settings')),
      h(
        'div',
        { class: 'sets' },
        choice(
          'theme',
          t('Light or dark'),
          [
            {
              id: 'system',
              label: t('Device', undefined, 'light or dark as the device is set'),
              look: swatch('set-swatch-both')
            },
            { id: 'light', label: t('Light'), look: swatch('set-swatch-light') },
            { id: 'dark', label: t('Dark'), look: swatch('set-swatch-dark') }
          ],
          light,
          id => this.#took(setTheme(id))
        ),
        choice(
          'spacing',
          t('Spacing'),
          SPACINGS.map(([id, label]) => ({ id, label, look: sample(id === 'wide') })),
          spacing.get(),
          id => this.#took(setSpacing(id))
        ),
        languageShown() &&
          choice(
            'language',
            t('Language'),
            languages().map(([id, label]) => ({ id, label, lang: id })),
            language.get(),
            setLanguage
          ),
        coursesShown() && coursesChoice(),
        Object.values(MANIFESTS).map(ownChoice),
        plans()
      ),
      h(
        'p',
        { class: 'set-says', role: 'status' },
        this.kept ? '' : t('This browser is not keeping your choice. It holds until you close the page.')
      ),
      ways()
    )
  }
}
customElements.define('shell-settings', ShellSettings)

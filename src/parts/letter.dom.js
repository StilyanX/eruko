// Hides: the one way to report a problem: a letter that says where the reader stands, copied and
// posted by the reader's own hand on the project's public list. Eruko sends nothing.
import { createStore } from '../record/store.js'
import { icon } from './icons.dom.js'
import { h } from './view.dom.js'
import { t } from '../kernel/text.logic.js'

const LIST = 'https://github.com/StilyanX/eruko/issues'

/**
 * A mark the learner may overrule: the app's check read their typed answer as wrong.
 * @typedef {Readonly<{ yours: string, ours: import('./view.dom.js').Child, count: () => void }>} Doubt
 */

/** @type {{ at: string, words: string, lang: string, doubt: Doubt | null, count: string }} */
const NOWHERE = { at: '', words: '', lang: '', doubt: null, count: '' }

/** Where on a page the reader stands: the page's address, the words for the place, and a mark there in doubt. */
export const standing = createStore(NOWHERE)

/**
 * Say where on the page the reader stands, "Place value, step 1 of 23": the bar shows it beside
 * the way back and the letter names it. A page that says nothing shows its title.
 * @param {string} words
 * @param {string} [lang] the words' language, when it is not the page's
 * @param {Doubt | null} [doubt]
 * @param {string} [count] what follows the words in the page's own language: ", step 2 of 5"
 */
export function standAt(words, lang = '', doubt = null, count = '') {
  const at = location.pathname
  const now = standing.get()
  if (now.at !== at || now.words !== words || now.count !== count || now.doubt?.yours !== doubt?.yours) standing.set({ at, words, lang, doubt, count })
}

/** Where the reader stands on this page, as the bar says it; '' where nothing was said. */
export const placeSaid = () => {
  const { at, words } = standing.get()
  return at === location.pathname ? words : ''
}

/** Opens the letter: at the foot of a lesson's or a question's card, in the row of its buttons. */
export const report = () =>
  h(
    'button',
    { key: 'report', type: 'button', class: 'report', popovertarget: 'letter' },
    icon('report'),
    h('span', null, t('Report a problem'))
  )

/**
 * The mark in doubt, over the letter: counted as right by the learner's own word, or kept.
 * @param {Doubt} doubt
 */
const doubted = ({ yours, ours, count }) => [
  h('p', { class: 'letter-ask' }, t('Was this marked wrongly?')),
  h('p', { class: 'letter-two' }, h('span', null, t('Yours:'), ' ', h('b', null, yours)), h('span', null, t('The answer:'), ' ', h('b', null, ours))),
  h(
    'div',
    { class: 'actions' },
    h('button', { type: 'button', class: 'btn', onclick: () => {
      // Closed first: counted, the page draws the letter anew without this button.
      document.getElementById('letter')?.hidePopover()
      count()
    } }, t('Count it as right')),
    h('button', { type: 'button', class: 'btn', popovertarget: 'letter', popovertargetaction: 'hide' }, t('Keep it as wrong'))
  ),
  h('p', { class: 'letter-ask' }, t('Tell the makers'))
]

/**
 * The letter, opened by a button whose `popovertarget` is `letter`; one on a page. `where` says
 * what it is about, as the makers read it; `doubt` is a mark there the learner may overrule.
 * @param {string} where
 * @param {Doubt | null} [doubt]
 */
export const letter = (where, doubt) =>
  h(
    'div',
    {
      id: 'letter',
      class: 'letter',
      popover: 'auto',
      role: 'dialog',
      'aria-labelledby': 'letter-title'
    },
    h('h2', { id: 'letter-title', tabindex: '-1', autofocus: true }, t('Report a problem')),
    doubt && doubted(doubt),
    h('p', { class: 'letter-text', lang: 'en' }, where),
    h(
      'p',
      { class: 'letter-note' },
      t('Posting needs an account there. Anyone can read your post and your account name. Leave out names and anything private.')
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: (/** @type {Event} */ e) => {
            const button = e.currentTarget
            const said = button instanceof Element ? button.closest('.letter')?.querySelector('[role=status]') : null
            void navigator.clipboard.writeText(where).then(
              () => said?.replaceChildren(t('Copied.')),
              () => said?.replaceChildren(t('Not copied. Select the text and copy it.'))
            )
          }
        },
        t('Copy the text')
      ),
      h('a', { class: 'btn', href: LIST, target: '_blank', rel: 'noopener' }, t('Open the public list'))
    ),
    h('p', { role: 'status' })
  )

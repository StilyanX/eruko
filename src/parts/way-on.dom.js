// Hides: the way on, the main button at the foot of a finished page:
// a word for the move, and under it what it opens and what waits there.
import { linkTo } from './links.dom.js'
import { h } from './view.dom.js'

/**
 * @param {{ to: string, label: string, title: string, lang?: string | undefined, waits?: string }} p
 */
export const wayOn = ({ to, label, title, lang, waits }) =>
  h(
    'a',
    {
      key: 'way-on',
      class: 'btn btn-primary way-on',
      href: linkTo(to),
      onclick: () => scrollTo(0, 0)
    },
    h('span', null, label),
    // The space keeps the two lines apart when they are read as one name.
    ' ',
    h('small', null, h('span', { lang }, title), waits && `: ${waits}`)
  )

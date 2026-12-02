// Hides: the next-life checklist once a life is read: the learner's field and rank, the oldest
// unpaired note, and the people of the accounts who rose higher in that field. What is typed is
// kept in the record as it is typed (`listing`, session.logic.js); Done, or Enter in a one-line
// field, writes it. With two or more listed and another note not yet paired, a yes or no for each
// person on the next oldest note, then the list in the order item 3 goes down it. The builder then builds the next life outside the app; once the course holds
// it, it opens here.
import { dayName } from '../../../kernel/days.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { lifeId } from '../core/decode.logic.js'
import { COURSE } from '../core/course.gen.js'
import { nextBuilt, orderList } from '../core/next.logic.js'
import { listingOf } from '../core/session.logic.js'
import { record, send } from '../core/session.dom.js'
import { actions, choice, mark, step, whereIn } from '../../../parts/study.dom.js'
import { h } from '../../../parts/view.dom.js'
import { LifeScreen, lifeOf, typed } from '../core/screens.dom.js'

/**
 * A field of the checklist.
 * @param {'field' | 'rank'} k
 * @param {string} id
 * @param {string} label
 * @param {string} value
 */
const field = (k, id, label, value) => [
  h('label', { class: 'label', for: id }, label),
  h('input', {
    id,
    class: 'field',
    '.value': value,
    oninput: (/** @type {Event} */ e) => send({ t: 'list-text', field: k, text: typed(e) })
  })
]

/**
 * The learner's list, in the order Eruko checks it, each with its answer to item 2's question.
 * @param {readonly string[]} people
 * @param {readonly boolean[] | undefined} answers
 */
const listed = (people, answers) =>
  people.length > 0 && [
    h('p', null, t('Your list, in the order Eruko checks it:')),
    orderList(
      people.map((person, i) => ({ person, i, yes: answers?.[i] })),
      answers
    ).map(({ person, i, yes }) =>
      h(
        'p',
        { key: `listed-${i}` },
        yes === undefined
          ? person
          : yes
            ? t('{person}: shares your next note.', { person })
            : t('{person}: does not share your next note.', { person })
      )
    )
  ]

export class AugustusNextLife extends LifeScreen {
  /** The life's id. */
  life = lifeId('')

  view() {
    const s = record()
    const name = lifeOf(this.life).name
    const cl = s.checklist
    if (cl?.people) {
      const asked = cl.nextNote
      if (asked && asked.answers.length < cl.people.length)
        return this.#nextNote(s, cl.people, asked)
      const comes = s.recall[this.life]?.next
      const next = nextBuilt(s, COURSE, this.life)
      return step([
        h('h3', { tabindex: '-1' }, t('The next life')),
        h(
          'p',
          null,
          comes
            ? t('You have read the life of {name}. It comes back on {day}.', {
                name,
                day: dayName(comes)
              })
            : t('You have read the life of {name}. It comes back on its recall dates.', { name })
        ),
        listed(cl.people, asked?.answers),
        next
          ? [
              h('p', null, t('Eruko has built the life of {name}.', { name: next.name })),
              actions(
                choice({
                  primary: true,
                  label: t('Start the life of {name}', { name: next.name }),
                  onPress: () => send({ t: 'open-life', life: lifeId(next.id) })
                })
              )
            ]
          : [
              h('p', null, t('Nothing left. The next life is not built yet.')),
              s.lives[this.life]?.stuck &&
                actions(
                  choice({
                    label: t('Keep this life'),
                    onPress: () => send({ t: 'keep-life', life: this.life })
                  })
                )
            ]
      ])
    }
    return this.#form(s, name)
  }

  /**
   * Item 2's question, one person at a time in the order met: does this life also share the next
   * oldest note not yet paired? A checklist left part way resumes at the first person not answered.
   * @param {import('../core/decode.logic.js').LivesRecord} s
   * @param {readonly string[]} people
   * @param {NonNullable<import('../core/decode.logic.js').Checklist['nextNote']>} asked
   */
  #nextNote(s, people, asked) {
    const n = asked.answers.length
    const person = people[n] ?? ''
    const note = s.items.find(i => i.id === asked.note)
    return step(
      [
        h('h3', { tabindex: '-1' }, t('The next life')),
        whereIn(t('Person {n} of {total}', { n: n + 1, total: people.length })),
        h(
          'p',
          { class: 'lrn-ss-note' },
          t('Your next oldest note on a kind of problem no other life shares yet')
        ),
        h('p', null, note?.kind === 'shape' ? note.text : ''),
        h(
          'p',
          null,
          t(
            'Read the note against what the accounts say of {person}. Those who share it go first on your list.',
            {
              person
            }
          )
        ),
        mark({
          labels: [t('No'), t('Yes')],
          when: t('Does the life of {person} share this note too?', { person }),
          onWrong: () => send({ t: 'list-next', yes: false }),
          onRight: () => send({ t: 'list-next', yes: true })
        })
      ],
      { key: `next-note-${n}` }
    )
  }

  /**
   * The checklist to fill, every field optional.
   * @param {import('../core/decode.logic.js').LivesRecord} s
   * @param {string} name
   */
  #form(s, name) {
    const typedNow = listingOf(s)
    const note = s.items.find(i => i.kind === 'shape' && !i.paired)
    return step([
      h('h3', { tabindex: '-1' }, t('The next life')),
      // A life closed as stuck can be kept until a built life opens.
      s.lives[this.life]?.stuck &&
        actions(
          choice({
            label: t('Keep this life'),
            onPress: () => send({ t: 'keep-life', life: this.life })
          })
        ),
      h('p', null, t('Every field is optional. Skip leaves them empty.')),
      h(
        'form',
        {
          onsubmit: (/** @type {SubmitEvent} */ e) => {
            e.preventDefault()
            send({ t: 'list-done' })
          }
        },
        field('field', 'au-field', t('The field you work in'), typedNow.field),
        field('rank', 'au-rank', t('The office or rank you hold'), typedNow.rank),
        h(
          'p',
          { class: 'lrn-ss-note' },
          t('Your oldest note on a kind of problem no other life shares yet')
        ),
        h('p', null, note?.kind === 'shape' ? note.text : t('No note yet.')),
        h(
          'label',
          { class: 'label', for: 'au-people' },
          t(
            'List the people from the accounts of {name} who worked in your field and rose higher than you have. Each of them started where you stand now and faced a problem of this kind. Write one name per line, in the order you met them.',
            { name }
          )
        ),
        h('textarea', {
          id: 'au-people',
          class: 'field',
          rows: '6',
          '.value': typedNow.people,
          oninput: (/** @type {Event} */ e) =>
            send({ t: 'list-text', field: 'people', text: typed(e) })
        }),
        actions(
          choice({
            type: 'submit',
            primary: true,
            label:
              typedNow.field.trim() || typedNow.rank.trim() || typedNow.people.trim()
                ? t('Done')
                : t('Skip')
          })
        )
      )
    ])
  }
}
customElements.define('augustus-next-life', AugustusNextLife)

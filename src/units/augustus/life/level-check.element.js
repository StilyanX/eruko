// Hides: the level check once a life's last lesson is done: the life's forecast scores against the
// last check, and whether the level of the pair of lives is raised, lowered or unchanged. It is
// recorded the moment it is reached, so it asks for no press; its result stays above the
// next-life checklist. Under it, while Judgment of the end level has not held, its reading.
import { numeral, t } from '../../../kernel/text.logic.js'
import { today } from '../../../parts/clock.dom.js'
import { lifeId } from '../core/decode.logic.js'
import { judgment } from '../core/end.logic.js'
import { LIVES } from '../core/lives.logic.js'
import { levelResult, recordLevel, shown } from '../core/next.logic.js'
import { record, send } from '../core/session.dom.js'
import { step } from '../../../parts/study.dom.js'
import { fill, h } from '../../../parts/view.dom.js'
import { LifeScreen } from '../core/screens.dom.js'

const WHY = {
  first: t("This is the first life. Eruko compares the next life's score with this one's."),
  few: t('Too few forecasts to compare with the last life, so nothing changes.'),
  noise: t("Your score is too close to the last life's to tell a real change, so nothing changes."),
  raised: t(
    'Your forecasts are better than in the last life, so from now on you compare three lives side by side.'
  ),
  lowered: t(
    'Your forecasts are worse than in the last life, so from now on you compare two lives side by side.'
  )
}

export class AugustusLevelCheck extends LifeScreen {
  /** The life's id. */
  life = lifeId('')

  setup() {
    super.setup()
    // Recorded on arrival, after this first draw: the work list then moves on to the next life.
    queueMicrotask(() => send({ t: 'reach-level', life: this.life }))
  }

  view() {
    const life = this.life
    const result = levelResult(recordLevel(record(), life, today()), life)
    if (!result) return null
    return step([
      h('h3', { tabindex: '-1' }, t('How your forecasts went')),
      result.lines.map((line, i) => h('p', { key: i }, line)),
      h(
        'p',
        { class: 'lrn-ss-note' },
        result.first
          ? t(
              'Your average score is the mean of your forecast scores, where 0 is best and 2 is worst. If your average chance of yes is above how often yes came true, you said yes too often. If it is below, you said yes too rarely.'
            )
          : t(
              'If your average chance of yes is above how often yes came true, you said yes too often. If it is below, you said yes too rarely.'
            )
      ),
      h('p', null, WHY[result.why]),
      this.#judgment()
    ])
  }

  /**
   * Judgment of the end level, read at this last lesson over every life with a check, as plain
   * numbers, while it has not held before this reading.
   */
  #judgment() {
    const s = recordLevel(record(), this.life, today())
    const first = lifeId(LIVES[0]?.id ?? '')
    const judged = s.lives[first]?.end?.judged
    if (judged && judged !== today()) return null
    const j = judgment(s)
    // + before a lean above 0, a true minus sign before one below; -0 + 0 is 0
    const lean = `${j.lean > 0 ? '+' : ''}${numeral(Math.round(j.lean * 100) + 0)}`.replace(
      '-',
      '−'
    )
    return [
      h('h4', { key: 'j' }, t('Judgment')),
      h(
        'p',
        { key: 'jd', class: 'lrn-ss-note' },
        fill(
          t(
            'Your {lean} is your average chance of yes minus how often yes came true. The {line} is twice how far that lean can stray by chance alone. Judgment holds with 30 or more scored, an average score under 0.478, and a lean inside the lean line.'
          ),
          { lean: h('strong', null, t('lean')), line: h('strong', null, t('lean line')) }
        )
      ),
      [
        t('Scored {n}.', { n: j.n }),
        t('Average score {score}.', { score: shown(j.mean) }),
        t('Lean {lean}%.', { lean }),
        t('Lean line {p}%.', { p: Math.round(j.line * 100) }),
        j.holds ? t('Judgment holds.') : t('Judgment does not hold yet.')
      ].map((line, i) => h('p', { key: `j${i}` }, line))
    ]
  }
}
customElements.define('augustus-level-check', AugustusLevelCheck)

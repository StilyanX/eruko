// Hides: Arithmetic's entry in the app's list of units: its title, address, description, sources,
// pages and sections. The page order comes from the course (content/unit.yaml, through
// scripts/gen/arithmetic.mjs), so the titles cannot drift from the work list.
// The shell lists every unit's entry (shell/registry.js), through the unit's manifest.
import { reviewPage, startPage } from '../../../kernel/pages.logic.js'
import { FACTS_PART } from '../../../kernel/facts.logic.js'
import { InvariantError } from '../../../kernel/invariant.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { PAGES, TOPICS } from './course.gen.js'

// The topic titles.
/** @type {Record<string, string>} */
// prettier-ignore
const ARITHMETIC_TITLES = {
  'place-value': t('Place value'),
  'laws-of-addition-and-multiplication': t('The laws of addition and multiplication'),
  'order-and-addition': t('Order and addition'),
  'order-and-multiplication': t('Order and multiplication'),
  'powers': t('Powers'),
  'addition-algorithm': t('The addition algorithm'),
  'subtraction-algorithm': t('The subtraction algorithm'),
  'multiplication-algorithm': t('The multiplication algorithm'),
  'division-with-remainder-and-long-division': t('Division with remainder and long division'),
  'estimation': t('Estimation'),
  'numbers-in-base-b': t('Numbers in base b'),
  'fractions-and-decimals-defined': t('Fractions and decimals defined'),
  'equivalent-fractions': t('Equivalent fractions'),
  'adding-fractions-and-decimals': t('Adding fractions and decimals'),
  'comparing-fractions': t('Comparing fractions'),
  'subtracting-fractions-and-decimals': t('Subtracting fractions and decimals'),
  'multiplying-fractions-and-decimals': t('Multiplying fractions and decimals'),
  'dividing-fractions': t('Dividing fractions'),
  'complex-fractions': t('Complex fractions'),
  'percent': t('Percent'),
  'ratio-and-rate': t('Ratio and rate'),
  'average-speed-and-percent-problems': t('Average speed and percent problems'),
  'adding-and-subtracting-rational-numbers': t('Adding and subtracting rational numbers'),
  'addition-of-rational-numbers-from-its-laws': t('Addition of rational numbers from its laws'),
  'multiplying-rational-numbers': t('Multiplying rational numbers'),
  'dividing-rational-numbers': t('Dividing rational numbers'),
  'ordering-rational-numbers': t('Ordering rational numbers'),
  'divisibility-rules': t('Divisibility rules'),
  'primes-and-divisors': t('Primes and divisors'),
  'fundamental-theorem-of-arithmetic': t('The fundamental theorem of arithmetic'),
  'euclidean-algorithm': t('The Euclidean algorithm'),
  'greatest-common-divisor-and-least-common-multiple': t('Greatest common divisor and least common multiple'),
  'pythagorean-triples': t('Pythagorean triples'),
  'finite-decimals': t('Finite decimals'),
  'scientific-notation': t('Scientific notation'),
  'decimals': t('Decimals'),
  'decimal-expansions-of-fractions': t('Decimal expansions of fractions'),
  'natural-numbers-from-the-axioms': t('The natural numbers from the axioms'),
  'addition-from-the-axioms': t('Addition from the axioms'),
  'order-of-the-natural-numbers': t('Order of the natural numbers'),
  'multiplication-from-the-axioms': t('Multiplication from the axioms'),
  'powers-in-the-natural-number-game': t('Powers in the Natural Number Game'),
  'fraction-pair-equivalence': t('Fraction pair equivalence'),
  'ordering-fraction-pairs': t('Ordering fraction pairs'),
  'adding-fraction-pairs': t('Adding fraction pairs'),
  'multiplying-fraction-pairs': t('Multiplying fraction pairs'),
  'positive-rational-number-equality': t('Positive rational number equality'),
  'ordering-positive-rational-numbers': t('Ordering positive rational numbers'),
  'adding-positive-rational-numbers': t('Adding positive rational numbers'),
  'multiplying-positive-rational-numbers': t('Multiplying positive rational numbers'),
  'whole-number-classes': t('Whole-number classes')
}

/** @type {Readonly<Partial<Record<string, Readonly<{ title: string, file: string }>>>>} */
const ARITHMETIC_DRILLS = {
  'number-facts': {
    title: t('Number facts'),
    file: 'arithmetic/number-facts'
  },
  'mixed-practice': {
    title: t('Mixed practice'),
    file: 'arithmetic/mixed-practice'
  },
  'end-level': {
    title: t('End level'),
    file: 'arithmetic/end-level'
  }
}

/**
 * A page of the course by its slug: a topic with its title, or a page done every session. A slug
 * that is neither is a broken course file.
 * @param {string} slug
 * @returns {import('../../../kernel/pages.logic.js').Page}
 */
export function arithmeticPage(slug) {
  const title = ARITHMETIC_TITLES[slug]
  if (title !== undefined && TOPICS.some(topic => topic.slug === slug))
    return { title, slug, file: 'arithmetic/topic' }
  const drill = ARITHMETIC_DRILLS[slug]
  if (!drill)
    throw new InvariantError(`Arithmetic page ${slug} is neither a titled topic nor a drill`)
  return { ...drill, slug, repeats: true }
}

/**
 * The unit's own part of the record.
 * @type {import('../../../kernel/pages.logic.js').RecordPart}
 */
export const MATH_PART = { name: 'math', key: 'aether-math-arithmetic', title: t('Arithmetic') }

/** @type {import('../../../kernel/pages.logic.js').Unit} */
export const UNIT = {
  title: t('Arithmetic'),
  slug: 'explore/mathematics/arithmetic',
  discipline: { id: 'mathematics', name: t('Mathematics') },
  order: 1,
  // Its own record (the topics, the problems, the proofs) and the number facts.
  parts: [MATH_PART, FACTS_PART],
  className: 'lrn-math',
  description: t(
    'Drill the number facts, then take the topics in order. In a topic with a new method, try one problem first, then study the worked examples. Prove statements on paper. The last topics build the natural numbers and the fractions from five rules, called axioms.'
  ),
  sources: [
    { title: 'Understanding Numbers in Elementary School Mathematics', author: 'Hung-Hsi Wu' }, // Kept: a source's title
    { title: 'Foundations of Analysis', author: 'Edmund Landau' }, // Kept: a source's title
    { title: 'Natural Number Game', author: 'Kevin Buzzard and Jon Eugster' } // Kept: a source's title
  ],
  // The end level is no page of the course file: its sheets come from the paper's rules alone
  // (end-lines.logic.js), so it follows the course's pages.
  pages: [
    startPage('arithmetic'),
    reviewPage('arithmetic'),
    ...PAGES.map(arithmeticPage),
    arithmeticPage('end-level')
  ],
  // Runs of the course order: Wu's five parts under his own titles, then Landau's two chapters
  // as the axiomatic course.
  // prettier-ignore
  sections: [
    { title: t('Whole numbers'), first: 1, last: 10 },
    { title: t('Fractions, percent and ratio'), first: 11, last: 22 },
    { title: t('Rational numbers'), first: 23, last: 27 },
    { title: t('Number theory'), first: 28, last: 33 },
    { title: t('More on decimals'), first: 34, last: 37 },
    { title: t('The natural numbers from axioms'), first: 38, last: 42 },
    { title: t('Fractions from axioms'), first: 43, last: 51 }
  ]
}

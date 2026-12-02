// Hides: the C++ course's entry in the app's list of units: its title, address, description,
// sources, pages and the sections of its unit page.
// The shell lists every unit's entry (shell/registry.js), through the unit's manifest.
import { reviewPage, startPage } from '../../../kernel/pages.logic.js'
import { t } from '../../../kernel/text.logic.js'
import { KINDS, SECTIONS } from './course.gen.js'
import { STAGES, TRACK } from './track.gen.js'

/**
 * The language track's stages on the unit page, each a run of the track's kinds numbered on from
 * the course's kinds, under the part "The language track". A stage with no kind yet shows none.
 */
const TRACK_SECTIONS = STAGES.flatMap(st => {
  const first = TRACK.findIndex(k => k.stage === st.n)
  if (first < 0) return []
  const last = TRACK.map(k => k.stage).lastIndexOf(st.n)
  return [
    {
      title: t('Stage {n}: {title}', { n: st.n, title: st.title }),
      first: KINDS.length + first + 1,
      last: KINDS.length + last + 1,
      part: t('The language track')
    }
  ]
})

/**
 * The unit's own part of the record.
 * @type {import('../../../kernel/pages.logic.js').RecordPart}
 */
export const CPP_PART = { name: 'cpp', key: 'aether-cpp', title: 'C++' }

/** The Start page, which the unit page's first row opens. */
export const START = startPage('cpp')

/** The runner on this computer, which compiles and runs every program. */
export const RUNNER = 'http://127.0.0.1:8767'

/** @type {import('../../../kernel/pages.logic.js').Unit} */
export const UNIT = {
  // not "C++": a crumb or a link reading "Programming › C++" names the language, not the course
  title: t('C++ course'),
  slug: 'explore/programming/cpp',
  discipline: { id: 'programming', name: t('Programming') },
  order: 6,
  parts: [CPP_PART],
  // The contest record is pasted, so the page never reads AtCoder itself.
  hosts: { connect: [RUNNER] },
  description: t(
    'Write C++ programs that do what a statement asks, one kind of program at a time. For each kind, read a worked example, fill the state table of a traced program, predict what a changed example prints, put a Parsons problem in order, then write a problem alone. Once a kind is done, find and fix the fault in a program of it. Write each program whole in C++23 and press Check once; the hidden tests run. Sit one rated AtCoder contest a week. Each problem comes back on its date.'
  ),
  // A source's title, author and the programs it names are kept; what the unit takes from it is
  // the line around them.
  sources: [
    {
      title: t('{source}, for the order of the parts of the language', {
        source: 'Beginning C++23'
      }),
      author: 'Ivor Horton and Peter Van Weert'
    },
    {
      title: t('{source}, the style', { source: 'C++ Core Guidelines' }),
      author: 'Bjarne Stroustrup and Herb Sutter'
    },
    {
      title: t('{source}, the C++23 working draft, to check each fact', { source: 'N4950' }),
      author: 'ISO/IEC JTC1/SC22/WG21'
    },
    {
      title: t('{source}, the rated contests', { source: 'AtCoder Beginner Contest' }),
      author: 'AtCoder'
    },
    { title: t('{source}, the compiler', { source: 'GCC' }), author: 'GNU Project' },
    {
      title: t("{source}'s C++ track, the kinds after the twelve and their tests", {
        source: 'Exercism'
      }),
      author: t('{name} and its contributors', { name: 'Exercism' })
    },
    {
      title: t('{source}, the test runner of function problems', { source: 'Catch2 v2' }),
      author: t('the {name} authors', { name: 'Catch2' })
    },
    {
      title: t("{source}, the order of the track's stage 2", {
        source: 'C++ Move Semantics – The Complete Guide'
      }),
      author: 'Nicolai M. Josuttis'
    },
    {
      title: t('{source}, the order of stage 3', {
        source: 'C++ Templates: The Complete Guide, 2nd ed.'
      }),
      author: 'David Vandevoorde, Nicolai M. Josuttis and Douglas Gregor'
    },
    {
      title: t('{source}, the order of stage 4', { source: 'C++20 – The Complete Guide' }),
      author: 'Nicolai M. Josuttis'
    },
    {
      title: t('{source}, its table of contents for the order of stage 5', {
        source: 'C++23 – The Complete Guide'
      }),
      author: 'Nicolai M. Josuttis'
    },
    {
      title: t('{source}, the order of stage 6', { source: 'Concurrency with Modern C++' }),
      author: 'Rainer Grimm'
    },
    {
      title: t('{source} and {other}, stages 8 and 9', {
        source: 'CUDA C++ Programming Guide',
        other: 'Best Practices Guide'
      }),
      author: 'NVIDIA'
    },
    {
      title: t('{source}, its memory consistency model, and the {other} reference', {
        source: 'PTX ISA',
        other: 'libcu++'
      }),
      author: 'NVIDIA'
    },
    {
      title: t('{a}, {b} and {c}, the device checks', {
        a: 'CUDA',
        b: 'nvcc',
        c: 'compute-sanitizer'
      }),
      author: 'NVIDIA'
    },
    {
      title: t('{source}, the bounds of stages 6 and 9', {
        source: 'Accuracy and Stability of Numerical Algorithms, 2nd ed.'
      }),
      author: 'Nicholas J. Higham'
    },
    {
      title: t('{source}, the floating-point formats and roundings', { source: 'IEEE 754-2019' }),
      author: 'IEEE'
    },
    {
      title: t('{source}, reduction, scan, stencil and sparse kinds', {
        source: 'Programming Massively Parallel Processors'
      }),
      author: 'Wen-mei W. Hwu, David B. Kirk and Izzat El Hajj'
    },
    {
      title: t('{source}, the solver kinds', {
        source: 'Iterative Methods for Sparse Linear Systems'
      }),
      author: 'Yousef Saad'
    },
    {
      title: t('{source}, reliable updates', {
        source: 'Solving Lattice QCD systems of equations using mixed precision solvers on GPUs'
      }),
      author: 'M. A. Clark, R. Babich, K. Barros, R. C. Brower and C. Rebbi'
    },
    {
      title: t('{source}, arithmetic intensity', {
        source: 'Roofline: an insightful visual performance model'
      }),
      author: 'Samuel Williams, Andrew Waterman and David Patterson'
    },
    {
      title: t('{source} layout documentation of {library}, layouts of your own', {
        source: 'CuTe',
        library: 'CUTLASS'
      }),
      author: 'NVIDIA'
    },
    {
      title: t('{source}, the shapes of the reading', { source: 'QUDA' }),
      author: t('the {name} developers', { name: 'QUDA' })
    }
  ],
  pages: [
    START,
    reviewPage('cpp'),
    { title: t('Work list'), slug: 'work', file: 'cpp/work', repeats: true }
  ],
  // The twelve whole-program kinds, then the kinds after them, by the runs the course file names; then
  // the language track's stages.
  sections: [...SECTIONS, ...TRACK_SECTIONS]
}

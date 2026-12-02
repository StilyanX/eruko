// Hides: how a kind's changed example and its bug items are made and checked when the course is
// built: which change
// is kept and on what input, which line of which reference solution takes a fault, which three
// other causes stand beside it, and the test shown, each by compiling and running the programs
// with g++ (scripts/lib/cpp-course.mjs). scripts/lib/cpp-mutate.mjs proposes the edits.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { callOf, sidesOf } from '../../src/units/cpp/core/judge.logic.js'
import { built, catchBuilt, catchRun, compared, output } from './cpp-course.mjs'
import { bugEnters, callChangesIn, changesIn, faultsIn } from './cpp-mutate.mjs'

/** A fault the compiler would name is never put in: every program here is built with its warnings on. */
const FLAGS = ['-O2', '-Wall', '-Wextra']
const WARN = ['-Wall', '-Wextra']
/** @typedef {(fn: import('./cpp-course.mjs').Fn) => ReadonlyMap<string, readonly string[]>} Bodies Each case of a test file by its name, as its statements */

/** How long a program built here may run on one test. */
const RUN_MS = 3000
/** How many bug items a kind keeps, each on its own problem. */
const BUGS = 4

/** @param {string} text */
const warningsIn = text => (text.match(/warning:/g) ?? []).length

/** @param {readonly string[]} lines */
const textOf = lines => `${lines.join('\n')}\n`

/**
 * What a whole program gave on each test, as Bug entry compares outcomes; null when it does not
 * compile or warns more than `base` times.
 * @param {string} text
 * @param {readonly { input: string }[]} tests
 * @param {number} base
 */
async function programRun(text, tests, base) {
  const made = await built(text, FLAGS)
  if ('error' in made || warningsIn(made.warnings) > base) return null
  const runs = await Promise.all(tests.map(t => output(made.binary, t.input, RUN_MS)))
  const outcomes = runs.map(r => (!r.finished ? 'unfinished' : r.code === 0 ? compared(r.stdout) : `exit ${r.code}`))
  return { outcomes, runs, warnings: warningsIn(made.warnings) }
}

/**
 * What a header gave on each case of a function problem's test file; null when it does not build
 * or warns more than `base` times.
 * @param {string} text
 * @param {import('./cpp-course.mjs').Fn} fn
 * @param {readonly string[]} names
 * @param {number} base
 */
async function catchOutcomes(text, fn, names, base) {
  const made = await catchBuilt(text, fn, true, WARN)
  if ('error' in made || warningsIn(made.warnings) > base) return null
  const { cases, finished } = await catchRun(made, RUN_MS * 2)
  const outcomes = names.map(n => {
    const c = cases.find(x => x.name === n)
    if (!c) return finished ? 'missing' : 'unfinished'
    return c.success ? 'ok' : `fail ${c.failed?.expanded ?? c.error}`
  })
  return { outcomes, cases, finished, warnings: warningsIn(made.warnings) }
}

/**
 * The order the four causes are shown in, the same at every build: by a hash of the item's id.
 * @param {string} id
 * @param {string[]} causes
 */
function shuffled(id, causes) {
  const rank = (/** @type {string} */ c) => createHash('sha256').update(`${id} ${c}`).digest('hex')
  return [...causes].sort((a, b) => (rank(a) < rank(b) ? -1 : 1))
}

/**
 * Bug items written by hand, for a problem where no line takes four faults of the automatic
 * kind: by problem id, the line as the reference solution has it, and four faults of that line,
 * the one planted first. Each passes the same Bug entry as an automatic one.
 * @type {Record<string, { line: string, faults: [import('./cpp-mutate.mjs').Fault['cause'], string][] }>}
 */
const WRITTEN = JSON.parse(readFileSync(process.env.ERUKO_CPP_BUGS ?? new URL('../../src/units/cpp/content/bugs.json', import.meta.url), 'utf8'))

/**
 * The faults a hand-written item puts in a line, each keeping the line's indent; none for
 * another line.
 * @param {NonNullable<(typeof WRITTEN)[string]>} written
 * @param {string} line
 */
const writtenIn = (written, line) =>
  line.trim() === written.line
    ? written.faults.map(([cause, text]) => ({
        cause,
        text: line.replace(/\S.*$/, () => text),
        adds: []
      }))
    : []

/**
 * One problem's bug item: the first line of its reference solution, top to bottom, where a fault
 * passes Bug entry with three other causes of that line; null when no line does.
 * @param {import('./cpp-course.mjs').Problem} p
 * @param {ReadonlySet<string>} taught the parts of the language the kinds up to this one teach
 * @param {Bodies} bodies
 */
async function bugOf(p, taught, bodies) {
  const lines = p.solution.lines
  const fn = p.fn
  const tests = [...p.examples, ...p.tests]
  const names = tests.map(t => t.input)
  const expected = fn ? names.map(() => 'ok') : tests.map(t => compared(t.output))
  const ref = fn ? await catchOutcomes(textOf(lines), fn, names, Infinity) : await programRun(textOf(lines), tests, Infinity)
  if (!ref) return null
  for (const [at, line] of lines.entries()) {
    if (p.solution.frame.includes(at)) continue
    const written = WRITTEN[p.id]
    const faults = written ? writtenIn(written, line) : faultsIn(line).filter(f => f.adds.every(part => taught.has(part)))
    if (faults.length < 4) continue
    const ran = await Promise.all(
      faults.map(f => {
        const text = textOf(lines.map((l, i) => (i === at ? f.text : l)))
        return fn ? catchOutcomes(text, fn, names, ref.warnings) : programRun(text, tests, ref.warnings)
      })
    )
    // a written item plants its first fault, and no other
    for (const [k, planted] of (written ? faults.slice(0, 1) : faults).entries()) {
      const got = ran[k]
      if (!got) continue
      const shown =
        'cases' in got ? catchShown(got, expected, fn ? bodies(fn) : new Map()) : programShown(got, tests, expected)
      if (!shown) continue
      const others = faults.flatMap((f, j) => {
        const o = ran[j]
        return j !== k && o && o.outcomes.some((x, i) => x !== got.outcomes[i]) ? [{ f, o }] : []
      })
      const three = others.slice(0, 3)
      if (!bugEnters(expected, ref.outcomes, got.outcomes, three.map(x => x.o.outcomes))) continue
      const id = `B${p.id}`
      const causes = shuffled(id, [planted.cause, ...three.map(x => x.f.cause)])
      return { id, problem: p.id, line: at, wrong: planted.text, cause: planted.cause, causes, test: shown }
    }
  }
  return null
}

/**
 * The test a whole program's fault fails that is shown: the shortest failing one; null when the
 * program does not end well on every test, or passes them all.
 * @param {NonNullable<Awaited<ReturnType<typeof programRun>>>} got
 * @param {readonly import('./cpp-course.mjs').Test[]} tests
 * @param {readonly string[]} expected
 */
function programShown(got, tests, expected) {
  if (got.runs.some(r => !r.finished || r.code !== 0)) return null
  const failing = tests.flatMap((t, i) => (got.outcomes[i] !== expected[i] ? [{ t, i }] : []))
  if (!failing.length) return null
  const best = failing.reduce((a, b) => (b.t.input.length + b.t.output.length < a.t.input.length + a.t.output.length ? b : a))
  return { input: best.t.input, expected: best.t.output, given: got.runs[best.i]?.stdout ?? '' }
}

/**
 * The case a header's fault fails that is shown (shownCase): the first failing case that reads as
 * a call with a value expected and a value given, one that names its value before one that gives
 * a bare number; null when the build did not end, a case was cut short, or none reads so.
 * @param {NonNullable<Awaited<ReturnType<typeof catchOutcomes>>>} got
 * @param {readonly string[]} expected
 * @param {ReturnType<Bodies>} bodies each case's statements by its name
 */
function catchShown(got, expected, bodies) {
  if (!got.finished || got.outcomes.some(o => o === 'missing' || o === 'unfinished')) return null
  if (got.outcomes.every((o, i) => o === expected[i])) return null
  const shown = got.cases.flatMap(c => {
    const s = !c.success && c.failed ? shownCase(c.failed, bodies.get(c.name) ?? []) : null
    return s ? [s] : []
  })
  const bare = (/** @type {{ expected: string, given: string }} */ s) => /^-?\d+$/.test(s.given) && /::/.test(s.expected)
  return shown.find(s => !bare(s)) ?? shown[0] ?? null
}

/**
 * A failed assertion as a bug item shows it: the call, after the case's lines before the
 * assertion where it has any (they name what the call reads); the value it should give, as the
 * test writes it, or as printed where the test only names it; and the value given. Null when the
 * report holds no value (the call ended on an exception).
 * @param {{ type: string, original: string, expanded: string }} failed
 * @param {readonly string[]} statements the case's statements
 */
export function shownCase(failed, statements) {
  const s = callOf(failed.type, failed.original, failed.expanded)
  if (!s.given) return null
  const squeeze = (/** @type {string} */ x) => x.replace(/\s+/g, '')
  const asserts = /^(REQUIRE|CHECK)\w*\s*\(/
  const at = statements.findIndex(x => asserts.test(x) && squeeze(x).includes(squeeze(failed.original)))
  // a line that only names the value expected is left out: that value is shown on its own
  const named = /^expected\w*$/.test(s.expected) ? new RegExp(`\\b${s.expected}\\b\\s*[={;(]`) : null
  const setup = statements.slice(0, Math.max(at, 0)).filter(x => !asserts.test(x) && !named?.test(x))
  const comparison = /^(REQUIRE|CHECK)(_FALSE)?$/.test(failed.type)
  // a comparison the report could not take apart, or one printed as it was written, gives no value
  if (comparison && (squeeze(s.given) === squeeze(s.call) || squeeze(s.given) === squeeze(failed.original))) return null
  let wanted = s.expected
  if (/^(expected\w*|[a-z_]\w*(\.\w+(\(\))?)+)$/.test(wanted)) {
    // the test names the value: show what the report prints for that side
    const other = sidesOf(failed.expanded)?.find(side => side !== s.given)
    if (!other || other === 'true' || squeeze(other) === squeeze(wanted)) return null
    wanted = other
  }
  // a call that is only a name says nothing without the lines that made it
  if (!setup.length && /^[a-z_]\w*$/i.test(s.call)) return null
  // a value the report cannot print reads as {?}: nothing to show
  if (`${wanted}${s.given}`.includes('{?}')) return null
  return { input: [...setup, s.call].join('\n'), expected: wanted, given: s.given }
}

/**
 * A kind's bug items, each on its own problem in course order, at most BUGS.
 * @param {readonly import('./cpp-course.mjs').Problem[]} problems
 * @param {ReadonlySet<string>} taught
 * @param {Bodies} [bodies] a function problem's test cases
 */
export async function bugsOf(problems, taught, bodies = () => new Map()) {
  /** @type {NonNullable<Awaited<ReturnType<typeof bugOf>>>[]} */
  const out = []
  for (const p of problems) {
    if (out.length >= BUGS) break
    const bug = await bugOf(p, taught, bodies)
    if (bug) out.push(bug)
    else if (WRITTEN[p.id]) throw new Error(`content/bugs.json ${p.id}: the item does not pass Bug entry`)
  }
  return out
}

/**
 * The program a header kind's changed example runs: the worked example without `#pragma once`,
 * `<print>` included after its last include, then a short main holding the call's lines.
 * @param {readonly string[]} header
 * @param {readonly string[]} call
 */
function calledProgram(header, call) {
  const shown = [...header]
  if (shown[0] === '#pragma once') shown.splice(0, shown[1] === '' ? 2 : 1)
  const last = shown.map(l => l.startsWith('#include')).lastIndexOf(true)
  if (!shown.includes('#include <print>')) shown.splice(last + 1, 0, '#include <print>')
  return [...shown, '', 'int main()', '{', ...call.map(l => (l ? `    ${l}` : '')), '}']
}

/**
 * A kind's changed example (Changed example): its worked example again with one change, kept
 * when the changed program compiles with no new warning and prints something other than the
 * example on the same input. A whole program is changed in a line, most telling change first,
 * else in its input; a header in a literal of its call. Null when nothing passes.
 * @param {import('./cpp-course.mjs').KindSource} kind
 * @param {readonly import('./cpp-course.mjs').Problem[]} problems
 */
export async function changeOf(kind, problems) {
  const example = kind.example.solution
  const call = kind.call ? kind.call.text.replace(/\n$/, '').split('\n') : null
  const lines = call ? calledProgram(example.lines, call) : [...example.lines]
  const base = await built(textOf(lines), FLAGS)
  if ('error' in base) return null
  const warn = warningsIn(base.warnings)
  const inputs = call ? [''] : [kind.trace.inputs[1] ?? '', kind.trace.inputs[0] ?? '', ...problems.flatMap(p => p.examples.map(e => e.input))]
  let input = null
  let before = ''
  for (const i of inputs) {
    const r = await output(base.binary, i, RUN_MS)
    if (r.finished && r.code === 0 && r.stdout.trim()) {
      input = i
      before = r.stdout
      break
    }
  }
  if (input === null) return null
  const frame = call ? new Set() : new Set(example.frame)
  const first = call ? lines.length - call.length - 1 : 0
  const tries = lines
    .flatMap((line, at) => (at < first || frame.has(at) ? [] : (call ? callChangesIn(line) : changesIn(line)).map((text, rank) => ({ at, text, rank }))))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
  for (const { at, text } of tries) {
    const changed = lines.map((l, i) => (i === at ? text : l))
    const got = await programRun(textOf(changed), [{ input }], warn)
    const r = got?.runs[0]
    if (r && r.finished && r.code === 0 && r.stdout.trim() && compared(r.stdout) !== compared(before))
      return { lines: changed, at, was: lines[at] ?? '', input, output: r.stdout }
  }
  // else a number of the input one step away, or, in an input with no number, one more letter
  const numbers = [...input.matchAll(/-?\d+/g)].map(m => input.slice(0, m.index) + String(Number(m[0]) === 0 ? 1 : Number(m[0]) + 1) + input.slice(m.index + m[0].length))
  const longer = input.includes('\n') ? input.replace('\n', 'a\n') : `${input}a`
  for (const to of call ? [] : numbers.length ? numbers : [longer]) {
    const r = await output(base.binary, to, RUN_MS)
    if (r.finished && r.code === 0 && r.stdout.trim() && compared(r.stdout) !== compared(before))
      return { lines, at: -1, was: input, input: to, output: r.stdout }
  }
  return null
}

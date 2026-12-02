// Hides: one kind's bug items built alone, to try an entry of content/bugs.json:
//   node scripts/check/cpp-bug.mjs <kind>
import { buildKind, CONTENT, readCourse } from '../lib/cpp-course.mjs'
import { partsUsed } from '../lib/cpp-mutate.mjs'

const id = Number(process.argv[2])
const course = readCourse(CONTENT, {})
const at = course.kinds.findIndex(k => Number(k.id) === id)
const kind = course.kinds[at]
if (!kind) throw new Error('usage: node scripts/check/cpp-bug.mjs <kind>')
const taught = new Set(
  course.kinds.slice(0, at + 1).flatMap(k => [
    ...partsUsed(
      k.example.solution.lines,
      k.example.solution.labels.filter(l => l.level === 0).map(l => l.text)
    )
  ])
)
try {
  const built = await buildKind(kind, taught)
  console.log(
    `kind ${id}: ${built.bugs.length} bug items: ${built.bugs.map(b => `${b.id} line ${b.line + 1} ${b.cause}`).join('; ')}`
  )
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e))
  process.exit(1)
}

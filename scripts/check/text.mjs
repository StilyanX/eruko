#!/usr/bin/env node
// Fails on a breach of the code's text rules: in the frame and in
// every unit the public Eruko ships, each line of the app's own text is written once, in English,
// inside one `t()` call, whole, with a {gap} for each value; a string that reads as page text and
// stands outside a call fails, and so does a call whose line or note is computed.
//
// Run: node scripts/check/text.mjs   (wired into `npm run lint`)
import path from 'node:path'
import { bareText, callFaults, modulesOf, translatedUnits } from '../lib/text-calls.mjs'

/** @type {string[]} */
const failures = []
for (const name of ['frame', ...translatedUnits()])
  for (const file of modulesOf(name)) {
    const rel = path.relative(process.cwd(), file)
    for (const { at, text } of bareText(file))
      failures.push(
        `Text: ${rel}:${at}  page text outside t(): ${JSON.stringify(text.slice(0, 80))}`
      )
    failures.push(...callFaults(file).map(f => `Text: ${f.replace(file, rel)}`))
  }

if (failures.length) {
  console.error(`check-text: ${failures.length} found\n` + failures.join('\n'))
  process.exitCode = 1
} else console.log('check-text: clean')

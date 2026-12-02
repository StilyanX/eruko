#!/usr/bin/env node
// Fails on English the learner reads that breaks Oxford spelling: -ize, not -ise (organize, factorization), and British -our, -re and -yse, not the
// American forms (colour, centre, analyse). It reads every English line of the translator files
// (translations/*/*.pot), which hold the app's own text and the units' teaching text; code inside
// backticks is left out, since C++ and library names keep their own spelling.
//
// Run: node scripts/check/spelling.mjs   (wired into `npm run lint`)
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { po } from 'gettext-parser'

// The -ise stems Oxford spelling writes with -ize. Words that always end in -ise (advise,
// exercise, surprise, revise) are not stems here, so they never match.
const ISE =
  /\b(?:un|re|de)?(?:rationalis|factoris|linearis|fertilis|initialis|specialis|serialis|maximis|minimis|stabilis|organis|capitalis|criticis|recognis|mobilis|normalis|optimis|summaris|generalis|characteris|standardis|visualis|memoris|prioritis|categoris|emphasis|realis|utilis|finalis|localis|customis|synchronis|sanitis)(?:e|ed|es|er|ers|ing|ation|ations)\b/i
// American forms British English writes otherwise.
const US =
  /\b(?:colors?|colored|coloring|flavors?|behaviors?|favorites?|honors?|neighbors?|labors?|centers?|centered|meters?|liters?|analyzed?|analyzes|analyzing|catalogs?|defense|gray|fiber|modeling|modeled|labeled|labeling|traveled|traveling|canceled|canceling)\b/i

const FILES = readdirSync('translations', { recursive: true, encoding: 'utf8' })
  .filter(f => f.endsWith('.pot'))
  .map(f => path.join('translations', f))

/** @type {string[]} */
const failures = []
for (const file of FILES) {
  const { translations } = po.parse(readFileSync(file))
  for (const [, entries] of Object.entries(translations))
    for (const [id, entry] of Object.entries(entries)) {
      if (!id) continue
      const prose = [id, entry.msgid_plural ?? ''].join(' ').replace(/`[^`]*`/g, ' ')
      const bad = prose.match(ISE) ?? prose.match(US)
      if (bad) failures.push(`Spelling: ${file}: "${bad[0]}" in ${JSON.stringify(id.slice(0, 90))}`)
    }
}

if (failures.length) {
  console.error(`check-spelling: ${failures.length} found\n` + failures.join('\n'))
  process.exitCode = 1
}

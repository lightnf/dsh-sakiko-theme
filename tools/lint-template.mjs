/**
 * tools/lint-template.mjs — catch a stray backtick inside the stylesheet.
 *
 * `CSS` is a template literal, so one backtick inside a CSS comment silently
 * ends the string and the bundle stops parsing — with an error that points at
 * whatever word followed, not at the backtick. This finds them directly.
 *
 *   node tools/lint-template.mjs
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const source = readFileSync(join(import.meta.dirname, '..', 'src', 'theme.js'), 'utf8')
const lines = source.split(/\r?\n/)

const OPEN = 'const CSS = ' + String.fromCharCode(96)
const TICK = String.fromCharCode(96)

let inside = false
let opened = 0
const stray = []

lines.forEach((line, index) => {
  if (!inside && line.startsWith(OPEN)) {
    inside = true
    opened = index + 1
    return
  }
  if (!inside) return
  if (line.trim() === TICK) {
    inside = false
    return
  }
  if (line.includes(TICK)) stray.push(`${index + 1}: ${line.trim()}`)
})

if (inside) {
  console.error(`the stylesheet template opened at line ${opened} is never closed`)
  process.exit(1)
}
if (stray.length > 0) {
  console.error('backticks inside the stylesheet template (they end the string):')
  for (const entry of stray) console.error('  ' + entry)
  process.exit(1)
}
console.log('stylesheet template: no stray backticks')

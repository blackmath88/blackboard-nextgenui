// S2 · Guard over ALL of src/ (comments stripped; src/contract excluded): nothing reads a turn index, step, chat length
// or a seq counter to choose output, and no code names a domain object.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('../../src/', import.meta.url).pathname
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const files = walk(root).filter((p) => /\.(ts|json)$/.test(p) && !relative(root, p).startsWith('contract/'))
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
const lines = (p: string) => strip(readFileSync(p, 'utf8')).split('\n').map((line, i) => ({ f: relative(root, p), i: i + 1, line }))

const TURN_INDEX = [
  /\bturns?\.length\b/, // counting turns
  /\bturnIndex\b/i,
  // chat length compared with anything but 0, used in arithmetic or as an index (an empty-state check is not an index)
  /\bchat\.length\s*(?:[<>]=?|[!=]==?)\s*(?!0\b)[\w.]+|\bchat\.length\s*[-+*/%]|[\w)\]]\s*\[[^\]]*\bchat\.length|\bchat\s*\[\s*\d/,
  /\bprompts\s*\[/, // scripted prompt order
  /\bstep\s*(?:[<>]=?|[!=]==?)|(?:[<>]=?|[!=]==?)\s*step\b/, // a step counter in a comparison
  /\bseq\b\s*(?:[<>]=?|[!=]==?|%)|(?:[<>]=?|[!=]==?)\s*(?:model\.|m\.)?seq\b|(?:if|while)\s*\([^)]*\bseq\b|\bseq\b[^;\n]*\?[^:]+:/, // seq in a condition
]
const DOMAIN = /harbor|lumen|kiln|pilot|migration|training/i

test('src/: no turn index, step, chat length or seq used to choose output', () => {
  assert.ok(files.length >= 20, `${files.length} files scanned`)
  const hits = files.flatMap(lines).filter(({ line }) => TURN_INDEX.some((re) => re.test(line))).map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`)
  assert.deepEqual(hits, [])
})

test('src/: no domain-name literals in code or templates', () => {
  const hits = files.flatMap(lines).filter(({ line }) => DOMAIN.test(line)).map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`)
  assert.deepEqual(hits, [])
})

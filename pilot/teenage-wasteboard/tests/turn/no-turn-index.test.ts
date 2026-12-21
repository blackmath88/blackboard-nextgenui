// Guard: reply / view selection code never reads a turn index, step or chat length, and names no domain object.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../../src/', import.meta.url).pathname
// fixture.ts is the legacy scripted fixture; it is removed once src/model.ts stops importing it.
const LEGACY = new Set(['provider/fixture.ts'])
const files = ['provider', 'turn'].flatMap((d) => readdirSync(join(root, d)).filter((f) => /\.(ts|json)$/.test(f)).map((f) => `${d}/${f}`)).filter((f) => !LEGACY.has(f))
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

test('no turn index, step or chat length in reply/view selection code', () => {
  assert.ok(files.length >= 6, files.join(','))
  const hits = files.flatMap((f) =>
    stripComments(readFileSync(join(root, f), 'utf8')).split('\n').map((line, i) => ({ f, i: i + 1, line }))
      .filter(({ line }) => /turns?\.length|step|turnIndex|\bturn\s*[=<>]/.test(line)))
  assert.deepEqual(hits, [])
})

test('no domain names in provider/turn code or templates', () => {
  const hits = files.filter((f) => /harbor|lumen|kiln|pilot|migration|training/i.test(readFileSync(join(root, f), 'utf8')))
  assert.deepEqual(hits, [])
})

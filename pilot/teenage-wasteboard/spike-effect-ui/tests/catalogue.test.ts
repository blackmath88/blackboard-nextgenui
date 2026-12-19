// The catalogue's claims point at files and tests. They must exist, and every module named must be importable.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { CATALOGUE, MODULE_IDS } from '../src/workspace/catalogue.ts'
import { EXPERIENCES } from '../src/workspace/experiences.ts'

test('every file and test the catalogue cites exists', () => {
  for (const m of MODULE_IDS) for (const f of [...CATALOGUE[m].files, ...CATALOGUE[m].tests]) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `${m}: ${f}`)
})

test('every experience uses only catalogued modules and includes the conversation', () => {
  for (const x of EXPERIENCES) {
    assert.ok(x.modules.includes('conversation'), x.id)
    for (const m of x.modules) assert.ok(MODULE_IDS.includes(m), `${x.id}: ${m}`)
  }
})

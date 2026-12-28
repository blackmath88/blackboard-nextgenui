import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  symlinkSync,
  unlinkSync,
  rmSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('assembly excludes unrelated files and rejects missing, linked or reused destinations', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'field-study-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const extra = join(dir, 'extra'),
    out = join(dir, 'public')
  for (const folder of ['motion', 'visualization', 'durable'])
    mkdirSync(join(extra, folder), { recursive: true })
  const run = () => spawnSync(process.execPath, ['assemble.mjs', extra, out], { encoding: 'utf8' })
  for (const path of [
    'motion/index.html',
    'durable/index.html',
    'visualization/index.html',
    'visualization/style.css',
    'visualization/model.js',
    'visualization/app.js',
    'visualization/ignored.txt',
  ])
    writeFileSync(join(extra, path), 'synthetic')
  assert.notEqual(run().status, 0)
  assert.ok(!existsSync(out))
  const target = join(extra, 'visualization/views.js')
  symlinkSync('app.js', target)
  assert.notEqual(run().status, 0)
  assert.ok(!existsSync(out))
  unlinkSync(target)
  writeFileSync(target, 'synthetic')
  const r = run()
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(readdirSync(join(out, 'visualization')).sort(), [
    'app.js',
    'index.html',
    'model.js',
    'style.css',
    'views.js',
  ])
  for (const language of ['neutral', 'editorial', 'instruments'])
    assert.ok(existsSync(join(out, language, 'index.html')))
  assert.notEqual(run().status, 0)
})

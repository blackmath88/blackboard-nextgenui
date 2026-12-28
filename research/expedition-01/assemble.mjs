// Copy only an explicit synthetic public allowlist. Require a fresh destination.
import { mkdir, copyFile, lstat } from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
const [extra, target] = process.argv.slice(2)
if (!extra || !target) throw Error('node assemble.mjs PATH_TO_COMPANION_SITE NEW_OUTPUT_DIRECTORY')
const include = [
  'index.html',
  'style.css',
  'app.js',
  'contract.js',
  ...['neutral', 'editorial', 'instruments'].map((s) => s + '/index.html'),
]
const companions = [
  'durable/index.html',
  'visualization/index.html',
  'visualization/style.css',
  'visualization/app.js',
  'visualization/model.js',
  'visualization/views.js',
  'motion/index.html',
]
const output = resolve(target)
const entries = []
for (const [root, list] of [
  ['site', include],
  [extra, companions],
])
  for (const path of list) {
    const src = join(root, path)
    if (!(await lstat(src)).isFile() || !(await lstat(dirname(src))).isDirectory())
      throw Error('Expected regular asset ' + path)
    entries.push([src, join(output, path)])
  }
await mkdir(output)
for (const [src, dest] of entries) {
  await mkdir(dirname(dest), { recursive: true })
  await copyFile(src, dest)
}
console.log('Staged', entries.length, 'static files')

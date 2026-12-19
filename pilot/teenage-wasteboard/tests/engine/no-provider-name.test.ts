// N2 · Engine rule: no provider or model name anywhere in src/ outside src/provider/ (code, templates, CSS, JSON).
// Adapters declare capabilities; the engine and the UI never branch on who answered. Comments are scanned too:
// a name in a comment is the first step to a name in code.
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
const files = walk(root).filter((p) => !relative(root, p).startsWith('provider/'))
const NAMES = /mistral|openai|open-ai|gpt-?\d|chatgpt|claude|anthropic|llama|ollama|gemini|deepseek|qwen|cohere|groq|vertex|bedrock|azure|codestral|ministral|pixtral|magistral|\bo[134]-|sonnet|opus|haiku/i

test('src/ outside src/provider/: no provider or model names', () => {
  assert.ok(files.length >= 20, `${files.length} files scanned`)
  const hits = files.flatMap((p) => readFileSync(p, 'utf8').split('\n').map((line, i) => ({ f: relative(root, p), i: i + 1, line })))
    .filter(({ line }) => NAMES.test(line)).map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`)
  assert.deepEqual(hits, [])
})

test('the guard itself catches a name (sanity)', () => {
  assert.ok(NAMES.test('const m = "mistral-small-latest"'))
  assert.ok(NAMES.test('model: gpt-4o'))
  assert.ok(!NAMES.test('const provider = choose(location.search)'))
})

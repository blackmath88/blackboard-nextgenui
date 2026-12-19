// A1 · The committed proxy/reply.schema.json must equal what the host's own decoder schema generates today.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replySchemaJson } from '../../proxy/reply-schema.ts'

test('proxy/reply.schema.json has not drifted from src/contract/turn.ts (run node proxy/gen-schema.ts)', () => {
  const committed = JSON.parse(readFileSync(new URL('../../proxy/reply.schema.json', import.meta.url), 'utf8'))
  assert.deepEqual(committed, JSON.parse(JSON.stringify(replySchemaJson())))
})

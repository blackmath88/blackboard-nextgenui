// A0 · Writes proxy/reply.schema.json from the Effect Schema in src/contract/turn.ts (one source of truth).
// Run: node proxy/gen-schema.ts. tests/provider/schema.test.ts fails when the committed file drifts.
import { writeFileSync } from 'node:fs'
import { replySchemaJson } from './reply-schema.ts'

writeFileSync(new URL('./reply.schema.json', import.meta.url), JSON.stringify(replySchemaJson(), null, 2) + '\n')

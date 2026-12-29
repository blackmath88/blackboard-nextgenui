// Writes ../proxy/open.schema.json. Run after every change to src/open/protocol.ts.
import { writeFileSync } from 'node:fs'
import { openSchemaJson } from '../src/open/schema-json.ts'

writeFileSync(new URL('../../proxy/open.schema.json', import.meta.url), JSON.stringify(openSchemaJson(), null, 2) + '\n')

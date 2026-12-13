// A0 · The reply JSON Schema handed to every adapter, generated from the host's own decoder schema.
import { Schema as S } from 'effect'
import { Reply } from '../src/contract/turn.ts'

export const replySchemaJson = () => S.toJsonSchemaDocument(Reply)

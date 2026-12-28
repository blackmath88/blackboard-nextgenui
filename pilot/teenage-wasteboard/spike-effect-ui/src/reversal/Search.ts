import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'

export const Result = Schema.Struct({
  revision: Schema.Number, status: Schema.Literals(['ok','none','zero','tie','cancelled','incomplete','failed']),
  checked: Schema.Number, distance: Schema.NullOr(Schema.Number), vectors: Schema.Array(Schema.Array(Schema.Number)),
})
const decode = Schema.decodeUnknownSync(Result)
export class Search extends Command.Service<Search>()('wasteboard/Reversal', {
  args: { revision: Schema.Number, criteria: Schema.Array(Schema.Struct({
    id: Schema.String, a: Schema.Number, b: Schema.Number, w: Schema.Number,
  })) }, success: Result, mode: 'switch',
}) {
  static readonly layer = this.toLayer(Effect.succeed(input => Effect.callback<typeof Result.Type>(resume => {
    let worker: Worker | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const close = () => { clearTimeout(timer); worker?.terminate() }
    const fail = () => {
      close()
      resume(Effect.succeed({ revision: input.revision, status: 'failed', checked: 0, distance: null, vectors: [] }))
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = fail
      worker.onmessageerror = fail
      worker.onmessage = ({ data }) => {
        close()
        try { resume(Effect.succeed(decode(data))) } catch { fail() }
      }
      timer = setTimeout(fail, 5000)
      worker.postMessage(input)
    } catch { fail() }
    return Effect.sync(close)
  })))
}

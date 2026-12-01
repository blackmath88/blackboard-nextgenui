import { Effect, Queue, Schema, Stream } from 'effect'
import { Subscription } from 'foldkit'

import { Message } from './message.js'
import { loopOf, type Model } from './model.js'

async function* ticks(): AsyncGenerator<Message> {
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, 45))
    yield Message.TickedStream()
  }
}

/** The only trust anchor for artifact messages is event.source: a frame this host rendered. */
const artifactMessages = Stream.callback<Message>((queue) => Effect.acquireRelease(
  Effect.sync(() => {
    const handler = (event: MessageEvent) => {
      const frame = Array.from(document.querySelectorAll<HTMLIFrameElement>('iframe[data-artifact]')).find((f) => f.contentWindow !== null && f.contentWindow === event.source)
      if (!frame) return
      Queue.offerUnsafe(queue, Message.SurfaceEvent({ host: frame.dataset['host'] ?? '', node: frame.dataset['node'] ?? '', effect: { kind: 'artifact', raw: event.data } }))
    }
    window.addEventListener('message', handler)
    return handler
  }),
  (handler) => Effect.sync(() => window.removeEventListener('message', handler)),
))

export const subscriptions = Subscription.make<Model, Message>()((entry) => ({
  stream: entry({ streaming: Schema.Boolean }, {
    modelToDependencies: (model) => ({ streaming: loopOf(model).streaming !== null }),
    dependenciesToStream: ({ streaming }) => (streaming ? Stream.fromAsyncIterable(ticks(), () => null).pipe(Stream.catch(() => Stream.empty)) : Stream.empty),
  }),
  artifacts: entry({ on: Schema.Boolean }, {
    modelToDependencies: () => ({ on: true }),
    dependenciesToStream: () => artifactMessages,
  }),
}))

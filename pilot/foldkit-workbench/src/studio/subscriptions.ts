import { Effect, Queue, Schema, Stream } from 'effect'
import { Subscription } from 'foldkit'
import { Message } from './message.js'
import type { Model } from './model.js'

/** Turn a DOM event source into a Stream of Messages, removing the listener on teardown. */
const fromEvents = <E extends Event>(target: EventTarget, names: ReadonlyArray<string>, toMessage: (event: E) => Message | null): Stream.Stream<Message> =>
  Stream.callback<Message>((queue) => Effect.acquireRelease(
    Effect.sync(() => {
      const handler = (event: Event) => {
        const message = toMessage(event as E)
        if (message) Queue.offerUnsafe(queue, message)
      }
      names.forEach((name) => target.addEventListener(name, handler))
      return handler
    }),
    (handler) => Effect.sync(() => names.forEach((name) => target.removeEventListener(name, handler))),
  ))

/** One reveal step per tick; the cadence itself lives in `nextShown` (pure, deterministic). */
export const StreamTickMs = 24
const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

async function* once(ms: number, message: Message): AsyncGenerator<Message> {
  await new Promise((resolve) => setTimeout(resolve, ms))
  yield message
}

async function* ticks(): AsyncGenerator<Message> {
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, StreamTickMs))
    yield Message.TickedStream({ reduced: prefersReducedMotion() })
  }
}

/**
 * The artifact bridge listener. The only trust anchor is `event.source`: it must
 * be the contentWindow of an iframe the host rendered for a known artifact.
 */
export const artifactSender = (event: MessageEvent, doc: Document = document): Message | null => {
  const frames = Array.from(doc.querySelectorAll<HTMLIFrameElement>('iframe[data-artifact-id]'))
  const frame = frames.find((f) => f.contentWindow !== null && f.contentWindow === event.source)
  if (!frame) {
    // Ignore our own window and extension noise; record anything else.
    if (event.source === window || event.source === null) return null
    return Message.RejectedArtifactSender({ detail: 'Nachricht von unbekanntem Absender verworfen' })
  }
  return Message.ReceivedArtifactMessage({
    artifactId: frame.dataset['artifactId'] ?? '',
    paneId: frame.dataset['paneId'] ?? '',
    raw: event.data,
  })
}

export const studioSubscriptions = Subscription.make<Model, Message>()((entry) => ({
  stream: entry({ streaming: Schema.Boolean }, {
    modelToDependencies: (model) => ({ streaming: model.streaming !== null }),
    dependenciesToStream: ({ streaming }) => (streaming ? Stream.fromAsyncIterable(ticks(), () => null).pipe(Stream.catch(() => Stream.empty)) : Stream.empty),
  }),
  resize: entry({ resizing: Schema.Boolean }, {
    modelToDependencies: (model) => ({ resizing: model.resizing }),
    dependenciesToStream: ({ resizing }) => !resizing
      ? Stream.empty
      : fromEvents<PointerEvent>(window, ['pointermove', 'pointerup', 'pointercancel'], (event) =>
          event.type === 'pointermove'
            ? Message.MovedResize({ width: window.innerWidth - event.clientX })
            : Message.EndedResize()),
  }),
  split: entry({ resizing: Schema.Boolean }, {
    modelToDependencies: (model) => ({ resizing: model.resizingSplit }),
    dependenciesToStream: ({ resizing }) => !resizing
      ? Stream.empty
      : fromEvents<PointerEvent>(window, ['pointermove', 'pointerup', 'pointercancel'], (event) => {
          if (event.type !== 'pointermove') return Message.EndedResize()
          const box = document.querySelector('.panes')?.getBoundingClientRect()
          return box && box.width > 0 ? Message.MovedSplit({ ratio: (event.clientX - box.left) / box.width }) : null
        }),
  }),
  copied: entry({ id: Schema.NullOr(Schema.String) }, {
    modelToDependencies: (model) => ({ id: model.copied }),
    dependenciesToStream: ({ id }) => (id === null ? Stream.empty : Stream.fromAsyncIterable(once(1600, Message.ClearedCopied()), () => null).pipe(Stream.catch(() => Stream.empty))),
  }),
  bridge: entry({ on: Schema.Boolean }, {
    modelToDependencies: () => ({ on: true }),
    dependenciesToStream: () => fromEvents<MessageEvent>(window, ['message'], (event) => artifactSender(event)),
  }),
}))

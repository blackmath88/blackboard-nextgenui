import { readPayload } from "./body.ts";
import { Context, Data, Effect, Layer, Schema } from "effect";

export const scopes = [
  "Sites.Read.All",
  "Mail.Read",
  "People.Read.All",
  "OnlineMeetingTranscript.Read.All",
  "Chat.Read",
  "ChannelMessage.Read.All",
  "ExternalItem.Read.All",
];
export const capabilities = {
  provider: "Microsoft 365 Copilot",
  authentication: "delegated",
  grounding: "enterprise",
  tasks: ["conversation"],
  multiTurn: true,
  stream: "documented, pending live verification",
  model: null,
  usage: null,
  expectedCost: null,
  governance: "delegated user access",
};
const Message = Schema.Struct({
  text: Schema.String,
  createdDateTime: Schema.optional(Schema.String),
  attributions: Schema.optional(
    Schema.Array(Schema.Struct({ attributionType: Schema.optional(Schema.String) })),
  ),
  adaptiveCards: Schema.optional(Schema.Array(Schema.Unknown)),
  sensitivityLabel: Schema.optional(
    Schema.NullOr(Schema.Struct({ displayName: Schema.optional(Schema.NullOr(Schema.String)) })),
  ),
});
const Conversation = Schema.Struct({
  id: Schema.NonEmptyString,
  state: Schema.optional(Schema.String),
  turnCount: Schema.optional(Schema.Number),
  messages: Schema.optional(Schema.Array(Message)),
});
const decode = Schema.decodeUnknownSync(Conversation);
export class CopilotFailure extends Data.TaggedError("CopilotFailure")<{
  kind: "authentication" | "transport" | "http" | "schema" | "cancelled";
  status?: number;
  retries?: number;
}> {}
export type Config = {
  token: () => Promise<string>;
  transport: typeof fetch;
  timeZone: string;
};
function request(
  config: Config,
  route: string,
  body: unknown,
  expectedId?: string,
  onSnapshot?: (text: string) => void,
) {
  return Effect.tryPromise({
    try: async (signal) => {
      const token = await config.token().catch(() => {
        throw new CopilotFailure({ kind: "authentication" });
      });
      const start = performance.now();
      let retries = 0;
      for (;;) {
        const response = await config.transport(
          "https://graph.microsoft.com/beta/copilot/conversations" + route,
          {
            method: "POST",
            signal,
            redirect: "error",
            headers: { authorization: "Bearer " + token, "content-type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        const delay = response.headers.get("retry-after");
        if (
          response.status === 429 &&
          retries === 0 &&
          delay !== null &&
          /^\d+$/.test(delay) &&
          Number(delay) <= 5
        ) {
          retries++;
          await response.body?.cancel();
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, Number(delay) * 1000);
            signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(signal.reason);
              },
              { once: true },
            );
          });
          continue;
        }
        if (!response.ok) {
          await response.body?.cancel();
          throw new CopilotFailure({ kind: "http", status: response.status, retries });
        }
        try {
          const snapshot = onSnapshot
            ? (raw: unknown) => {
                const c = decode(raw);
                if (c.id !== expectedId) throw Error();
                const message = c.messages?.at(-1);
                if (message?.text) onSnapshot(message.text);
              }
            : undefined;
          const payload = await readPayload(response, snapshot);
          const httpMs = Number((performance.now() - start).toFixed(2));
          const c = decode(payload.raw);
          const messages = c.messages ?? [];
          if (expectedId && (c.id !== expectedId || messages.length < 2)) throw Error();
          const reply = messages.at(-1);
          const previous = messages.at(-2);
          const interval =
            Date.parse(reply?.createdDateTime ?? "") - Date.parse(previous?.createdDateTime ?? "");
          return {
            id: c.id,
            reply: reply?.text ?? "",
            state: c.state ?? null,
            turns: c.turnCount ?? null,
            metrics: {
              httpMs,
              bytes: payload.bytes,
              firstEventAfterHeadersMs: payload.firstEventMs,
              retries,
              status: response.status,
              schema: "valid",
              timestampIntervalMs: Number.isFinite(interval) && interval >= 0 ? interval : null,
              timeToFirstTokenMs: null,
              attributions: reply?.attributions?.length ?? null,
            },
            inspector: {
              state: c.state ?? null,
              turnCount: c.turnCount ?? null,
              messages: messages.map((m) => ({
                createdDateTime: m.createdDateTime ?? null,
                adaptiveCards: m.adaptiveCards?.map(() => ({ content: "redacted" })) ?? null,
                attributions:
                  m.attributions?.map((a) => ({ type: a.attributionType ?? null })) ?? null,
                classification: m.sensitivityLabel?.displayName ?? "Unknown",
              })),
            },
          };
        } catch {
          throw new CopilotFailure({ kind: "schema" });
        }
      }
    },
    catch: (e) =>
      e instanceof CopilotFailure
        ? e
        : new CopilotFailure({
            kind: e instanceof Error && e.name === "AbortError" ? "cancelled" : "transport",
          }),
  });
}
export function makeProvider(config: Config) {
  return {
    capabilities,
    create: () => request(config, "", {}),
    chat: (id: string, text: string, context?: string, onSnapshot?: (text: string) => void) =>
      request(
        config,
        "/" + encodeURIComponent(id) + (onSnapshot ? "/chatOverStream" : "/chat"),
        {
          message: { text },
          locationHint: { timeZone: config.timeZone },
          ...(context ? { additionalContext: [{ text: context }] } : {}),
        },
        id,
        onSnapshot,
      ),
  };
}
export const Copilot = Context.Service<ReturnType<typeof makeProvider>>("blackboard/M365Copilot");
export const providerLayer = (config: Config) => Layer.succeed(Copilot, makeProvider(config));

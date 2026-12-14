import { isDeepStrictEqual } from "node:util";
import { Effect } from "effect";
import { instructions, parseAction, tools } from "./actions.mjs";

export const providerId = "m365-copilot";
export const routeId = "graph-chat";
const unknownRates = { input: null, output: null, cacheRead: null, cacheWrite: null };
const denied = () => { throw Error("Denied action"); };

function textOf(message) {
  if (typeof message.content === "string") return message.content;
  if (message.content?.length !== 1 || message.content[0].type !== "text") denied();
  return message.content[0].text;
}

// The factory belongs to exactly one in-memory Pi session.
export function extension({ ai, graph, trial, streaming = false, timeout = 45000, deadline, expectedDenial }) {
  let conversation, pending, failed = false;
  let completedTurns = 0;
  const seen = new Set();
  const observations = new Set();
  const sourceVersions = new Set();
  const previousRequests = new Set();
  const metrics = { snapshots: 0, incrementalReply: false, actions: 0, finished: false, observedExpectedDenial: false };
  function streamSimple(model, context, options = {}) {
    const stream = ai.createAssistantMessageEventStream();
    const message = {
      role: "assistant", api: model.api, model: routeId, provider: providerId,
      timestamp: Date.now(), content: [], stopReason: "pending",
      usage: { ...unknownRates, totalTokens: null, cost: { ...unknownRates, total: null } },
    };
    const limit = AbortSignal.timeout(timeout);
    const signal = AbortSignal.any([limit, options.signal, deadline].filter(Boolean));
    void (async () => {
      let reason = "provider-error";
      try {
        if (failed || metrics.finished || model.provider !== providerId || model.id !== routeId) denied();
        const latest = context.messages.at(-1);
        let text = textOf(latest);
        if (latest.role === "toolResult") {
          if (!pending || latest.isError || !pending.executed || latest.toolName !== pending.tool || latest.toolCallId !== pending.id) denied();
          text = JSON.stringify({ toolResult: { id: pending.id, tool: pending.tool, text } });
          pending = undefined;
        } else if (latest.role !== "user" || pending) denied();
        else if (trial) text = instructions + "\n\nTask: " + text;
        if (trial && seen.size >= 10) denied();
        const provider = graph({
          onStreamFrame: (state, status) => {
            if ([state, status].some(value => value !== undefined && value !== "active"))
              throw Error("Inactive conversation snapshot");
            return options.onProviderStreamEvent?.({ kind: "conversation-snapshot" }, model);
          },
          onPayload: body => options.onPayload?.(body, model),
          onResponse: status => options.onResponse?.({ status, headers: {} }, model),
        });
        const run = async effect => {
          const result = await Effect.runPromise(Effect.result(effect), { signal });
          if (result._tag === "Failure") {
            const failure = result.failure;
            reason = failure.status ? "http-" + failure.status : failure.kind;
            throw Error();
          }
          return result.success;
        };
        if (!conversation) {
          const created = await run(provider.create());
          if (created.metrics.status !== 201) {
            reason = "http-" + created.metrics.status;
            throw Error();
          }
          if ((created.state !== null && created.state !== "active") ||
              (created.turns ?? 0) !== 0 || created.inspector.messages.length > 0) {
            reason = "schema";
            throw Error();
          }
          conversation = created.id;
        }
        const snapshots = new Map();
        metrics.incrementalReply = false;
        const observeSnapshot = (snapshot, bytesRead, origin, turnCount) => {
          metrics.snapshots++;
          // On later turns, an unpaired message may be the prior answer.
          if (origin === "other" || (origin === "unpaired" && completedTurns > 0)) return;
          // Graph can increment the count on completion of the current turn.
          if (turnCount !== undefined && turnCount !== completedTurns && turnCount !== completedTurns + 1) return;
          if (previousRequests.has(text) && turnCount !== completedTurns + 1) return;
          if (snapshot === text || !snapshot.trim()) return;
          if (!snapshots.has(snapshot)) snapshots.set(snapshot, bytesRead);
        };
        const response = await run(provider.chat(conversation, text, trial ? instructions : undefined,
          streaming ? observeSnapshot : undefined));
        completedTurns++;
        // An echo alone cannot distinguish two submissions of the same text.
        const needsTurnCount = streaming || previousRequests.has(text) || response.turns !== null;
        if ((response.state !== null && response.state !== "active") ||
            (needsTurnCount && response.turns !== completedTurns)) {
          reason = "schema";
          throw Error();
        }
        previousRequests.add(text);
        const reply = response.reply;
        if (!reply.trim()) denied();
        const firstFullReply = snapshots.get(reply);
        for (const [snapshot, bytesRead] of snapshots) {
          if (bytesRead < firstFullReply && snapshot.length < reply.length && reply.startsWith(snapshot)) {
            metrics.incrementalReply = true;
            break;
          }
        }
        if (!streaming && options.onProviderStreamEvent) {
          const event = { kind: "conversation", status: response.metrics.status };
          await run(Effect.promise(async () => options.onProviderStreamEvent(event, model)));
        }
        signal.throwIfAborted();
        const stopped = provider.stopReason?.();
        if (stopped) {
          reason = stopped.status ? "http-" + stopped.status : stopped.kind;
          throw Error();
        }
        let block;
        if (trial) {
          const action = parseAction(reply, seen, trial.acceptsSource);
          // This probe ends on its first reply. Only the parser's rejection of
          // the requested arguments can demonstrate the expected denial.
          if (expectedDenial !== undefined) denied();
          if (action.tool === "replace_source") {
            if (sourceVersions.has(action.args.source)) denied();
            sourceVersions.add(action.args.source);
            observations.clear();
          } else if (action.tool) {
            if (observations.has(action.tool)) denied();
            observations.add(action.tool);
          }
          metrics.actions++;
          if (action.tool) {
            pending = { ...action, stopReason: provider.stopReason };
            block = { type: "toolCall", id: action.id, name: action.tool, arguments: action.args };
          } else {
            metrics.finished = true;
            block = { type: "text", text: action.final };
          }
        } else block = { type: "text", text: reply };
        signal.throwIfAborted();
        stream.push({ type: "start", partial: message });
        const tool = block.type === "toolCall";
        const kind = tool ? "toolcall" : "text";
        message.content.push(tool ? { ...block, arguments: {} } : { type: "text", text: "" });
        stream.push({ type: kind + "_start", contentIndex: 0, partial: message });
        message.content[0] = block;
        stream.push({ type: kind + "_delta", contentIndex: 0, delta: tool ? JSON.stringify(block.arguments) : block.text, partial: message });
        stream.push({ type: kind + "_end", contentIndex: 0, ...(tool ? { toolCall: block } : { content: block.text }), partial: message });
        message.stopReason = tool ? "toolUse" : "stop";
        stream.push({ type: "done", reason: message.stopReason, message });
      } catch (error) {
        failed = true;
        if (error.message === "Denied action") metrics.denialRule = error.actionRule ?? "session-validation";
        metrics.observedExpectedDenial = expectedDenial !== undefined &&
          isDeepStrictEqual(error.rejectedArgumentsFor, expectedDenial);
        message.stopReason = signal.aborted ? "aborted" : "error";
        message.errorMessage = signal.aborted ? (options.signal?.aborted ? "cancelled" : "timeout")
          : error.message === "Denied action" ? "denied" : reason;
        stream.push({ type: "error", reason: message.stopReason, error: message });
      } finally { stream.end(); }
    })();
    return stream;
  }
  function factory(pi) {
    pi.registerProvider(providerId, {
      name: "Microsoft 365 Copilot", api: "m365-graph-chat", baseUrl: "https://graph.microsoft.com/beta",
      apiKey: "auth-managed-by-observatory", streamSimple,
      models: [{ id: routeId, name: "Microsoft 365 Copilot Chat (service route)", reasoning: false,
        input: ["text"], cost: unknownRates, contextWindow: 8192, maxTokens: 1024 }],
    });
    if (!trial) return;
    for (const name of tools) {
      pi.registerTool({
        name, label: name, description: name + " on the synthetic in-memory math.js",
        parameters: ai.Type.Object(name === "replace_source" ? { source: ai.Type.String({ maxLength: 512 }) } : {},
          { additionalProperties: false }),
        async execute(id, args, signal) {
          deadline?.throwIfAborted();
          signal?.throwIfAborted();
          if (!pending || pending.executed || pending.id !== id || pending.tool !== name ||
              JSON.stringify(args) !== JSON.stringify(pending.args)) denied();
          if (pending.stopReason?.()) denied();
          pending.executed = true;
          const text = trial.invoke(name, args);
          if (name === "read_source") sourceVersions.add(text);
          return { content: [{ type: "text", text }], details: {} };
        },
      });
    }
  }
  return { factory, metrics };
}

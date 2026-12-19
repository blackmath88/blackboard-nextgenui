import { Effect, Schema } from "effect";
import { Command, Port, Runtime, Subscription } from "foldkit";
import { defineMessageUnion } from "foldkit/message";
import type { HtmlBuilder } from "foldkit/html";
import type { Return } from "foldkit/update";

const Case = Schema.Struct({
  name: Schema.String,
  passed: Schema.Boolean,
  elapsedMs: Schema.Number,
});
const Run = Schema.Struct({
  at: Schema.String,
  cases: Schema.Array(Case),
  legacy: Schema.Array(Schema.String),
});
const Snapshot = Schema.Struct({
  enabled: Schema.Boolean,
  busy: Schema.Boolean,
  history: Schema.Array(Run),
});
type Snapshot = typeof Snapshot.Type;
const Model = Schema.Struct({ snapshot: Snapshot, offset: Schema.Number });
type Model = typeof Model.Type;
const Msg = defineMessageUnion({
  Received: { snapshot: Snapshot },
  Run: {},
  Sent: {},
  Previous: {},
  Next: {},
});
type Msg = typeof Msg.Type;
const ports = {
  inbound: { snapshot: Port.inbound(Snapshot) },
  outbound: { run: Port.outbound(Schema.Literal("fixture-suite")) },
};
const RunSuite = Command.define("RequestedFixtureSuite", {
  args: {},
  messages: [Msg.Sent],
  execute: () => Port.emit(ports.outbound.run, "fixture-suite").pipe(Effect.as(Msg.Sent())),
});

function update(model: Model, message: Msg): Return<Model, Msg> {
  const { snapshot, offset } = model;
  switch (message._tag) {
    case "Received":
      return {
        model: {
          snapshot: message.snapshot,
          offset:
            message.snapshot.history.at(-1)?.at === snapshot.history.at(-1)?.at
              ? Math.min(offset, Math.max(0, message.snapshot.history.length - 1))
              : 0,
        },
      };
    case "Previous":
      return {
        model: { snapshot, offset: Math.max(0, Math.min(offset + 1, snapshot.history.length - 1)) },
      };
    case "Next":
      return { model: { snapshot, offset: Math.max(0, offset - 1) } };
    case "Run":
      return snapshot.enabled && !snapshot.busy ? { model, commands: [RunSuite({})] } : { model };
    case "Sent":
      return { model };
  }
}

function view({ snapshot, offset }: Model, h: HtmlBuilder<Msg>) {
  const index = snapshot.history.length - 1 - offset;
  const run = snapshot.history[index],
    previous = snapshot.history[index - 1];
  const button = (text: string, msg: Msg, disabled: boolean) =>
    h.button([h.Type("button"), h.OnClick(msg), h.Disabled(disabled)], [text]);
  const heading = h.h3([], ["Synthetic cases"]);
  const summary = h.p(
    [],
    [
      snapshot.enabled
        ? "Each case runs in a fresh synthetic conversation against fixture replies, so results measure the adapter, not Copilot. Compare duration with the preceding run."
        : "Evaluation is available in the offline fixture profile.",
    ],
  );
  const action = button(
    snapshot.busy ? "Request in progress" : "Run fixture suite",
    Msg.Run(),
    !snapshot.enabled || snapshot.busy,
  );
  if (!run)
    return h.div(
      [h.Class("evaluation-lab")],
      [heading, summary, action, h.p([], ["Run the suite to inspect the six cases."])],
    );
  return h.div(
    [h.Class("evaluation-lab")],
    [
      heading,
      summary,
      action,
      h.h4([], ["Run " + (index + 1) + " of " + snapshot.history.length]),
      h.p(
        [],
        [
          new Date(run.at).toLocaleTimeString() +
            (run.cases.length
              ? " · " +
                run.cases.filter((c) => c.passed).length +
                " of " +
                run.cases.length +
                " passed"
              : ""),
        ],
      ),
      ...run.legacy.map((line) => h.p([], [line])),
      h.table(
        [],
        [
          h.thead(
            [],
            [
              h.tr(
                [],
                ["Case", "Result", "Time", "Change"].map((x) =>
                  h.th([h.Attribute("scope", "col")], [x]),
                ),
              ),
            ],
          ),
          h.tbody(
            [],
            run.cases.map((c) => {
              const prior = previous?.cases.find((p) => p.name === c.name);
              const delta = prior ? Number((c.elapsedMs - prior.elapsedMs).toFixed(2)) : null;
              return h.tr(
                [],
                [
                  h.th([h.Attribute("scope", "row")], [c.name]),
                  h.td([], [c.passed ? "Pass" : "Fail"]),
                  h.td([], [c.elapsedMs + " ms"]),
                  h.td([], [delta === null ? "—" : (delta > 0 ? "+" : "") + delta + " ms"]),
                ],
              );
            }),
          ),
        ],
      ),
      h.div(
        [h.Class("evaluation-history")],
        [
          button("Previous run", Msg.Previous(), index === 0),
          button("Next run", Msg.Next(), offset === 0),
        ],
      ),
    ],
  );
}

// The embedding host owns the private API. Only fixture measurements cross the ports.
export function mountEvaluation(container: HTMLElement, initial: Snapshot, onRun: () => void) {
  const snapshot = Schema.decodeUnknownSync(Snapshot)(initial);
  const app = Runtime.makeElement({
    Model,
    container,
    ports,
    devTools: false,
    init: () => ({ model: { snapshot, offset: 0 } }),
    update,
    view,
    subscriptions: Subscription.make<Model, Msg>()(() => ({
      snapshot: Port.subscriptionEntry(ports.inbound.snapshot, (snapshot) =>
        Msg.Received({ snapshot }),
      ),
    })),
  });
  const handle = Runtime.embed(app);
  handle.ports.run.subscribe(onRun);
  return {
    refresh: (s: Snapshot) => handle.ports.snapshot.send(s),
    dispose: () => handle.dispose(),
  };
}

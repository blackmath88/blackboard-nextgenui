const $ = (id) => document.getElementById(id);
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
};
let session,
  active,
  view = "Overview",
  busy = false,
  controller,
  phase = "Ready",
  error = "",
  context = "";

const room = () => session.rooms.find((r) => r.key === active);
async function api(path, data, signal) {
  const res = await fetch(
    path,
    data === undefined
      ? {}
      : {
          method: "POST",
          signal,
          headers: { "content-type": "application/json", "x-csrf-token": session.csrf },
          body: JSON.stringify(data),
        },
  );
  const json = await res.json();
  if (!res.ok) {
    if (session && [401, 429, 502].includes(res.status)) {
      const fresh = await fetch("/session").then((r) => r.json());
      if (fresh.csrf !== session.csrf) {
        session = fresh;
        active = undefined;
      } else {
        session.identity = fresh.identity;
        if (!fresh.identity.authenticated) {
          session.rooms = [];
          active = undefined;
        }
        session.failures = fresh.failures;
      }
      if (!session.identity.authenticated) view = "Identity";
    }
    throw Error(json.error);
  }
  return json;
}
const button = (label, action) => {
  const n = el("button", label);
  n.type = "button";
  n.onclick = action;
  return n;
};
function selectButton(label, selected, action) {
  const n = button(label, action);
  n.setAttribute("aria-current", String(selected));
  return n;
}
function fields(parent, items) {
  const dl = el("dl");
  for (const [k, v] of Object.entries(items)) {
    const row = el("div");
    row.append(el("dt", k), el("dd", v ?? "Unknown"));
    dl.append(row);
  }
  parent.append(dl);
}
function render() {
  $("mode").textContent =
    session.mode === "fixture"
      ? "Microsoft 365 Copilot / Offline fixture"
      : "Microsoft 365 Copilot / Business tenant";
  // Fixture replies are deterministic local text, so the composer must not claim to reach Copilot.
  document.querySelector('label[for="prompt"]').textContent =
    session.mode === "fixture" ? "Message the offline fixture" : "Message Copilot";
  $("rooms").replaceChildren(
    ...session.rooms.map((r) =>
      selectButton(r.title, r.key === active, () => {
        if (!busy) {
          active = r.key;
          error = "";
          render();
        }
      }),
    ),
  );
  const r = room();
  const transcript = $("transcript");
  transcript.replaceChildren();
  if (!r?.messages.length) {
    transcript.append(
      el("h2", "Start a conversation"),
      el(
        "p",
        session.mode === "fixture"
          ? "Explore the request lifecycle with synthetic messages."
          : "Messages are sent under your delegated Microsoft identity.",
      ),
    );
    transcript.append(
      button("Explain OAuth in three sentences", () => {
        $("prompt").value = "Explain OAuth in three sentences.";
        $("prompt").focus();
      }),
    );
  }
  for (const m of r?.messages ?? []) {
    const article = el("article");
    article.append(el("small", m.role), el("p", m.text));
    transcript.append(article);
  }
  transcript.scrollTop = transcript.scrollHeight;
  $("status").textContent = error || phase;
  $("status").classList.toggle("busy", busy);
  $("send").disabled = busy || !session.identity.authenticated;
  $("new").disabled = $("send").disabled;
  $("stop").hidden = !busy;
  $("views").replaceChildren(
    ...["Overview", "Inspector", "Identity", "Grounding", "Evaluation", "Learning"].map((v) =>
      selectButton(v, v === view, () => {
        view = v;
        panel();
      }),
    ),
  );
  panel();
}
let evaluationPanel, evaluationImport;
function experimentSnapshot() {
  return {
    enabled: session.mode === "fixture",
    busy,
    history: session.history.map(({ at, cases, results }) => ({
      at,
      cases: cases ?? [],
      legacy: cases ? [] : (results ?? []),
    })),
  };
}
async function syncExperiment() {
  const slot = $("experiments");
  slot.hidden = view !== "Evaluation";
  if (slot.hidden) return;
  try {
    if (!evaluationPanel) {
      evaluationImport ??= import("/evaluation.js");
      const { mountEvaluation } = await evaluationImport;
      if (view !== "Evaluation") return;
      evaluationPanel ??= mountEvaluation($("experiment-runtime"), experimentSnapshot(), () =>
        task(evaluate),
      );
    }
    evaluationPanel.refresh(experimentSnapshot());
  } catch {
    evaluationImport = undefined;
    $("experiment-runtime").textContent =
      "The experiment panel could not load. Reopen Evaluation to try again.";
  }
}
function panel() {
  for (const b of $("views").children)
    b.setAttribute("aria-current", String(b.textContent === view));
  syncExperiment();
  const p = $("standard-panel");
  p.replaceChildren();
  const last = room()?.last,
    m = last?.metrics;
  const h = (t) => p.append(el("h3", t));
  const note = (t) => p.append(el("p", t));
  if (view === "Overview") {
    h("Request lifecycle");
    fields(p, {
      Connection:
        session.mode === "fixture"
          ? "Mock transport"
          : session.identity.authenticated
            ? "Signed in"
            : "Sign-in required",
      Operation: phase,
      Conversation: last?.state ?? "Awaiting turn",
      "Completed turns": last?.turns ?? 0,
    });
    h("Measurements");
    fields(p, {
      "Browser round trip": room()?.browserMs != null ? room().browserMs + " ms" : null,
      "Provider request": m ? m.httpMs + " ms" : null,
      "Message timestamp interval":
        m?.timestampIntervalMs != null ? m.timestampIntervalMs + " ms" : null,
      "Response body": m ? m.bytes + " bytes" : null,
      "Authentication failures": session.failures.authentication,
      "Provider errors": session.failures.http,
      "First token": null,
      Retries: m?.retries,
      "HTTP status": m?.status,
      Schema: m?.schema,
      Attributions: m?.attributions,
      "Model / billed usage": null,
    });
  } else if (view === "Inspector") {
    h("Sanitised response");
    note(
      "Session-only projection. Message text, identifiers, links and card payloads are omitted.",
    );
    p.append(
      el("pre", last ? JSON.stringify(last.inspector, null, 2) : "Awaiting a completed turn."),
    );
  } else if (view === "Identity") {
    h("Delegated identity");
    fields(p, {
      Profile: session.mode,
      Account: session.identity.account,
      Tenant: session.identity.tenant,
      Expires: session.identity.expires,
      Scopes: session.identity.scopes?.join(", "),
    });
    if (!session.identity.authenticated)
      p.append(
        button("Sign in with Microsoft", () =>
          task(async () => {
            location.assign((await api("/signin", {})).url);
          }),
        ),
      );
    p.append(
      button("End session", () =>
        task(async () => {
          await api("/logout", {});
          location.reload();
        }),
      ),
    );
  } else if (view === "Grounding") {
    h("Context for the next message");
    const label = el("label", "Additional context"),
      box = el("textarea");
    box.id = "context";
    label.htmlFor = box.id;
    box.maxLength = 4000;
    box.value = context;
    box.oninput = () => (context = box.value);
    p.append(label, box);
    note(
      "Sent once with the next chat request. File selection and web search controls are unavailable in this profile.",
    );
    fields(p, {
      "Returned attributions": m?.attributions,
      Classification: last?.inspector.messages.at(-1)?.classification,
    });
  } else if (view === "Evaluation") {
    return;
  } else {
    const concepts = {
      OAuth: "Delegates access to Graph through a scoped access token.",
      "OpenID Connect":
        "Identifies the signed-in account. Blackboard checks the directory and account object IDs.",
      "Delegated permissions":
        "Graph acts within the signed-in user’s access and the permissions granted to this application.",
      REST: "A POST creates a conversation. Later messages refer to its Graph ID on the server.",
      Streaming:
        "Graph documents server-sent events. This profile uses synchronous chat. First-token timing is unknown.",
      "Data classification": "An absent sensitivity label leaves classification unknown.",
      "Enterprise grounding":
        "Copilot may use accessible organisational context. Attributions describe returned sources.",
    };
    for (const [k, v] of Object.entries(concepts)) {
      const d = el("details");
      d.append(el("summary", k), el("p", v));
      p.append(d);
    }
  }
}
async function task(work) {
  if (busy) return;
  busy = true;
  error = "";
  phase = "Request in progress";
  controller = new AbortController();
  render();
  try {
    await work(controller.signal);
    phase = "Complete";
  } catch (e) {
    error =
      e.name === "AbortError"
        ? "Stopped waiting. The upstream operation may have completed."
        : e.message;
    phase = "Request failed";
  } finally {
    busy = false;
    controller = null;
    render();
  }
}
async function create(signal) {
  const { key } = await api("/conversation", {}, signal);
  session.rooms.unshift({ key, title: "New conversation", messages: [], last: null });
  active = key;
}
async function evaluate(signal) {
  const response = await api("/evaluation", {}, signal);
  session.history = response.history;
}
$("new").onclick = () => task(create);
$("stop").onclick = () => controller?.abort();
$("composer").onsubmit = (e) => {
  e.preventDefault();
  const text = $("prompt").value.trim();
  if (!text) return;
  task(async (signal) => {
    if (!room()) {
      phase = "Creating conversation";
      render();
      await create(signal);
    }
    phase = session.mode === "fixture" ? "Warten auf die Simulation" : "Waiting for Copilot";
    render();
    const start = performance.now();
    const r = room(),
      result = await api("/chat", { key: r.key, text, context }, signal);
    Object.assign(r, result);
    r.browserMs = Number((performance.now() - start).toFixed(2));
    context = "";
    $("prompt").value = "";
  });
};
$("prompt").onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $("composer").requestSubmit();
};
$("theme").onchange = (e) => {
  for (const c of [...document.body.classList])
    if (c.startsWith("theme-")) document.body.classList.remove(c);
  document.body.classList.add("theme-" + e.target.value);
};
for (const [id, cls] of [
  ["nav", "no-nav"],
  ["inspect", "focus"],
])
  $(id).onclick = () =>
    $(id).setAttribute("aria-expanded", String(!document.body.classList.toggle(cls)));
const grip = $("resize"),
  main = document.querySelector("main");
function size(v) {
  const n = Math.max(35, Math.min(75, Math.round(v)));
  main.style.setProperty("--left", n + "fr");
  main.style.setProperty("--right", 100 - n + "fr");
  grip.setAttribute("aria-valuenow", String(n));
}
grip.onpointerdown = (e) => grip.setPointerCapture(e.pointerId);
grip.onpointermove = (e) => {
  if (grip.hasPointerCapture(e.pointerId)) {
    const left = document.querySelector(".chat").getBoundingClientRect().left;
    size((100 * (e.clientX - left)) / (main.clientWidth - left));
  }
};
grip.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
    e.preventDefault();
    size(
      e.key === "Home"
        ? 35
        : e.key === "End"
          ? 75
          : Number(grip.getAttribute("aria-valuenow")) + (e.key === "ArrowLeft" ? -2 : 2),
    );
  }
};
try {
  session = await api("/session");
  active = session.rooms[0]?.key;
  if (!session.identity.authenticated) view = "Identity";
  render();
} catch (e) {
  $("status").textContent = e.message;
  $("send").disabled = true;
}

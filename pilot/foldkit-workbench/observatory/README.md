# Copilot Observatory · isolated research

Run only with synthetic data. From `pilot/foldkit-workbench` on Node 24, run `npm ci --ignore-scripts`, then `npm run observatory`. Open http://127.0.0.1:4327/. The default uses deterministic messages, synthetic identity and an in-memory transport. The workbench and Studio never start this server.

The historical delegated adapter requires independent identity, consent and privacy review. Starting the command above with an inherited live profile fails closed. No tenant access or cache setup is needed. The Pi trial, operator notes and captures are excluded.

## Identity, data and deployment

MSAL lives in the Node server. Each browser session has its own client and token cache. The server refuses persistent caches. The historical Keychain experiment could leave orphaned items after an unclean exit. Its library code is kept for review only. Silent acquisition checks the tenant, account and scopes. Sign-out invalidates pending acquisition and clears session state.

The listener is IPv4 loopback only. It checks Host, exact Origin and session CSRF tokens. An HttpOnly SameSite cookie identifies a thirty-minute idle session. Backend conversation handles resolve exclusively within that session. Each session allows one provider operation at a time, 40 conversations and 100 turns per conversation. Request cancellation stops local waiting. Upstream processing may already have committed a turn. The adapter retries one explicit 429 with a numeric Retry-After of at most five seconds. It avoids replaying ambiguous POST failures.

The browser receives authorised chat text and allowlisted inspector fields. It renders text as text. Card payloads, source links, Graph IDs and tokens are excluded. Session content and measurement history reside in memory. Browser inspection, screenshots and clipboard use can still expose content visible to the signed-in operator. Headless browser evidence uses fixtures exclusively. Stopping Blackboard does not delete a conversation already stored by Microsoft.

## Provider and Studio boundaries

`provider/` is an independently importable TypeScript package with an Effect peer dependency. Consumers can supply a token function and Fetch transport to `providerLayer`, then access `Copilot` from their Effect environment. `create` and `chat` perform schema validation. The optional snapshot callback selects the documented SSE route. The browser chat profile uses synchronous chat pending live stream acceptance. Streaming evaluations exercise byte boundaries, intermediate snapshots, empty updates and the final snapshot. A stream event measures delivery of a conversation snapshot, which can contain many tokens.

The existing Studio derives panes from declarative specifications and explicit board promotion. Its ProgramProvider proposes board frames. This profile is a separate entry point in the workbench, with its own server-owned conversation state and DOM inspector. It does not send enterprise content into Studio replay, project persistence, model workers or MCP. The session capability projection carries delegated authentication, tasks, grounding, governance, observed latency and synthetic evaluation history. Billing, token counts, production throughput and model identity stay unknown.

## Design authority

The versioned source is Foldkit UI Agent design-system-growth commit `8b5b93941b89d09df0982aa8df86538c96071e1e`. Its six Studio identities are implemented in CSS. Its NASA/Gerstner working plates live separately in the graphics programme. The initial Graphics Manual theme uses the Paper ground and ink from `src/graphics/programme.ts` and the signal in `src/graphics/programme.test.ts`. The six other choices use the original identity stylesheet. The upstream package is an application and exposes no versioned theme package.

The temporary stylesheet snapshot is byte-for-byte upstream (Git blob `704e8b2134bb80e26193c961ae11828b3a6a32ba`). To refresh it, review a new upstream revision, export its `src/themes/identities.css` with `git show`, update both pins, and rerun the browser journey. A versioned stylesheet and keyboard-resizable workspace primitive are the smallest useful upstream exports. The profile-specific inspector and authentication UI belong here.

[Upstream design PR](https://github.com/blackmath88/foldkit-ui-agent/pull/8)

## Verification and rollback

Run `npm run check`, `npm run test:observatory` and `npm run typecheck:observatory`. With the fixture server running, execute `node observatory/boundary-check.mjs` and `CHROME_PATH=/absolute/path/to/chromium node observatory/browser-check.mjs`. Set `EVIDENCE_DIR` to an empty local directory for synthetic captures. End the session and stop the server to discard fixture data.

### Foldkit experiment panel

Open Studio → Evaluation and run the fixture suite twice. The table compares each case with the preceding run by name. Previous run and Next run browse the current session's history. A dash marks the first observation. Each displayed change is the difference between two local timings. The experiment controls are disabled in live mode.

The private server owns the existing session, origin checks, CSRF token and evaluation history. Its response includes structured case measurements alongside the existing result strings. The embedded Foldkit runtime receives those measurements and emits a fixture-run intent through schema-checked ports. The host handles the HTTP request. The build step uses the workbench's pinned Rolldown version to produce one same-origin browser module. `npm run observatory` builds the panel before startup. `npm run test:observatory` builds it and exercises the port round trip, history navigation and live-profile controls.

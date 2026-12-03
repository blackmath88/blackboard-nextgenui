# Copilot Observatory

Blackboard’s private, single-operator conversation profile. From `pilot/foldkit-workbench`, install with `npm ci` and run `npm run observatory` on Node 24 LTS or later with native TypeScript stripping. Open http://127.0.0.1:4327 on the Mac. The default profile uses synthetic identity, transport and deterministic replies. No Microsoft registration is needed to explore it.

## Business-tenant commissioning

1. In Microsoft Entra admin center, switch to the authorised business directory. Register an application for **Accounts in this organizational directory only**. Record its Application (client) ID and Directory (tenant) ID locally. Under Users, record the licensed operator’s Object ID in that same directory.
2. Configure **Mobile and desktop applications** as a public client with the exact redirect URI `http://127.0.0.1:4327/callback`. If the portal rejects HTTP on this loopback IP, edit the application's Microsoft Graph manifest field `publicClient.redirectUris` to include this value. Preserve any existing array entries. The backend runs on the operator's Mac and redeems a PKCE authorization code. No client secret or implicit grant is needed.
3. Under API permissions, add Microsoft Graph **delegated** Sites.Read.All, Mail.Read, People.Read.All, OnlineMeetingTranscript.Read.All, Chat.Read, ChannelMessage.Read.All and ExternalItem.Read.All. A business tenant administrator must grant any required consent to this registration. Graph Explorer consent belongs to its own client ID.
4. Stop the fixture server. In a private terminal session set `BUSINESS_TENANT_ID`, `BUSINESS_ACCOUNT_OBJECT_ID` and `COPILOT_CLIENT_ID` from step 1. Start with `COPILOT_MODE=live COPILOT_CACHE=keychain npm run observatory`. Open Identity and sign in. The server checks one-time state, ID token nonce, tenant, account object ID and the returned scopes.
5. Send the synthetic OAuth question. Confirm the turn count, timestamp interval, response shape and available attribution metadata. End the session and confirm the old conversation is inaccessible. If consent or Conditional Access disallows sign-in, use the fixture profile pending administrator review.

[Microsoft desktop redirect guidance](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url#localhost-exceptions) · [MSAL Node acquisition](https://learn.microsoft.com/en-us/entra/msal/javascript/node/acquire-token-requests) · [MSAL cache extensions](https://learn.microsoft.com/en-us/entra/msal/javascript/node/caching-in-extensions)

## Identity, data and deployment

MSAL lives in the Node server. Each browser session has its own client and token cache. Memory is the default cache. Optional Keychain caching uses Microsoft's KeychainPersistence with a random per-session item and an owner-only temporary marker. The marker contains dummy data. Silent acquisition rechecks account, tenant and scopes. Cache access errors require reauthentication. Sign-out removes local cache material and the server session. The Microsoft browser SSO session has its own lifetime. After an unclean process exit, remove orphaned items named **Blackboard Copilot Observatory** using Keychain Access.

The listener is IPv4 loopback only. It checks Host, exact Origin and session CSRF tokens. An HttpOnly SameSite cookie identifies a thirty-minute idle session. Backend conversation handles resolve exclusively within that session. Each session allows one provider operation at a time, 40 conversations and 100 turns per conversation. Request cancellation stops local waiting. Upstream processing may already have committed a turn. The adapter retries one explicit 429 with a numeric Retry-After of at most five seconds. It avoids replaying ambiguous POST failures.

The browser receives authorised chat text and allowlisted inspector fields. It renders text as text. Card payloads, source links, Graph IDs and tokens are excluded. Session content and measurement history reside in memory. Browser inspection, screenshots and clipboard use can still expose content visible to the signed-in operator. Headless browser evidence uses fixtures exclusively. Stopping Blackboard does not delete a conversation already stored by Microsoft.

Optional private access over an existing authorised Tailscale SSH connection uses a local port forward. From the client run `ssh -N -L 127.0.0.1:4327:127.0.0.1:4327 mac-mini-bruh` and open the same numeric loopback URL. This keeps the browser origin and callback consistent. This option requires a working SSH account and tailnet policy. Remote access was not commissioned. No proxy or Cloudflare deployment is required.

## Provider and Studio boundaries

`provider/` is an independently importable TypeScript package with an Effect peer dependency. Consumers can supply a token function and Fetch transport to `providerLayer`, then access `Copilot` from their Effect environment. `create` and `chat` perform schema validation. The optional snapshot callback selects the documented SSE route. The browser chat profile uses synchronous chat pending live stream acceptance. Streaming evaluations exercise byte boundaries, intermediate snapshots, empty updates and the final snapshot. A stream event measures delivery of a conversation snapshot, which can contain many tokens.

The existing Studio derives panes from declarative specifications and explicit board promotion. Its ProgramProvider proposes board frames. This profile is a separate entry point in the workbench, with its own server-owned conversation state and DOM inspector. It does not send enterprise content into Studio replay, project persistence, model workers or MCP. The session capability projection carries delegated authentication, tasks, grounding, governance, observed latency and synthetic evaluation history. Billing, token counts, production throughput and model identity stay unknown.

## Design authority

The versioned source is Foldkit UI Agent design-system-growth commit `8b5b93941b89d09df0982aa8df86538c96071e1e`. Its six Studio identities are implemented in CSS. Its NASA/Gerstner working plates live separately in the graphics programme. The initial Graphics Manual theme uses the Paper ground and ink from `src/graphics/programme.ts` and the signal in `src/graphics/programme.test.ts`. The six other choices use the original identity stylesheet. The upstream package is an application and exposes no versioned theme package.

The temporary stylesheet snapshot is byte-for-byte upstream (Git blob `704e8b2134bb80e26193c961ae11828b3a6a32ba`). To refresh it, review a new upstream revision, export its `src/themes/identities.css` with `git show`, update both pins, and rerun the browser journey. A versioned stylesheet and keyboard-resizable workspace primitive are the smallest useful upstream exports. The profile-specific inspector and authentication UI belong here.

[Upstream design PR](https://github.com/blackmath88/foldkit-ui-agent/pull/8)

## Verification and rollback

Run `npm run check`, `npm run test:observatory` and `npm run typecheck:observatory`. With the fixture server running on the default port, run `node observatory/boundary-check.mjs` and `node observatory/browser-check.mjs`. Set CHROME_PATH for a different Chrome installation and EVIDENCE_DIR for screenshots. On macOS, `node observatory/cache-check.mjs` exercises a disposable Keychain item with synthetic data. Evaluation results test the adapter and fixture expectations. They provide no measurement of live model quality.

To roll back, end the browser session and stop the observatory process with Ctrl-C or SIGTERM. Start the ordinary Blackboard profile from its documented entry point. There is no migration or shared database. The feature branch can remain under review. If live access was commissioned and should be withdrawn, revoke the application consent in the business directory.

For an independent Node consumer, run `npm pack` inside `observatory/provider`. Install the resulting tarball and Effect 4.1.4 in the consuming application. The package exports compiled ESM and TypeScript declarations, and contains no MSAL, UI or server dependency.

## Review evidence

The fixture profile was exercised on macOS at 1440 × 900 and 390 × 844. The first pass established the transcript and composer hierarchy. The second compared the manual and Aurora identities and added the upstream signal to the selected conversation. The third corrected mobile header overflow and checked keyboard resizing, focus mode, reduced motion, the evaluation journey and an axe scan. Screenshots show synthetic content.

[Conversation](evidence/conversation.png) · [Aurora inspector](evidence/inspector.png) · [Mobile evaluation](evidence/mobile.png) · [Day 3 learning record](day-03.md)


### Foldkit experiment panel

Open Studio → Evaluation and run the fixture suite twice. The table compares each case with the preceding run by name. Previous run and Next run browse the current session's history. A dash marks the first observation. Each displayed change is the difference between two local timings. The experiment controls are disabled in live mode.

The private server owns the existing session, origin checks, CSRF token and evaluation history. Its response includes structured case measurements alongside the existing result strings. The embedded Foldkit runtime receives those measurements and emits a fixture-run intent through schema-checked ports. The host handles the HTTP request. The build step uses the workbench's pinned Rolldown version to produce one same-origin browser module. `npm run observatory` builds the panel before startup. `npm run test:observatory` builds it and exercises the port round trip, history navigation and live-profile controls.

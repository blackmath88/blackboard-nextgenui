# Microsoft 365 Copilot in Pi

## Acceptance on December 13, 2026

| Check | Latest result |
| --- | --- |
| Pi fixture | PASS. 72/72 in 3.92 seconds on Pi 1.8.0, including two turns, reset, concurrent sessions, tool results, denied actions, cancellation, timeout, authentication failure and throttling. A fixed offline behavioral example completed all five actions through Pi. |
| Streaming fixture | PASS. The Graph adapter observed a partial reply in an earlier body read, and Pi received the validated final reply. Snapshots labelled with a future turn, previous-turn snapshots, prompt echoes, and repeated or coalesced final frames did not qualify as incremental delivery. A disengaged intermediate snapshot stopped the stream before tool dispatch, including when a later frame contained an active decision. |
| Workbench | PASS. Locked offline install added 113 packages in 3 seconds. Observatory passed 21/21, standalone coding trial passed 5/5, both typechecks passed, and the workbench passed 147 tests and built successfully. |
| Live chat and streaming | BLOCKED. Both preflights exited 1 before sign-in. Three business app settings were missing or invalid. Zero Graph requests. |
| Live Pi tool loop | Unverified. Zero live protocol or denied-action passes. |
| Coding readiness | Unverified. Zero of three required fresh behavioral passes. General repository access remains disabled. |

npm reported a Vitest engine warning for Node 25. The locked install, tests and build completed. Versions were Node 25.8.2, npm 11.11.1, Pi 1.8.0, MSAL 7.2.4, Effect 4.1.4 and TypeScript 5.9.3.

## Live operator checkpoint — December 13, 2026

Verified local HEAD eec7e76, the single-tenant registration, the sole desktop callback, all seven required delegated permissions plus User.Read already granted, and an active Microsoft 365 Copilot Business add-on for the selected operator. Live runner reached the loopback sign-in listener. Awaiting operator sign-in. Live chat, tools, behavioral passes (0/3) and streaming remain unverified at this checkpoint. Open http://127.0.0.1:4327/login on bruh while the listener is running.

### First authenticated live run

The initial listener expired with login-timeout. A fresh PKCE login verified the licensed business account. Live chat passed all four assertions (acknowledgement, independent session, second-turn recall, and reset). The protocol stage exited 1 with the sanitized error denied. The failing action or reason was not recorded. The independent denied-action probe and three fresh behavioral trials were not reached (0/3). The streaming probe requires a separate sign-in. Resume with the stream command below, then diagnose the protocol stage using sanitized reason codes before a fresh live run.

The first separate streaming attempt exited 1 with login-timeout before the business-account callback. No streaming request was issued.

### Authenticated streaming result

PASS. The separate live probe verified its final response, observed 25 nonempty snapshots, and verified incremental delivery before the complete response. The earlier live protocol denial remains unresolved. The next live run repeats the suite with the action format in the initial task and a sanitized denial diagnostic.

## Resume

For live acceptance, go directly to the business app prompts below. The offline checks passed on this checkout. Both live commands require valid BUSINESS_TENANT_ID, COPILOT_CLIENT_ID and BUSINESS_ACCOUNT_OBJECT_ID values in the invoking shell.

To reproduce the locked installation and offline checks, run these commands from a private local terminal.

```sh
cd /Users/admin/copilot-pi-lab/pilot/foldkit-workbench
npm ci
npm run test:observatory
npm run typecheck:observatory
node --test observatory/pi/coding-trial.test.mjs
node observatory/pi/run.mjs fixture
npm run check
```

On the latest rerun the standalone trial tests took 0.18 seconds and the Observatory tests took 0.81 seconds. The workbench suite took 1.97 seconds and the production build took 0.39 seconds.

The smallest live preflight reproducer is `node observatory/pi/run.mjs live`. It exits before starting Pi if the operator settings are missing. From the workbench directory, set the values from the **existing authorised business app**. These zsh prompts suppress echo and keep the values out of shell history.

```zsh
read -rs 'BUSINESS_TENANT_ID?Business tenant GUID: '; echo
read -rs 'COPILOT_CLIENT_ID?Existing business app client GUID: '; echo
read -rs 'BUSINESS_ACCOUNT_OBJECT_ID?Licensed business account object GUID: '; echo
export BUSINESS_TENANT_ID COPILOT_CLIENT_ID BUSINESS_ACCOUNT_OBJECT_ID
node observatory/pi/run.mjs live
```

When the listener reports ready, open **http://127.0.0.1:4327/login** and sign in locally. The app must already support the registered loopback callback. If Microsoft displays a consent or administrator approval screen, cancel sign-in and stop the trial with Ctrl-C. Each command uses its own in-memory PKCE session. The stream probe can run independently of buffered chat and coding acceptance. Run it separately and sign in again.

```zsh
node observatory/pi/run.mjs stream
unset BUSINESS_TENANT_ID COPILOT_CLIENT_ID BUSINESS_ACCOUNT_OBJECT_ID
```

The live command checks the first turn's acknowledgement and second turn's marker recall, with an independent session queried between the two turns. It also checks a fresh session after reset. It then runs the protocol exercise, a negative action probe and three new behavioral trials with distinct randomly drawn pricing breakpoints. The denial probe stops on the first reply, before Pi can dispatch any tool. It verifies that both the synthetic source and its action history are pristine. An error stops the suite. Only counts, timings and allowlisted status messages reach the terminal. A failed run requires a fresh run from the beginning.

## Scope and limitations

The experimental bridge accepts one JSON action per turn. Only Pi dispatches the three synthetic tools. Each source revision permits one read and one check. A replacement must differ from every previously observed source version, including the original. The protocol trial checks an exact string. The behavioral trial interprets a restricted arithmetic expression and compares its outputs with a separate per-unit fee calculation. Each trial caps the sequence at ten actions including the final report and three minutes. Individual requests time out after 45 seconds. Only one short, explicitly signalled 429 retry is allowed across a live run. A second throttle stops the run. A subsequent session fails before token acquisition or Graph transport. A failed delegated token acquisition or a Graph 401 or 403 stops further acquisitions and requests across sessions sharing that login.

The session factory loads one opt-in inline extension into an empty temporary working directory and uses an in-memory Pi session. Source files exist only as synthetic strings. Reset disposes the entire local session and starts a new Graph conversation. The remote service controls its own retention. Pi's graph-chat identifier routes to the service. Model identity, usage and cost are unknown. Context and output sizes in the adapter are local Pi configuration values. The runner does not print Pi billing summaries.

Graph beta documents messages and context. The experimental bridge validates Graph reply text before emitting Pi tool calls. The separate SSE probe requires a correct final answer for transport acceptance. Incremental acceptance also requires a strict prefix of that answer in an earlier body read. The probe excludes prompt echoes, coalesced frames and stale replies. Pi receives the validated final block after the response completes. [Graph SSE contract](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chatoverstream) · [Graph chat contract](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chat) · [Pi custom providers](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/custom-provider.md)

The provider accepts the documented creation-response `status` and chat-response `state` fields. Two runtime fixtures confirm that an inactive creation status or conflicting fields stop the trial before the first chat request. [Graph creation contract](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotroot-post-conversations)

## Local checkpoint

The verified implementation commit `ed08e52748d248a8425d3768af1312049cf98257` exists locally and in `m365-pi-acceptance.bundle`. All 16 implementation files match its Git blobs. This rerun updated the seventeenth file, this status record. The checkout branch still points to `22ddc2d`. On the latest rerun, automatic approval review again rejected staging the Observatory directory with “approval request failed”. Git metadata is read-only in this session. To commit the working implementation and current run record together from the operator's local shell, run:

```zsh
cd /Users/admin/copilot-pi-lab
(
  set -e
  test "$(git branch --show-current)" = feat/pi-m365-coding
  test "$(git rev-parse HEAD)" = 22ddc2d6108457ddb0e9a3bff403f264c9460bd2
  git diff --cached --quiet
  git add -- pilot/foldkit-workbench/observatory
  git diff --cached --quiet ed08e52748d248a8425d3768af1312049cf98257 -- . ':(exclude)pilot/foldkit-workbench/observatory/pi/STATUS.md'
  git commit -m 'Implement isolated Microsoft 365 Copilot trials in Pi and record acceptance'
)
```

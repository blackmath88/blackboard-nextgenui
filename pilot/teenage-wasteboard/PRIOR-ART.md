# PRIOR-ART · semantics ported into the engine (digest, 2026-12-13)

Paths relative to `pilot/`. Effect 4.1.4, foldkit 0.170.0. Reuse the **semantics**; do not run or copy the old runtimes.

## 1 · View patch, basis, human values, pins, history (`foldkit-workbench/src/studio/`)
- `spec.ts:304` `WorkspacePatch = {upsert: Representation[] ≤4, focus?, basis?: {id, revision}[] ≤4}`; ids `/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`; every list capped.
- `catalogue.ts:63` `parseModelReply`: invalid JSON or decode failure ⇒ refused as a whole; the JSON Schema shown to the model is generated from the same Effect schema.
- `model.ts:62` `HumanValue = {value, at, proposed}`; human edit wins; editing back to `proposed` deletes the edit.
- `update.ts:250` `staleBasis`: missing pane or revision ≠ current ⇒ the whole patch is refused; checked **before** the call (`:217`) **and at commit** (`:307`). Refused entries keep the workspace.
- `update.ts:264` `placePatch`: new id ⇒ revision 1; unpinned ⇒ revision+1, old pushed to history (max 5); pinned ⇒ frozen, update goes to successor `${base}.v${n}` (no nesting).
- `RestoredRevision` sets revision+1 with `turnId: restore:N`, so in-flight replies become stale.
- Tests: `studio.test.ts:30,89,168,177,197,395`; `experience.test.ts:117,149,248,257,296,310,319,329`.

## 2 · Packet (`studio/context.ts:130` `buildPacket`)
- `{request ≤600, interaction, selection (data ≤360), humanEdits{id,label,proposed,value}, values, workspace[{id,title,revision,pinned}], focus, surface, recent (last 6, ≤280)}`.
- Cap **6000 UTF-8 bytes** (use `Buffer.byteLength`/`TextEncoder`); trimming drops `recent` oldest first. Packet stored on the user turn ("what the AI sees"). Selection never starts a turn.

## 3 · Fail-closed fact proposals (`app/project.js:576-675`, `app/schemas/extraction.schema.json`)
- Closed schema, `items` ≤3 of `{kind, text 3..240, quote 3..300}`. Malformed JSON or schema failure ⇒ **nothing written**.
- `norm = t => String(t).replace(/\s+/g,' ').trim().toLowerCase()`; quote must be a substring of `norm(userText)` (checked first) or `norm(replyText)`; `fromMessage` = where it matched. Miss ⇒ drop (here: reject).
- Written: `{status:'proposed', author:'model', quote, fromMessage, createdAt}`. Tests `app/dev/verify-v0.4.sh:57-135`.

## 4 · ID-only proposals (`foldkit-workbench/src/generation/{proposal,validate}.ts`)
- Proposals carry ids and codes, no UI prose; copy comes from host functions. Closed action list.
- `validateProposal` order: project → question → panes → ids (`unknownRecord`, `crossProjectReference`) → actions → `baseRevision`. Every rejection: "Last usable view and accepted records are unchanged."

## 5 · Host-computed why (`app/why.js:533`, `generation/turn.ts:82-131`)
- No model, no writes; every statement cites the recorded fact; an unrecorded fact is said plainly ("not recorded").
- "Not shown" reasons: not listed, pending, removed, proposed-only. Snapshot: ≤8 records per kind, ≤3600 chars, `omitted + records = total`.

## 6 · Sharing (`generation/turn.ts:143-180`, `workbench.test.ts:91,304,326`)
- Sharing off ⇒ the snapshot key is **absent**, not empty; reply has no record ids. Accepted records only (never proposals).

## 7 · Consent classes (`docs/assessment-2026-10.md:243-260`)
- Presentation: automatic, attributed, one-key undo. Draft: automatic as draft, undoable, marked unconfirmed in context. Commitment: explicit consent with preview. Classify by consequence, not by initiator.

## 8 · Eval runner (`studio/eval/runner.ts`)
- Injected `Transport`, budget stop **before** each call, transport error = record, no retry/fallback. (Gap: it never calls `staleBasis`.)

## 9 · Provider service (`generation/provider.ts:15-46`)
```ts
import { Context, Data, Effect, Layer } from 'effect'
export class ProviderError extends Data.TaggedError('ProviderError')<{ message: string }> {}
export interface Provider { readonly reply: (packet: Packet) => Effect.Effect<unknown, ProviderError> }
export const Provider = Context.Service<Provider>('teenage-wasteboard/Provider')
export const mockLayer = Layer.succeed(Provider, MockProvider)
```
The provider never decodes; the host does.

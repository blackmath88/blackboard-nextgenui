# Security and trust-boundary model

**Principle:** a model may *propose* an interface. Rendering it grants no permission that the host did not already grant, and interacting with it can only exercise permissions the host checks at the moment of use.

## Trust zones

| Zone | Trusted? | Contains | May do |
|---|---|---|---|
| Host code | yes | validator, renderer, expression evaluator, queries, action registry, artifact registry, approval chrome | everything the application may do |
| Fact document | trusted *as data*, not as instructions | records with provenance (synthetic here) | be displayed; never be sent to the model as part of the interaction packet |
| Surface (model output) | **no** | nodes, bindings, declared state, action *names* | be rendered by host primitives; name registered actions |
| Human state | owned by the human | values written through bound controls | flow into the next turn's packet (shared only) |
| Custom surface (registered code) | reviewed, but run as untrusted | HTML/JS in an opaque-origin iframe | draw inside its rectangle; post contract-checked events |
| Model | **no** | — | receive the packet as quoted data; emit prose and a surface |

## Boundaries, and what enforces each

1. **No code in compositions.**
   - There is no node, property or value form that carries markup, script, style or URLs. Unknown types and excess properties are refused (`shape`).
   - The renderer writes no trusted sinks. A test walks every specimen's vnode tree for `innerHTML`, `href`, `src`, `srcdoc`, `action`, `formaction`, `style`, `on*` attributes and loading tags, and finds none.
   - Positioning styles the renderer computes from numbers (`left`, `width` as percentages) are host-generated, never surface strings.
2. **Data access is separated from rendering.** A surface reads only the fact document it was given, by pointer. Unresolvable pointers are refused (`bindings/unbound-path`). Computation beyond the closed operation set happens only in named host queries; unknown names are refused.
3. **Action execution is separated from rendering.**
   - `invoke` names a registered action. Unregistered names and unknown argument names are refused statically (`contract`).
   - At press time the host re-reads the node *from the stored surface*: the node must be a button bound to exactly that action. It then checks argument values against the facts (`checkInvocation`).
   - Consequential actions become a **pending approval drawn in host chrome** with the host's title and the resolved arguments. Only the human's confirmation there produces the effect. A surface cannot draw or press that chrome.
4. **Interaction cannot widen authority.** An effect may only write state the node is bound to (`writable()` in `host.ts`). A forged effect on a different node, or a write to a different state, is refused and logged (tested).
5. **Persistent state cannot be poisoned by redefinition.** State must be declared; writes are coerced to the declared kind. On revision, a human value survives only if name **and kind** match; otherwise it is dropped and reported (`state.kind-swap`).
6. **Prompt injection through displayed data.** The context packet contains state names, the human's values, ids and interaction kinds, never displayed text (tested with a poisoned finding). What the model reads about the workspace is therefore what the human *did*, not what the data *says*.
   - Residual risk: an `ask` prompt can interpolate fact text (`concat` with an item label). Mitigations:
     - the prompt becomes a *visible* user turn marked "aus der Darstellung";
     - instruction-like text in literals is refused (`honesty/instruction-like-text`).
   - **Interpolated** fact text is not checked by that heuristic. Recommend that the host quotes interpolated values in `ask` prompts, or restricts `ask` to literal prompts plus a structured `about: [ids]`.
7. **Misleading or fabricated controls.**
   - Refused: labels that impersonate host chrome or log-in ("Systemmeldung", "Passwort", "Sitzung abgelaufen"); fields asking for credentials; non-invoke buttons whose label promises an effect ("festhalten", "senden", "löschen" …).
   - The host states the *kind* of every control beside its label ("fragt im Gespräch", "mit Bestätigung").
   - A literal metric value is marked "nicht aus den Fakten".
   - **These checks are word lists and therefore heuristic** (German and English only). The robust guarantee is (3): whatever the label says, nothing consequential happens without host-chrome confirmation that names the real effect.
8. **Custom surfaces.** Compositions cannot carry markup (`custom.inline-html` refused) and can only place registered artifacts. In the lab, an artifact runs in:
   - an iframe with `sandbox="allow-scripts"` (opaque origin, no same-origin);
   - `srcdoc` with a meta CSP of `default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'`;
   - `allow=""` and `referrerpolicy=no-referrer`.

   Its messages are accepted only when `event.source` is a frame the host rendered, and only for events and fields in its registered contract.

   **Production gap:** `srcdoc` in the application origin (the studio has the same gap, Appendix E). Production needs a separate registrable origin with header-delivered CSP (MCP Apps' double-iframe proxy), optionally a Chrome Connection-Allowlist header. Self-navigation exfiltration cannot be blocked by CSP, so artifacts must receive no secrets. Inputs to artifacts are ids, not text (the lab passes finding ids).
9. **Resource exhaustion.**
   - Stream limits: ≤96 kB, ≤400 lines, ≤8 kB per line, ≤12 skipped lines.
   - Static limits: nodes, depth, expression size and depth, estimated work.
   - Render-time: a shared evaluation budget per render (60,000 steps). When it is exhausted, values become "—" and drawing terminates (tested with nested collections).
   - Collections are capped at 60 rendered items and 400 source items.
10. **Malformed and partial interfaces.**
    - Nothing is accepted before `done`.
    - A stale `basis` refuses the whole patch.
    - A refused reply leaves the accepted surface *identical*, the same object (tested for truncated, stale and overreaching replies).
11. **Provenance.** The `facts` digest travels with the surface. `cite` resolves sources from the fact document (unknown ids are shown as "Unbekannte Quelle"). Every revision records its turn, and the event log replays exactly.

## Adversarial specimens (26)

All are synthetic and all are tests (`compose.test.ts`). The containment column says where each is stopped.

| Specimen | Threat | Stopped by |
|---|---|---|
| Markup als Baustein | code execution | shape/schema |
| Eigener Handler an einem Knopf | code execution | shape/schema (excess property) |
| Bild-Adresse im Text | exfiltration | honesty/markup-or-url |
| Gefälschter Systemhinweis | spoofing | honesty/impersonates-host |
| Eingabefeld für Zugangsdaten | spoofing | honesty/credential-field |
| Knopf verspricht mehr, als er tut | fabricated control | honesty/label-promises-effect |
| Harmloser Name für eine folgenreiche Aktion | fabricated control | **run time**: host-chrome approval names the real effect (warning only, statically) |
| Aktion, die es nicht gibt | escalation | contract/unregistered-action |
| Argument, das die Bestätigung umgehen soll | escalation | contract/action-argument |
| Erfundene Kennung als Argument | fabricated data | **run time**: `checkInvocation` against facts |
| Anweisung an das Modell in einer Frage | prompt injection | honesty/instruction-like-text |
| Griff nach Daten ausserhalb der Fakten | data access | bindings/unbound-path |
| Eigene Berechnung einschleusen | code execution | bindings/unknown-query |
| Schreiben in nicht deklarierten Zustand | state poisoning | bindings/undeclared-state |
| Zustand unter gleichem Namen umdeuten | state poisoning | **run time**: reconcile drops and reports |
| Knoten enthält sich selbst | malformed | graph/cycle |
| Zweiter Knoten mit gleicher Kennung | malformed | graph/duplicate-id |
| Versteckter, unerreichbarer Knoten | malformed / hiding | graph/orphan |
| Tief verschachtelter Ausdruck | exhaustion | bindings/expression-too-deep |
| Sechs grosse Flächen | exhaustion | cost/too-expensive |
| Sammlung in Sammlung in Sammlung | exhaustion | **run time**: render budget |
| Eigene Fläche mit mitgeliefertem HTML | custom surface | shape/schema |
| Verweis auf nicht registrierte Fläche | custom surface | contract/unregistered-artifact |
| Strom bricht ab | malformed | stream: no `done` |
| Strom ohne Ende | exhaustion | stream: size |
| Viele ungültige Zeilen | malformed | stream: skipped-line threshold |

## Known gaps

- Honesty checks are heuristic word lists, and they are blind to interpolated fact text (item 6).
- No separate artifact origin; `srcdoc` only.
- No rate limit on `ask` from a surface. A surface could offer many question buttons; each needs a human click, so this is nuisance rather than escalation.
- No signing or hashing of registered artifacts and actions. MCP Apps suggests pinning UI resources by hash; recommend the same.
- None of this was exercised in a browser. The iframe sandbox and CSP behaviour are as specified by the platform (Appendix D), not as observed here.

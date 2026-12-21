# Instrument Studio → Effect UI

HTML 02 is shaped so phase 06 can port it without a second domain engine. The HTML stays a disposable visual reference.

## Three layers

| Layer | HTML 02 | Effect UI |
| --- | --- | --- |
| Domain record | `initialModel()` in fixture.js: weight, weight history, events, choice, tasks, draft, turns | `Html.component` model schema owned by the host |
| Transitions | `Domain.*` in fixture.js, pure `(model, …) → model` | `update` handlers. Each `M.*` message in studio.js becomes one `UiSchema.TaggedEnum` case |
| Presentation | `ui` in studio.js: route, open sheet, open menu, expanded inline, picked control | Component-local state. Never sent to the next reply |

Messages: `SetWeight`, `UndoWeight`, `Select`, `Save`, `MoveTask`, `CheckTask`, `SetDraft`, `AddTask`, `Ask`. Every committed edit appends an event with `rev` and `origin: 'user-edit'`. `seenRev` marks what the last reply used. The context line by the composer shows events newer than `seenRev`. That is the smallest projection the next turn would receive.

## Controls

| Control | Basic | Teenage | Apple | Emits |
| --- | --- | --- | --- | --- |
| Weight | native range (until a kit Slider) | vertical fader, detents, `role=slider` | glide slider, snaps on release | `SetWeight` once on release or per key |
| Venue choice | radio rows | fixed keys in carriers | checkmark rows | `Select` |
| Task status | native select (until a kit Select) | register keys, `role=radiogroup` | segmented control | `MoveTask` |
| Task done | kit Checkbox | round toggle | round check row | `CheckTask` |
| Kanban move | ← → kit Buttons, drag | ◀ ▶ minis, drag | ••• move menu, drag | `MoveTask` |
| Draft | kit Input + Button | well input + key | inline field + add | `SetDraft`, `AddTask` |
| Instrument tabs | kit Tabs | register | segmented | presentation only |

Gestures stay local. During a drag only the readouts change (`previewWeight`). The host receives one message on release. Focus is restored by control ID after each render. Port Basic Tasks first with `effect/ui/kit` Checkbox, Tabs, Button and Input directly. In the pilot, emit `RequestedMove` and let the host check the mandate and journal the transition. No selection grants permissions.

## Stable IDs

Venues `venue.depot`, `venue.river`, `venue.hall`. Tasks `task.quote`, `task.train`, `task.soundcheck`, `task.pa`, `task.poster`, new tasks `task.new-N`. Turns `t01`… Control IDs (`data-cid`) follow `component.part.id`, for example `tasks.move.task.quote.next` or `comparison.weight`. Review references use the same IDs so a note can point at a native control later.

## Expected transitions to share

- ×1: Depot 69, River 67, Hall 64. ×3: Hall 75, River 66, Depot 56. ×5: Hall 79, River 65, Depot 51.
- Unchecking a task restores the status it had before Done (or To do).
- Save copies the selected venue, its score, the weight and the latest assistant turn. Later edits never rename it.
- “Why” explains the net change since the last reply, then task moves.
- Requests to save, and unrecognised input, add a reply and change nothing else.

## Boundary for HTML phases 03–05

Follow [the concept](CONCEPT.md). Keep shared workspace decisions such as pinning, placement, proposal state, dismissal and layout history in host state. Keep focus, sheet openness, pointer previews and menu state local. Treat language as a presentation preference. Record a committed domain change once, even when three views reflect it. A layout undo must never rewind a later task edit.

For the future native port, map the HTML traces to the active pilot journal and supported operations. Compare stable IDs, calculated values, request intent, source revision and focus outcomes. Mark missing operations explicitly. The research node schema and the native kit have different roles. Keep the HTML catalogue free of executable model output.

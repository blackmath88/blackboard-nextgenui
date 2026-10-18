# Morphing and authority

Written by Claude from the conversation summaries, the explainers and the CLI Pilot plan. Reviewed by Miro: pending review.

## Problem

- A view changes no state, but it decides what a person sees, in which order and with which buttons.
- Whoever sets the frame steers the decision.
- The problem is older than language models: in act 1 of the Morph explainer, an adaptive rule for beginners hid the blocked milestone M5 in the same way.

## Evidence

- Douglas Engelbart's NLS (1968) switched a text into other views by command. The data stayed the same, the person chose the view, and every switch could morph because every element kept its identity.
- Adaptive hypermedia in the 1990s adapted links to a user model, with rules written by developers on the user's behalf.
- Morphic, the interface of Self (1995) and later Squeak, was made of live objects that you grab and reshape directly with handles.
- In hypertext, the author sets the links while writing.
- Gérard Genette called everything that frames a text its paratext: title, preface, notes.
- Genette distinguished authorial paratext, which comes from the author, from allographic paratext, which comes from others such as the publisher, an editor or a translator.
- Observstory names an AI hook it has not built: FrameIntent { focus, foreground[], collapse[], reason }, which a model may only propose.
- View Transitions let a page morph from one scene to the next. — https://view-transitions.chrome.dev/
- In act 3 of the Morph explainer, a simulated proposal tidies the view and the blocked M5 is missing from it: 17 entries in the state, 16 visible, and nothing in the state has changed.
- In the next simulated proposal a button "release M7" appears. The model suggested it, not the state: the state has no release action, and M7 depends on M6, which is still open.

## Decisions

- Signals in the UI, and the model decides what the UI becomes: semantic hyperlinks that morph in real time.
- Morphing needs stable identity, and a compiler provides it.
- Signals from the interface, such as a click, dwelling on an item, a status change or an intent typed without Enter, go to a small deterministic controller that ignores them, notes them or wakes a model.
- The model only proposes a frame, a FrameIntent: what is in focus, what sits next to it, and what recedes.
- A deterministic compiler checks the proposed frame and builds the scene from it, and the View Transitions API morphs the page into it.
- In act 2 of the Morph explainer the model may propose layout, focus and going back. It may not change a status, hide elements or offer buttons.
- A proposal with unknown ids, layouts or fields such as hide or actions is rejected, and nothing is reshaped.
- A frame proposed by a model is allographic: it may help, but it should make itself known as someone else's.
- Model output is always a proposal: a button or an item from a model is not permission (decision D6 of the CLI Pilot).

## Directions

- Candidate: invariants in the compiler, for example "blocked items are never hidden".
- Candidate: make every omission in a view visible.
- Candidate: take actions only from the state, never from the model.
- Show the provenance of frames in the UI, authorial or allographic, beyond the authors of single items, once panes start re-ordering or hiding content.
- Use Observstory's explain_frame as the pattern for answering why the workbench looks the way it does.

## Tensions

- A tidier frame helps, but after the model hid M5, someone who sees only that view may not think of M5 today, although the state has not changed.
- A button in a view claims a permission that the state does not grant: the view was only a view and still asserted an authorisation.
- Invariants in the compiler protect the view, but someone has to write the list of invariants and decide when it is complete.
- Showing every omission keeps a view honest, but it undoes the tidying that the view was for.
- Taking actions only from the state is safe, but then the interface may no longer suggest anything.

## Open questions

- Where does the view end and authority begin?
- When a model proposes the frame, who holds the authority?

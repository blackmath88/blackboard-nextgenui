# The Enter key

Written by Claude from the conversation summaries, the explainers and the CLI Pilot plan. Reviewed by Miro: pending review.

## Problem

- In 1976 the question of when someone had finished speaking was simple: the recording ended.
- In a chat, the Enter key answers the question of when someone is finished.
- An interface that shares state with a model has neither a recording that ends nor an Enter key.
- AI UI has no moment at which entry is done.
- No single signal is enough to tell that a speaker is finished: silence misleads, completeness misleads, and asking is the key itself.

## Evidence

- In act 3 of the blackboard explainer the signal arrives live, syllable by syllable, on the same engine as act 1.
- After "Feigenbaum" the board holds a complete, valid sentence, "Are any by Feigenbaum", and then there is silence.
- In the end the system recognises the whole sentence, but only because the signal stopped. That answer exists only for a recording.
- How each setting marks the end of input: Hearsay-II in 1976, the recording ends; chat, Enter; br-ai-nstorm, the "submit contribution" button; an interface with shared state, still unknown.

## Decisions

- Enter bundles four functions: the turn boundary, authority, the trigger and the addressee.
- Diffused, the Enter key becomes an override instead of a gate.
- The Morph explainer has no Enter key: you type an intent and simply stop typing, and Enter still works as a shortcut.
- The CLI Pilot keeps its Enter key in v1, because diffusing it is a separate experiment and mixing it in would muddy what the dogfood week measures (decision D9).

## Directions

- Leave the Enter key as the open problem at the end of the blackboard explainer, instead of simulating a solution.
- Make diffusing the Enter key the first step of CLI Pilot v2, once the dogfood measures of v1 pass (decision D9).

## Tensions

- Waiting for silence fails because people hesitate: the pause after "Feigenbaum" looks like an end, a longer threshold makes the system sluggish, and a shorter one cuts the speaker off.
- Believing the sentence fails because complete does not mean finished: the board is right that the sentence is valid, but a sentence can go on.
- Asking the speaker always works, but it is exactly the Enter key that the design wants to get rid of.
- Diffusing Enter is what the discussion wants, but the pilot plan postpones it until the plain chat has passed its dogfood week.

## Open questions

- How does the Enter key disappear?
- Who weighs the signals of silence, completeness and asking: perhaps the agenda, the way it decides who may write to the board?
- May the end of a turn be provisional, so that the system acts but stays correctable if the speaker keeps talking?

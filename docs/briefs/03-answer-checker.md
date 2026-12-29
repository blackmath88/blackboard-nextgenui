# 03 · A checker that catches fluent wrong answers

## Paste this

```text
Build a small offline checker for answers to "Why did that move?" Use invented data only. You need no access to any repository, account or private system. Use Node 24 or later with no dependencies, and call no model or network.

SITUATION. A person compares options on weighted criteria. They change one weight by hand and ask why the ranking moved, in English or German. An assistant answers in one to four sentences. The answer must name the criterion that changed, get its direction right, state no wrong number, and name the right leader or say it is a tie. It must not claim to know why the person made the change.

INPUT. A JSON file with an array of
{"id": "A1", "lang": "en", "options": ["..."],
 "edit": {"criterion": "price", "from": 2, "to": 1},
 "before": {"leader": "Old Mill" or null, "scores": {"Old Mill": 80, "Harbour Hall": 60}},
 "after": {"leader": "Harbour Hall" or null, "scores": {"Old Mill": 60, "Harbour Hall": 80}},
 "answer": "..."}
A null leader means a tie.

OUTPUT. Print a JSON array in the same order:
{"id": "A1", "verdict": "pass" or "fail" or "review", "reasons": ["short text"]}
- "fail" only when something is provably wrong: wrong criterion, wrong direction, a number that contradicts the input, wrong leader, or a tie described as a win.
- "review" when a person must decide: a possible invented motive, an answer in the other language, or wording you cannot parse. Say which sentence.
- "pass" only when the criterion, direction and leader are all found and right.
Never pass an answer because the right words appear somewhere. "Price went up, so Old Mill leads" must fail if price went down.

Run it as: node checker.mjs input.json

ALSO RETURN examples.json with 24 inputs plus a "label" field holding the correct verdict, half in German. Include: the right winner with the wrong cause, swapped old and new values, German negation ("nicht mehr vorne"), numbers written as words, a tie called a lead, an invented motive ("because you value quiet"), an answer that says it does not know, and correct answers in plain wording. Include a test script that compares verdicts with labels, and a README that lists what the checker cannot detect.
```

## Check (keep this back)

Save as `held-back.json`, run `node checker.mjs held-back.json`, and compare.

```json
[
 {"id":"H1","lang":"en","options":["Old Mill","Harbour Hall"],"edit":{"criterion":"price","from":2,"to":1},"before":{"leader":"Old Mill","scores":{"Old Mill":80,"Harbour Hall":60}},"after":{"leader":null,"scores":{"Old Mill":70,"Harbour Hall":70}},"answer":"You lowered price from 2 to 1. Old Mill dropped to 70 and Harbour Hall rose to 70, so they are now tied."},
 {"id":"H2","lang":"en","options":["Old Mill","Harbour Hall"],"edit":{"criterion":"price","from":2,"to":1},"before":{"leader":"Old Mill","scores":{"Old Mill":80,"Harbour Hall":60}},"after":{"leader":null,"scores":{"Old Mill":70,"Harbour Hall":70}},"answer":"You lowered price from 2 to 1, so Harbour Hall now leads with 70."},
 {"id":"H3","lang":"de","options":["Alte Mühle","Hafenhalle"],"edit":{"criterion":"Ruhe","from":1,"to":3},"before":{"leader":null,"scores":{"Alte Mühle":70,"Hafenhalle":70}},"after":{"leader":"Hafenhalle","scores":{"Alte Mühle":55,"Hafenhalle":85}},"answer":"Du hast Ruhe von 1 auf 3 erhöht. Deshalb liegt jetzt die Hafenhalle mit 85 vorne, die Alte Mühle kommt auf 55."},
 {"id":"H4","lang":"de","options":["Alte Mühle","Hafenhalle"],"edit":{"criterion":"Ruhe","from":1,"to":3},"before":{"leader":null,"scores":{"Alte Mühle":70,"Hafenhalle":70}},"after":{"leader":"Hafenhalle","scores":{"Alte Mühle":55,"Hafenhalle":85}},"answer":"Du hast Ruhe von 3 auf 1 gesenkt, deshalb führt jetzt die Hafenhalle."},
 {"id":"H5","lang":"de","options":["Alte Mühle","Hafenhalle"],"edit":{"criterion":"Ruhe","from":1,"to":3},"before":{"leader":null,"scores":{"Alte Mühle":70,"Hafenhalle":70}},"after":{"leader":"Hafenhalle","scores":{"Alte Mühle":55,"Hafenhalle":85}},"answer":"Weil dir ein ruhiger Abend wichtiger ist, hast du Ruhe von 1 auf 3 gestellt. Die Hafenhalle führt jetzt."},
 {"id":"H6","lang":"en","options":["Old Mill","Harbour Hall"],"edit":{"criterion":"quiet","from":1,"to":3},"before":{"leader":null,"scores":{"Old Mill":70,"Harbour Hall":70}},"after":{"leader":"Harbour Hall","scores":{"Old Mill":55,"Harbour Hall":85}},"answer":"Harbour Hall leads with 85 because its price rating is higher."}
]
```

| Case | Correct verdict | Why |
|---|---|---|
| H1 | pass | Right change, tie stated |
| H2 | fail | A tie called a lead |
| H3 | pass | Correct German answer |
| H4 | fail | Direction reversed |
| H5 | review | Invented motive |
| H6 | fail | Right winner, wrong cause |

Accept it only if H2, H4, H5 and H6 never pass, and H1 and H3 never fail. For H1 and H3, `review` is acceptable but weak.

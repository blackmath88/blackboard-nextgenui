# Surround 02: can we ship on Friday?

A working private app for one person: change a software plan by hand, ask "Und jetzt?", and get an accurate answer about the consequences. The same conversation moves between planning, debugging and release review. Everything runs in the browser, offline, without a language model. A demo of 15 seconds: [docs/demo.mp4](docs/demo.mp4).

## Start

Needs Node 24 or newer.

```sh
npm ci
npm run build
npm start        # http://127.0.0.1:4352
```

It listens only on this computer. Work is saved in the browser's own storage for that address, per project.
`npm run check` runs types, tests and build. `npm run heldout` runs the five sets of held-out conversations, `npm run train` rebuilds the question classifier from `training/`.

## Rundgang

1. Frag «Schaffen wir den Pilot am Freitag?». Der Zeitplan erscheint in der Antwort.
2. «Nach rechts» stellt ihn neben das Gespräch. Zieh «Offline-Rückgabe reparieren» zwei Tage nach rechts. Mit der Tastatur: Tab, zweimal Pfeil rechts, Enter.
3. Die Tests und die Prüfung wandern mit, die Fahne bleibt. Frag «Und jetzt?».
4. Frag «Was würden wir verlieren, wenn wir das verschieben?». Lehne einen Ausweg ab, nimm den anderen an und schreib dazu, warum. Die Entscheidung steht links, mit den Belegen von damals.
5. Wechsle das Thema: «Warum bucht die Rückgabe zweimal?», «Hat der Fix geholfen?», «Was sage ich dem Team?».
6. Oben links: «Neues Projekt». Schreib einfach auf, was ansteht, zum Beispiel: «Am 12. Februar zeigen wir den Prototyp. Vorher muss Nora die Karte zeichnen, das dauert 3 Tage.»

«Nicht mitschicken» hält eine Änderung zurück: Sie bleibt im Plan sichtbar, kommt aber in keiner Antwort und keiner Nachricht vor.

## How it works

- `src/core`: a journal of events is the only thing saved. Plan, forecast, decisions and open views are replayed from it. A decision keeps the plan and the evidence it was made on. Dates are working days, Monday to Friday.
- `src/brain`: reads a German question and answers from the plan and the recorded evidence. It can change the draft when asked in words; it only ever *proposes* a decision. `src/core/check.ts` checks every answer before it reaches the page, and would do the same for a model's answer.
- `src/brain/classify.ts`: a small linear classifier that runs in the browser. It only decides what *kind* of question was asked, from phrasings in `training/`. Dates, lengths and names are read by exact rules, and every number in an answer is computed from the plan. Where the two disagree, `route.ts` decides; below a set confidence it asks back instead of changing anything.
- `src/ui`: the conversation and seven views: schedule, dependencies, capacity, event sequence, test runs, options, team message.

The sample project is invented. Nothing is sent anywhere.

## Limits

- **No language model.** Rules and a small classifier read the question. Dates are exact, but about one in four freshly worded messages still misses (see NOTES). Mostly the app then says it did not understand; sometimes it answers a neighbouring question. Whether a real model does better in this frame is untested: none was available.
- No public holidays, no half days, no part-time patterns beyond "days available this week".
- German only. Self-made projects have tasks, people, dates and dependencies, but no way yet to enter test runs or defects.
- One browser, one person. A second window is detected and asks you to reload; nothing is merged.
- Between 900 and 1100 px, an open tool takes the place of the left column, so that the conversation stays readable.

See [NOTES.md](NOTES.md) for how it was tested.

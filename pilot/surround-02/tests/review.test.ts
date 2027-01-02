// Defects two independent reviewers reproduced. Each was seen failing before it was repaired.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { respond } from '../src/brain/brain.ts'
import { empty, leihregal } from '../src/core/seed.ts'
import { forecast } from '../src/core/schedule.ts'
import { Store } from '../src/core/store.ts'
import type { Seed } from '../src/core/model.ts'

const open = (seed: Seed = leihregal) => { const m = new Map<string, string>(); return new Store(seed, { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) }, respond) }
const ask = async (s: Store, q: string) => { await s.ask(q); return s.state.turns.at(-1)!.answer!.text.join(' ') }
const has = (s: Store, who: string, week: string) => s.state.draft.availability.find((a) => a.who === who && a.week === week)?.days

test('days away in a later week are entered for that week', async () => {
  const s = open(); await ask(s, 'Ab 18. Januar ist Lea nur 2 Tage da')
  assert.equal(has(s, 'Lea', '2027-01-18'), 2); assert.equal(has(s, 'Lea', '2027-01-11'), undefined)
})
test('"einen neuen Tag" is not nine days', async () => {
  for (const q of ['Schieb den Fix auf einen neuen Tag', 'Hilfetexte brauchen einen neuen Tag']) { const s = open(); await ask(s, q); assert.equal(s.state.edits.length, 0, q) }
})
test('"Neue Aufgabe" and "Zuerst" add work', async () => {
  const s = open(); await ask(s, 'Neue Aufgabe: Daten migrieren, 2 Tage, macht Lea'); assert.ok(s.state.draft.tasks.some((t) => /migrieren/i.test(t.name) && t.days === 2))
  const e = open(empty('2027-02-10')); await ask(e, 'Zuerst Datenformat definieren, macht Aylin.'); assert.ok(e.state.draft.tasks.some((t) => /Datenformat/.test(t.name) && t.who === 'Aylin'))
})
test('a task that waits cannot be said to start earlier', async () => {
  const s = open(), a = await ask(s, 'Zieh die Tests 2 Tage nach vorne')
  assert.equal(forecast(s.state.draft).bars.get('tests')!.start, '2027-01-13'); assert.doesNotMatch(a, /beginnt jetzt am Montag/); assert.match(a, /reparieren/)
})
test('a shift counts from where the task really stands', async () => {
  const s = open(); s.edit({ op: 'start', task: 'fix', start: '2027-01-13' }, 'hand'); const a = await ask(s, 'Verschieb die Tests um 1 Tag')
  assert.equal(forecast(s.state.draft).bars.get('tests')!.start, '2027-01-18'); assert.match(a, /Montag, 18\. Januar statt am Freitag, 15\. Januar/)
})
test('"kippt uns das den Freitag?" gets the right yes or no', async () => {
  const s = open(); assert.match(await ask(s, 'kippt uns das den Freitag?'), /^Nein/)
  const l = open(); l.edit({ op: 'start', task: 'fix', start: '2027-01-13' }, 'hand'); assert.match(await ask(l, 'kippt uns das den Freitag?'), /^Ja/)
})
test('a supposed absence counts as no days', async () => {
  for (const q of ['Was passt in diese Woche, wenn Lea nicht da ist?', 'Was passt diese Woche rein, wenn Lea ausfällt?']) { const s = open(); await ask(s, q); assert.equal(has(s, 'Lea', '2027-01-11'), 0, q) }
})
test('leaving out work that others wait for names the date without the wait, and asks', async () => {
  const s = open(); s.edit({ op: 'days', task: 'help', days: 5 }, 'hand'); const a = await ask(s, 'Schieb die Hilfetexte bitte auf später')
  assert.equal(forecast(s.state.draft).end, null); assert.match(a, /Ohne dieses Warten wären wir am Donnerstag, 14\. Januar fertig/)
  await ask(s, s.state.turns.at(-1)!.answer!.next![0]!); assert.equal(forecast(s.state.draft).end, '2027-01-14')
})
test('the classifier never turns a plain question into a change', async () => {
  for (const q of ['Wann fangen die Tests am Mittwoch an?', 'Wie viele Tage braucht Lea für den Fix?', 'Ist der Fix in zwei Tagen fertig?', 'Macht Jonas die Tests?', 'Kommt die Statistikseite später?', 'Dauert der Fix zwei Tage?', 'Gehört die Statistikseite noch dazu?']) {
    const s = open(); await ask(s, q); assert.equal(s.state.edits.length, 0, q)
  }
})
test('no answer promises an action outside the project', async () => {
  for (const q of ['Kannst du Lea anrufen?', 'Schick Jonas eine E-Mail', 'Kannst du den Raum buchen?']) assert.match(await ask(open(), q), /kann ich nicht/, q)
})

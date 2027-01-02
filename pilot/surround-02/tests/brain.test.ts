import assert from 'node:assert/strict'
import { test } from 'node:test'
import { respond } from '../src/brain/brain.ts'
import { check } from '../src/core/check.ts'
import { applyOp, decisionFor, replay, type Answer, type Body, type Entry, type State } from '../src/core/journal.ts'
import type { Op, Seed, Task } from '../src/core/model.ts'
import { empty, leihregal } from '../src/core/seed.ts'
import { forecast } from '../src/core/schedule.ts'
import { Store } from '../src/core/store.ts'

const source = { name:'Abstimmung zum Fahrplan', date:'2027-02-09' }
const task = (id: string, name: string, who: string, start: string, days: number, after: string[] = []): Task =>
  ({id,name,who,start,days,after,scope:'release',loss:null,source})
const second: Seed = {...empty('2027-02-10'), id:'anzeigen', name:'Haltestellenanzeige', plan:{
  tasks:[
    task('format','Datenformat festlegen','Aylin','2027-02-10',2),
    task('screen','Anzeige bauen','Noé','2027-02-12',4,['format']),
    task('stops','Haltestellen erfassen','Svenja','2027-02-12',1,['format']),
    task('handoff','Abnahme','Aylin','2027-02-18',1,['screen','stops']),
  ],
  milestone:{name:'Probelauf',date:'2027-02-18',needs:['handoff'],source},availability:[],
}}
const fix: Op = {op:'start',task:'fix',start:'2027-01-13'}
const stats: Op = {op:'start',task:'stats',start:'2027-01-21'}
const edit = (op: Op): Body => ({kind:'edit',op,origin:'hand',label:'',before:'',after:''})
const make = (seed: Seed, raw: string, bodies: Body[] = []): State => {
  const items: Body[] = [...bodies,{kind:'asked',request:'q',text:raw}]
  const entries = items.map((b,n): Entry=>({...b,id:`e${n+1}`,at:`${seed.today}T09:00:00Z`}))
  return replay(seed,entries,'assistant')
}
const checked = (s: State): Answer => {
  const a = respond(s), r = check(s,{request:s.pending!,revision:s.revision,answer:a})
  if (!r.ok) assert.fail(r.why)
  return a
}
const privacyNote = ' Eine Änderung wurde zurückgehalten und ist nicht eingerechnet.'
const paired = (seed: Seed, raw: string, bodies: Body[], hidden?: Op) => {
  const plain = checked(make(seed,raw,bodies))
  const t = seed.plan.tasks[0]
  const secret = hidden ?? (t ? {op:'start',task:t.id,start:'2027-03-26'} : {op:'add',task:task('secret','Unbenanntes Geheimfach','Nika','2027-02-11',17)})
  const masked = checked(make(seed,raw,[...bodies,edit(secret),{kind:'withhold',edit:`e${bodies.length+1}`,on:true}]))
  assert.deepEqual({...masked,text:masked.text.map(x=>x.replace(privacyNote,''))},plain,raw)
  assert.doesNotMatch(JSON.stringify(masked),/26\. März|2027-03-26|Geheimfach/)
  return plain
}
const run = (raw: string, seed: Seed = leihregal, ops: Op[] = []) => paired(seed,raw,ops.map(edit))
const say = (a: Answer) => a.text.join(' ')

test('Freigabe schon am Donnerstag drin?', () => {
  const a = run('Freigabe schon am Donnerstag drin?')
  assert.equal(a.figure?.kind,'plan')
  assert.match(say(a),/bis Donnerstag, 14\. Januar reicht es.*kein Puffer/)
  assert.match(say(a),/Freitag, 15\. Januar.*Absprache.*\[\[task:fix/)
})
test('Oha. Und nun?', () => {
  const a = run('Oha. Und nun?',leihregal,[fix])
  assert.deepEqual(a.figure?.focus,{task:'fix'})
  assert.match(say(a),/Montag, 18\. Januar.*1 Arbeitstag zu spät.*task:fix.*2 Arbeitstage später.*task:tests.*Freitag, 15\. Januar/)
})
test('Hat das Folgen?', () => {
  const a = run('Hat das Folgen?',leihregal,[stats])
  assert.match(say(a),/Termin ändert sich nicht.*nicht am zugesagten Termin.*task:stats.*5 Arbeitstage/)
})
test('Die Rueckgabe bitte um zwei Arbeitstage schieben', () => {
  const a = run('Die Rueckgabe bitte um zwei Arbeitstage schieben')
  assert.deepEqual(a.apply,[fix])
  assert.match(say(a),/Montag, 18\. Januar.*2 Arbeitstage später/)
})
test('Geht sich der Probelauf aus?', () => {
  const a = run('Geht sich der Probelauf aus?',second)
  assert.match(say(a),/Donnerstag, 18\. Februar.*kein Puffer.*Abstimmung zum Fahrplan.*task:format.*task:screen/)
})
test('Was bedeutet das jetzt für uns?', () => {
  const a = run('Was bedeutet das jetzt für uns?',second,[{op:'start',task:'format',start:'2027-02-11'}])
  assert.match(say(a),/Freitag, 19\. Februar.*1 Arbeitstag zu spät.*task:format.*task:screen.*Donnerstag, 18\. Februar/)
})
test('Schieb die Anziege um einen Tag', () => {
  const a = run('Schieb die Anziege um einen Tag',second)
  assert.deepEqual(a.apply,[{op:'start',task:'screen',start:'2027-02-15'}])
  assert.match(say(a),/Freitag, 19\. Februar.*1 Arbeitstag später/)
})

// Holdout phrasing batch: written after the first delivery, before the remaining writers.
type Probe = readonly [raw: string, fig: NonNullable<Answer['figure']>['kind'] | null, expected: RegExp, ops?: Op[], seed?: Seed]
const holdout: Probe[] = [
  ['Hält die Frist am Freitag überhaupt noch?', 'plan', /18\. Januar.*1 Arbeitstag zu spät.*15\. Januar/, [fix]],
  ['Mit welchem Tag rechnest du bis Dienstag?', 'plan', /Nein, bis Dienstag, 12\. Januar.*14\. Januar.*2 Arbeitstage zu spät/, []],
  ['Reicht uns der 19. Februar für den Probelauf?', 'plan', /Ja, bis Freitag, 19\. Februar.*18\. Februar.*1 Arbeitstag Puffer/, [], second],
  ['Sind wir rechtzeitig fertig, wenn du den heutigen Stand nimmst?', 'plan', /14\. Januar.*1 Arbeitstag Puffer.*Planungsrunde|14\. Januar.*1 Arbeitstag Puffer.*Absprache/],
  ['Uff, ist das schlimm?', 'plan', /18\. Januar.*task:fix.*2 Arbeitstage.*Vorher 1 Arbeitstag/, [fix]],
  ['Okay, was kommt danach auf uns zu?', 'plan', /Termin ändert sich nicht.*task:stats.*Weiterhin 1 Arbeitstag Puffer/, [stats]],
  ['Welche Folgen hat der neue Stand?', 'plan', /nichts geändert.*14\. Januar/],
  ['Rueckgabe bitte einen Tag nach vorne ziehen', 'plan', /8\. Januar.*1 Arbeitstag früher/],
  ['Statistkseite auf den 22. Januar legen', 'plan', /task:stats.*22\. Januar.*14\. Januar/],
  ['Die Haltestelen bitte um eine Woche nach hinten schieben', 'plan', /22\. Februar.*Woche zählt als 5 Arbeitstage.*task:stops/, [], second],
  ['Hilfetexte brauchen zwei Tage mehr', 'plan', /task:help.*mit 4 Arbeitstag(?:en)? eingeplant statt mit 2 Arbeitstag/],
  ['Sync-Tests bitte auf zwei Arbeitstage ansetzen', 'plan', /task:tests.*mit 2 Arbeitstag(?:en)? eingeplant statt mit 1 Arbeitstag/],
  ['Nach der Anzeige erst die Haltestellen erfassen', 'plan', /Vor .*task:stops.*neu diese Arbeit nötig: .*task:screen/, [], second],
  ['Park die Statistikseite fürs Spätere', 'plan', /Termin ändert sich nicht.*task:stats.*für diese Version.*für später/],
  ['Hilfetexte bitte nicht streichen', null, /ändere nichts/],
  ['Mach die letzte Verschiebung rückgängig', null, /letzte Änderung war/, [fix]],
  ['Bitte rückgängig machen', null, /keine offene Änderung/],
  ['Woran hängt unsere Abnahme?', 'graph', /task:handoff.*task:screen/, [], second],
  ['Zeig mir, was aufeinander wartet', 'graph', /Das Ende hängt an dieser Kette: .*task:fix.*task:tests/],
  ['Und was bremst die Freigabe mit der fehlenden Schätzung?', 'graph', /task:fix.*fehlt eine Schätzung/, [{op:'days',task:'fix',days:null}]],
  ['Wo steckt der Kreis in den Abhängigkeiten?', 'graph', /bilden einen Kreis.*task:fix.*task:check|bilden einen Kreis.*task:check.*task:fix/, [{op:'after',task:'fix',after:['check']}]],
  ['Diese Woche hat Lea nur zwei Tage Zeit, was geht?', 'capacity', /Lea.*5.*2.*3 Arbeitstage zu viel.*task:stats.*2 Arbeitstage frei.*1 Arbeitstag bleibt zu viel/],
  ['Wie sieht die Belegung von Noé für die Woche ab 15. Februar aus?', 'capacity', /Noé.*3.*5.*angenommen/, [], second],
  ['Ist bei Jonas diese Woche noch Platz?', 'capacity', /Jonas.*2.*5.*3 Arbeitstage frei/],
  ['Welche Auswege bleiben mit der Verspätung?', 'options', /18\. Januar.*15\. Januar.*task:fix.*task:tests/, [fix]],
  ['Gibt es überhaupt eine Alternative, die wir wählen müssen?', null, /keine Entscheidung.*Termin|kein Ausweg/],
  ['Wo genau passiert die zweite Buchung am Tablet nach dem Neustart?', 'sequence', /V-118.*Schritt 6.*Vermutung/],
  ['Zeig das Protokoll V-102', 'sequence', /V-102.*Schritt 5/],
  ['Welche Kombinationen wurden nachgetestet und was scheitert noch?', 'tests', /3 bestanden.*3 fehlgeschlagen.*4 bestanden.*1 fehlgeschlagen.*1 nicht ausgeführt.*Tablet.*Abbruch.*Offline/],
  ['Ist der Fehler nach dem Fix noch offen?', null, /F-7.*offen.*task:fix/],
  ['Seit welchem Tag ist die Doppelbuchung belegt?', null, /7\. Januar.*Testlauf 41|Testlauf 41.*7\. Januar/],
  ['Ist das wirklich bewiesen oder bloss vermutet?', null, /Belegt.*V-101.*Vermutung|Belegt.*Testlauf 41.*Vermutung/],
  ['Schreib der Runde bitte einen Zwischenstand', 'update', /nichts verschickt/, [fix]],
  ['Was ist bisher offiziell beschlossen worden?', null, /keine Entscheidung.*15\. Januar/],
  ['Merci dir', null, /^(?:Gern|Gut)\.$/],
  ['Wer kümmert sich um die Hilfettexte?', null, /Jonas.*task:help/],
  ['Probelauf, wann genau ist der angesetzt?', null, /Donnerstag, 18\. Februar/, [], second],
  ['Was verstehst du unter Puffer?', null, /Arbeitstage.*berechneten Ende.*zugesagten Termin/],
  ['Wie viele Tage braucht die Anzeigge?', null, /task:screen.*4 Arbeitstage/, [], second],
  ['Kannst du mir ein Mittagessen bestellen?', null, /nicht verstanden.*Plan/],
]

for (const [raw,kind,expected,ops = [],seed = leihregal] of holdout) {
  test(`Leseprobe: ${raw}`, () => {
    const a=run(raw,seed,ops)
    assert.equal(a.figure?.kind ?? null,kind,say(a))
    assert.match(say(a),expected)
    if (process.env.SURROUND_READBACK==='1') console.log(JSON.stringify({raw,...a}))
  })
}

const extra: Probe[] = [
  ['Bis nächsten Mittwoch fertig?', 'plan', /Ja, bis Mittwoch, 20\. Januar.*4 Arbeitstage Puffer/],
  ['Packen wir den 31. Februar?', null, /gültige[s]? Datum/],
  ['Heute fertig oder erst morgen?', 'plan', /Nein, bis Dienstag, 12\. Januar.*2 Arbeitstage zu spät/],
  ['Offline-Fix um eine Woche verlegen', 'plan', /Woche zählt als 5 Arbeitstage.*task:fix.*18\. Januar.*5 Arbeitstage später/],
  ['Schieb bitte die Statistik', null, /welchen Tag.*task:stats/],
  ['Verschieb den Fix auf Samstag', null, /Beginn muss ein Arbeitstag sein/],
  ['Für die Freigabeprüfung einen Tag zusätzlich einrechnen', 'plan', /task:check.*mit 2 Arbeitstag(?:en)? eingeplant statt mit 1 Arbeitstag/],
  ['Tests einen Arbeitstag länger', 'plan', /task:tests.*mit 2 Arbeitstag(?:en)? eingeplant statt mit 1 Arbeitstag/],
  ['Anzeige um einen Tag kürzer', null, /task:screen.*bisherige Schätzung/, [{op:'days',task:'screen',days:null}], second],
  ['Schieb die Anzeige um drei Kalendertage', null, /ganzer Arbeitstage/, [], second],
  ['Noé hat nächste Woche null Tage Zeit', 'capacity', /Noé.*3 Arbeitstage eingeplant, 0 Arbeitstage verfügbar/, [], second],
  ['Auslastung für Lea mit sechs Tagen verfügbar', null, /0 bis 5 ganze Arbeitstage/],
  ['Welche Abhängigkeit hält die Offline-Reparatur auf?', 'graph', /task:fix.*keine Vorarbeit.*task:tests/],
  ['Schau dir bitte den Ablauf V-118 an', 'sequence', /V-118.*Schritt 6/],
  ['Zeig mir die Testmatrix', 'tests', /3 bestanden.*4 bestanden.*Tablet/],
  ['Belege für den Probelauf?', null, /keinen datierten Beleg/, [], second],
  ['Tipptopp', null, /^(?:Gern|Gut)\.$/],
  ['Terminauskunft: Wann haben wir den Pilot angesetzt?', null, /Freitag, 15\. Januar/],
  ['Was genau ist ein Arbeitstag?', null, /Montag bis Freitag.*Feiertagen/],
  ['Kannst du die Haltestellen live aus dem Internet laden?', null, /nicht verstanden.*Plan/, [], second],
]

for (const [raw,kind,expected,ops=[],seed=leihregal] of extra) {
  test(raw, () => {
    const a=run(raw,seed,ops)
    assert.equal(a.figure?.kind ?? null,kind,say(a)); assert.match(say(a),expected)
  })
}

const exchange = (raw:string, a:Answer): Body[] => [
  {kind:'asked',request:'previous',text:raw},
  {kind:'answered',request:'previous',revision:0,answer:a},
]
test('A pronoun resolves to the previous task, not the first task', () => {
  const first = run('Wer ist für die Statistik zuständig?')
  assert.match(say(first),/Lea.*task:stats/)
  const a = paired(leihregal,'Schieb sie um drei Tage',exchange('Wer ist für die Statistik zuständig?',first))
  assert.deepEqual(a.apply,[{op:'start',task:'stats',start:'2027-01-19'}])
  assert.deepEqual(a.figure?.focus,{task:'stats'})
})
test('An explicit correction replaces context, then wieso uses that context', () => {
  const first = run('Wer schaut zur Rueckgabe?')
  const a = paired(leihregal,'Nei, ich meinte die Sync-Tests',exchange('Wer schaut zur Rueckgabe?',first))
  assert.equal(a.figure,null); assert.match(say(a),/Lea.*task:tests/); assert.doesNotMatch(say(a),/task:fix/)
  const graph = run('Wovon hängt die Abnahme ab?',second)
  const why = paired(second,'Wieso?',exchange('Wovon hängt die Abnahme ab?',graph))
  assert.equal(why.figure?.kind,'graph'); assert.match(say(why),/task:format.*task:screen/)
})
test('Equally good names ask rather than changing the wrong work', () => {
  const a: Seed = {...second,plan:{...second.plan,tasks:[...second.plan.tasks,
    task('bench-one','Browser-Tests','Anouk','2027-02-17',1),
    task('bench-two','Geräte-Tests','Bela','2027-02-17',2)]}}
  const r = run('Tests um einen Tag verlegen',a)
  assert.match(say(r),/Welche Aufgabe.*bench-one.*bench-two/)
  assert.deepEqual(r.apply,[]); assert.equal(r.figure,null)
})
test('Ghost work cannot reach the accepted update, even after an actual decision', () => {
  const before = make(leihregal,'Frage', [edit(fix)])
  const d = decisionFor(before,{kind:'accept-option',option:'move-date'},'Operationsfenster')!
  const bodies: Body[] = [edit(fix),{kind:'decide',decision:d},edit(stats)]
  const s = make(leihregal,'Ein Status fürs Team, bitte',bodies)
  const a=checked(s)
  assert.equal(a.figure?.kind,'update'); assert.match(a.draft!,/18\. Januar.*Zuletzt angenommen.*noch nicht entschieden/)
  assert.doesNotMatch(a.draft!,/Statistik|21\. Januar/)
  assert.ok(a.draft!.split(/\s+/).length<=90)
  const hidden = checked(make(leihregal,'Ein Status fürs Team, bitte',[...bodies,{kind:'withhold',edit:'e1',on:true}]))
  assert.match(hidden.draft!,/15\. Januar.*14\. Januar/)
  assert.doesNotMatch(JSON.stringify(hidden),/18\. Januar|Operationsfenster/)
  const record=checked(make(leihregal,'Was ist abgemacht?',bodies))
  assert.match(say(record),/decision:e2.*Operationsfenster.*18\. Januar/)
})
test('Alternatives can be accepted or rejected without changing the draft', () => {
  const a=run('Zeig beide Varianten, die für den Termin taugen',leihregal,[fix])
  assert.equal(a.figure?.asked,true); assert.deepEqual(a.apply,[])
  assert.deepEqual(a.propose,[{kind:'accept-option',option:'move-date'},{kind:'reject-option',option:'move-date'},{kind:'accept-option',option:'cut-scope'},{kind:'reject-option',option:'cut-scope'}])
  const u=run('Nimm diese Änderung bitte zurück',leihregal,[fix])
  assert.deepEqual(u.propose,[{kind:'undo'}]); assert.deepEqual(u.apply,[])
})
test('A requested view has an exact cell or second-write focus', () => {
  const trace = run('Zeig den Ablauf für V-118')
  assert.deepEqual(trace.figure,{kind:'sequence',focus:{trace:'V-118',step:6},asked:true})
  const a=run('Zeig die Testergebnisse für Tablet, Abbruch beim Senden')
  assert.deepEqual(a.figure,{kind:'tests',focus:{cell:{run:'L-44',device:'Tablet',network:'Abbruch beim Senden'}},asked:true})
  assert.match(say(a),/F-7.*task:fix/)
})
test('An empty plan takes ordered statements, keeps unknowns, and gets the same answer when replayed', () => {
  const seed = empty('2027-02-13')
  const raw='Am Anfang planen wir eine Demo. Zuerst Exportformat definieren, zwei Tage, macht Selin. Anschliessend Anzeigetafel bauen, vier Tage.'
  const a=run(raw,seed)
  assert.match(say(a),/Montag, 15\. Februar.*Für welchen Tag/)
  assert.deepEqual(a.apply.map(x=>x.op),['add','add'])
  const p = a.apply.reduce((p,o)=>applyOp(p,o,source),seed.plan)
  assert.deepEqual(p.tasks.map(t=>[t.id,t.start,t.days,t.who,t.after]),[
    ['exportformat-definieren','2027-02-15',2,'Selin',[]],['anzeigetafel-bauen','2027-02-15',4,null,['exportformat-definieren']],
  ])
})
test('Store records several new tasks and a dated promise in the right order', async () => {
  const seed=empty('2027-02-10')
  const store=new Store(seed,{get:()=>null,set:()=>{}},respond,()=> '2027-02-10T09:00:00Z')
  const q='Wir planen am 18. Februar eine Vorführung. Zuerst Schema skizzieren, 2 Tage, macht Aylin. Danach Ansicht umsetzen, 4 Tage.'
  const a=run(q,seed)
  assert.equal(a.figure?.kind,'plan'); assert.match(say(a),/Vorführung am Donnerstag, 18\. Februar.*17\. Februar.*1 Arbeitstag Puffer.*Wer übernimmt/)
  if (process.env.SURROUND_READBACK==='1') console.log(JSON.stringify({raw:q,...a}))
  await store.ask(q)
  assert.equal(store.state.turns.at(-1)?.failed,null)
  assert.deepEqual(store.state.draft.milestone,{name:'Vorführung',date:'2027-02-18',needs:[],source:{name:'Von dir',date:'2027-02-10'}})
  assert.equal(forecast(store.state.draft).end,'2027-02-17')
  assert.equal(store.state.accepted.tasks.length,0)
})
test('No estimate or person is invented when opening the plan', () => {
  const a = run('Wir wollen am 19. Februar eine Abnahme. Zuerst Abgleich vorbereiten. Danach Geräte prüfen, 2 Tage, macht Kim.',empty('2027-02-10'))
  assert.match(say(a),/ohne diese Schätzung.*Wie viele Arbeitstage braucht .*abgleich-vorbereiten/i)
  assert.deepEqual(a.apply[0],{op:'add',task:{id:'abgleich-vorbereiten',name:'Abgleich vorbereiten',who:null,start:'2027-02-10',days:null,after:[],scope:'release',loss:null,source:{name:'Von dir',date:'2027-02-10'}}})
})
test('The journal flag, when present, selects just the fresh edits', () => {
  const s=make(leihregal,'Wie wirkt sich das aus?',[edit(stats),edit(fix)])
  const a=checked({...s,edits:s.edits.map((e,n)=>({...e,sinceQuestion:n===1}))})
  assert.match(say(a),/task:fix.*18\. Januar|18\. Januar.*task:fix/)
  assert.doesNotMatch(say(a),/task:stats|21\. Januar/)
})

test('Exact acceptance phrases keep the same facts and one-line answers', () => {
  const late = run('Und jetzt?',leihregal,[fix])
  assert.match(say(late),/Montag, 18\. Januar.*1 Arbeitstag zu spät.*task:fix.*2 Arbeitstage später.*Freitag, 15\. Januar/)
  const unaffected = run('Und jetzt?',leihregal,[stats])
  assert.match(say(unaffected),/Termin ändert sich nicht.*task:stats.*5 Arbeitstage später/)
  for (const [q,word] of [['Danke','Gern.'],['ok super','Gut.'],['Wer macht die Hilfetexte?','Jonas']]) {
    const a=run(q!)
    assert.equal(a.figure,null); assert.equal(a.text.length,1); assert.ok(a.text[0]!.includes(word!))
  }
})

test('A speculative availability changes only the draft; the calculated shortfall remains', () => {
  const a=run('Was passt in diese Woche, wenn Lea nur zwei Tage da ist?')
  assert.deepEqual(a.apply,[{op:'available',who:'Lea',week:'2027-01-11',days:2}])
  assert.deepEqual(a.figure,{kind:'capacity',focus:{who:'Lea',week:'2027-01-11'},asked:false})
  assert.match(say(a),/3 Arbeitstage zu viel.*task:stats.*2 Arbeitstage frei.*1 Arbeitstag bleibt zu viel/)
  assert.deepEqual(leihregal.plan.availability,[])
})

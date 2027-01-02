import { long } from '../core/calendar.ts'
import type { Answer, State } from '../core/journal.ts'
import type { Defect, Result, TestCell, TestRun, Trace } from '../core/model.ts'
import { forecast } from '../core/schedule.ts'
import { answer, bare, figure, link, list, safe, source, task } from './planning.ts'
import { fold, hasName, words } from './read.ts'
import type { Intent } from './understand.ts'

const traceLink = (t: Trace) => link('trace',t.id,t.id)
const defectLink = (d: Defect, label = d.title) => link('defect',d.id,label)
const runLink = (r: TestRun) => link('run',r.id,`Lauf ${r.id}`)
const onTopic = (s: State, i: Intent) => {
  const all = s.evidence.defects
  const explicit = all.filter(d=>hasName(i.raw,d.id) || i.tasks.some(t=>t.id===d.task))
  if (explicit.length) return explicit
  const terms = new Set(words(i.raw).filter(w=>w.length>=5))
  const matching = all.filter(d=>words(d.title).some(w=>w.length>=5 && [...terms].some(q=>q.includes(w) || w.includes(q))))
  if (matching.length) return matching
  const prev = s.turns.slice(0,-1).filter(t=>t.answer).at(-1)?.answer?.figure?.focus
  const prior = all.filter(d=>d.task && d.task===prev?.task || prev?.trace && d.findings.some(f=>f.traces.includes(prev.trace!)) || prev?.cell && [d.before,d.after].includes(prev.cell.run))
  return prior.length ? prior : all.length === 1 ? all : []
}
const chooseTrace = (s: State, i: Intent, ds: ReadonlyArray<Defect>) => {
  const all = s.evidence.traces
  const explicit = all.find(t=>hasName(i.raw,t.id))
  if (explicit) return explicit
  const related = new Set(ds.flatMap(d=>d.findings.flatMap(x=>x.traces)))
  const prior = s.turns.slice(0,-1).filter(t=>t.answer).at(-1)?.answer?.figure?.focus
  const priorCell = prior?.cell
  const priorId = prior?.trace ?? (priorCell ? s.evidence.runs.find(r=>r.id===priorCell.run)?.cells.find(c=>c.device===priorCell.device && c.network===priorCell.network)?.trace : undefined)
  const candidates = all.filter(t=>related.has(t.id) || !related.size && (!i.tasks.length && s.evidence.defects.length <= 1))
  const q = words(i.raw)
  const scores = candidates.map((t,idx)=>{
    const title = words(t.title)
    const detail = words(t.steps.map(s=>`${s.what} ${s.detail}`).join(' ')).map(w=>w.replace(/^ge(?=start)/,''))
    const terms = q.filter(w=>w.length>=4 && !['nach','schritt','zeige','protokoll','genau','passiert','zweite','zeigt','buchung','wieso','warum'].includes(w))
    const score = terms.reduce((n,w)=>n+(title.includes(w)?3:detail.includes(w)?2:
      detail.some((x,k)=>`${x}${detail[k+1] ?? ''}`.includes(w) && !x.includes(w)) ? 2 : 0),0)
    return {t,score,idx}
  })
  return scores.sort((a,b)=>b.score-a.score || Number(b.t.id===priorId)-Number(a.t.id===priorId) || a.idx-b.idx)[0]?.t
}
export const debug = (s: State, i: Intent): Answer => {
  const ds = onTopic(s,i)
  const t = chooseTrace(s,i,ds)
  if (!t) return answer('Dazu finde ich kein passendes aufgezeichnetes Protokoll.')
  const writes = t.steps.filter(x=>x.write), first = writes[0], second = writes[1]
  const suspects = s.evidence.defects.flatMap(d=>d.findings.filter(f=>f.kind==='suspected' && f.traces.includes(t.id)))
  const other = ds.flatMap(d=>d.findings.filter(f=>f.kind==='suspected'))
  const suspicion = suspects[0] ?? other[0]
  const observed = second && first
    ? `Im Protokoll ${traceLink(t)} stehen ${safe(t.assertion.actual)} statt ${safe(t.assertion.expected)}. Schritt ${first.n} speichert zum ersten Mal, Schritt ${second.n} zum zweiten Mal.`
    : `Im Protokoll ${traceLink(t)} steht: ${safe(t.assertion.actual)} statt erwartet ${bare(t.assertion.expected)}. Ein zweiter Speicherschritt ist hier nicht aufgezeichnet.`
  const retry = first && second ? t.steps.find(x=>x.n>first.n && x.n<second.n && x.to===second.lane && !x.write) : undefined
  const hypothesis = suspicion ? `Vermutung${suspects.length ? '' : ` aus ${suspicion.traces.length ? `Protokoll ${suspicion.traces.join(', ')}` : 'einem anderen Protokoll'}`}: ${bare(suspicion.text)} (${safe(suspicion.source.name)}).` : 'Eine gesicherte Ursache ist nicht eingetragen.'
  return answer([observed,[retry ? `Dazwischen steht Schritt ${retry.n}: ${bare(retry.what)}.` : '',hypothesis].filter(Boolean).join(' ')],
    figure(i,'sequence',{trace:t.id,...(second ? {step:second.n} : {})}))
}
const statuses: Result[] = ['pass','fail','not-run']
const resultName: Record<Result,string> = {pass:'bestanden',fail:'fehlgeschlagen','not-run':'nicht ausgeführt'}
const count = (cells: ReadonlyArray<TestCell>) => statuses.map(k=>`${cells.filter(c=>c.result===k).length} ${resultName[k]}`).join(', ')
const label = (c: TestCell) => `${safe(c.device)} bei «${safe(c.network)}»`
const cellKey = (c: TestCell) => JSON.stringify([c.device,c.network])
export const testResults = (s: State, i: Intent): Answer => {
  const ds = onTopic(s,i), d = ds[0]
  const runs = s.evidence.runs
  const named = runs.filter(r=>hasName(i.raw,r.id) || hasName(i.raw,r.build))
  const q0 = fold(i.raw), open = s.evidence.defects.filter(x => x.status === 'open')
  if (/\bwie viel\w*\b.*\b(?:fehler\w*|mangel\w*|defekt\w*|bugs?|maengel)\b|\b(?:offene\w*)\b.*\b(?:fehler\w*|mangel\w*|defekt\w*|bugs?)\b/.test(q0) && !named.length)
    return answer(open.length ? `${open.length === 1 ? 'Einen: ' : `${open.length}: `}${list(open.map(x => defectLink(x,x.id)))}, ${list(open.map(x => `«${safe(x.title)}»`))}.` : 'In der Fehlerliste ist nichts offen.')
  if (ds.length > 1 && !named.length) return answer(`Zu welchem Fehler möchtest du die Tests sehen: ${ds.map(d=>defectLink(d)).join(' oder ')}?`)
  const inRelease = (x: Defect) => x.task !== null && forecast(s.draft).scope.has(x.task)
  if (d && !i.view && /^(?:ist|bleibt)\b.*\b(?:fehler|defekt)\b.*\b(?:offen|behoben)\b/.test(fold(i.raw))) {
    const release = d.status==='open' && inRelease(d) ? ` und betrifft über ${task(s.draft,d.task!)} diese Version` : ''
    return answer(`In der Fehlerliste ist ${defectLink(d,d.id)} ${d.status==='open' ? 'noch offen' : 'als behoben eingetragen'}${release}.`)
  }
  const before = d ? runs.find(r=>r.id===d.before) : undefined
  const after = d ? runs.find(r=>r.id===d.after) : undefined
  const b = named[0] && named[0]!==before && named[0]!==after ? undefined : before
  const a = named[0] && named[0]!==before && named[0]!==after ? named[0] : after ?? named[0] ??
    (!d && !i.tasks.length ? [...runs].sort((a,b)=>b.source.date.localeCompare(a.source.date))[0] : undefined)
  if (!b && !a) return answer('Für diese Frage ist kein Testlauf eingetragen.')
  const summaries = [b ? `Vorher (${runLink(b)}): ${count(b.cells)}.` : '',a && a!==b ? `${b ? 'Nachher (' : ''}${runLink(a)}${b ? ')' : ''}: ${count(a.cells)}.` : ''].filter(Boolean)
  const data = a ?? b!
  const previous = new Map((b?.cells ?? []).map(c=>[cellKey(c),c.result]))
  const improved = a && b && a!==b ? a.cells.filter(c=>c.result==='pass' && previous.get(cellKey(c))==='fail') : []
  const failed = data.cells.filter(c=>c.result==='fail')
  const unrun = data.cells.filter(c=>c.result==='not-run')
  const notListed = a && b && a!==b ? b.cells.filter(c=>!a.cells.some(x=>cellKey(x)===cellKey(c))) : []
  const stable = a && b && a!==b ? a.cells.filter(c=>c.result==='pass' && previous.get(cellKey(c))==='pass') : []
  const parts = [
    improved.length ? `Jetzt bestanden: ${list(improved.map(label))}.` : '',
    stable.length && !improved.length ? `In beiden Läufen bestanden: ${list(stable.map(label))}.` : '',
    failed.length ? `${a && b ? 'Scheitert nachher' : 'Fehlgeschlagen'}: ${list(failed.map(label))}.` : '',
    unrun.length ? `Nicht ausgeführt: ${list(unrun.map(label))}.` : '',
    notListed.length ? `Kein Eintrag im neueren Lauf: ${list(notListed.map(label))}.` : '',
  ]
  const linked = s.evidence.defects.find(x=>x.status==='open' && inRelease(x) &&
    (x===d || [x.before,x.after].some(id=>id===data.id)))
  const focus = [...data.cells].filter(c=>hasName(i.raw,c.device) && hasName(i.raw,c.network))[0] ?? failed[0] ?? unrun[0] ?? improved[0] ?? data.cells[0]
  const opening = b && a && b!==a ? improved.length ? failed.length || unrun.length || notListed.length ? /\b(?:weg|behoben|gefixt|erledigt|gelost|los|verschwunden)\b/.test(fold(i.raw)) ? 'Nein, noch nicht überall.' : 'Der Fix hilft, aber nicht überall.' : 'Die vorher fehlgeschlagenen Fälle laufen jetzt besser.' : 'Bei den verglichenen Fällen ist keine Verbesserung belegt.' : ''
  return answer([[opening,...summaries].filter(Boolean).join(' '),parts.filter(Boolean).join(' '),
    linked ? `${defectLink(linked,linked.id)} ist offen und gehört über ${task(s.draft,linked.task!)} zu dieser Version.` : ''].filter(Boolean),
  figure(i,'tests',focus ? {cell:{run:data.id,device:focus.device,network:focus.network}} : {}))
}

export const certainty = (s: State, i: Intent): Answer => {
  const ds = onTopic(s,i)
  if (ds.length > 1) return answer(`Zu welchem Fehler möchtest du den Beleg: ${ds.map(d=>defectLink(d)).join(' oder ')}?`)
  const d = ds[0]
  if (!d) return answer('Dazu finde ich keinen datierten Beleg.')
  const traces = s.evidence.traces
  const earliest = traces.filter(t=>d.findings.some(f=>f.kind==='observed' && f.traces.includes(t.id))).sort((a,b)=>a.source.date.localeCompare(b.source.date))[0]
  const observed = d.findings.filter(f=>f.kind==='observed' && (!earliest || f.traces.includes(earliest.id)))
  const finding = observed[0] ?? d.findings.find(f=>f.kind==='observed')
  const suspect = d.findings.find(f=>f.kind==='suspected')
  const date = earliest?.source.date ?? finding?.source.date
  const cautious = suspect ? `Vermutung, nicht bewiesen: ${bare(suspect.text)} (${source(suspect.source)}).` : ''
  const suffix = earliest ? `, Protokoll ${earliest.id}` : ''
  const label = earliest?.source.name ?? finding?.source.name ?? ''
  const provenance = earliest ? `${safe(label.endsWith(suffix) ? label.slice(0,-suffix.length) : label)}, ${traceLink(earliest)}` : safe(label)
  return answer([date ? `Belegt seit ${long(date)}: ${bare(finding?.text ?? d.title)} (${provenance}).` : 'Für diesen Fehler gibt es noch keinen datierten Beleg.',cautious].filter(Boolean))
}

/**
 * The specimen library. SCRIPTED: every composition here was written by hand
 * for this laboratory. None was produced by a model. They are composed only
 * from catalogue primitives and bind to the one synthetic fact document.
 *
 * Specimens that share a `family` show the same facts in a different
 * information architecture.
 */

import { I, P, S, n, op, q, surface } from './build.js'

export interface Specimen {
  readonly id: string
  readonly family: string
  readonly name: string
  readonly brief: string
  /** The request this composition would answer. */
  readonly request: string
  readonly origin: 'scripted'
  readonly surface: unknown
}

const teamLabel = (of?: string) => op('get', op('find', P('/teams'), I('team', of)), 'label')
const optionLabel = (id: unknown) => op('get', op('find', P('/options'), id), 'label')
const weights = S('weights')
const sched = q('schedule', { extra: S('extra') })
const planNumbers = { users: S('users'), years: S('years'), rate: S('rate'), opsHours: S('opsHours') }
const anyOr = (state: string, test: unknown) => op('or', op('empty', S(state)), test)

const weightState = { name: 'weights', kind: 'numbers', initial: {}, label: 'Gewichte der Kriterien' }
const extraState = { name: 'extra', kind: 'numbers', initial: {}, label: 'Zusätzliche Wochen je Arbeitspaket' }
const planState = [
  { name: 'users', kind: 'number', initial: 3200, label: 'Aktive Personen' },
  { name: 'years', kind: 'number', initial: 5, label: 'Betrachtungszeitraum' },
  { name: 'rate', kind: 'number', initial: 110, label: 'Interner Stundensatz' },
  { name: 'opsHours', kind: 'number', initial: 12, label: 'Eigene Betriebsstunden pro Woche' },
]

// ------------------------------------------------------------ 1 executive summary

const summarySignals = surface({
  id: 'summary',
  title: 'Lage in einer Minute',
  purpose: 'Was feststeht, was offen ist und was als Nächstes entschieden werden muss.',
  state: [weightState, extraState, { name: 'basis', kind: 'flag', initial: false, share: false }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('prose', 'lead', { size: 'lead', text: op('concat', P('/project/goal'), ' Nach heutigem Plan endet das Vorhaben in Woche ', q('projectEnd', { extra: S('extra') }), '; die Frist liegt in Woche ', P('/project/deadlineWeek'), '.') }),
    n('grid', 'signals', { columns: 3, gap: 'loose' }, [
      n('metric', 'm.end', { size: 'large', label: 'Geplantes Ende', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche', note: op('concat', 'Frist Woche ', P('/project/deadlineWeek')), tone: op('if', op('gt', q('projectEnd', { extra: S('extra') }), P('/project/deadlineWeek')), 'critical', 'positive') }),
      n('metric', 'm.lead', { size: 'large', label: 'Führende Variante', value: optionLabel(q('leader', { weights })), note: op('concat', op('fmt', q('weightedTotal', { option: q('leader', { weights }), weights })), ' von ', op('fmt', q('maxTotal', { weights })), ' Punkten') }),
      n('metric', 'm.budget', { size: 'large', label: 'Rahmen', value: P('/project/budget'), unit: 'CHF', note: 'für Aufbau und erstes Betriebsjahr' }),
    ]),
    n('split', 'body', { ratio: '1:1' }, [
      n('region', 'open', { title: 'Offene Entscheide', rule: true }, [
        n('each', 'open.each', { from: P('/decisions'), where: op('eq', I('status'), 'offen'), sortBy: I('due') }, [
          n('row', 'open.row', { justify: 'between', align: 'baseline' }, [
            n('prose', 'open.q', { text: I('question') }),
            n('label', 'open.due', { text: op('concat', 'bis Woche ', I('due')) }),
          ]),
        ]),
      ]),
      n('region', 'risk', { title: 'Grösste Risiken', rule: true }, [
        n('each', 'risk.each', { from: P('/risks'), sortBy: op('mul', I('likelihood'), I('impact')), desc: true, limit: 3 }, [
          n('stack', 'risk.item', { gap: 'tight' }, [
            n('row', 'risk.head', { justify: 'between', align: 'baseline' }, [
              n('prose', 'risk.label', { text: I('label') }),
              n('badge', 'risk.score', { text: op('concat', I('likelihood'), ' × ', I('impact')), tone: op('if', op('gte', op('mul', I('likelihood'), I('impact')), 12), 'critical', 'caution') }),
            ]),
            n('prose', 'risk.mit', { size: 'small', tone: 'muted', text: I('mitigation') }),
          ]),
        ]),
      ]),
    ]),
    n('disclosure', 'basis', { summary: 'Worauf sich diese Zusammenfassung stützt', bind: 'basis' }, [
      n('each', 'basis.each', { from: P('/findings'), where: op('gte', I('strength'), 4), layout: 'stack' }, [
        n('stack', 'basis.item', { gap: 'tight' }, [n('prose', 'basis.claim', { text: I('claim') }), n('cite', 'basis.cite', { sources: I('sources') })]),
      ]),
    ]),
    n('row', 'acts', { gap: 'normal' }, [
      n('button', 'ask.why', { label: 'Warum führt diese Variante?', action: { do: 'ask', prompt: op('concat', 'Warum führt die Variante «', optionLabel(q('leader', { weights })), '»? Zeig mir, woran es hängt.') } }),
      n('button', 'ask.risk', { label: 'Was gefährdet die Frist?', emphasis: 'quiet', action: { do: 'ask', prompt: 'Was gefährdet die Frist am stärksten?' } }),
    ]),
  ]),
})

const summaryBrief = surface({
  id: 'summary',
  title: 'Kurzbericht',
  purpose: 'Dieselbe Lage als fortlaufender Text für die Departementsleitung.',
  state: [weightState, extraState],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('label', 'kicker', { text: op('concat', P('/project/name'), ' · an: ', P('/project/sponsor')) }),
    n('prose', 'p1', { size: 'lead', text: op('concat', 'Empfohlen wird die Variante **', optionLabel(q('leader', { weights })), '**. Sie erreicht ', op('fmt', q('weightedTotal', { option: q('leader', { weights }), weights })), ' von ', op('fmt', q('maxTotal', { weights })), ' gewichteten Punkten.') }),
    n('prose', 'p2', { text: op('concat', 'Der Plan endet in Woche ', q('projectEnd', { extra: S('extra') }), ' bei einer Frist in Woche ', P('/project/deadlineWeek'), '. ', q('criticalCount', { extra: S('extra') }), ' Arbeitspakete liegen auf dem kritischen Pfad; jede Verzögerung dort verschiebt das Ende.') }),
    n('region', 'decide', { title: 'Zu entscheiden', rule: true }, [
      n('each', 'd.each', { from: P('/decisions'), where: op('eq', I('status'), 'offen'), sortBy: I('due') }, [
        n('prose', 'd.item', { text: op('concat', '**Bis Woche ', I('due'), ':** ', I('question'), ' (', I('owner'), ')') }),
      ]),
    ]),
    n('region', 'watch', { title: 'Im Auge zu behalten', rule: true }, [
      n('each', 'r.each', { from: P('/risks'), sortBy: op('mul', I('likelihood'), I('impact')), desc: true, limit: 3 }, [
        n('prose', 'r.item', { text: op('concat', '**', I('label'), '.** ', I('mitigation')) }),
      ]),
    ]),
    n('region', 'known', { title: 'Belastbar belegt', rule: true }, [
      n('each', 'k.each', { from: P('/findings'), where: op('gte', I('strength'), 4) }, [
        n('stack', 'k.item', { gap: 'tight' }, [n('prose', 'k.claim', { text: I('claim') }), n('cite', 'k.cite', { sources: I('sources') })]),
      ]),
    ]),
  ]),
})

// ------------------------------------------------------- 2 comparison matrix

const weightSliders = (idPrefix: string) => n('each', `${idPrefix}.each`, { from: P('/criteria'), gap: 'normal' }, [
  n('slider', `${idPrefix}.slider`, { bind: 'weights', key: I('id'), label: I('label'), min: 0, max: 5, step: 1, base: I('weight') }),
])

const compareMatrix = surface({
  id: 'compare',
  title: 'Varianten im Vergleich',
  purpose: 'Drei Varianten gegen sechs Kriterien; die Gewichte gehören Ihnen.',
  state: [weightState, { name: 'option', kind: 'id', initial: null, label: 'Gewählte Variante' }, { name: 'criterion', kind: 'id', initial: null, label: 'Gewähltes Kriterium' }],
  root: n('split', 'root', { ratio: '2:1' }, [
    n('stack', 'main', { gap: 'loose' }, [
      n('matrix', 'matrix', {
        rows: P('/options'), rowAs: 'o', rowLabel: I('label', 'o'),
        cols: P('/criteria'), colAs: 'k', colLabel: I('label', 'k'),
        cell: op('get', op('get', P('/scores'), I('id', 'o')), I('id', 'k')),
        display: 'dots', max: 5,
        rowTotal: op('fmt', q('weightedTotal', { option: I('id', 'o'), weights })), totalLabel: 'Gewichtet',
        selectRow: 'option', selectCol: 'criterion',
      }),
      n('bars', 'ranking', { from: q('ranking', { weights }), label: I('label'), value: I('total'), max: q('maxTotal', { weights }), unit: 'Pkt.', tone: op('if', op('eq', I('id'), q('leader', { weights })), 'accent', 'neutral'), select: 'option' }),
      n('when', 'detail', { test: op('not', op('empty', S('option'))) }, [
        n('region', 'detail.region', { title: optionLabel(S('option')), note: op('get', op('find', P('/options'), S('option')), 'summary'), rule: true }, [
          n('keyvalue', 'detail.kv', { items: [
            { label: 'Aufbau', value: op('get', op('find', P('/options'), S('option')), 'setup'), unit: 'CHF' },
            { label: 'Pro Jahr', value: op('get', op('find', P('/options'), S('option')), 'perYear'), unit: 'CHF' },
            { label: 'Migration', value: op('get', op('find', P('/options'), S('option')), 'migrationWeeks'), unit: 'Wochen' },
            { label: 'Bindung an den Anbieter', value: op('get', op('find', P('/options'), S('option')), 'lockIn') },
          ] }),
          n('row', 'detail.acts', {}, [
            n('button', 'detail.ask', { label: 'Was spricht dagegen?', action: { do: 'ask', prompt: op('concat', 'Was spricht gegen die Variante «', optionLabel(S('option')), '»?') } }),
          ]),
        ]),
      ]),
    ]),
    n('region', 'side', { title: 'Gewichte', note: 'Verschieben Sie, was Ihnen wichtiger ist. Die Rangfolge folgt sofort.' }, [
      weightSliders('w'),
      n('callout', 'lead', { tone: 'accent', title: 'Es führt', text: op('concat', '**', optionLabel(q('leader', { weights })), '** mit ', op('fmt', q('weightedTotal', { option: q('leader', { weights }), weights })), ' Punkten.') }),
    ]),
  ]),
})

const compareColumns = surface({
  id: 'compare',
  title: 'Drei Varianten nebeneinander',
  purpose: 'Jede Variante als eigene Spalte: erst lesen, dann gewichten.',
  state: [weightState, { name: 'option', kind: 'id', initial: null, label: 'Gewählte Variante' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('each', 'cols', { from: P('/options'), as: 'o', layout: 'grid', columns: 3, gap: 'loose' }, [
      n('stack', 'col', { gap: 'normal' }, [
        n('row', 'col.head', { justify: 'between', align: 'baseline' }, [
          n('heading', 'col.title', { level: 2, text: I('label', 'o') }),
          n('badge', 'col.lead', { text: op('if', op('eq', I('id', 'o'), q('leader', { weights })), 'führt', op('concat', op('fmt', q('weightedTotal', { option: I('id', 'o'), weights })), ' Pkt.')), tone: op('if', op('eq', I('id', 'o'), q('leader', { weights })), 'accent', 'neutral') }),
        ]),
        n('prose', 'col.summary', { tone: 'muted', text: I('summary', 'o') }),
        n('table', 'col.scores', { from: P('/criteria'), as: 'k', density: 'compact', columns: [
          { label: 'Kriterium', value: I('label', 'k') },
          { label: 'Wertung', value: op('get', op('get', P('/scores'), I('id', 'o')), I('id', 'k')), as: 'meter', max: 5 },
        ] }),
        n('keyvalue', 'col.kv', { items: [
          { label: 'Aufbau', value: I('setup', 'o'), unit: 'CHF' },
          { label: 'Pro Jahr', value: I('perYear', 'o'), unit: 'CHF' },
          { label: 'Migration', value: I('migrationWeeks', 'o'), unit: 'Wochen' },
        ] }),
        n('button', 'col.pick', { label: op('if', op('eq', S('option'), I('id', 'o')), 'Ausgewählt', 'Auswählen'), emphasis: 'quiet', action: { do: 'toggle', state: 'option', value: I('id', 'o') } }),
      ]),
    ]),
    n('disclosure', 'weights', { summary: 'Gewichte anpassen' }, [n('grid', 'weights.grid', { columns: 3, gap: 'loose' }, [weightSliders('w')])]),
  ]),
})

const compareVerdict = surface({
  id: 'compare',
  title: 'Was den Ausschlag gibt',
  purpose: 'Die Rangfolge zuerst, die Tabelle nur auf Wunsch.',
  state: [weightState, { name: 'option', kind: 'id', initial: null, label: 'Gewählte Variante' }, { name: 'showTable', kind: 'flag', initial: false, share: false }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('prose', 'verdict', { size: 'lead', text: op('concat', 'Mit Ihren Gewichten liegt **', optionLabel(q('leader', { weights })), '** vorn.') }),
    n('bars', 'ranking', { from: q('ranking', { weights }), label: I('label'), value: I('total'), max: q('maxTotal', { weights }), unit: 'Pkt.', tone: op('if', op('eq', I('id'), q('leader', { weights })), 'accent', 'neutral'), select: 'option' }),
    n('region', 'levers', { title: 'Die zwei stärksten Hebel', note: 'Didaktische Passung und Betriebslast trennen die Varianten am deutlichsten.', rule: true }, [
      n('grid', 'levers.grid', { columns: 2, gap: 'loose' }, [
        n('slider', 'lever.a', { bind: 'weights', key: 'crit.didactics', label: 'Didaktische Passung', min: 0, max: 5, step: 1, base: P('/criteria/0/weight') }),
        n('slider', 'lever.b', { bind: 'weights', key: 'crit.ops', label: 'Betriebslast für das Team', min: 0, max: 5, step: 1, base: P('/criteria/5/weight') }),
      ]),
    ]),
    n('disclosure', 'table', { summary: 'Alle Wertungen zeigen', bind: 'showTable' }, [
      n('matrix', 'matrix', { rows: P('/options'), rowAs: 'o', rowLabel: I('short', 'o'), cols: P('/criteria'), colAs: 'k', colLabel: I('label', 'k'), cell: op('get', op('get', P('/scores'), I('id', 'o')), I('id', 'k')), display: 'heat', max: 5 }),
    ]),
  ]),
})

// ------------------------------------------- 3 dependency graph · 4 timeline

const taskDetail = (prefix: string) => n('when', `${prefix}.when`, { test: op('not', op('empty', S('task'))) }, [
  n('region', `${prefix}.region`, { title: op('get', op('find', sched, S('task')), 'label'), rule: true }, [
    n('keyvalue', `${prefix}.kv`, { items: [
      { label: 'Team', value: op('get', op('find', P('/teams'), op('get', op('find', sched, S('task')), 'team')), 'label') },
      { label: 'Beginn', value: op('get', op('find', sched, S('task')), 'start'), unit: 'Woche' },
      { label: 'Dauer', value: op('get', op('find', sched, S('task')), 'duration'), unit: 'Wochen' },
      { label: 'Puffer', value: op('get', op('find', sched, S('task')), 'slack'), unit: 'Wochen' },
    ] }),
    n('each', `${prefix}.risks`, { from: P('/risks'), where: op('has', I('tasks'), S('task')), empty: 'Kein erfasstes Risiko berührt dieses Paket.' }, [
      n('callout', `${prefix}.risk`, { tone: 'caution', title: I('label'), text: I('mitigation') }),
    ]),
    n('button', `${prefix}.ask`, { label: 'Was passiert, wenn das länger dauert?', action: { do: 'ask', prompt: op('concat', 'Was passiert, wenn «', op('get', op('find', sched, S('task')), 'label'), '» länger dauert?') } }),
  ]),
])

const dependencyGraph = surface({
  id: 'plan',
  title: 'Was wovon abhängt',
  purpose: 'Arbeitspakete als Abhängigkeitsnetz; der kritische Pfad ist hervorgehoben.',
  state: [extraState, { name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('row', 'head', { gap: 'loose', align: 'baseline' }, [
      n('metric', 'm.end', { label: 'Ende', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche' }),
      n('metric', 'm.crit', { label: 'Auf dem kritischen Pfad', value: q('criticalCount', { extra: S('extra') }), unit: 'Pakete', tone: 'critical' }),
      n('prose', 'hint', { tone: 'muted', size: 'small', text: 'Wählen Sie ein Paket, um Vorgänger und Nachfolger zu sehen.' }),
    ]),
    n('graph', 'graph', { from: sched, label: I('label'), layer: I('depth'), links: I('deps'), tone: op('if', I('critical'), 'critical', 'neutral'), detail: op('concat', I('duration'), ' Wo. · ', op('if', I('critical'), 'kritisch', op('concat', I('slack'), ' Wo. Puffer'))), select: 'task' }),
    taskDetail('detail'),
  ]),
})

const delaySliders = n('each', 'delay.each', { from: P('/tasks'), where: op('has', 't.dpia t.contract t.content t.pilot', I('id')), layout: 'grid', columns: 2, gap: 'loose' }, [
  n('slider', 'delay.slider', { bind: 'extra', key: I('id'), label: I('label'), min: 0, max: 8, step: 1, unit: 'Wochen später', base: 0 }),
])

const timeline = surface({
  id: 'plan',
  title: 'Zeitplan und kritischer Pfad',
  purpose: 'Dieselben Arbeitspakete auf der Zeitachse; Verzögerungen lassen sich durchspielen.',
  state: [extraState, { name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('row', 'head', { gap: 'loose', align: 'baseline' }, [
      n('metric', 'm.end', { size: 'large', label: 'Ende', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche', tone: op('if', op('gt', q('projectEnd', { extra: S('extra') }), P('/project/deadlineWeek')), 'critical', 'positive'), note: op('concat', 'Frist Woche ', P('/project/deadlineWeek')) }),
      n('metric', 'm.buffer', { size: 'large', label: 'Reserve bis zur Frist', value: op('sub', P('/project/deadlineWeek'), q('projectEnd', { extra: S('extra') })), unit: 'Wochen' }),
    ]),
    n('when', 'late', { test: op('gt', q('projectEnd', { extra: S('extra') }), P('/project/deadlineWeek')) }, [
      n('callout', 'late.note', { tone: 'critical', title: 'Die Frist wird überschritten', text: op('concat', 'Mit diesen Annahmen endet das Vorhaben ', op('sub', q('projectEnd', { extra: S('extra') }), P('/project/deadlineWeek')), ' Wochen nach dem Semesterstart.') }),
    ]),
    n('gantt', 'gantt', { from: sched, label: I('label'), start: I('start'), length: I('duration'), lane: I('phase'), tone: op('if', I('critical'), 'critical', 'neutral'), mark: op('if', op('gt', I('slack'), 0), op('concat', '+', I('slack')), ''), deadline: P('/project/deadlineWeek'), unit: 'Woche', select: 'task' }),
    n('region', 'whatif', { title: 'Was wäre, wenn …', note: 'Vier Pakete, bei denen die Belege eine Verzögerung nahelegen.', rule: true }, [delaySliders]),
    taskDetail('detail'),
  ]),
})

const planLedger = surface({
  id: 'plan',
  title: 'Arbeitspakete nach Puffer',
  purpose: 'Dieselben Pakete als Liste, die knappsten zuerst.',
  state: [extraState, { name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' }],
  root: n('split', 'root', { ratio: '2:1' }, [
    n('table', 'table', { from: sched, sortBy: I('slack'), select: 'task', columns: [
      { label: 'Arbeitspaket', value: I('label') },
      { label: 'Team', value: teamLabel() },
      { label: 'Beginn', value: I('start'), as: 'number' },
      { label: 'Dauer', value: I('duration'), as: 'number', unit: 'Wo.' },
      { label: 'Puffer', value: I('slack'), as: 'number', unit: 'Wo.', tone: op('if', I('critical'), 'critical', 'neutral') },
    ] }),
    n('stack', 'side', { gap: 'loose' }, [
      n('metric', 'm.end', { size: 'large', label: 'Ende', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche' }),
      taskDetail('detail'),
    ]),
  ]),
})

// ---------------------------------------------------- 5 decision workspace

const decision = surface({
  id: 'decision',
  title: 'Variantenentscheid vorbereiten',
  purpose: 'Eine Variante wählen, die Belege dafür und dagegen sehen, den Entscheid festhalten.',
  state: [weightState, { name: 'pick', kind: 'id', initial: null, label: 'Bevorzugte Variante' }, { name: 'side', kind: 'number', initial: 0, share: false }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('prose', 'question', { size: 'lead', text: P('/decisions/0/question') }),
    n('row', 'meta', { gap: 'loose', align: 'baseline' }, [
      n('label', 'meta.owner', { text: op('concat', 'Entscheidet: ', P('/decisions/0/owner')) }),
      n('label', 'meta.due', { text: op('concat', 'bis Woche ', P('/decisions/0/due')) }),
      n('badge', 'meta.lead', { text: op('concat', 'Nach Gewichtung führt: ', optionLabel(q('leader', { weights }))), tone: 'accent' }),
    ]),
    n('choice', 'pick', { from: P('/options'), bind: 'pick', label: 'Ihre Wahl', optionLabel: I('label') }),
    n('when', 'chosen', { test: op('not', op('empty', S('pick'))) }, [
      n('tabs', 'sides', { bind: 'side', labels: ['Was dafür spricht', 'Was dagegen spricht', 'Was offen ist'] }, [
        n('each', 'pro', { from: P('/findings'), where: op('has', I('favours'), S('pick')), sortBy: I('strength'), desc: true, empty: 'Kein Beleg spricht ausdrücklich für diese Variante.' }, [
          n('stack', 'pro.item', { gap: 'tight' }, [
            n('row', 'pro.head', { justify: 'between', align: 'baseline' }, [n('prose', 'pro.claim', { text: I('claim') }), n('badge', 'pro.s', { text: op('concat', 'Stärke ', I('strength')), tone: 'positive' })]),
            n('cite', 'pro.cite', { sources: I('sources') }),
          ]),
        ]),
        n('each', 'con', { from: P('/findings'), where: op('has', I('against'), S('pick')), sortBy: I('strength'), desc: true, empty: 'Kein Beleg spricht ausdrücklich gegen diese Variante.' }, [
          n('stack', 'con.item', { gap: 'tight' }, [
            n('row', 'con.head', { justify: 'between', align: 'baseline' }, [n('prose', 'con.claim', { text: I('claim') }), n('badge', 'con.s', { text: op('concat', 'Stärke ', I('strength')), tone: 'caution' })]),
            n('cite', 'con.cite', { sources: I('sources') }),
          ]),
        ]),
        n('each', 'gap', { from: P('/findings'), where: op('lte', I('strength'), 2) }, [
          n('callout', 'gap.item', { tone: 'neutral', title: I('status'), text: I('claim') }),
        ]),
      ]),
      n('row', 'acts', { gap: 'normal', align: 'center' }, [
        n('button', 'record', { label: 'Entscheid festhalten', emphasis: 'primary', action: { do: 'invoke', name: 'decision.record', args: { decision: P('/decisions/0/id'), option: S('pick') } } }),
        n('button', 'challenge', { label: 'Stärkstes Gegenargument zeigen', action: { do: 'ask', prompt: op('concat', 'Was ist das stärkste Argument gegen «', optionLabel(S('pick')), '»?') } }),
      ]),
    ]),
  ]),
})

// --------------------------------------------------- 6 scenario calculator

const assumptionSlider = (id: string, state: string, index: number) =>
  n('slider', id, { bind: state, label: P(`/assumptions/${index}/label`), min: P(`/assumptions/${index}/min`), max: P(`/assumptions/${index}/max`), step: P(`/assumptions/${index}/step`), unit: P(`/assumptions/${index}/unit`), base: P(`/assumptions/${index}/value`) })

const calculator = surface({
  id: 'cost',
  title: 'Kosten durchrechnen',
  purpose: 'Vier Annahmen, drei Varianten, eine Summe je Variante.',
  state: planState,
  root: n('split', 'root', { ratio: '1:2' }, [
    n('region', 'inputs', { title: 'Ihre Annahmen' }, [
      assumptionSlider('a.users', 'users', 0), assumptionSlider('a.years', 'years', 1), assumptionSlider('a.rate', 'rate', 2), assumptionSlider('a.ops', 'opsHours', 3),
    ]),
    n('stack', 'out', { gap: 'loose' }, [
      n('prose', 'verdict', { size: 'lead', text: op('concat', 'Über ', S('years'), ' Jahre und ', op('fmt', S('users')), ' Personen ist **', optionLabel(q('cheapest', planNumbers)), '** am günstigsten.') }),
      n('bars', 'bars', { from: P('/options'), label: I('label'), value: q('cost', { option: I('id'), ...planNumbers }), unit: 'CHF', tone: op('if', op('eq', I('id'), q('cheapest', planNumbers)), 'accent', 'neutral') }),
      n('table', 'per', { from: P('/options'), density: 'compact', columns: [
        { label: 'Variante', value: I('short') },
        { label: 'Aufbau', value: I('setup'), unit: 'CHF', as: 'number' },
        { label: 'Pro Person und Jahr', value: op('round', op('div', op('sub', q('cost', { option: I('id'), ...planNumbers }), I('setup')), op('mul', S('years'), S('users'))), 0), unit: 'CHF', as: 'number' },
        { label: 'Über dem Rahmen', value: op('max', 0, op('sub', q('cost', { option: I('id'), ...planNumbers }), P('/project/budget'))), unit: 'CHF', as: 'number', tone: op('if', op('gt', q('cost', { option: I('id'), ...planNumbers }), P('/project/budget')), 'critical', 'neutral') },
      ] }),
      n('callout', 'caveat', { tone: 'caution', title: 'Noch nicht belastbar', text: P('/findings/3/claim') }),
      n('button', 'ask', { label: 'Ab wann kippt das Ergebnis?', action: { do: 'ask', prompt: 'Ab welcher Personenzahl oder Laufzeit wird eine andere Variante günstiger?' } }),
    ]),
  ]),
})

// ------------------------------------------------------ 7 evidence explorer

const evidence = surface({
  id: 'evidence',
  title: 'Belege prüfen',
  purpose: 'Jede Aussage mit ihrer Stärke und ihren Quellen.',
  state: [{ name: 'finding', kind: 'id', initial: 'f.groupwork', label: 'Gewählte Aussage' }, { name: 'theme', kind: 'id', initial: null, label: 'Thema' }, { name: 'minStrength', kind: 'number', initial: 1, label: 'Mindeststärke' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('row', 'filters', { gap: 'loose', align: 'end', wrap: true }, [
      n('choice', 'f.theme', { from: op('unique', op('pick', P('/findings'), 'theme')), bind: 'theme', label: 'Thema', optionLabel: I('') }),
      n('slider', 'f.min', { bind: 'minStrength', label: 'Mindeststärke', min: 1, max: 5, step: 1, base: 1 }),
    ]),
    n('split', 'body', { ratio: '1:1' }, [
      n('table', 'list', { from: P('/findings'), where: op('and', anyOr('theme', op('eq', I('theme'), S('theme'))), op('gte', I('strength'), S('minStrength'))), sortBy: I('strength'), desc: true, select: 'finding', columns: [
        { label: 'Aussage', value: I('claim') },
        { label: 'Stärke', value: I('strength'), as: 'meter', max: 5, tone: op('if', op('gte', I('strength'), 4), 'positive', op('if', op('lte', I('strength'), 2), 'caution', 'neutral')) },
        { label: 'Stand', value: I('status'), as: 'badge', tone: op('if', op('eq', I('status'), 'gestützt'), 'positive', op('if', op('eq', I('status'), 'widersprüchlich'), 'critical', 'caution')) },
      ] }),
      n('when', 'detail', { test: op('not', op('empty', S('finding'))) }, [
        n('region', 'detail.region', { title: op('get', op('find', P('/findings'), S('finding')), 'claim'), note: op('concat', 'Thema: ', op('get', op('find', P('/findings'), S('finding')), 'theme')) }, [
          n('each', 'src', { from: P('/sources'), where: op('has', op('get', op('find', P('/findings'), S('finding')), 'sources'), I('id')), sortBy: I('reliability'), desc: true }, [
            n('stack', 'src.item', { gap: 'tight' }, [
              n('row', 'src.head', { justify: 'between', align: 'baseline' }, [n('heading', 'src.title', { level: 3, text: I('title') }), n('badge', 'src.rel', { text: op('concat', 'Verlässlichkeit ', I('reliability'), ' von 5'), tone: op('if', op('gte', I('reliability'), 4), 'positive', 'caution') })]),
              n('prose', 'src.excerpt', { text: op('concat', '«', I('excerpt'), '»') }),
              n('label', 'src.origin', { text: op('concat', I('kind'), ' · ', I('origin'), ' · ', I('year')) }),
            ]),
          ]),
          n('button', 'ask', { label: 'Wie belastbar ist das?', action: { do: 'ask', prompt: op('concat', 'Wie belastbar ist die Aussage «', op('get', op('find', P('/findings'), S('finding')), 'claim'), '»? Was würde sie widerlegen?') } }),
        ]),
      ]),
    ]),
  ]),
})

// ------------------------------------------------------ 8 research synthesis

const themeBlock = (id: string, theme: string, note: string) => n('region', id, { title: theme, note, rule: true }, [
  n('each', `${id}.each`, { from: P('/findings'), where: op('eq', I('theme'), theme), sortBy: I('strength'), desc: true }, [
    n('row', `${id}.row`, { gap: 'normal', align: 'baseline' }, [
      n('badge', `${id}.s`, { text: I('status'), tone: op('if', op('eq', I('status'), 'gestützt'), 'positive', op('if', op('eq', I('status'), 'widersprüchlich'), 'critical', 'caution')) }),
      n('prose', `${id}.claim`, { text: I('claim') }),
    ]),
  ]),
])

const synthesis = surface({
  id: 'synthesis',
  title: 'Was die Belege zusammen sagen',
  purpose: 'Sieben Aussagen aus sechs Quellen, geordnet nach dem, was sie tragen.',
  state: [{ name: 'view', kind: 'number', initial: 0, share: false }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('prose', 'lead', { size: 'lead', text: 'Der Bedarf an neuen Lehrformaten ist gut belegt. Wie viel davon tatsächlich genutzt würde, ist es nicht.' }),
    n('grid', 'counts', { columns: 3, gap: 'loose' }, [
      n('metric', 'c.solid', { label: 'Gestützte Aussagen', value: op('count', P('/findings'), 'status', 'gestützt'), note: op('concat', 'von ', op('len', P('/findings')), ' Aussagen') }),
      n('metric', 'c.sources', { label: 'Quellen', value: op('len', P('/sources')), note: op('concat', op('len', op('unique', op('pick', P('/sources'), 'kind'))), ' verschiedene Arten') }),
      n('metric', 'c.conflict', { label: 'Offene Widersprüche', value: op('count', P('/findings'), 'status', 'widersprüchlich'), tone: 'critical', note: 'Wunsch und Nutzung fallen auseinander' }),
    ]),
    n('tabs', 'view', { bind: 'view', labels: ['Nach Thema', 'Nach Belastbarkeit', 'Was fehlt'] }, [
      n('grid', 'themes', { columns: 2, gap: 'loose' }, [
        themeBlock('th.did', 'Didaktik', 'Was Lehrende brauchen'),
        themeBlock('th.use', 'Nutzung', 'Was heute tatsächlich geschieht'),
        themeBlock('th.priv', 'Datenschutz', 'Was rechtlich gilt'),
        themeBlock('th.cost', 'Kosten', 'Was es kostet'),
      ]),
      n('table', 'strength', { from: P('/findings'), sortBy: I('strength'), desc: true, columns: [
        { label: 'Aussage', value: I('claim') },
        { label: 'Thema', value: I('theme') },
        { label: 'Stärke', value: I('strength'), as: 'meter', max: 5 },
        { label: 'Quellen', value: op('len', I('sources')), as: 'number' },
      ] }),
      n('stack', 'missing', { gap: 'normal' }, [
        n('callout', 'miss.conflict', { tone: 'critical', title: 'Widerspruch', text: P('/findings/6/claim') }),
        n('each', 'miss.each', { from: P('/findings'), where: op('lte', I('strength'), 2) }, [
          n('callout', 'miss.item', { tone: 'caution', title: op('concat', 'Schwach belegt · ', I('theme')), text: I('claim') }),
        ]),
        n('button', 'miss.ask', { label: 'Welche Erhebung würde am meisten klären?', action: { do: 'ask', prompt: 'Welche zusätzliche Erhebung würde die offenen Punkte am stärksten klären?' } }),
      ]),
    ]),
  ]),
})

// ------------------------------------------------ 9 multi-dimensional filter

const filtering = surface({
  id: 'worklist',
  title: 'Arbeitspakete filtern',
  purpose: 'Team, Phase, Stand und Dringlichkeit frei kombinieren.',
  state: [
    extraState,
    { name: 'teams', kind: 'ids', initial: [], label: 'Teams' },
    { name: 'phase', kind: 'text', initial: 'alle', label: 'Phase' },
    { name: 'critical', kind: 'flag', initial: false, label: 'Nur kritischer Pfad' },
    { name: 'text', kind: 'text', initial: '', label: 'Suche' },
    { name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' },
  ],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('row', 'filters', { gap: 'loose', align: 'end', wrap: true }, [
      n('search', 'f.text', { bind: 'text', label: 'Suche', placeholder: 'Titel enthält …' }),
      n('choice', 'f.teams', { from: P('/teams'), bind: 'teams', label: 'Team', optionLabel: I('label'), multiple: true }),
      n('segmented', 'f.phase', { bind: 'phase', label: 'Phase', options: [{ value: 'alle', label: 'Alle' }, { value: 'Klären', label: 'Klären' }, { value: 'Entscheiden', label: 'Entscheiden' }, { value: 'Bauen', label: 'Bauen' }, { value: 'Erproben', label: 'Erproben' }, { value: 'Einführen', label: 'Einführen' }] }),
      n('toggle', 'f.crit', { bind: 'critical', label: 'Nur kritischer Pfad' }),
    ]),
    n('table', 'table', {
      from: sched, select: 'task',
      where: op('and',
        anyOr('teams', op('has', S('teams'), I('team'))),
        op('or', op('eq', S('phase'), 'alle'), op('eq', I('phase'), S('phase'))),
        op('or', op('not', S('critical')), I('critical')),
        op('or', op('empty', S('text')), op('has', I('label'), S('text'))),
      ),
      columns: [
        { label: 'Arbeitspaket', value: I('label') },
        { label: 'Team', value: teamLabel() },
        { label: 'Phase', value: I('phase') },
        { label: 'Stand', value: I('status'), as: 'badge', tone: op('if', op('eq', I('status'), 'done'), 'positive', op('if', op('eq', I('status'), 'active'), 'accent', 'neutral')) },
        { label: 'Beginn', value: I('start'), as: 'number' },
        { label: 'Puffer', value: I('slack'), as: 'number', unit: 'Wo.', tone: op('if', I('critical'), 'critical', 'neutral') },
      ],
    }),
    n('button', 'ask', { label: 'Was haben diese Pakete gemeinsam?', emphasis: 'quiet', action: { do: 'ask', prompt: 'Was haben die gefilterten Arbeitspakete gemeinsam, und wo liegt das grösste Risiko?' } }),
  ]),
})

// ---------------------------------------------- 10 technical explanation

const stage = (field: string) => op('get', op('find', P('/explain/stages'), S('stage')), field)

const explanation = surface({
  id: 'explain',
  title: 'Wie eine Antwort mit Quellen entsteht',
  purpose: 'Fünf Schritte, einzeln begehbar, mit dem, was jeweils verloren gehen kann.',
  state: [{ name: 'stage', kind: 'id', initial: 'st.ask', label: 'Betrachteter Schritt' }, { name: 'risks', kind: 'flag', initial: true, label: 'Schwachstellen zeigen' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('steps', 'steps', { from: P('/explain/stages'), label: I('label'), bind: 'stage' }),
    n('split', 'body', { ratio: '1:1' }, [
      n('stack', 'text', { gap: 'normal' }, [
        n('heading', 'stage.title', { level: 1, text: stage('label') }),
        n('prose', 'stage.body', { size: 'lead', text: stage('body') }),
        n('when', 'stage.risk', { test: S('risks') }, [n('callout', 'stage.riskbox', { tone: 'caution', title: 'Was hier schiefgehen kann', text: stage('risk') })]),
        n('toggle', 'risk.toggle', { bind: 'risks', label: 'Schwachstellen zeigen' }),
      ]),
      n('region', 'flow', { title: 'Wie viel Text durch den Schritt geht', note: 'Geschätzte Wortteile, synthetisch' }, [
        n('grid', 'flow.m', { columns: 2, gap: 'loose' }, [
          n('metric', 'flow.in', { label: 'Hinein', value: stage('inTokens') }),
          n('metric', 'flow.out', { label: 'Heraus', value: stage('outTokens') }),
        ]),
        n('bars', 'flow.bars', { from: P('/explain/stages'), label: I('label'), value: I('outTokens'), tone: op('if', op('eq', I('id'), S('stage')), 'accent', 'neutral'), select: 'stage' }),
      ]),
    ]),
    n('button', 'ask', { label: 'Warum reicht die Prüfung nicht aus?', emphasis: 'quiet', action: { do: 'ask', prompt: op('concat', 'Erkläre genauer, was im Schritt «', stage('label'), '» verloren gehen kann.') } }),
  ]),
})

// --------------------------------------------- 11 conversational planning

const phases = op('unique', op('pick', P('/tasks'), 'phase'))
const planning = surface({
  id: 'planning',
  title: 'Den Weg bis zum Semesterstart planen',
  purpose: 'Phase für Phase: was zu tun ist, wer es trägt und was davor erledigt sein muss.',
  state: [extraState, { name: 'phase', kind: 'text', initial: 'Klären', label: 'Betrachtete Phase' }, { name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' }],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('steps', 'phases', { from: phases, label: I(''), bind: 'phase', value: I('') }),
    n('split', 'body', { ratio: '2:1' }, [
      n('stack', 'work', { gap: 'normal' }, [
        n('each', 'tasks', { from: sched, where: op('eq', I('phase'), S('phase')), sortBy: I('start') }, [
          n('row', 'task', { justify: 'between', align: 'baseline', gap: 'normal' }, [
            n('stack', 'task.text', { gap: 'tight' }, [
              n('prose', 'task.label', { text: I('label') }),
              n('label', 'task.meta', { text: op('concat', teamLabel(), ' · Woche ', I('start'), ' bis ', I('end')) }),
            ]),
            n('badge', 'task.state', { text: op('if', I('critical'), 'kritisch', op('concat', I('slack'), ' Wo. Puffer')), tone: op('if', I('critical'), 'critical', 'neutral') }),
          ]),
        ]),
      ]),
      n('stack', 'side', { gap: 'normal' }, [
        n('metric', 'm.end', { label: 'Ende des Vorhabens', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche', note: op('concat', 'Frist Woche ', P('/project/deadlineWeek')) }),
        n('each', 'side.dec', { from: P('/decisions'), where: op('eq', I('status'), 'offen') }, [
          n('callout', 'side.decbox', { tone: 'neutral', title: op('concat', 'Offen bis Woche ', I('due')), text: I('question') }),
        ]),
        n('button', 'next', { label: 'Was übersehe ich in dieser Phase?', action: { do: 'ask', prompt: op('concat', 'Was übersehe ich in der Phase «', S('phase'), '»?') } }),
      ]),
    ]),
  ]),
})

// ---------------------------------------------------- 12 the unexpected one

const tipping = surface({
  id: 'tipping',
  title: 'Wo der Entscheid kippt',
  purpose: 'Jeder Punkt der Fläche ist eine Gewichtung. Die Farbe zeigt, welche Variante dort führt.',
  state: [weightState, planState[0]!, planState[1]!, planState[2]!, planState[3]!],
  root: n('stack', 'root', { gap: 'loose' }, [
    n('prose', 'lead', { size: 'lead', text: op('concat', 'Bei Ihrer Gewichtung führt **', optionLabel(q('leader', { weights })), '**. Die Fläche zeigt, wie weit Sie davon entfernt sind, dass eine andere Variante vorn liegt.') }),
    n('split', 'maps', { ratio: '1:1' }, [
      n('region', 'map.value', { title: 'Nach Nutzen', note: 'Didaktische Passung gegen Betriebslast, übrige Gewichte wie eingestellt.' }, [
        n('field', 'field.value', {
          x: { state: 'weights', key: 'crit.ops', min: 0, max: 5, steps: 11, label: 'Gewicht Betriebslast' },
          y: { state: 'weights', key: 'crit.didactics', min: 0, max: 5, steps: 11, label: 'Gewicht Didaktik' },
          cell: q('leader', { weights }),
          legend: [{ value: 'opt.hosted', label: 'Gehostete Suite führt' }, { value: 'opt.open', label: 'Offene Plattform führt' }, { value: 'opt.hybrid', label: 'Hybrid führt' }],
        }),
      ]),
      n('region', 'map.cost', { title: 'Nach Kosten', note: 'Personenzahl gegen Laufzeit, übrige Annahmen wie eingestellt.' }, [
        n('field', 'field.cost', {
          x: { state: 'users', min: 1500, max: 6000, steps: 10, label: 'Aktive Personen' },
          y: { state: 'years', min: 2, max: 8, steps: 7, label: 'Jahre' },
          cell: q('cheapest', planNumbers),
          legend: [{ value: 'opt.hosted', label: 'Gehostete Suite am günstigsten' }, { value: 'opt.open', label: 'Offene Plattform am günstigsten' }, { value: 'opt.hybrid', label: 'Hybrid am günstigsten' }],
        }),
      ]),
    ]),
    n('when', 'disagree', { test: op('neq', q('leader', { weights }), q('cheapest', planNumbers)) }, [
      n('callout', 'disagree.note', { tone: 'caution', title: 'Nutzen und Kosten zeigen auf verschiedene Varianten', text: op('concat', 'Nach Nutzen führt **', optionLabel(q('leader', { weights })), '**, am günstigsten ist **', optionLabel(q('cheapest', planNumbers)), '**. Der Entscheid hängt daran, welcher der beiden Karten Sie mehr trauen.') }),
    ]),
    n('row', 'acts', { gap: 'normal' }, [
      n('button', 'ask', { label: 'Welche Annahme ist am unsichersten?', action: { do: 'ask', prompt: 'Welche der eingestellten Annahmen ist am schlechtesten belegt, und wie stark verschiebt sie die Grenze?' } }),
    ]),
  ]),
})

// --------------------------------------------- 13 custom surface, embedded

const customEmbedded = surface({
  id: 'tension',
  title: 'Aussagen im Spannungsfeld',
  purpose: 'Eine eigens gebaute Fläche, eingebettet zwischen Bausteinen der Anwendung.',
  state: [{ name: 'finding', kind: 'id', initial: null, label: 'Gewählte Aussage' }],
  root: n('split', 'root', { ratio: '2:1' }, [
    n('custom', 'canvas', { artifact: 'tension-map', title: 'Spannungsfeld', height: 420, input: { findings: op('pick', P('/findings'), 'id') } }),
    n('region', 'side', { title: 'Aussagen', note: 'Die Liste ist ein Baustein der Anwendung; die Fläche links läuft isoliert.' }, [
      n('table', 'list', { from: P('/findings'), select: 'finding', density: 'compact', columns: [{ label: 'Aussage', value: I('claim') }, { label: 'Stärke', value: I('strength'), as: 'number' }] }),
    ]),
  ]),
})

export const specimens: ReadonlyArray<Specimen> = [
  { id: 'summary.signals', family: 'summary', name: 'Executive summary — Signale', brief: 'Kennzahlen zuerst, Text als Rahmen. Belege hinter einer Aufklappung.', request: 'Gib mir die Lage in einer Minute.', origin: 'scripted', surface: summarySignals },
  { id: 'summary.brief', family: 'summary', name: 'Executive summary — Kurzbericht', brief: 'Dieselben Fakten als fortlaufender Text ohne Kennzahlenleiste.', request: 'Schreib mir das als Kurzbericht für die Leitung.', origin: 'scripted', surface: summaryBrief },
  { id: 'compare.matrix', family: 'compare', name: 'Vergleichsmatrix', brief: 'Varianten × Kriterien, Gewichte daneben, Rangfolge darunter.', request: 'Vergleiche die drei Varianten.', origin: 'scripted', surface: compareMatrix },
  { id: 'compare.columns', family: 'compare', name: 'Vergleich in Spalten', brief: 'Jede Variante als Spalte zum Lesen; Gewichte nachgeordnet.', request: 'Zeig mir jede Variante für sich.', origin: 'scripted', surface: compareColumns },
  { id: 'compare.verdict', family: 'compare', name: 'Vergleich als Urteil', brief: 'Rangfolge und zwei Hebel; die Tabelle nur auf Wunsch.', request: 'Welche Variante, und woran hängt es?', origin: 'scripted', surface: compareVerdict },
  { id: 'plan.graph', family: 'plan', name: 'Abhängigkeitsnetz', brief: 'Arbeitspakete als Netz mit kritischem Pfad.', request: 'Was hängt wovon ab?', origin: 'scripted', surface: dependencyGraph },
  { id: 'plan.timeline', family: 'plan', name: 'Zeitplan und kritischer Pfad', brief: 'Dieselben Pakete auf der Zeitachse, mit durchspielbaren Verzögerungen.', request: 'Schaffen wir den Semesterstart?', origin: 'scripted', surface: timeline },
  { id: 'plan.ledger', family: 'plan', name: 'Pakete nach Puffer', brief: 'Dieselben Pakete als sortierte Liste.', request: 'Wo ist am wenigsten Luft?', origin: 'scripted', surface: planLedger },
  { id: 'decision', family: 'decision', name: 'Entscheidungsraum', brief: 'Wählen, Belege dafür und dagegen, Entscheid mit Bestätigung festhalten.', request: 'Hilf mir, den Variantenentscheid vorzubereiten.', origin: 'scripted', surface: decision },
  { id: 'cost', family: 'cost', name: 'Szenariorechner', brief: 'Vier Annahmen, drei Summen, eine Aussage.', request: 'Was kostet das über fünf Jahre?', origin: 'scripted', surface: calculator },
  { id: 'evidence', family: 'evidence', name: 'Belege prüfen', brief: 'Aussagen links, Quellen mit Auszug rechts.', request: 'Worauf stützt sich das?', origin: 'scripted', surface: evidence },
  { id: 'synthesis', family: 'evidence', name: 'Forschungssynthese', brief: 'Dieselben Aussagen nach Thema, Belastbarkeit und Lücken.', request: 'Was sagen die Belege zusammen?', origin: 'scripted', surface: synthesis },
  { id: 'worklist', family: 'plan', name: 'Mehrdimensionaler Filter', brief: 'Vier Filter über dieselben Arbeitspakete.', request: 'Zeig mir nur, was das IT-Team in der Bauphase betrifft.', origin: 'scripted', surface: filtering },
  { id: 'explain', family: 'explain', name: 'Technische Erklärung', brief: 'Ein Ablauf in begehbaren Schritten mit Schwachstellen.', request: 'Wie entsteht eine Antwort mit Quellen?', origin: 'scripted', surface: explanation },
  { id: 'planning', family: 'plan', name: 'Planung im Gespräch', brief: 'Phase für Phase, mit offenen Entscheiden am Rand.', request: 'Lass uns den Weg bis zum Semesterstart planen.', origin: 'scripted', surface: planning },
  { id: 'tipping', family: 'unexpected', name: 'Kippkarte', brief: 'Eine Fläche aller Gewichtungen: wo der Entscheid kippt. Mit den bisherigen Ansichten nicht darstellbar.', request: 'Wie sicher ist dieser Entscheid?', origin: 'scripted', surface: tipping },
  { id: 'tension', family: 'unexpected', name: 'Eigene Fläche, eingebettet', brief: 'Eine registrierte, isolierte Fläche neben nativen Bausteinen.', request: 'Ich will die Aussagen frei anordnen.', origin: 'scripted', surface: customEmbedded },
]

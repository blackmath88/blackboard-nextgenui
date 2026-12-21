// Knowledge catalogue · one offline data file read by navigation, live examples, coverage and tests.
// Three inventories stay separate and keep their original IDs. Relationships are explicit foreign keys.
// Sources (frozen): research/surround-16/MORPHOLOGY.md · research/generative-ui-01/docs/02-pattern-catalogue.md ·
// research/generative-ui-01/lab/src/compose/schema.ts · issue #44 gap table.
'use strict'
const SOURCES={
 morphology:'research/surround-16/MORPHOLOGY.md',
 patterns:'research/generative-ui-01/docs/02-pattern-catalogue.md',
 schema:'research/generative-ui-01/lab/src/compose/schema.ts',
 specimens:'research/generative-ui-01/lab/src/specimens/library.ts',
 gaps:'https://github.com/blackmath88/blackboard-nextgenui/issues/44',
 pilot:'pilot/teenage-wasteboard/spike-effect-ui/src/modules (branch claude/wasteboard-model-brain, PR #40, unmerged)'
}

// 18 morphology families. `truth` and `examples` quote MORPHOLOGY.md. `gap` quotes the #44 table.
const FAMILIES=[
 {id:'entity',name:'Entity',question:'What is this?',truth:'One identifiable object has attributes',examples:'Profile, fact sheet',gap:'no pattern',cluster:'things'},
 {id:'collection',name:'Collection',question:'What do we have?',truth:'Several objects can be browsed together',examples:'Gallery, list',gap:'covered',cluster:'things'},
 {id:'hierarchy',name:'Hierarchy',question:'What belongs under what?',truth:'Parent and child relations are meaningful',examples:'Tree, outline',gap:'no pattern',cluster:'structure'},
 {id:'anatomy',name:'Anatomy',question:'What makes up this object?',truth:'Components occupy identifiable parts of a whole',examples:'Annotated illustration, exploded view',gap:'no pattern',cluster:'structure'},
 {id:'composition',name:'Composition',question:'What contributes to the whole?',truth:'Quantities share a meaningful total',examples:'Stacked bar, treemap',gap:'no pattern',cluster:'structure'},
 {id:'comparison',name:'Comparison',question:'Which option fits?',truth:'Alternatives share interpretable attributes',examples:'Reading columns, matrix, ranking',gap:'covered',cluster:'reasoning'},
 {id:'network',name:'Network',question:'Who works with whom?',truth:'Entities connect through named relationships',examples:'Node-link diagram, knowledge graph',gap:'partial',cluster:'structure'},
 {id:'dependency',name:'Dependency',question:'What must happen first?',truth:'The direction of a relationship matters',examples:'Prerequisite graph, critical path',gap:'covered',cluster:'structure'},
 {id:'spatial',name:'Spatial',question:'Where is it?',truth:'Position or proximity carries meaning',examples:'Map, coordinate plane',gap:'no pattern',cluster:'things'},
 {id:'correlation',name:'Correlation',question:'Do two measures vary together?',truth:'Paired observations can be compared',examples:'Scatterplot, heatmap',gap:'partial',cluster:'reasoning'},
 {id:'sequence',name:'Sequence',question:'When does it happen?',truth:'Events have an order',examples:'Stepper, chronology',gap:'covered',cluster:'time'},
 {id:'process',name:'Process',question:'How does the review proceed?',truth:'Inputs pass through operations',examples:'Flowchart, pipeline',gap:'covered',cluster:'time'},
 {id:'evolution',name:'Evolution',question:'What changed over time?',truth:'A measure or object changes over time',examples:'Trend, replay',gap:'no pattern',cluster:'time'},
 {id:'state',name:'State',question:'What is still open?',truth:'Entities occupy states with meaningful transitions',examples:'State diagram, Kanban',gap:'no pattern',cluster:'time'},
 {id:'simulation',name:'Simulation',question:'What happens if we delay?',truth:'Defined inputs drive a known calculation',examples:'Scenario calculator, schedule',gap:'covered',cluster:'reasoning'},
 {id:'sensitivity',name:'Sensitivity',question:'What would reverse the result?',truth:'Varying inputs can reverse a conclusion',examples:'Tipping map, parameter field',gap:'covered',cluster:'reasoning'},
 {id:'decision',name:'Decision',question:'What did we agree?',truth:'Choices have criteria and consequences',examples:'Trade-off view, review and confirm',gap:'covered',cluster:'reasoning'},
 {id:'argumentation',name:'Argumentation',question:'Why believe this?',truth:'Claims have sources, support or conflict',examples:'Evidence inspector, argument map',gap:'covered',cluster:'reasoning'}
]
const CLUSTERS=[{id:'things',name:'Things and places'},{id:'structure',name:'Structure'},{id:'time',name:'Time and state'},{id:'reasoning',name:'Reasoning and choice'}]

// 33 composition node types from schema.ts, grouped as in #44 (layout 9, text 9, data 8, controls 6, custom 1).
// `encoding` names the strongest perceptual task the node can carry (Cleveland & McGill order, a hypothesis in #44).
const NODES=[
 ...['stack','row','grid','split','region','tabs','disclosure','when','each'].map(id=>({id,group:'layout',encoding:'arrangement'})),
 ...['heading','prose','label','badge','metric','callout','keyvalue','cite','divider'].map(id=>({id,group:'text',encoding:id==='metric'?'numeral':id==='badge'?'hue + text':'text'})),
 {id:'table',group:'data',encoding:'position in a column'},{id:'bars',group:'data',encoding:'length on a common scale'},{id:'matrix',group:'data',encoding:'position, optional saturation'},
 {id:'graph',group:'data',encoding:'connection, layer position'},{id:'gantt',group:'data',encoding:'position and length on a time axis'},{id:'dots',group:'data',encoding:'position on two common scales'},
 {id:'field',group:'data',encoding:'hue per cell'},{id:'steps',group:'data',encoding:'order'},
 ...['slider','segmented','choice','toggle','search','button'].map(id=>({id,group:'controls',encoding:'input'})),
 {id:'custom',group:'custom',encoding:'opaque'}
]

// 24 patterns. Numbers, names and rules quote 02-pattern-catalogue.md. 1 and 20–24 are behaviour rules, not forms (#44).
const PATTERNS=[
 {n:1,name:'Prose first, no surface',kind:'behaviour',use:'The answer is one fact, a definition, a yes/no or a short argument.',avoid:'The user will compare, adjust or come back to the answer.',state:'none',nodes:['prose'],families:[],demo:'prose'},
 {n:2,name:'Lead sentence plus figure',kind:'form',use:'One or two numbers carry the answer and the sentence states how to read them.',avoid:'The numbers are uncertain and the figure would imply false precision.',state:'none, or bound to shared state',nodes:['prose','metric'],families:['entity'],example:'summary/signals'},
 {n:3,name:'Executive summary with signals',kind:'form',use:'A sponsor needs the situation in under a minute: status, the next decision, the top risks.',avoid:'The reader must check the reasoning; use 12 instead.',state:'local (the basis disclosure)',nodes:['metric','region','disclosure','badge','prose'],families:['state','entity'],example:'summary/signals'},
 {n:4,name:'The same facts as a brief',kind:'form',use:'The reader is going to forward or quote the text.',avoid:'Values will change interactively, since a brief hides the levers.',state:'none of its own; reads the same shared state as 3',nodes:['prose'],families:['decision'],example:'summary/brief'},
 {n:5,name:'Weighted comparison matrix',kind:'form',use:'2–6 options, 3–8 criteria, and the weights are a matter of judgement.',avoid:'One criterion dominates (use 7), or the scores are disputed (use 12).',state:'shared weights, selected option and criterion',nodes:['matrix','bars','slider'],families:['comparison'],example:'comparison/matrix'},
 {n:6,name:'Options as reading columns',kind:'form',use:'The options differ in kind and each needs its own narrative before any scoring.',avoid:'More than three options; the columns get too narrow.',state:'shared selection; weights behind a disclosure',nodes:['each','grid','prose'],families:['comparison'],example:'comparison/columns'},
 {n:7,name:'Verdict first, table on demand',kind:'form',use:'The user asked “which one?” and wants the answer and the two levers that matter.',avoid:'The user is auditing the scoring.',state:'shared weights, local table toggle',nodes:['bars','slider','disclosure','table'],families:['comparison'],example:'comparison/ranking'},
 {n:8,name:'Dependency network',kind:'form',use:'The question is “what blocks what?” and order matters more than dates.',avoid:'More than about 25 nodes; filter first (17).',state:'shared selected node; focus dims unrelated nodes locally',nodes:['graph'],families:['dependency','network'],example:'dependencies/chain'},
 {n:9,name:'Timeline with critical path and what-if delays',kind:'form',use:'There is a deadline, durations are uncertain, and the user asks “do we make it?”.',avoid:'Dates are fixed commitments rather than estimates.',state:'shared extra weeks per task and the selected task',nodes:['gantt','slider','callout'],families:['sequence','simulation'],example:'scenario/delay'},
 {n:10,name:'Ledger sorted by what matters',kind:'form',use:'The user will act item by item.',avoid:'The structure between the items is the point (use 8).',state:'shared selection',nodes:['table'],families:['collection'],example:'ledger/table'},
 {n:11,name:'Decision workspace with gated commitment',kind:'form',use:'A choice must be recorded and its reasons must stay attached.',avoid:'Nothing will be recorded; a decide button that records nothing is a fabricated control.',state:'shared pick, local tab, effect: pending record confirmed by host chrome',nodes:['choice','tabs','button'],families:['decision'],example:'decisions/record'},
 {n:12,name:'Evidence explorer',kind:'form',use:'The user asks “what is this based on?” or wants to test a claim.',avoid:'There is no source structure; never invent one.',state:'shared selected finding and filters',nodes:['table','cite','split'],families:['argumentation'],example:'evidence/inspector'},
 {n:13,name:'Synthesis with tabs by lens',kind:'form',use:'Many findings must be read in several orders.',avoid:'Fewer than about five findings; use prose.',state:'local tab index (not shared)',nodes:['tabs','region','metric'],families:['collection'],example:'ledger/table'},
 {n:14,name:'Adjustable scenario calculator',kind:'form',use:'The result depends on a few assumptions that the human owns.',avoid:'The model would have to invent the formula.',state:'shared assumptions, kept through every revision',nodes:['slider','metric','prose'],families:['simulation'],example:'scenario/delay'},
 {n:15,name:'Interactive technical explanation',kind:'form',use:'A process has stages and the learner benefits from stepping through them.',avoid:'The process is linear and short; numbered prose is enough.',state:'shared current step and toggle',nodes:['steps','split'],families:['process'],example:'steps/stepper'},
 {n:16,name:'Conversational planning board',kind:'form',use:'A plan is being built over several turns.',avoid:'The plan is final; use 9 or 10.',state:'shared current phase',nodes:['steps','region'],families:['sequence'],example:'schedule/milestones'},
 {n:17,name:'Multi-dimensional filter',kind:'form',use:'The user narrows a set along several independent dimensions.',avoid:'Only one dimension; use a sort.',state:'shared filters',nodes:['search','choice','segmented','toggle','table'],families:['collection'],example:'ledger/table'},
 {n:18,name:'Tipping map (sensitivity field)',kind:'form',use:'The question is “how robust is this decision?”.',avoid:'More than two parameters matter; a 2-D field hides the rest.',state:'shared weights and plan numbers',nodes:['field'],families:['sensitivity'],example:'sweep/strip'},
 {n:19,name:'Embedded custom surface',kind:'form',use:'The interaction is genuinely free-form and no primitive fits.',avoid:'A catalogue composition could do it.',state:'opaque; only contract-checked events reach the host',nodes:['custom'],families:['spatial','anatomy'],example:'floormap/map'},
 {n:20,name:'Inline preview, persistent object',kind:'behaviour',use:'Always, when a surface is produced. The chat shows that something was produced; the workspace owns it.',avoid:'—',state:'pane identity and revision',nodes:[],families:[],demo:'inline'},
 {n:21,name:'Evolve, don’t replace',kind:'behaviour',use:'A follow-up refines the same object.',avoid:'The task changed so much that keeping nodes would mislead.',state:'revision and human-touched state',nodes:[],families:[],demo:'evolve'},
 {n:22,name:'Question from the surface',kind:'behaviour',use:'A natural next question is tied to the current selection.',avoid:'The button would perform an action. Asking and doing must look different.',state:'none; starts a visible user turn',nodes:['button'],families:[],demo:'ask'},
 {n:23,name:'Honest controls',kind:'behaviour',use:'Always. A control’s label may not promise an effect it does not have.',avoid:'—',state:'—',nodes:['button'],families:[],demo:'honest'},
 {n:24,name:'Streaming skeleton',kind:'behaviour',use:'A surface takes more than a few hundred milliseconds to arrive.',avoid:'The preview would let the user act on half a surface.',state:'a draft never accepted until done validates',nodes:[],families:[],demo:'stream'}
]

// Instrument contracts. An instrument is a reusable view over domain records; a representation is one form of it.
// `form` says whether the HTML specimen uses a dedicated lab node or composes primitives.
const P3=['inline','compact','full'],P2=['compact','full']
const INSTRUMENTS=[
 {id:'conversation',name:'Conversation',families:[],patterns:[1,20,21,22,23],nodes:['prose','button'],form:'host chrome',domains:['concert','hermes'],
  reps:[{id:'thread',name:'Thread',placements:P2}],question:'What are we thinking about now?',useWhen:'Always; the conversation is the container',avoidWhen:'—',
  requires:['turn.id','turn.role'],preserve:['turns','draft','sourceTurn'],local:['scroll','composer focus'],requests:['Ask'],stability:'fixed',why:'The centre keeps its reading width while instruments come and go.'},
 {id:'comparison',name:'Comparison',families:['comparison'],patterns:[5,6,7],nodes:['matrix','bars','slider','each'],form:'dedicated nodes',domains:['concert'],
  reps:[{id:'ranking',name:'Ranking',placements:P3},{id:'matrix',name:'Matrix',placements:P2},{id:'columns',name:'Reading columns',placements:P2}],
  question:'Which venue fits if the last train matters?',useWhen:'Alternatives share criteria and the weight is a judgement',avoidWhen:'Scores are disputed; inspect evidence first',
  requires:['venue.id','price','train','weight'],encoding:['length on a common scale','position in a column'],preserve:['venue.id','weight','choice','sourceTurn'],local:['drag preview','focus'],requests:['SetWeight','Select','Save'],stability:'predictable',why:'Scores update in place as the weight moves.'},
 {id:'tasks',name:'Tasks',families:['state','collection'],patterns:[],nodes:['each','segmented','choice','button'],form:'composed (no Kanban node)',domains:['concert','hermes'],
  reps:[{id:'status',name:'Status list',placements:P3},{id:'checklist',name:'Checklist',placements:P3},{id:'kanban',name:'Kanban',placements:P2}],
  question:'What is waiting, active or done?',useWhen:'Several tasks share named stages',avoidWhen:'Only the next action matters',
  requires:['task.id','task.status','allowedStatuses'],encoding:['column position and visible status labels'],preserve:['task.id','task.status','draft'],local:['focus','open menu','lift'],requests:['RequestedMove'],stability:'predictable',why:'Grouping by stage shows where work is accumulating.'},
 {id:'summary',name:'Summary',families:['state','entity'],patterns:[2,3,4],nodes:['metric','badge','region','disclosure','prose'],form:'composed',domains:['concert','hermes'],
  reps:[{id:'signals',name:'Signals',placements:P3},{id:'brief',name:'Brief',placements:P2}],question:'Where do we stand?',useWhen:'Someone needs the situation in under a minute',avoidWhen:'The reader must check the reasoning',
  requires:['status records'],encoding:['numerals with labels'],preserve:['record IDs'],local:['basis disclosure'],requests:['Open'],stability:'predictable',why:'Signals lead to the record behind them.'},
 {id:'factsheet',name:'Fact sheet',families:['entity'],patterns:[2],nodes:['keyvalue','metric','badge','cite'],form:'composed',domains:['concert','hermes'],
  reps:[{id:'card',name:'Card',placements:P3}],question:'What is this?',useWhen:'One object has attributes worth reading together',avoidWhen:'Several objects must be compared',
  requires:['entity.id','attributes','source'],encoding:['label and value'],preserve:['entity.id'],local:['selected entity'],requests:['Select'],stability:'predictable',why:'Every value names its source; unknown values say so.'},
 {id:'ledger',name:'Ledger',families:['collection'],patterns:[10,13,17],nodes:['table','search','segmented','toggle'],form:'dedicated node',domains:['concert','hermes'],
  reps:[{id:'table',name:'Filterable table',placements:P2}],question:'What do we have?',useWhen:'People act item by item or narrow a set',avoidWhen:'The structure between items is the point',
  requires:['row.id','status'],encoding:['position in a column'],preserve:['filters','selection'],local:['sort'],requests:['Filter','Select'],stability:'predictable',why:'Filters and a summary line keep the set legible; a row opens its fact sheet.'},
 {id:'outline',name:'Outline',families:['hierarchy'],patterns:[],nodes:['disclosure','each'],form:'composed (no tree node)',domains:['hermes'],
  reps:[{id:'tree',name:'Tree',placements:P2}],question:'What belongs under what?',useWhen:'Parent and child relations are meaningful',avoidWhen:'Items have several parents; use a network',
  requires:['node.id','parent'],encoding:['indentation and order'],preserve:['expanded','selection'],local:['focus'],requests:['Expand','Select'],stability:'predictable',why:'Expanding keeps the path to the root visible.'},
 {id:'stageplan',name:'Stage plan',families:['anatomy'],patterns:[19],nodes:['custom'],form:'custom surface + text list',domains:['concert'],
  reps:[{id:'plan',name:'Labelled plan',placements:P2}],question:'What makes up the stage?',useWhen:'Parts occupy identifiable places in a whole',avoidWhen:'Position carries no meaning',
  requires:['part.id','label','region'],encoding:['position'],preserve:['selected part'],local:['hover'],requests:['Select'],stability:'predictable',why:'Every drawn part also has a text equivalent.'},
 {id:'budget',name:'Budget',families:['composition'],patterns:[],nodes:['bars'],form:'composed (no stacked-bar node)',domains:['concert'],
  reps:[{id:'shares',name:'Shares',placements:P3}],question:'What contributes to the total?',useWhen:'Quantities share a meaningful total',avoidWhen:'Parts overlap or the total is meaningless',
  requires:['line.id','amount or unknown'],encoding:['length on a common scale'],preserve:['line.id'],local:['highlight'],requests:['Toggle'],stability:'predictable',why:'Unknown amounts stay visible and outside the total.'},
 {id:'stakeholders',name:'Stakeholders',families:['network'],patterns:[8],nodes:['graph'],form:'dedicated node',domains:['concert','hermes'],
  reps:[{id:'graph',name:'Connections',placements:P2},{id:'list',name:'Relationship list',placements:P2}],question:'Who works with whom?',useWhen:'Named relationships connect people or groups',avoidWhen:'Direction is what matters; use dependencies',
  requires:['actor.id','relation'],encoding:['connection'],preserve:['selection'],local:['dimming'],requests:['Select'],stability:'predictable',why:'The list says in words what the lines show.'},
 {id:'dependencies',name:'Dependencies',families:['dependency'],patterns:[8],nodes:['graph'],form:'dedicated node',domains:['concert','hermes'],
  reps:[{id:'chain',name:'Prerequisite chain',placements:P2}],question:'What must happen first?',useWhen:'Order matters more than dates',avoidWhen:'More than about 25 nodes',
  requires:['item.id','dependsOn'],encoding:['layer position'],preserve:['selection'],local:['focus dimming'],requests:['Select'],stability:'predictable',why:'Blocked items and what they block are named.'},
 {id:'floormap',name:'Floor map',families:['spatial'],patterns:[19],nodes:['custom'],form:'custom surface + text list',domains:['concert'],
  reps:[{id:'map',name:'Venue layout',placements:P2}],question:'Where is it?',useWhen:'Position or distance carries meaning',avoidWhen:'Only names matter',
  requires:['place.id','x','y'],encoding:['position'],preserve:['selected place'],local:['hover'],requests:['Select'],stability:'predictable',why:'Distances are stated in text beside the map.'},
 {id:'pairs',name:'Paired observations',families:['correlation'],patterns:[],nodes:['dots','table'],form:'dedicated node',domains:['concert','hermes'],
  reps:[{id:'scatter',name:'Scatter',placements:P2},{id:'table',name:'Table',placements:P2}],question:'Do two measures vary together?',useWhen:'Paired observations exist',avoidWhen:'Fewer than five pairs, or causation is implied',
  requires:['pair.id','x','y'],encoding:['position on two common scales'],preserve:['selection'],local:['hover'],requests:['Select'],stability:'predictable',why:'No causal claim: the view only shows association.'},
 {id:'schedule',name:'Schedule',families:['sequence'],patterns:[9,16],nodes:['gantt','steps'],form:'dedicated node',domains:['concert','hermes'],
  reps:[{id:'timeline',name:'Timeline',placements:P2},{id:'calendar',name:'Calendar',placements:P2},{id:'agenda',name:'Agenda',placements:P2},{id:'milestones',name:'Milestones',placements:P3}],
  question:'When does it happen?',useWhen:'Dated records share a calendar',avoidWhen:'There are no dates; never invent them',
  requires:['item.id','date or undated'],encoding:['position on a time axis'],preserve:['item.id','selection'],local:['month'],requests:['Select'],stability:'predictable',why:'Four forms of one set of dated records; undated work stays visible.'},
 {id:'steps',name:'Process steps',families:['process'],patterns:[15],nodes:['steps','split'],form:'dedicated node',domains:['hermes'],
  reps:[{id:'stepper',name:'Stepper',placements:P2}],question:'How does the handover proceed?',useWhen:'Stages have requirements',avoidWhen:'The process is short and linear',
  requires:['step.id','requires'],encoding:['order'],preserve:['current step'],local:['inspected step'],requests:['Inspect'],stability:'predictable',why:'The current stage and its missing requirements are explicit.'},
 {id:'trend',name:'Trend',families:['evolution'],patterns:[],nodes:[],form:'new form (no trend node)',domains:['concert','hermes'],
  reps:[{id:'line',name:'Dated trend',placements:P2},{id:'history',name:'Activity history',placements:P2}],question:'What changed over time?',useWhen:'A measure has dated values',avoidWhen:'Fewer than three dated values',
  requires:['point.date','value or missing'],encoding:['position on a common scale'],preserve:['revisions'],local:['hover'],requests:['Select'],stability:'predictable',why:'Gaps stay gaps and corrections keep their prior values.'},
 {id:'scenario',name:'Scenario',families:['simulation'],patterns:[9,14],nodes:['gantt','slider','metric'],form:'dedicated nodes',domains:['hermes'],
  reps:[{id:'delay',name:'Delay against baseline',placements:P2}],question:'What happens if we delay?',useWhen:'A known calculation propagates an assumption',avoidWhen:'Dates are fixed commitments',
  requires:['dependency chain','durations'],encoding:['position and length on a time axis'],preserve:['baseline'],local:['delay preview'],requests:['SetDelay'],stability:'predictable',why:'The baseline never changes; the scenario is labelled and reversible.'},
 {id:'sweep',name:'Weight sweep',families:['sensitivity'],patterns:[18],nodes:['field'],form:'dedicated node (1-D)',domains:['concert'],
  reps:[{id:'strip',name:'Tipping strip',placements:P3}],question:'What would reverse the result?',useWhen:'A conclusion depends on a judgement',avoidWhen:'More than two parameters matter',
  requires:['weight range','scores'],encoding:['hue per band and position'],preserve:['weight'],local:['probe'],requests:['SetWeight'],stability:'predictable',why:'Shows where the leader changes, not just the current answer.'},
 {id:'decisions',name:'Decisions',families:['decision'],patterns:[11],nodes:['choice','tabs','button'],form:'dedicated nodes',domains:['concert','hermes'],
  reps:[{id:'record',name:'Decision record',placements:P3}],question:'What did we agree?',useWhen:'A choice must be recorded with its reasons',avoidWhen:'Nothing will be recorded',
  requires:['decision.id','snapshot','sourceTurn'],encoding:['text'],preserve:['snapshot','sourceTurn'],local:['open tab'],requests:['Save'],stability:'fixed',why:'A snapshot never changes after saving; only a person records it.'},
 {id:'evidence',name:'Evidence',families:['argumentation'],patterns:[12],nodes:['table','cite','split'],form:'dedicated nodes',domains:['concert','hermes'],
  reps:[{id:'inspector',name:'Inspector',placements:P2}],question:'Why believe this?',useWhen:'Claims have sources that may conflict',avoidWhen:'There is no source structure',
  requires:['claim.id','source'],encoding:['text and strength'],preserve:['selected claim','unresolved status'],local:['excerpt'],requests:['Select'],stability:'predictable',why:'Conflict stays unresolved until a person decides.'}
]
const LANGUAGES=[
 {id:'Basic',note:'Effect UI Basics · neutral kit anatomy',source:'blackmath88/effect-ui PR #2'},
 {id:'Teenage',note:'Teenage Wasteland · plates, wells, recessed readouts',source:'foldkit-teenage-wasteland docs/02-principles.md, Surround 16, NIGHT-02'},
 {id:'Apple',note:'Reading column · expanding objects, opaque content',source:'issue #41'}
]
const PLACEMENT_NOTES={
 'conversation/inline':'A conversation is the container that holds inline instruments. It cannot sit inside an answer.',
 'matrix/inline':'A matrix needs columns. Inline answers use the ranking summary instead.',
 'columns/inline':'Reading columns need width. Inline answers use the ranking summary instead.',
 'kanban/inline':'Lanes need width and movement in two directions. Inline answers use the checklist instead.'
}
const UNSUPPORTED_DOMAIN_NOTE='This instrument has no records in that fixture. It is not filled with invented data.'

const Catalogue={
 SOURCES,FAMILIES,CLUSTERS,NODES,PATTERNS,INSTRUMENTS,LANGUAGES,PLACEMENT_NOTES,UNSUPPORTED_DOMAIN_NOTE,
 family:id=>FAMILIES.find(f=>f.id===id),pattern:n=>PATTERNS.find(p=>p.n===+n),node:id=>NODES.find(x=>x.id===id),
 instrument:id=>INSTRUMENTS.find(i=>i.id===id),
 rep:(inst,rep)=>{const i=INSTRUMENTS.find(x=>x.id===inst);return i&&i.reps.find(r=>r.id===rep)},
 // Instruments for a family, primary ones first (the family is their first family).
 instrumentsFor:family=>INSTRUMENTS.filter(i=>i.families.includes(family)).sort((a,b)=>(a.families[0]===family?0:1)-(b.families[0]===family?0:1)),
 patternsFor:family=>PATTERNS.filter(p=>p.families.includes(family)),
 supports:(inst,rep,placement,domain)=>{const i=INSTRUMENTS.find(x=>x.id===inst),r=i&&i.reps.find(x=>x.id===rep);return !!(r&&r.placements.includes(placement)&&(!domain||i.domains.includes(domain)))},
 // Every supported specimen route. Tests discover coverage from this list so an omission fails.
 routes(){const out=[];for(const i of INSTRUMENTS)for(const r of i.reps)for(const p of r.placements)for(const d of i.domains)out.push({inst:i.id,rep:r.id,placement:p,domain:d});return out},
 // Reference integrity. Returns a list of problems; empty means every foreign key resolves.
 validate(){const bad=[],fam=new Set(FAMILIES.map(f=>f.id)),nodes=new Set(NODES.map(n=>n.id)),pats=new Set(PATTERNS.map(p=>p.n))
  if(FAMILIES.length!==18)bad.push('expected 18 families, found '+FAMILIES.length)
  if(PATTERNS.length!==24)bad.push('expected 24 patterns, found '+PATTERNS.length)
  if(NODES.length!==33)bad.push('expected 33 node types, found '+NODES.length)
  for(const p of PATTERNS){for(const f of p.families)if(!fam.has(f))bad.push('pattern '+p.n+' → unknown family '+f);for(const n of p.nodes)if(!nodes.has(n))bad.push('pattern '+p.n+' → unknown node '+n)
   if(p.kind==='form'&&!p.example)bad.push('form pattern '+p.n+' has no working example')
   if(p.example){const [i,r]=p.example.split('/');if(!Catalogue.rep(i,r))bad.push('pattern '+p.n+' example '+p.example+' does not resolve')}}
  for(const i of INSTRUMENTS){for(const f of i.families)if(!fam.has(f))bad.push(i.id+' → unknown family '+f);for(const n of i.nodes)if(!nodes.has(n))bad.push(i.id+' → unknown node '+n);for(const n of i.patterns)if(!pats.has(n))bad.push(i.id+' → unknown pattern '+n)}
  for(const f of FAMILIES)if(!INSTRUMENTS.some(i=>i.families.includes(f.id)))bad.push('family '+f.id+' has no working instrument')
  return bad}
}
if(typeof module!=='undefined')module.exports=Catalogue

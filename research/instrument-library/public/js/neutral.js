// First custom study. Keep the three complete catalogue languages and the pilot separate.
'use strict'
const studyOrder=['Basic','Neutral','Teenage','Apple']
const studyLanguages=id=>['conversation','comparison','tasks','evidence'].includes(id)?studyOrder:LANGS
const languageNote=l=>l==='Neutral'?'First custom study · reading and emphasis':Catalogue.LANGUAGES.find(x=>x.id===l).note

function studyInstrument(props){
 if(props.lang!=='Neutral')return instrument(props)
 const el=instrument({...props,lang:'Basic'})
 return neutralDetails(el)
}
function neutralThread(tool,openTool){
 return neutralDetails(thread('Basic','concert','full',{attach:legacyAttach('Neutral',tool,openTool),instrument:tool}))
}
function neutralDetails(el){
 el.dataset.lang='Neutral'
 for(const p of el.querySelectorAll('.turn.assistant > p')){
  const text=p.textContent, end=text.search(/[.!?](?: |$)/)
  if(end>0&&end<95)p.replaceChildren(h('strong',{},text.slice(0,end+1)),text.slice(end+1))
 }
 for(const detail of el.querySelectorAll('.saw,.b-help')){
  const box=h('details',{class:'n-details'},h('summary',{},detail.matches('.saw')?'Board changes':'How scores are calculated'))
  detail.replaceWith(box); box.append(detail)
 }
 const label=el.querySelector('.conv-head h2')
 if(label)label.textContent=el.dataset.domain==='hermes'?'Riverside handover':'Concert planning'
 const save=el.querySelector('[data-cid="comparison.save"]'),m=C()
 if(save&&m.choice&&m.choice.venueId===m.selected&&m.choice.weight===m.weight){
  save.textContent='Saved ✓'
  save.setAttribute('aria-disabled','true')
  save.className='basic-button quiet n-saved'
  save.addEventListener('click',e=>e.stopImmediatePropagation(),true)
 }
 return el
}
function readingButton(){
 return h('button',{type:'button','data-cid':'neutral.read',class:'basic-button quiet small','aria-pressed':String(!!ui.reading),
  onclick:()=>{ui.reading=!ui.reading;render('neutral.read')}},ui.reading?'Show Studio':'Reading mode')
}

const sources={
 openai:['OpenAI · UI guidelines','https://developers.openai.com/plugins/concepts/ui-guidelines','Keep the inline object small enough to read in the flow of an answer.'],
 kit:['OpenAI · Apps SDK UI','https://github.com/openai/apps-sdk-ui','Compare familiar button and input anatomy. The HTML controls here remain local.'],
 claude:['Claude · Artifacts','https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them','Keep the working object reachable beside its conversation.'],
 details:['GOV.UK · Details','https://design-system.service.gov.uk/components/details/','Move occasional detail behind a disclosure. Keep essential facts in sight.'],
 dialog:['W3C · Modal dialogs','https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/','Keep focus inside this note until it closes, then return to the opener.'],
 basic:['Effect UI · Basics','https://github.com/blackmath88/effect-ui/pull/2','Preserve familiar control behaviour and host-owned values.'],
 teenage:['Teenage Wasteland · Principles','https://github.com/blackmath88/foldkit-teenage-wasteland/blob/main/docs/02-principles.md','Use seams and fixed controls to communicate physical grouping.'],
 apple:['Blackboard · Apple study','https://github.com/blackmath88/blackboard-nextgenui/issues/41','Keep the source turn available when the working surface opens.'],
 atlas:['Blackboard · Morphology','https://github.com/blackmath88/blackboard-nextgenui/blob/main/research/surround-16/MORPHOLOGY.md','Choose a form by the question and preserve identity between views.'],
 trust:['Blackboard · Trust study','https://github.com/blackmath88/blackboard-nextgenui/issues/44','Test whether an explained and reversible change is easier to follow.']
}
const neutralNotes={
 conversation:['The answer comes first','The first short sentence carries emphasis. A small user bubble separates turns while repeated speaker headings stay available to assistive technology. Board revisions are one disclosure away.','Can you find the reason for the change without losing your place?',['openai','claude','details']],
 comparison:['A leader is not a decision','Rank and score show the calculated result. The selection marker records your pick. The saved line remembers a separate snapshot. Once the choice and weight match it, the action quiets down.','Choose the runner-up, save it, then move the weight. Can you tell which choice still stands?',['details','basic']],
 tasks:['Different views, one task','The list exposes status, the checklist favours completion, and columns group work by stage. The controls update the same task ID, so moving between views does not duplicate work.','Move one task and reopen the checklist. Is the new state clear without relying on colour?',['kit','atlas']],
 evidence:['Keep disagreement visible','Source labels and conflicting claims belong in the working view. A quieter layout should never imply that the higher or lower estimate has been accepted.','Can you identify both estimates and tell whether anyone resolved the disagreement?',['details','trust']]
}
function designButton(part,slot){
 return h('button',{type:'button',class:'basic-button quiet small n-why','aria-haspopup':'dialog',
  onclick:e=>showDesign(part,slot,e.currentTarget)},'Why this design?')
}
function showDesign(part,slot,opener){
 const ref=snapshot(part,fb.target[slot])
 const id=fb.targetCtx[slot]?.instrument||(part==='Conversation'?'conversation':ref.instrument||ref.tool?.toLowerCase())
 const def=id&&Catalogue.instrument(id), lang=ref.language
 const concept=lang==='Neutral'&&neutralNotes[id]
 const [title,reason,test,refs]=concept||[
  def?.name||'Review the workspace',
  def?[def.question,def.why,def.useWhen?'Use this when '+def.useWhen.charAt(0).toLowerCase()+def.useWhen.slice(1):''].join(' '):
   'Choose the representation that answers the current question. Keep the source, action and reason for a change reachable. Pick a control in the review area to inspect its context.',
  def?.avoidWhen&&def.avoidWhen!=='—'?'Check this limit — '+def.avoidWhen:'Can you find the action and get back to the answer without losing work?',
  ['atlas','trust']]
 const dialog=h('dialog',{class:'design-note','aria-labelledby':'design-title'})
 const heading=h('h2',{id:'design-title',tabindex:'-1'},title)
 const close=()=>dialog.close()
 const ids=new Set([...refs,({Basic:'basic',Teenage:'teenage',Apple:'apple',Neutral:'basic'})[lang],'dialog'].filter(Boolean))
 dialog.append(h('div',{class:'n-top'},h('small',{},[lang,def?.name,part==='Conversation'?'thread':ref.representation,ref.placement].filter(Boolean).join(' / ')||'Instrument Studio'),
 h('button',{type:'button',class:'basic-button quiet small',onclick:close},'Close')),
 heading,h('p',{},reason))
 if(ref.control){
  dialog.append(h('code',{},ref.control))
  const controlNotes=[
   ['comparison.weight','Drag to compare provisional scores. Only the final value belongs in the conversation. Try several changes before asking why.'],
   ['comparison.select','A manual pick can disagree with the computed ranking. Selecting a row should never save it for you.'],
   ['comparison.save','Saving records the chosen venue and weight at this instant. A new ranking must not rewrite that record.'],
   ['tasks.check','A checkbox compresses three states into two. Unchecking should restore the previous stage so work in progress is not lost.'],
   ['tasks.move','A keyboard move must reach the same stage as a drag. Check where focus lands after the move.'],
   ['conversation.composer','The draft belongs to the writer. It must remain editable until they explicitly send it.'],
   ['conversation.context','This line previews which committed edits the next answer can use. A draft or private note should never appear here.']
  ]
  const match=controlNotes.find(([prefix])=>ref.control.startsWith(prefix))
  if(match)dialog.append(h('h3',{},'This control'),h('p',{},match[1]))
 }
 if(def?.preserve?.length)dialog.append(h('h3',{},'What stays the same'),h('p',{},def.preserve.map(k=>k.replaceAll('.', ' ').replace(/\bid$/,'ID')).join(' · ')))
 dialog.append(h('h3',{},'What to try'),h('p',{},test),h('h3',{},'References and influences'),
 h('ul',{},[...ids].map(k=>{const [name,url,why]=sources[k];return h('li',{},h('a',{href:url,target:'_blank',rel:'noopener noreferrer'},name+' ↗'),h('p',{},why))})),
 h('button',{type:'button',class:'basic-button secondary',onclick:()=>{dialog.feedback=true;close()}},'Write feedback'))
 document.body.append(dialog)
 dialog.addEventListener('close',()=>{dialog.remove();(dialog.feedback?document.getElementById('note-'+part):opener)?.focus()},{once:true})
 dialog.showModal();heading.focus()
}

// Offline catalogue. Keys describe work, never provider assignment IDs.
const groups = [
['presentation', 'Build the same venue experience in one HTML page. Conversation in the centre, accepted knowledge left, contextual instrument right. Inline figure can lift, compact, pin and dismiss with return focus. Compare desktop, 960px and 375px.', [
'Neutral baseline. Restore accepted R1 under revised evidence. Handle damaged records.',
'Plum presentation. Keep decision status legible without hue, keep the reading column stable during expansion.',
'Glass presentation. Test contrast over three backgrounds, reduced transparency and opaque fallback.']],
['instrument', 'Return a standalone ES module, equivalent text or table and runnable HTML example. Keep entity selection across views. Implement preview, apply, undo, revision changes and rejection of stale actions.', [
'Comparison. Compute weighted totals and every nearest strict reversal with an exhaustive separate oracle. Handle ties and zero weights.',
'Relationships. Follow an affected invitation from venue to event to document. Explain cycles and missing links.',
'Time. Move a day on an itinerary. Preserve dependencies across closure and undo.',
'Hierarchy. Expand a file tree and track stable identity through rename and move. Handle a missing ancestor.',
'Spatial layout. Link stops on a schematic map to itinerary rows. Test coincident locations without external tiles.',
'Process. Step through reconnect and replay. A duplicate completion must not advance twice.',
'Evidence. Link an excerpt to its original revision. Compare later text, withhold withdrawn content and retain permitted provenance.',
'Planning. Shift a milestone four weeks, highlight dependent claims and preview a document diff. Explicit confirmation only.',
'Numerical uncertainty. Show ranges and missing values. Distinguish a tie from insufficient information. Explain sensitivity.',
'Technical explanation. Replay requests across two named objects. Show a lost reply, committed write and idempotent retry.']],
['scenario', 'Deliver one playable HTML journey and reusable fixture with initial question, hands-on edit, elliptical follow-up, disruption, recovery, and next-day reopening. Supply expected before and after data and model input. No provider calls.', [
'Bicycle. Choose between three commuter bikes. Change hill vs price weights to reverse the recommendation. Handle an exact tie and undo.',
'Holiday. Move a museum visit on a linked itinerary and schematic map. A closure invalidates one day. Keep the remaining bookings.',
'Hardware. Swap a board in a compatibility matrix. Missing connector data must stay unknown.',
'Durable Objects. Replay a named request after losing its response. Explain why no second write appeared.',
'Software planning. Delay the pilot by four weeks. Identify the outdated line in a handout and offer a reversible revision.',
'Codebase. Trace a dependency to a pinned fictional commit. A rename changes the current path while the citation survives.',
'Organisational change. Filter fictional stakeholder groups and revise an intervention. A restricted group must not appear in summaries or counts.',
'Accessibility. Compare a chart with two descriptions that pass syntax checks. Flag the reversed trend for human review.',
'Literature. Link an invented claim to conflicting excerpts. Withdraw one source and reconsider the claim without exposing its text.',
'Portfolio. Prioritise projects under a shared resource limit. Revoke one project and recompute without leaking its name or counts.']],
['continuity','Build an offline JS module with an inspectable event trace, synthetic HTML inspector, reload and negative tests. Treat visibility and approval as separate facts.',[
'Chat isolation. Bound prior turns to the active chat and include the last allowed applied delta. Filter withdrawn replies and private notes from other chats.',
'Project contribution. Share exactly one excerpt to a second chat. Preserve its revision and unresolved objection. Removing the pane preserves the decision.',
'Living document. Link venue to an invitation. A revision proposes an explicit diff. Reject stale approval from a second tab.',
'Portfolio. Derive an optional minimal activity summary across permitted projects. Revoke one and recompute without exposing hidden activity.',
'Preference. Preview a reading preference for another project. Approve, inspect, revoke and export a selected-only Markdown profile. No hidden inferred permissions.']],
['selection','Implement a pure JS selector returning a registered instrument ID, reason and confidence or none. Supply a runner with JSON input and example outputs. Do not choose from arbitrary code. Include ambiguous prompts and dismissal.',[
'Deterministic rules. Distinguish a request to compare venues from an unrelated greeting. Show why the decision was made.',
'Model interface. Use an injected fake proposer and schema checks. Unknown IDs, invalid action arguments and timeout leave chat usable.',
'Hybrid. Compare rule and proposal agreement. Ask when ambiguous. Do not promote a preview or reopen a dismissed panel.',
'Reviewed preferences. Rank useful representations only after explicit consent. Removal resets the choice. Do not export private activity.']],
['challenge','Deliver executable browser or Node tests with a minimal reproduction, seeded defect, corrected variant and observable results. Include a human-readable failure explanation.',[
'Scale. Generate 10, 100 and 1000 chats. Measure cold restore, search, return to turn and dropped edits. Exclude setup time.',
'Mobile. Exercise 320, 375, 768, 960 and 1440px. Keep a draft and focused turn when a comparison opens and collapses.',
'Keyboard. Trace tab order, escape, focus restoration, table selection and status announcements without pointer input.',
'Motion. Compare lift and recede with reduced motion. Keep named origin, selected option and scroll anchor.',
'Interrupted commits. Stop after persistence but before acknowledgement. Retry once, change revision and reject stale acceptance.',
'Offline. Reopen a decision with missing, withdrawn and malformed evidence. Preserve local drafts and do not fabricate a ranking.']],
['review','Return an independent evaluation kit with fixtures, expected outcomes, runnable checks where applicable and explicit unknowns. Do not claim to review unseen software.',[
'Numerical review. Implement an exhaustive integer oracle independent of any supplied ranker. Detect rounded-score ties and missed equal-distance alternatives.',
'Disclosure review. Invent two isolated projects and chats. Test model payload, table, source pane, export and restore after withdrawal.',
'Visual review. Design a repeatable layout measurement harness for the same journey across three treatments. Separate measured geometry from human preference.',
'Blind trial. Deliver participant sheet, observer-only key and JSON log validator. Measure first wrong turn, prediction and recovery without disclosing solutions.']]
]
const fixture='Invented concert. Price and quiet are higher-is-better ratings out of 5. R1 Old Mill (5,2), Harbour Hall (2,5). R2 changes Harbour price to 4. Integer weights 0 to 3. Compare exact weighted sums. Both zero means no basis. Accepted R1 stays pinned. An active source may be withdrawn. The latest train is an unresolved question. Use domain-specific invented equivalents outside the concert.'
const contract='Candidate boundary: {version:1, projectId, chatId, turnId, figureId, revision, selection, applied, preview}. Actions have id, kind, target, expectedRevision and input. Emit an applied change with before, after and source references. Never treat preview as committed. A manual change is a contribution to the next turn. The human alone accepts. Unknown actions fail closed.'
const jobs=groups.flatMap(([kind,brief,items],g)=>items.map((task,i)=>({key:'BB0'+(g+1)+'/'+String(i+1).padStart(2,'0'),kind,brief,task})))
function render(j){return ['Synthetic Blackboard study · '+j.key+' · '+j.kind,j.task,j.brief,fixture,contract,'Return complete reviewable source files, local entry point, exact reproduction commands, tests, observed results and limitations. Use plain HTML/CSS and ES modules with Node built-ins. No network, external fonts, live accounts, repository access, credentials, installation scripts, uploads or deployment. Include the essential source in the response if an artifact cannot be returned. Label simulated behaviour. Never invent human feedback.'].join('\n\n')}
const [key,...extra]=process.argv.slice(2)
if(key==='list') console.log(jobs.map(j=>j.key+' '+j.task).join('\n'))
else if(key==='check'){
 if(jobs.length!==42||new Set(jobs.map(j=>j.key)).size!==42||new Set(jobs.map(render)).size!==42) throw Error('catalogue mismatch')
 console.log('42 distinct briefs, offline only')
} else {
 const job=jobs.find(j=>j.key===key)
 if(!job||extra.length){console.error('Use list, check or a slot such as BB03/01');process.exitCode=2}
 else console.log(render(job))
}

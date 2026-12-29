// Run with: node test.js   (plain Node, no dependencies)
// Loads the exact core script embedded in index.html and checks calculations and intent matching.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('core script not found in index.html'); process.exit(1); }
const sandbox = {}; vm.createContext(sandbox); vm.runInContext(m[1] + ';this.Core=Core;', sandbox);
const Core = sandbox.Core; Core.setToday('2026-12-29');
const I = Core.I, clone = Core.clone;

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log('FAIL  ' + name); } }
function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + '  (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function near(a, b, tol, name) { ok(Math.abs(a - b) <= tol, name + '  (got ' + a + ', want ' + b + ' ±' + tol + ')'); }

/* ---------------- intent matching ---------------- */
const SHOULD = {
  compare: ['Should I rent the loft or the flat?', 'Compare three laptops for me', 'Which is better, the train or the car?', 'Help me weigh up the options', 'pros and cons of moving to Bern', 'I need to decide between two job offers'],
  relations: ['Who knows whom in the festival crew?', 'Map the stakeholders for me', 'How are these people connected?', 'Show me the relationships between the topics', 'who reports to whom in our team'],
  time: ['The deadline is March 1, when do I have to start?', 'Plan backwards from the launch date', 'Work back from the due date', 'How much time do I have before the exhibition opens?', 'When should I start writing the report?'],
  hierarchy: ['Break this goal into parts', 'Can you decompose my thesis?', 'What are the sub-goals of moving house?', 'Split the project into pieces', 'help me structure my goal'],
  space: ['How should I arrange my living room?', 'Where should I put the desk?', 'Lay out the furniture in the studio', 'Draw a floor plan for the workshop', 'Will the sofa fit in the room'],
  process: ['Where is the bottleneck?', 'Why is our order process so slow?', 'The workflow keeps getting stuck', 'How do we improve throughput in the kitchen?', 'Orders are piling up at packing'],
  evidence: ['Is it true that coffee dehydrates you?', "What's the evidence for remote work productivity?", 'Check this claim for me', 'Sources for and against the four-day week', 'Is there data on this or is it a myth?'],
  plan: ['I have too many tasks this week', 'What fits in my week?', "I'm overloaded, what can I drop?", 'Plan my capacity for the sprint', 'Prioritise my to-do list'],
  uncertainty: ['How much will the renovation cost?', 'Give me a range for the budget', 'Best case and worst case for the trip', "I'm unsure about the estimate", 'How likely is it that we stay within budget?'],
  mechanism: ['How do bicycle gears work?', 'Explain the gears on my bike', 'What does the derailleur do?', 'Why is pedalling easier in a low gear?', 'What cadence should I ride at?']
};
for (const id in SHOULD) SHOULD[id].forEach(t => { const r = Core.route(t, {}); eq(r.type === 'open' ? r.id : r.type, id, 'opens ' + id + ': "' + t + '"'); });
ok(Object.values(SHOULD).every(a => a.length >= 4), 'at least four phrasings per instrument');

// should NOT open an instrument
const SIMPLE = ['hello', 'Thanks!', 'what time is it', 'What is this?', 'how are you', 'what can you do', 'what day is it today', 'ok'];
SIMPLE.forEach(t => eq(Core.route(t, {}).type, 'simple', 'simple answer, no instrument: "' + t + '"'));
const UNKNOWN = ["What's the weather tomorrow?", 'Tell me a joke', 'Who won the match last night?', 'The meeting is at 3', 'I compared notes with Anna yesterday', 'Can you arrange a meeting with Tom?', 'My bike is red', 'Is there room for dessert?', 'Process this file', 'The mountain range looks beautiful', "I'm short on time", 'Translate this into French'];
UNKNOWN.forEach(t => eq(Core.route(t, {}).type, 'unknown', 'honest unknown, no instrument: "' + t + '"'));

// meta questions
const last = { id: 'compare', before: I.compare.seed(), after: I.compare.seed() };
eq(Core.route('Why?', {}).type, 'nochange', '"Why?" with no change yet');
eq(Core.route('Why?', { last }).type, 'why', '"Why?" after a change');
eq(Core.route('why did that change', { last }).type, 'why', '"why did that change"');
eq(Core.route('What changed?', { last }).type, 'changed', '"What changed?"');
eq(Core.route("what's different now", { last }).type, 'changed', '"what\'s different now"');
eq(Core.route('why is our order process so slow', { last }).id, 'process', 'a why-question about a new subject opens that subject');
eq(Core.route('undo', {}).type, 'undo', 'undo command');
eq(Core.route('close it', {}).type, 'close', 'close command');
eq(Core.route('accept', {}).type, 'accept', 'accept command');
eq(Core.route('reopen compare', {}).explicit, true, 'explicit reopen');
eq(Core.route('compare these', { available: ['time'] }).type, 'unknown', 'respects available instruments');

/* ---------------- calculations ---------------- */
// Compare
{ const d = I.compare.seed(), c = I.compare.calc(d);
  eq(c.max, 60, 'compare max points = sum(weights)*5');
  eq(c.rows.map(r => r.pts), [8 + 15 + 12 + 4, 16 + 9 + 12 + 6, 20 + 9 + 6 + 10], 'compare weighted points');
  eq(c.ranked[0].name, 'Riehen room', 'compare leader');
  const a = clone(d); a.criteria[0].w = 1; const ca = I.compare.calc(a);
  eq(ca.ranked[0].name, 'Kleinbasel loft', 'compare leader flips when rent weight drops');
  ok(/Rent weight 4 → 1/.test(I.compare.changed(d, a)), 'compare "what changed" names before and after');
  ok(/Rent/.test(I.compare.why(d, a)) && /−12/.test(I.compare.why(d, a)), 'compare "why" cites the real gap contribution before');
}
// Relations
{ const d = I.relations.seed(), c = I.relations.calc(d);
  eq(c.central.name, 'Lina', 'relations most connected'); eq(c.isolated.map(n => n.name), ['Sara'], 'relations isolated');
  eq(I.relations.path(d, 'n5', 'n4').map(id => I.relations.name(d, id)), ['Aylin', 'Mei', 'Lina', 'Tomás', 'Jonas'], 'relations shortest path');
  const plus = clone(d);
  plus.nodes.push({id:'extra', name:'Tina', x:30, y:40});
  ok(/Added Tina/.test(I.relations.changed(d, plus)), 'describe addition');
  ok(/Tina absent → 0/.test(I.relations.why(d, plus)), 'new isolated person');
  ok(/Removed Tina/.test(I.relations.changed(plus, d)), 'describe removal');
  ok(/Tina 0 → absent/.test(I.relations.why(plus, d)), 'removed isolated person');
  eq(c.components, 2, 'relations components');
  const a = clone(d); a.links.push({ a: 'n7', b: 'n3', kind: 'knows' });
  eq(I.relations.calc(a).components, 1, 'linking Sara joins the network');
  ok(/Sara 0 → 1/.test(I.relations.why(d, a)), 'relations why reports degree change');
}
// Time
{ const d = I.time.seed(); d.deadline = '2027-02-12'; const c = I.time.calc(d, Core.dayNum('2026-12-29'));
  eq(c.total, 40, 'time total = tasks + buffer');
  eq(Core.isoOf(c.startBy), '2027-01-03', 'time latest start = deadline - buffer - all days');
  eq(c.slack, 5, 'time slack from today');
  eq(Core.isoOf(c.rows[4].end), '2027-02-08', 'time last task ends at deadline - buffer');
  const a = clone(d); a.tasks[1].days = 20; const ca = I.time.calc(a, Core.dayNum('2026-12-29'));
  eq(ca.slack, -3, 'time lengthening a task makes you late');
  ok(/40 to 48 days/.test(I.time.why(d, a)), 'time why explains with totals');
  const r = clone(d); r.tasks.reverse(); eq(I.time.calc(r).startBy, c.startBy, 'time reordering does not move the latest start');
}
// Hierarchy
{ const H = Core.H, d = I.hierarchy.seed(), it = d.items;
  eq(H.rollup(it)[0], 30, 'hierarchy roll-up total'); eq(H.rollup(it)[1], 5, 'hierarchy branch total');
  const up = H.moveUp(it, 7); eq(up.slice(4, 7).map(x => x.id), ['h7', 'h8', 'h9'], 'hierarchy move up swaps whole subtrees');
  eq(H.rollup(up)[0], 30, 'hierarchy moving keeps the total');
  const dn = H.moveDown(it, 1); eq(dn[1].id, 'h4', 'hierarchy move down');
  const ind = H.indent(it, 4); eq(ind[4].depth, 2, 'hierarchy indent'); eq(ind[5].depth, 3, 'hierarchy indent carries children');
  eq(H.rollup(ind)[1], 14, 'hierarchy indented branch rolls into previous sibling');
  const out = H.outdent(it, 2); eq(out.map(x => x.id).slice(1, 4), ['h1', 'h3', 'h2'], 'hierarchy outdent moves after its former parent\'s subtree');
  eq(out[3].depth, 1, 'hierarchy outdent depth'); eq(H.rollup(out)[0], 30, 'hierarchy outdent keeps total');
  eq(H.indent(it, 1), it, 'hierarchy cannot indent first child');
}
// Space
{ const d = I.space.seed(), c = I.space.calc(d);
  eq(c.conflicts.map(x => x.text), ['Armchair blocks the door swing'], 'space finds door conflict');
  const a = clone(d); a.items[3].x = 200; a.items[3].y = 300; eq(I.space.calc(a).conflicts.length, 0, 'space moving armchair resolves conflict');
  const b = clone(d); b.items[4].x = 150; b.items[4].y = 60; ok(I.space.calc(b).conflicts.some(x => /Sofa overlaps Table/.test(x.text)), 'space detects overlap');
  const o = clone(d); o.items[2].x = 500; ok(I.space.calc(o).conflicts.some(x => x.kind === 'outside'), 'space detects wall');
  eq(I.space.overlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false, 'space touching edges do not overlap');
}
// Process
{ const d = I.process.seed(), c = I.process.calc(d);
  eq(c.throughput, 10, 'process throughput = min capacity'); eq(c.bottleneck.name, 'Pack', 'process bottleneck'); eq(c.queue, 4, 'process queue growth');
  const a = clone(d); a.stations[3].people = 2; a.bench = 0; const ca = I.process.calc(a);
  eq(ca.throughput, 15, 'process adding a packer moves throughput'); eq(ca.bottleneck.name, 'Prepare', 'process bottleneck moves');
  ok(/Pack went from 10 to 20/.test(I.process.why(d, a)), 'process why names old and new capacity');
  eq(ca.people, c.people, 'process conserves people');
}
// Evidence
{ const d = I.evidence.seed(), c = I.evidence.calc(d);
  eq([c.pro, c.con, c.score], [4.5, 2, 2.5], 'evidence balance with doubt halving'); eq(c.verdict, 'leaning supported', 'evidence verdict');
  const a = clone(d); a.claims[0].sources[0].doubt = true; const ca = I.evidence.calc(a);
  eq(ca.score, 1, 'evidence doubting the strongest source'); ok(/\+3 → \+1.5/.test(I.evidence.why(d, a)), 'evidence why cites the source weight change');
  const f = clone(d); f.claims[0].sources[2].side = 1; eq(I.evidence.calc(f).verdict, 'well supported', 'evidence flipping a source');
}
// Plan
{ const d = I.plan.seed(), c = I.plan.calc(d);
  eq(c.used, 28, 'plan used hours'); eq(c.out.map(t => t.name), ['Read applications'], 'plan overflow');
  eq(c.order.slice(0, 2).map(t => t.name), ['Grant report', 'Team 1:1s'], 'plan musts first');
  const a = clone(d); a.capacity = 24; const ca = I.plan.calc(a);
  eq(ca.out.map(t => t.name), ['Budget review', 'Read applications', 'Inbox zero'], 'plan smaller capacity pushes more out');
  ok(/Budget review needs 3 h but only 1 h was left/.test(I.plan.why(d, a)), 'plan why with the real remaining hours');
  const m = clone(d); m.capacity = 10; ok(I.plan.calc(m).overbooked, 'plan detects overbooked musts');
}
// Uncertainty
{ const d = I.uncertainty.seed(), c = I.uncertainty.calc(d), c2 = I.uncertainty.calc(d);
  eq(c.p50, c2.p50, 'uncertainty is deterministic (seeded)');
  const meanExp = d.items.reduce((s, x) => s + (x.low + x.mode + x.high) / 3, 0);
  near(c.mean, meanExp, 250, 'uncertainty mean ≈ sum of triangular means');
  ok(c.p10 < c.p50 && c.p50 < c.p90, 'uncertainty percentiles ordered');
  ok(c.p10 > c.lowSum && c.p90 < c.highSum, 'uncertainty combined spread is narrower than all-low to all-high');
  ok(c.p50 > c.likelySum, 'uncertainty right-skewed ranges push the median above the sum of likely values');
  const a = clone(d); a.items[3].high = 12000; ok(I.uncertainty.calc(a).p90 > c.p90, 'uncertainty wider range raises P90');
  near(Core.triangular(0.5, 0, 5, 10), 5, 1e-9, 'triangular median of symmetric range');
}
// Mechanism
{ const d = I.mechanism.seed(), g = I.mechanism.gear(d, 0, 4);
  eq([g.front, g.rear, g.ratio], [50, 17, 2.94], 'mechanism ratio'); eq(g.dev, 6.19, 'mechanism development'); eq(g.speed, 29.7, 'mechanism speed at cadence');
  ok(I.mechanism.gear(d, 0, 10).cross && I.mechanism.gear(d, 1, 0).cross && !g.cross, 'mechanism cross-chaining');
  const a = clone(d); a.r = 7; ok(/less force/.test(I.mechanism.why(d, a)) && /2.94/.test(I.mechanism.why(d, a)) && /2.08/.test(I.mechanism.why(d, a)), 'mechanism why uses actual ratios');
  eq(I.mechanism.calc(d).all.length, 22, 'mechanism 22 combinations');
}
/* explain() dispatch + every instrument has a text view and its numbers agree with the headline */
for (const id in I) {
  const d = I[id].seed(); ok(I[id].text(d).length > 0, id + ' has a text view');
  ok(typeof I[id].headline(d) === 'string' && I[id].decision(d).length > 0, id + ' headline/decision');
  ok(/Nothing/.test(I[id].changed(d, clone(d))), id + ' "what changed" with no change');
}
eq(Core.explain('why', null).slice(0, 7), 'Nothing', 'explain without change');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as engines from '../assets/engines.mjs';
import * as data from '../assets/data.mjs';
import * as feedback from '../assets/feedback.mjs';
import * as instruments from '../instruments/instruments.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_06 = path.resolve(__dirname, '..');

function walkFiles(dir, extFilter = null) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, extFilter));
    } else if (!extFilter || extFilter(full)) {
      out.push(full);
    }
  }
  return out.sort();
}

function rel06(absPath) {
  return path.relative(ROOT_06, absPath).split(path.sep).join('/');
}

/* ══════════════════════════════════════════════════════════════════════════
   1. MODULE EXPORTS & SYNTAX CONTRACTS
   ══════════════════════════════════════════════════════════════════════════ */
test('1. Exact exports of engines.mjs, data.mjs, feedback.mjs, and instruments.mjs', () => {
  const expectedEngines = [
    'nestRadii', 'F', 'ICON', 'DM', 'SEG', 'SR', 'seg7', 'setSeg',
    'ticks', 'encHtml', 'wireEnc', 'wireVF', 'wireHF', 'wireSlot',
    'AU', 'blip', 'arp', 'NOTES', 'initShellControls',
  ];
  for (const key of expectedEngines) {
    assert.ok(key in engines, `engines.mjs missing export "${key}"`);
  }

  const expectedData = [
    'DOMAINS', 'computeRankings', 'computeSchedule', 'computeSensitivityMap',
    'computeDependencyGraph', 'generateDeterministicReply',
    'createWasteboardStore', 'parseIsoDate', 'addDaysIso', 'diffDaysIso',
    'formatShortDate', 'formatFullDate',
  ];
  for (const key of expectedData) {
    assert.ok(key in data, `data.mjs missing export "${key}"`);
  }

  const expectedFeedback = [
    'STORAGE_KEY', 'loadFeedback', 'saveFeedback', 'isItemPopulated',
    'getFeedbackSummary', 'renderFeedbackBar', 'wireFeedbackBars',
    'updateFeedbackBadges', 'exportFeedbackJson', 'copyFeedbackJson',
    'openFeedbackModal',
  ];
  for (const key of expectedFeedback) {
    assert.ok(key in feedback, `feedback.mjs missing export "${key}"`);
  }

  const expectedInstruments = [
    'INSTRUMENT_META',
    'mountDecisionMixer',
    'mountEvidenceInspector',
    'mountTimelineSequencer',
    'mountTaskRegister',
    'mountRoutingBoard',
    'mountCommunicationReceiver',
    'mountContextMeter',
    'mountScenarioController',
    'mountDependencyPatchBay',
    'mountProjectMemory',
  ];
  for (const key of expectedInstruments) {
    assert.ok(key in instruments, `instruments.mjs missing export "${key}"`);
  }
  assert.equal(instruments.INSTRUMENT_META.length, 10, 'INSTRUMENT_META must define all 10 flagship devices');
  for (const meta of instruments.INSTRUMENT_META) {
    assert.equal(
      typeof instruments[meta.mountKey],
      'function',
      `instruments.mjs mountKey "${meta.mountKey}" must be a function`
    );
  }
});

/* ══════════════════════════════════════════════════════════════════════════
   2. DATA STORE INVARIANTS (BOTH DOMAINS, MATH, GOVERNANCE, TWO-WAY SYNC)
   ══════════════════════════════════════════════════════════════════════════ */
test('2a. Exact ranking math across both synthetic domains (learning-platform & concert-venue)', () => {
  // Domain 1: Autumn Learning Platform
  const store = data.createWasteboardStore('learning-platform');
  let ranks = store.getRankings();
  assert.deepEqual(
    ranks.map((r) => [r.id, r.score, r.baselineScore, r.delta]),
    [
      ['harbor', 75, 75, 0],
      ['lumen', 70, 70, 0],
      ['kiln', 65, 65, 0],
    ]
  );

  // Increase Teaching UX weight to ×3 -> Lumen jumps to #1 (80, +10 vs baseline 70)
  store.setWeight('teaching', 3);
  ranks = store.getRankings();
  assert.equal(ranks[0].id, 'lumen');
  assert.equal(ranks[0].score, 80);
  assert.equal(ranks[0].baselineScore, 70);
  assert.equal(ranks[0].delta, 10);
  assert.equal(ranks[1].id, 'harbor');
  assert.equal(ranks[1].score, 70);
  assert.equal(ranks[1].delta, -5);
  assert.equal(ranks[2].id, 'kiln');
  assert.equal(ranks[2].score, 57);
  assert.equal(ranks[2].delta, -8);

  // Domain 2: Autumn Showcase Venue (Basel)
  store.setDomain('concert-venue');
  ranks = store.getRankings();
  assert.deepEqual(
    ranks.map((r) => [r.id, r.score, r.baselineScore, r.delta]),
    [
      ['kaserne', 80, 80, 0],
      ['rhein', 75, 75, 0],
      ['werkstatt', 70, 70, 0],
    ]
  );

  // Emphasise Venue Rent ×5 -> Werkstatt Hof (rent 5/5) climbs to #1 (85, +15)
  store.setWeight('rent', 5);
  ranks = store.getRankings();
  assert.equal(ranks[0].id, 'werkstatt');
  assert.equal(ranks[0].score, 85);
  assert.equal(ranks[0].delta, 15);
  // Rhein: (4*5 + 3 + 5 + 3) / 8 / 5 * 100 = 31 / 40 * 100 = 77.5 -> 78
  assert.equal(ranks[1].id, 'rhein');
  assert.equal(ranks[1].score, 78);
  // Kaserne: (3*5 + 5 + 4 + 4) / 8 / 5 * 100 = 28 / 40 * 100 = 70
  assert.equal(ranks[2].id, 'kaserne');
  assert.equal(ranks[2].score, 70);
});

test('2b. Exact schedule math & immutable baseline across both domains', () => {
  // Domain 1: Learning Platform (Lumen: 10 wk migration, start 2027-03-01, deadline 2027-09-14)
  const store = data.createWasteboardStore('learning-platform');
  let sched = store.getSchedule();
  assert.equal(sched.optionId, 'lumen');
  assert.equal(sched.baseline.goLiveIso, '2027-08-30');
  assert.equal(sched.baseline.marginDays, 15);
  assert.equal(sched.scenario.goLiveIso, '2027-08-30');

  // Pilot +4 wk -> slips to 2027-09-27 (-13d late), baseline MUST stay 2027-08-30
  store.setPilotShift(4);
  sched = store.getSchedule();
  assert.equal(sched.baseline.goLiveIso, '2027-08-30');
  assert.equal(sched.baseline.marginDays, 15);
  assert.equal(sched.scenario.goLiveIso, '2027-09-27');
  assert.equal(sched.scenario.marginDays, -13);
  assert.equal(sched.scenario.onTime, false);

  // Accept parallel training (-3 wk) -> recovers to 2027-09-06 (+8d early), baseline untouched
  store.toggleOverlap('parallelTraining', true);
  sched = store.getSchedule();
  assert.equal(sched.baseline.goLiveIso, '2027-08-30');
  assert.equal(sched.scenario.goLiveIso, '2027-09-06');
  assert.equal(sched.scenario.marginDays, 8);
  assert.equal(sched.scenario.onTime, true);

  // Domain 2: Concert Venue (Kaserne Hall: 8 wk rigging, start 2027-04-19, deadline 2027-10-16)
  store.setDomain('concert-venue');
  sched = store.getSchedule();
  assert.equal(sched.optionId, 'kaserne');
  assert.equal(sched.baseline.goLiveIso, '2027-10-04');
  assert.equal(sched.baseline.marginDays, 12);

  store.setPilotShift(4);
  sched = store.getSchedule();
  assert.equal(sched.baseline.goLiveIso, '2027-10-04');
  assert.equal(sched.scenario.goLiveIso, '2027-11-01');
  assert.equal(sched.scenario.marginDays, -16);

  store.toggleOverlap('parallelTraining', true);
  sched = store.getSchedule();
  assert.equal(sched.baseline.goLiveIso, '2027-10-04');
  assert.equal(sched.scenario.goLiveIso, '2027-10-11');
  assert.equal(sched.scenario.marginDays, 5);
});

test('2c. Pin protection against auto-close & non-authoritative openInstrument', () => {
  const store = data.createWasteboardStore('learning-platform');
  assert.equal(store.isPinned('matrix'), true);
  assert.equal(store.getState().openInstruments.has('matrix'), true);

  // Attempting to auto-close a pinned instrument must fail & preserve it
  assert.equal(store.closeInstrument('matrix'), false);
  assert.equal(store.getState().openInstruments.has('matrix'), true);

  // Inferred open request must not force-open an instrument
  assert.equal(store.openInstrument('routing', { source: 'inferred' }), false);
  assert.equal(store.getState().openInstruments.has('routing'), false);

  // Direct user open succeeds
  assert.equal(store.openInstrument('routing', { source: 'user' }), true);
  assert.equal(store.getState().openInstruments.has('routing'), true);

  // Unpinning allows closing
  assert.equal(store.togglePin('matrix'), false);
  assert.equal(store.closeInstrument('matrix'), true);
  assert.equal(store.getState().openInstruments.has('matrix'), false);
});

test('2d. Governed proposal gating (accept & dismiss)', () => {
  const store = data.createWasteboardStore('learning-platform');
  assert.equal(store.getState().overlaps.parallelTraining, false);
  assert.equal(store.getState().overlaps.earlyMigration, false);

  // Accept parallel training proposal
  assert.equal(store.acceptProposal('prop-parallel-training'), true);
  assert.equal(store.getState().overlaps.parallelTraining, true);
  const accepted = store.getState().proposals.find((p) => p.id === 'prop-parallel-training');
  assert.equal(accepted.status, 'accepted');

  // Dismiss early migration proposal -> never mutates overlaps
  assert.equal(store.dismissProposal('prop-early-migration'), true);
  assert.equal(store.getState().overlaps.earlyMigration, false);
  const dismissed = store.getState().proposals.find((p) => p.id === 'prop-early-migration');
  assert.equal(dismissed.status, 'dismissed');
});

test('2e. Append-only memory snapshots and human-initiated restore', () => {
  const store = data.createWasteboardStore('learning-platform');
  const initialLen = store.getState().memory.length;
  const rev1 = store.getState().memory[0];
  assert.equal(rev1.rev, 1);

  // Mutate state & commit a new snapshot
  store.setWeight('teaching', 4);
  store.setPilotShift(3);
  const committed = store.commitSnapshot('Teaching x4 test', 'Exploring teaching priority');
  assert.equal(store.getState().memory.length, initialLen + 1);
  assert.equal(committed.rev, rev1.rev + initialLen);

  // Restore rev 1 -> restores state AND appends a new rev rather than rewriting history
  const restoredEntry = store.restoreSnapshot(rev1.id);
  assert.ok(restoredEntry);
  assert.equal(store.getState().memory.length, initialLen + 2);
  assert.equal(store.getState().weights.teaching, 1);
  assert.equal(store.getState().pilotShiftWeeks, 0);
  assert.equal(store.getState().selectedOptionId, 'harbor');
  // Original rev 1 entry remains untouched
  assert.equal(store.getState().memory[0].id, rev1.id);
  assert.equal(store.getState().memory[0].label, rev1.label);
});

test('2f. Withheld-edit exclusion in two-way conversation replies', () => {
  const store = data.createWasteboardStore('learning-platform');
  store.setWeight('teaching', 3);
  store.setPilotShift(4);

  assert.equal(store.getState().pendingEdits.length, 2);
  const shiftEdit = store.getState().pendingEdits.find((e) => e.kind === 'shift');
  assert.ok(shiftEdit);

  // Withhold the pilot shift edit before sending
  assert.equal(store.withholdEdit(shiftEdit.id), true);

  const assistantTurn = store.sendUserMessage('Why did that change?');
  assert.ok(assistantTurn);

  const transcript = store.getState().transcript;
  const userTurn = transcript[transcript.length - 2];
  assert.equal(userTurn.role, 'user');
  assert.equal(userTurn.withheldCount, 1);
  assert.equal(userTurn.contextChips.length, 1);
  assert.equal(userTurn.contextChips[0].kind, 'weight');

  // Assistant reply acknowledges withheld exclusion
  assert.match(assistantTurn.text, /1 withheld board edit was excluded/i);

  // Sent edit is cleared, withheld edit remains staged as withheld
  assert.equal(store.getState().pendingEdits.length, 1);
  assert.equal(store.getState().pendingEdits[0].id, shiftEdit.id);
  assert.equal(store.getState().pendingEdits[0].withheld, true);
});

test('2g. 2D sensitivity tipping map (08 Scenario Controller) & atomic human applyScenario', () => {
  const store = data.createWasteboardStore('learning-platform');
  const map = store.getSensitivityMap('teaching', 'cost');
  assert.equal(map.axisX.id, 'teaching');
  assert.equal(map.axisY.id, 'cost');
  assert.equal(map.cells.length, 6);
  assert.equal(map.cells[0].length, 6);
  // At equal weights (1,1) Harbor leads; at teaching=5, cost=0 Lumen leads; at teaching=0, cost=5 Kiln leads
  assert.equal(map.cells[1][1].leaderId, 'harbor');
  assert.equal(map.cells[0][5].leaderId, 'lumen');
  assert.equal(map.cells[5][0].leaderId, 'kiln');
  // Tipping boundary exists
  const boundaryCells = map.cells.flat().filter((c) => c.isBoundary);
  assert.ok(boundaryCells.length >= 6, '2D sensitivity grid must expose real leader tipping boundaries');

  // Explicit human applyScenario commits weights + shift + snapshot atomically while preserving baseline
  const revBefore = store.getState().memory.length;
  const entry = store.applyScenario({
    weights: { cost: 1, ops: 1, teaching: 4, fit: 1 },
    pilotShiftWeeks: 3,
    overlaps: { parallelTraining: true, earlyMigration: false },
  });
  assert.ok(entry);
  assert.equal(store.getState().memory.length, revBefore + 1);
  assert.equal(store.getRankings()[0].id, 'lumen');
  assert.equal(store.getSchedule().baseline.goLiveIso, '2027-08-30');
  assert.equal(store.getSchedule().scenario.goLiveIso, '2027-08-30');
});

test('2h. Causal dependency graph (09 Dependency Patch Bay) reflects live blocked & cleared paths read-only', () => {
  const store = data.createWasteboardStore('learning-platform');
  const before = JSON.stringify(store.getState().weights);
  let graph = store.getDependencyGraph();
  assert.equal(graph.inputs.length, 4);
  assert.equal(graph.outputs.length, 4);
  assert.equal(graph.routes.length, 7);
  // Default selectedOptionId = lumen has unresolved conflict -> at least 1 blocked route
  assert.ok(graph.blockedCount >= 1, 'Unresolved conflict must surface as blocked route');
  assert.equal(JSON.stringify(store.getState().weights), before, 'Reading dependency graph must never mutate state');

  // Shifting pilot +4w adds blocked deadline path
  store.setPilotShift(4);
  const slippedGraph = store.getDependencyGraph();
  const dlRoute = slippedGraph.routes.find((r) => r.id === 'rt-pilot-deadline');
  assert.equal(dlRoute.status, 'blocked');

  // Verifying conflict + enabling parallel training clears blocked routes
  store.setConflictStatus('lumen', 'verified');
  store.toggleOverlap('parallelTraining', true);
  graph = store.getDependencyGraph();
  assert.equal(graph.blockedCount, 0, 'Verifying conflict & recovering deadline clears all blocked routes');
});

/* ══════════════════════════════════════════════════════════════════════════
   3. OWNER RULES R11–R14, L10, FEEDBACK ISOLATION & INTERNAL LINK INTEGRITY
   ══════════════════════════════════════════════════════════════════════════ */
test('3. Rule R11: Zero radial-gradient dot-grid backgrounds across ALL .css and .html files in 06/', () => {
  const files = walkFiles(ROOT_06, (f) => /\.(css|html)$/i.test(f));
  assert.ok(files.length >= 6, 'Expected at least 6 HTML/CSS files in 06/');

  const violations = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    // Extract CSS content (entire file for .css; <style> blocks and inline style="" for .html)
    const cssChunks = file.endsWith('.css')
      ? [src]
      : [
          ...[...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]),
          ...[...src.matchAll(/\bstyle\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1]),
        ];
    for (const chunk of cssChunks) {
      if (/radial-gradient\s*\(/i.test(chunk)) {
        violations.push(rel06(file));
        break;
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Rule R11 violation — radial-gradient background found in: ${violations.join(', ')}`
  );
});

test('4. Rule R12: Round toggles/checkboxes (no unstyled square checkbox regressions)', () => {
  const materialCss = fs.readFileSync(path.join(ROOT_06, 'assets/material.css'), 'utf8');
  // Verify round switch track & knob rules exist in material.css
  assert.match(materialCss, /\.sw\s+\.track[\s\S]*?border-radius\s*:\s*(?:999px|50%|\d+px)/i);
  assert.match(materialCss, /\.sw\s+\.knob[\s\S]*?border-radius\s*:\s*50%/i);

  // Check all CSS files in 06/ for square checkbox regressions (border-radius: 0 on checkbox/toggle/sw)
  const cssFiles = walkFiles(ROOT_06, (f) => f.endsWith('.css'));
  const regressions = [];
  for (const file of cssFiles) {
    const css = fs.readFileSync(file, 'utf8');
    if (/(?:checkbox|toggle|\.chk\b|\.sw\b)[^{]*\{[^}]*border-radius\s*:\s*0\b/i.test(css)) {
      regressions.push(rel06(file));
    }
  }
  assert.deepEqual(regressions, [], `Rule R12 square checkbox regression in CSS: ${regressions.join(', ')}`);

  // Check all HTML files in 06/ for raw unstyled <input type="checkbox">
  const htmlFiles = walkFiles(ROOT_06, (f) => f.endsWith('.html'));
  const rawCheckboxes = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const matches = [...html.matchAll(/<input\b[^>]*type\s*=\s*["']checkbox["'][^>]*>/gi)];
    for (const m of matches) {
      // Any native checkbox must carry explicit round toggle class
      if (!/class\s*=\s*["'][^"']*(?:chk-round|sw|round)[^"']*["']/i.test(m[0])) {
        rawCheckboxes.push(`${rel06(file)}: ${m[0]}`);
      }
    }
  }
  assert.deepEqual(rawCheckboxes, [], `Rule R12 unstyled raw checkbox found: ${rawCheckboxes.join('; ')}`);
});

test('5. Rule R13: Every HTML page in 06/ defaults to data-depth="flat" on <body>', () => {
  const htmlFiles = walkFiles(ROOT_06, (f) => f.endsWith('.html'));
  assert.ok(htmlFiles.length >= 4, 'Expected Mission 06 HTML pages');

  const missing = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    if (!/<body\b[^>]*\bdata-depth\s*=\s*["']flat["'][^>]*>/i.test(html)) {
      missing.push(rel06(file));
    }
  }
  assert.deepEqual(missing, [], `Rule R13 violation — missing <body data-depth="flat"> in: ${missing.join(', ')}`);
});

test('6. Rule R14: nestRadii is wired across interactive HTML pages in 06/', () => {
  const htmlFiles = walkFiles(ROOT_06, (f) => f.endsWith('.html'));
  const missing = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    // Every page with a <script type="module"> must wire nestRadii
    if (/<script\b[^>]*type\s*=\s*["']module["']/i.test(html)) {
      if (!/\bnestRadii\b/.test(html)) {
        missing.push(rel06(file));
      }
    }
  }
  assert.deepEqual(missing, [], `Rule R14 violation — nestRadii not wired in: ${missing.join(', ')}`);
});

test('7. Rule L10: Sound is strictly OFF by default (AU.on === false & aria-checked="false")', () => {
  assert.equal(engines.AU.on, false, 'AU.on must default to false');

  const htmlFiles = walkFiles(ROOT_06, (f) => f.endsWith('.html'));
  const violations = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const switches = [...html.matchAll(/<button\b[^>]*data-shell\s*=\s*["']sound["'][^>]*>/gi)];
    for (const m of switches) {
      if (!/aria-checked\s*=\s*["']false["']/i.test(m[0])) {
        violations.push(`${rel06(file)}: ${m[0]}`);
      }
    }
  }
  assert.deepEqual(violations, [], `Rule L10 violation — sound switch not aria-checked="false": ${violations.join('; ')}`);
});

test('8. Feedback isolation: STORAGE_KEY === "bb-m06-feedback-v1" and valid JSON export', () => {
  assert.equal(feedback.STORAGE_KEY, 'bb-m06-feedback-v1');
  assert.notEqual(feedback.STORAGE_KEY, 'bb-studio-feedback-v1');

  feedback.saveFeedback({
    items: {
      'comp-wasteboard': {
        id: 'comp-wasteboard',
        label: 'Composed Wasteboard',
        verdict: 'keep',
        favourite: true,
        comment: 'Calm paper anchor holds steady.',
        page: 'compositions',
      },
    },
  });

  const summary = feedback.getFeedbackSummary();
  assert.equal(summary.total, 1);
  assert.equal(summary.keep, 1);
  assert.equal(summary.favourite, 1);

  const parsed = JSON.parse(feedback.exportFeedbackJson());
  assert.equal(parsed.storageKey, 'bb-m06-feedback-v1');
  assert.equal(parsed.mission, '06-return-to-instruments');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].id, 'comp-wasteboard');

  const barHtml = feedback.renderFeedbackBar('m06-overall', 'Overall Review');
  assert.match(barHtml, /data-fb-id="m06-overall"/);

  // Clean up in-memory state
  feedback.saveFeedback({ items: {} });
});

test('9. Internal link integrity across 06/**/*.html (zero broken local href/src)', () => {
  const htmlFiles = walkFiles(ROOT_06, (f) => f.endsWith('.html'));
  const galleryExists = fs.existsSync(path.join(ROOT_06, 'review/gallery.html'));

  const broken = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    // Strip <script> blocks so JS template strings like `${var}` aren't parsed as static HTML attrs
    const staticHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const attrMatches = [...staticHtml.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)];

    for (const m of attrMatches) {
      const raw = m[1].trim();
      if (
        !raw ||
        raw.startsWith('#') ||
        raw.startsWith('http://') ||
        raw.startsWith('https://') ||
        raw.startsWith('mailto:') ||
        raw.startsWith('data:') ||
        raw.startsWith('javascript:')
      ) {
        continue;
      }

      const cleanTarget = raw.split('#')[0].split('?')[0];
      if (!cleanTarget) continue;

      const resolved = path.resolve(path.dirname(file), cleanTarget);
      const targetRel = rel06(resolved);

      // Step 7 creates review/gallery.html & review/shots/* — skip ONLY if Step 7 hasn't created gallery yet
      if (!galleryExists && (targetRel === 'review/gallery.html' || targetRel.startsWith('review/shots/'))) {
        continue;
      }

      if (!fs.existsSync(resolved)) {
        broken.push(`${rel06(file)} -> "${raw}" (resolved: ${targetRel})`);
      }
    }
  }

  assert.deepEqual(broken, [], `Broken local links found:\n${broken.join('\n')}`);
});

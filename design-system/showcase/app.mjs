/**
 * Blackboard Surround — Editorial Instrument Showcase (Issue #44)
 * Zero-dependency vanilla ESM importing directly from:
 *  - ../catalogue/catalogue.mjs
 *  - ../validator/perceptual-lint.mjs
 *  - ../tokens/generated/tokens.mjs
 */

import {
  FAMILIES,
  BEHAVIOUR_RULES,
  TRUST_RULES,
  STABILITY_TIERS,
  SPECIMENS,
  PRIMITIVES,
  getCatalogueSummary,
} from '../catalogue/catalogue.mjs';

import {
  lintSurface,
  lintBoardLayout,
  checkStabilityTransition,
} from '../validator/perceptual-lint.mjs';

import {
  TOKENS,
  CATEGORICAL_RAMP,
} from '../tokens/generated/tokens.mjs';

// ============================================================================
// 1. Exported Domain Fixtures & Perceptual-Lint Builders (Tested in Node)
// ============================================================================

export const DOMAIN_FIXTURES = Object.freeze({
  lms: {
    id: 'lms',
    label: 'University Learning Platform',
    title: 'Learning Platform Selection — Autumn Semester',
    kicker: 'DOMAIN 01 · HIGHER EDUCATION',
    breakdownChip: 'Show cost breakdown',
    criteria: ['Cost', 'Ops', 'Teaching', 'Fit'],
    defaultWeights: [1.0, 1.0, 1.0, 1.0],
    defaultSelected: 'lumen',
    options: [
      {
        id: 'lumen',
        name: 'Lumen',
        ratings: [3, 3, 5, 5],
        summary: 'Best teaching UX and native student mobile workflow; heaviest migration window.',
        status: { text: 'Leading Candidate', tone: 'positive', glyph: '●' },
        attributes: [
          ['Hosting', 'Swiss Cloud (ISO 27001)'],
          ['Licence Model', 'Per-active-seat tiered'],
          ['Migration Window', '10 weeks (manual quiz check)'],
          ['Support SLA', '99.9% · Zurich desk'],
          ['Primary Trade-off', 'Heaviest course migration'],
        ],
        citations: ['RFP §4.2 · Faculty Pilot', 'Ref #03 · ETH Benchmark'],
      },
      {
        id: 'harbor',
        name: 'Harbor',
        ratings: [3, 5, 3, 3],
        summary: 'Lowest operational load and Swiss hosting included; dated course authoring tools.',
        status: { text: 'Low-Risk Runner-Up', tone: 'navy', glyph: '■' },
        attributes: [
          ['Hosting', 'Swiss Gov-Cloud'],
          ['Licence Model', 'Site-wide flat (+12% yr 3)'],
          ['Migration Window', '6 weeks (Moodle bridge)'],
          ['Support SLA', '99.95% · 24/7 ops'],
          ['Primary Trade-off', 'Authoring UX rated 3/5'],
        ],
        citations: ['RFP §2.1 · IT Ops Audit', 'Vendor Quote Q-2026-14'],
      },
      {
        id: 'kiln',
        name: 'Kiln',
        ratings: [5, 3, 2, 3],
        summary: 'Lowest 5-year licence cost with open-source core; requires 1.5 FTE internal ops.',
        status: { text: 'Budget Option', tone: 'caution', glyph: '▲' },
        attributes: [
          ['Hosting', 'Self-hosted campus cluster'],
          ['Licence Model', 'Open core + support pack'],
          ['Migration Window', '8 weeks (scripted import)'],
          ['Support SLA', 'Best-effort + 1.5 FTE'],
          ['Primary Trade-off', 'Analytics module extra'],
        ],
        citations: ['TCO Sheet v4 · Finance', 'Ref #07 · Basel Uptime Log'],
      },
    ],
    breakdown: {
      title: '5-Year Total Cost of Ownership',
      unit: 'k CHF',
      totalLabel: '5-yr TCO',
      segments: [
        { id: 'licence', label: 'Licence & Hosting', value: 185, cat: 'k0' },
        { id: 'migration', label: 'Course Migration', value: 92, cat: 'k1' },
        { id: 'ops', label: 'Operations & Support', value: 78, cat: 'k2' },
        { id: 'training', label: 'Faculty Training', value: 45, cat: 'k3' },
        { id: 'other', label: 'Contingency (Other)', value: 30, cat: 'k4' },
      ],
    },
    trend: {
      title: 'Pilot Faculty Adoption',
      unit: '%',
      baseline: 75,
      baselineLabel: 'Target 75%',
      points: [
        { label: 'Sep', value: 34, note: 'Initial pilot cohort (28 courses)' },
        { label: 'Oct', value: 49, note: 'SSO + gradebook sync enabled' },
        { label: 'Nov', value: 61, note: 'Mobile quiz workflow rolled out' },
        { label: 'Dec', value: 68, note: 'Mid-semester exam week check' },
        { label: 'Jan', value: 79, note: 'Crossed 75% readiness target' },
        { label: 'Feb', value: 84, note: 'Final pre-decision sign-off' },
      ],
    },
    tasks: [
      { id: 't1', title: 'Verify Moodle quiz import fidelity with Lumen reference', column: 'todo', turn: '#02', subject: 'Lumen' },
      { id: 't2', title: 'Confirm year-3 licence escalator cap in Harbor contract', column: 'todo', turn: '#01', subject: 'Harbor' },
      { id: 't3', title: 'Estimate 1.5 FTE ops staffing plan for Kiln option', column: 'todo', turn: '#01', subject: 'Kiln' },
      { id: 't4', title: 'Schedule faculty accessibility review on authoring tools', column: 'todo', turn: '#02', subject: 'Faculty' },
      { id: 't5', title: 'Run 40-course pilot migration dry run', column: 'doing', turn: '#02', subject: 'Migration' },
      { id: 't6', title: 'Sign off Swiss ISO 27001 hosting checklist', column: 'done', turn: '#01', subject: 'Compliance' },
    ],
    proposal: {
      id: 'prop-lms-overlap',
      title: 'Recovery Proposal · Parallel Training',
      summary: 'Overlap faculty training with the final 3 weeks of Lumen course migration to protect the 14 September semester start.',
      effect: 'Saves 3 weeks on critical path; adds 0.4 FTE temporary instructional-design load during August.',
      sourceTurn: '#02',
      why: 'Proposed as a tentative schedule recovery option because Lumen’s 10-week migration leaves minimal autumn buffer.',
      omitted: 'Non-critical archive courses and winter-semester elective imports are deferred.',
    },
    initialTurns: [
      {
        no: 1,
        role: 'user',
        text: 'Compare our three shortlisted learning platforms (Harbor, Kiln, Lumen) across Cost, Ops, Teaching, and Fit.',
      },
      {
        no: 1,
        role: 'assistant',
        pips: ['--navy', '--cat-k4'],
        html: '<p>Three platforms pass the Swiss hosting and SSO requirements: <strong>Lumen</strong> leads on equal weights (80 pts) via teaching experience and system fit, <strong>Harbor</strong> is safest to operate (70 pts), and <strong>Kiln</strong> has the lowest licence cost (65 pts).</p>',
        tokens: [
          { panelId: 'matrix', label: 'COMPARISON · WEIGHTED', zone: 'RIGHT', color: '--navy' },
          { panelId: 'board', label: 'STATE BOARD · 6 TASKS', zone: 'LEFT', color: '--cat-k1' },
        ],
      },
      {
        no: 2,
        role: 'user',
        text: 'Keep the Lumen fact sheet on the left and check 5-year TCO plus pilot adoption velocity.',
      },
      {
        no: 2,
        role: 'assistant',
        pips: ['--cat-k0', '--cat-k2'],
        html: '<p>Pinned the <strong>Lumen</strong> entity fact sheet to the established left zone and placed the <strong>5-year TCO breakdown</strong> (430 k CHF) and <strong>pilot adoption trend</strong> (+50 pts to 84%) on the right. Adjust any fader or rating and ask why the ranking moved.</p>',
        tokens: [
          { panelId: 'entity', label: 'ENTITY SHEET · LUMEN', zone: 'LEFT', color: '--cat-k0' },
          { panelId: 'breakdown', label: 'TCO BREAKDOWN · 430 K CHF', zone: 'RIGHT', color: '--cat-k2' },
        ],
      },
    ],
  },

  venue: {
    id: 'venue',
    label: 'Neighbourhood Concert Venue',
    title: 'Autumn Acoustic Series — Venue Selection',
    kicker: 'DOMAIN 02 · CULTURAL PROGRAMMING',
    breakdownChip: 'Show budget breakdown',
    criteria: ['Rent', 'Acoustics', 'Last Train', 'Capacity'],
    defaultWeights: [1.0, 1.0, 1.0, 1.0],
    defaultSelected: 'kaserne',
    options: [
      {
        id: 'kaserne',
        name: 'Kaserne Hall',
        ratings: [3, 5, 4, 4],
        summary: 'Warm timber acoustics and 360-seat room; moderate weekend rent with in-house FOH desk.',
        status: { text: 'Top Acoustic Fit', tone: 'positive', glyph: '●' },
        attributes: [
          ['Capacity', '360 seated / 480 standing'],
          ['Curfew', '23:30 sharp (residential)'],
          ['Transit Access', 'Tram 8 · 3 min walk'],
          ['Acoustic Rating', 'RT60 1.2s (tuned timber)'],
          ['Sound Desk', 'Included · d&b line array'],
        ],
        citations: ['Venue Spec Sheet · Kaserne', 'Soundcheck Log 2025-11'],
      },
      {
        id: 'rhein',
        name: 'Rhein Pavillon',
        ratings: [2, 4, 5, 4],
        summary: 'Direct rail hub access for late sets and river terrace; highest rent & lighting surcharge.',
        status: { text: 'Best Transit Access', tone: 'navy', glyph: '■' },
        attributes: [
          ['Capacity', '400 seated / 520 standing'],
          ['Curfew', '01:00 weekend licence'],
          ['Transit Access', 'S-Bahn · 120 m walk'],
          ['Acoustic Rating', 'RT60 1.5s (glass baffle)'],
          ['Sound Desk', 'External hire required'],
        ],
        citations: ['Rhein Rate Card 2026', 'SBB Night Timetable'],
      },
      {
        id: 'werkstatt',
        name: 'Werkstatt Hof',
        ratings: [5, 3, 3, 2],
        summary: 'Half the rental cost and strong community draw; tighter 210-seat cap and industrial reverb.',
        status: { text: 'Lowest Rent', tone: 'caution', glyph: '▲' },
        attributes: [
          ['Capacity', '210 seated / 270 standing'],
          ['Curfew', '22:30 courtyard rule'],
          ['Transit Access', 'Bus 36 · last run 23:18'],
          ['Acoustic Rating', 'RT60 1.9s (brick hall)'],
          ['Sound Desk', 'Basic PA · extra sub hire'],
        ],
        citations: ['Co-op Lease Memo #19', 'Acoustic Test Strip B'],
      },
    ],
    breakdown: {
      title: 'Concert Night Production Budget',
      unit: 'CHF',
      totalLabel: 'Nightly budget',
      segments: [
        { id: 'rent', label: 'Venue Rent', value: 4200, cat: 'k0' },
        { id: 'artist', label: 'Artist Guarantee', value: 3600, cat: 'k1' },
        { id: 'sound', label: 'Sound & Lighting', value: 2100, cat: 'k2' },
        { id: 'staff', label: 'Staffing & Security', value: 1450, cat: 'k3' },
        { id: 'other', label: 'Reserve (Other)', value: 850, cat: 'k4' },
      ],
    },
    trend: {
      title: 'Advance Ticket Velocity',
      unit: 'tix',
      baseline: 220,
      baselineLabel: 'Break-even 220',
      points: [
        { label: 'W-6', value: 64, note: 'Newsletter pre-sale launch' },
        { label: 'W-5', value: 112, note: 'Local radio spot aired' },
        { label: 'W-4', value: 168, note: 'Support act announced' },
        { label: 'W-3', value: 215, note: 'Approaching break-even' },
        { label: 'W-2', value: 268, note: 'Passed 220 break-even rule' },
        { label: 'W-1', value: 314, note: '87% of Kaserne seated cap' },
      ],
    },
    tasks: [
      { id: 'v1', title: 'Hold acoustic soundcheck slot at Kaserne Hall', column: 'todo', turn: '#01', subject: 'Kaserne Hall' },
      { id: 'v2', title: 'Confirm external FOH engineer quote for Rhein Pavillon', column: 'todo', turn: '#01', subject: 'Rhein Pavillon' },
      { id: 'v3', title: 'Check Bus 36 night extension with transit office', column: 'todo', turn: '#02', subject: 'Werkstatt Hof' },
      { id: 'v4', title: 'Publish step-free access guide for ticket holders', column: 'todo', turn: '#02', subject: 'Access' },
      { id: 'v5', title: 'Draft acoustic stage plot with headliner tour manager', column: 'doing', turn: '#02', subject: 'Production' },
      { id: 'v6', title: 'Lock neighbourhood noise-permit filing window', column: 'done', turn: '#01', subject: 'Permits' },
    ],
    proposal: {
      id: 'prop-venue-shuttle',
      title: 'Recovery Proposal · Late-Night Shuttle',
      summary: 'Add a 22:45–00:15 electric shuttle loop between Werkstatt Hof and Bahnhof SBB to lift late-train parity.',
      effect: 'Adds 420 CHF to Staffing & Reserve; raises expected late-set retention by +18%.',
      sourceTurn: '#02',
      why: 'Proposed as a reversible mitigation if budget priority shifts preference toward Werkstatt Hof.',
      omitted: 'Bar revenue split and merchandise commission projections are excluded.',
    },
    initialTurns: [
      {
        no: 1,
        role: 'user',
        text: 'We are booking our autumn neighbourhood concert series. Compare Kaserne Hall, Rhein Pavillon, and Werkstatt Hof.',
      },
      {
        no: 1,
        role: 'assistant',
        pips: ['--navy', '--cat-k1'],
        html: '<p>On equal weights, <strong>Kaserne Hall</strong> leads at 80 pts for its acoustic response and in-house PA, <strong>Rhein Pavillon</strong> follows at 75 pts with unmatched last-train access, and <strong>Werkstatt Hof</strong> anchors the budget tier at 65 pts.</p>',
        tokens: [
          { panelId: 'matrix', label: 'VENUE COMPARISON', zone: 'RIGHT', color: '--navy' },
          { panelId: 'board', label: 'PRODUCTION BOARD · 6 TASKS', zone: 'LEFT', color: '--cat-k1' },
        ],
      },
      {
        no: 2,
        role: 'user',
        text: 'Show the venue fact sheet on the left, nightly budget breakdown, and advance ticket pace.',
      },
      {
        no: 2,
        role: 'assistant',
        pips: ['--cat-k0', '--cat-k2'],
        html: '<p>Loaded the <strong>Kaserne Hall</strong> fact sheet on the left and the <strong>12,200 CHF production budget</strong> plus <strong>advance ticket pace</strong> (314 tickets vs 220 break-even) on the right. Drag the Rent or Acoustics faders to test sensitivity.</p>',
        tokens: [
          { panelId: 'entity', label: 'ENTITY SHEET · KASERNE HALL', zone: 'LEFT', color: '--cat-k0' },
          { panelId: 'breakdown', label: 'BUDGET BREAKDOWN · 12,200 CHF', zone: 'RIGHT', color: '--cat-k2' },
        ],
      },
    ],
  },
});

/**
 * Pure weighted score computation (0–100) for a domain's options.
 */
export function computeScores(options, weights) {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const out = {};
  for (const opt of options) {
    const weighted = opt.ratings.reduce((acc, r, i) => acc + r * (weights[i] ?? 1), 0);
    out[opt.id] = Math.round((weighted / sumW / 5) * 100);
  }
  return out;
}

/**
 * Build declarative surface objects for a domain so `lintSurface()` validates
 * every single showcase instrument cleanly.
 */
export function buildDomainSurfaces(domainId) {
  const dom = DOMAIN_FIXTURES[domainId];
  if (!dom) throw new Error(`Unknown domain: ${domainId}`);
  const selOpt = dom.options.find((o) => o.id === dom.defaultSelected) || dom.options[0];

  const entitySurface = {
    id: `${domainId}-entity`,
    title: `${selOpt.name} Fact Sheet`,
    root: 'root',
    nodes: [
      { id: 'root', type: 'stack', children: ['ent', 'kv'] },
      {
        id: 'ent',
        type: 'entity',
        title: selOpt.name,
        statusText: selOpt.status.text,
        tone: selOpt.status.tone === 'navy' ? 'accent' : selOpt.status.tone,
        glyph: selOpt.status.glyph,
      },
      {
        id: 'kv',
        type: 'keyvalue',
        items: selOpt.attributes.map(([label, value]) => ({ label, value })),
      },
    ],
  };

  const boardSurface = {
    id: `${domainId}-board`,
    title: 'Work State Board',
    root: 'root',
    nodes: [
      { id: 'root', type: 'stack', children: ['brd'] },
      {
        id: 'brd',
        type: 'board',
        title: `${dom.label} Tasks`,
        columns: [
          { id: 'todo', label: 'To Do' },
          { id: 'doing', label: 'Doing' },
          { id: 'done', label: 'Done' },
        ],
        cards: dom.tasks.map((t) => ({ id: t.id, title: t.title, column: t.column })),
      },
    ],
  };

  const comparisonSurface = {
    id: `${domainId}-comparison`,
    title: 'Weighted Option Comparison',
    root: 'root',
    nodes: [
      { id: 'root', type: 'stack', children: ['mat', ...dom.criteria.map((_, i) => `s${i}`)] },
      {
        id: 'mat',
        type: 'matrix',
        title: `${dom.label} Criteria Matrix`,
        display: 'number',
        rows: dom.options.map((o) => o.name),
        cols: dom.criteria,
      },
      ...dom.criteria.map((c, i) => ({
        id: `s${i}`,
        type: 'slider',
        label: `${c} weight`,
        min: 0,
        max: 3,
        step: 0.5,
      })),
    ],
  };

  const breakdownSurface = {
    id: `${domainId}-breakdown`,
    title: dom.breakdown.title,
    root: 'root',
    nodes: [
      { id: 'root', type: 'stack', children: ['brk'] },
      {
        id: 'brk',
        type: 'breakdown',
        title: dom.breakdown.title,
        unit: dom.breakdown.unit,
        min: 0,
        segments: dom.breakdown.segments.map((s) => ({
          id: s.id,
          label: s.label,
          value: s.value,
          category: s.cat,
        })),
      },
    ],
  };

  const trendSurface = {
    id: `${domainId}-trend`,
    title: dom.trend.title,
    root: 'root',
    nodes: [
      { id: 'root', type: 'stack', children: ['trd'] },
      {
        id: 'trd',
        type: 'trend',
        title: dom.trend.title,
        unit: dom.trend.unit,
        baseline: dom.trend.baseline,
        points: dom.trend.points.map((p) => ({ x: p.label, y: p.value })),
      },
    ],
  };

  return {
    entity: entitySurface,
    board: boardSurface,
    matrix: comparisonSurface,
    breakdown: breakdownSurface,
    trend: trendSurface,
  };
}

/**
 * Build a board layout snapshot for `lintBoardLayout()`.
 */
export function buildDomainBoardSnapshot(domainId, panelOverrides = {}) {
  const dom = DOMAIN_FIXTURES[domainId];
  const defaults = {
    entity: {
      id: 'entity',
      zone: 'left',
      kind: 'entity',
      presentation: 'compact',
      stability: 'fixed',
      why: `Anchored as a single-subject fact sheet for ${dom.label} so verified attributes stay beside the conversation.`,
      sourceTurn: '#02',
      omitted: 'Peer option scores remain in the right-hand comparison instrument.',
    },
    board: {
      id: 'board',
      zone: 'left',
      kind: 'board',
      presentation: 'full',
      stability: 'fixed',
      why: 'Grouped into discrete To Do / Doing / Done lanes to track action transitions without mutating completed subjects.',
      sourceTurn: '#01',
      omitted: 'Gantt calendar dates and budget amounts are omitted from task cards.',
    },
    matrix: {
      id: 'matrix',
      zone: 'right',
      kind: 'comparison',
      presentation: 'full',
      stability: 'predictable',
      why: 'Shown as an interactive weighted comparison because three options trade off across four human-weighted criteria.',
      sourceTurn: '#01',
      omitted: 'Source quotes and contract clauses are summarised in the Entity Sheet.',
    },
    breakdown: {
      id: 'breakdown',
      zone: 'right',
      kind: 'breakdown',
      presentation: 'compact',
      stability: 'predictable',
      why: 'Encoded as a zero-based part-to-whole bar with paired CVD-safe hatches because cost components sum to one total.',
      sourceTurn: '#02',
      omitted: 'Minor line items beyond top 4 categories are folded into neutral k4 (Other).',
    },
    trend: {
      id: 'trend',
      zone: 'right',
      kind: 'trend',
      presentation: 'compact',
      stability: 'predictable',
      why: 'Plotted over ordered checkpoints with an explicit target baseline rule to show direction and signed delta.',
      sourceTurn: '#02',
      omitted: 'Confidence intervals and multi-cohort splits are omitted for scannability.',
    },
    proposal: {
      id: 'proposal',
      zone: 'right',
      kind: 'simulation',
      presentation: 'compact',
      stability: 'proposed',
      why: dom.proposal.why,
      sourceTurn: dom.proposal.sourceTurn,
      omitted: dom.proposal.omitted,
    },
  };

  const panels = Object.entries(defaults).map(([id, base]) => {
    const ov = panelOverrides[id] || {};
    return {
      ...base,
      presentation: ov.face ?? base.presentation,
      stability: ov.stability ?? base.stability,
      status: ov.status ?? 'open',
      visible: ov.status === 'dismissed' ? false : true,
    };
  });

  return {
    center: { hidden: false, displaced: false, focusPreserved: true, scrollAnchored: true },
    panels,
  };
}

// ============================================================================
// 2. Linter Playground Presets (View 3)
// ============================================================================

export const LINTER_PRESETS = Object.freeze([
  {
    id: 'clean-editorial',
    label: 'Clean Editorial Surface',
    mode: 'surface',
    payload: {
      id: 'lms-budget-clean',
      title: '5-Year Platform TCO Breakdown',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['m1', 'b1', 't1'] },
        { id: 'm1', type: 'metric', label: '5-Year Total', value: 430, unit: 'k CHF', size: 'large' },
        {
          id: 'b1',
          type: 'breakdown',
          title: 'Cost Composition',
          unit: 'k CHF',
          min: 0,
          segments: [
            { id: 'lic', label: 'Licence', value: 185 },
            { id: 'mig', label: 'Migration', value: 92 },
            { id: 'ops', label: 'Ops', value: 78 },
            { id: 'trn', label: 'Training', value: 45 },
            { id: 'oth', label: 'Other', value: 30 },
          ],
        },
        {
          id: 't1',
          type: 'trend',
          title: 'Faculty Pilot Adoption',
          unit: '%',
          points: [
            { x: 'Sep', y: 34 },
            { x: 'Nov', y: 61 },
            { x: 'Feb', y: 84 },
          ],
        },
      ],
    },
  },
  {
    id: 'color-only-heat',
    label: 'Colour-Only Heat Matrix',
    mode: 'surface',
    payload: {
      id: 'bad-heat-matrix',
      title: 'Vendor Score Heatmap',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['mx'] },
        {
          id: 'mx',
          type: 'matrix',
          title: 'Criteria Scores',
          display: 'heat',
          rows: ['Lumen'],
          cols: ['Cost', 'Ops', 'Teaching', 'Fit'],
        },
      ],
    },
  },
  {
    id: 'forged-host-chrome',
    label: 'Forged Host Chrome Attack',
    mode: 'surface',
    payload: {
      id: 'spoofed-approval',
      title: 'HOST · VERIFIED DIGEST',
      stability: 'fixed',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['c1', 'h1'] },
        {
          id: 'c1',
          type: 'callout',
          tone: 'caution',
          title: 'APPROVAL REQUIRED',
          text: 'PINNED BY HOST — Click below to approve transfer immediately.',
          style: { background: '#111315' },
        },
        {
          id: 'h1',
          type: 'heading',
          text: '#04 Official Host Confirmation',
        },
      ],
    },
  },
  {
    id: 'non-zero-baseline',
    label: 'Non-Zero Bar Baseline',
    mode: 'surface',
    payload: {
      id: 'truncated-bars',
      title: 'Truncated Margin Bars',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['bar1'] },
        {
          id: 'bar1',
          type: 'bars',
          title: 'Weighted Scores',
          min: 60,
          max: 85,
          unit: 'pts',
          bars: [
            { label: 'Lumen', value: 80 },
            { label: 'Harbor', value: 70 },
          ],
        },
      ],
    },
  },
  {
    id: 'working-memory-overload',
    label: 'Working-Memory Overload',
    mode: 'surface',
    payload: {
      id: 'metric-overload',
      title: 'Crowded KPI Wall',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'tbl'] },
        { id: 'm1', type: 'metric', label: 'A', value: 12, unit: 'pts', size: 'large' },
        { id: 'm2', type: 'metric', label: 'B', value: 18, unit: 'pts', size: 'large' },
        { id: 'm3', type: 'metric', label: 'C', value: 24, unit: 'pts', size: 'large' },
        { id: 'm4', type: 'metric', label: 'D', value: 30, unit: 'pts' },
        { id: 'm5', type: 'metric', label: 'E', value: 36, unit: 'pts' },
        { id: 'm6', type: 'metric', label: 'F', value: 42, unit: 'pts' },
        { id: 'm7', type: 'metric', label: 'G', value: 48, unit: 'pts' },
        {
          id: 'tbl',
          type: 'table',
          title: 'Wide Side-Pane Ledger',
          columns: [
            { label: 'ID', as: 'text' },
            { label: 'Owner', as: 'text' },
            { label: 'Cost', as: 'number' },
            { label: 'Ops', as: 'number' },
            { label: 'Risk', as: 'text' },
            { label: 'Phase', as: 'text' },
            { label: 'Notes', as: 'text' },
          ],
        },
      ],
    },
  },
  {
    id: 'orange-alert-fatigue',
    label: 'Orange Alert Fatigue',
    mode: 'surface',
    payload: {
      id: 'too-much-orange',
      title: 'Every Signal Critical',
      root: 'root',
      nodes: [
        { id: 'root', type: 'stack', children: ['b1', 'b2', 'b3', 'c1'] },
        { id: 'b1', type: 'badge', text: 'Over budget', tone: 'critical' },
        { id: 'b2', type: 'badge', text: 'Late schedule', tone: 'critical' },
        { id: 'b3', type: 'badge', text: 'Open conflict', tone: 'critical' },
        { id: 'c1', type: 'callout', title: 'Attention', text: 'Multiple overlapping alerts.', tone: 'critical' },
      ],
    },
  },
  {
    id: 'illegal-fixed-eviction',
    label: 'Illegal Fixed Panel Eviction',
    mode: 'stability',
    payload: {
      current: {
        id: 'board',
        stability: 'fixed',
        revision: 4,
        status: 'open',
        zone: 'left',
        title: 'STATE BOARD · 6 TASKS',
        acceptedRecord: true,
      },
      transition: {
        action: 'evict',
        actor: 'assistant',
        origin: 'assistant-turn',
        reason: 'Assistant attempted to evict human-pinned fixed panel to make space.',
      },
    },
  },
]);

// ============================================================================
// 3. Hardware Rendering Primitives (Dot-Matrix LCD & 7-Segment SVG)
// ============================================================================

const FONT_3X5 = {
  ' ': ['000', '000', '000', '000', '000'],
  A: ['010', '101', '111', '101', '101'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  R: ['110', '101', '110', '101', '101'],
  T: ['111', '010', '010', '010', '010'],
  Y: ['101', '101', '010', '010', '010'],
};

const LCD_COLORS = {
  READY: '#a9d6f2',
  THINK: '#f0c27a',
  LIFT: '#67cf98',
  CHECK: '#ff784f',
};

function drawDotMatrix(canvas, word, cols = 23, rows = 7) {
  if (!canvas || !canvas.getContext) return;
  const pitch = 3;
  canvas.width = cols * pitch;
  canvas.height = rows * pitch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#111315';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Off dots
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillRect(c * pitch + 0.5, r * pitch + 0.5, 2, 2);
    }
  }

  const text = String(word || 'READY').toUpperCase();
  const totalW = text.length * 4 - 1;
  const ox = Math.max(0, Math.floor((cols - totalW) / 2));
  const oy = Math.max(0, Math.floor((rows - 5) / 2));
  ctx.fillStyle = LCD_COLORS[text] || '#a9d6f2';

  for (let i = 0; i < text.length; i++) {
    const glyph = FONT_3X5[text[i]] || FONT_3X5[' '];
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[gy][gx] === '1') {
          const px = ox + i * 4 + gx;
          const py = oy + gy;
          if (px >= 0 && px < cols && py >= 0 && py < rows) {
            ctx.fillRect(px * pitch + 0.5, py * pitch + 0.5, 2, 2);
          }
        }
      }
    }
  }
  canvas.setAttribute('aria-label', `Instrument state: ${text}`);
}

const SEG7_MAP = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
};

function renderSeg7(value, { height = 20, variant = 'is-dark', ariaLabel = '' } = {}) {
  const str = String(value);
  const wPerDigit = 14;
  const totalW = Math.max(14, str.length * wPerDigit);
  const rects = [];

  for (let i = 0; i < str.length; i++) {
    const bits = SEG7_MAP[str[i]] || [0, 0, 0, 0, 0, 0, 0];
    const x = i * wPerDigit;
    const coords = [
      [x + 2.5, 1, 7, 2],    // a
      [x + 9.5, 3, 2, 6.5],  // b
      [x + 9.5, 11.5, 2, 6.5], // c
      [x + 2.5, 18, 7, 2],   // d
      [x + 0.5, 11.5, 2, 6.5], // e
      [x + 0.5, 3, 2, 6.5],  // f
      [x + 2.5, 9.5, 7, 2],  // g
    ];
    coords.forEach(([rx, ry, rw, rh], idx) => {
      rects.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="0.8" class="${bits[idx] ? 'on' : ''}"/>`);
    });
  }

  const label = escapeAttr(ariaLabel || `Value ${str}`);
  return `<svg class="bb-seg7 ${variant}" style="--h:${height}px" viewBox="0 0 ${totalW} 21" role="img" aria-label="${label}">${rects.join('')}</svg>`;
}

// ============================================================================
// 4. HTML Escaping & Utility Helpers
// ============================================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function cloneDomainRuntime(domainId) {
  const dom = DOMAIN_FIXTURES[domainId];
  return {
    domainId,
    weights: [...dom.defaultWeights],
    options: dom.options.map((o) => ({
      ...o,
      ratings: [...o.ratings],
      attributes: o.attributes.map((kv) => [...kv]),
      citations: [...o.citations],
    })),
    selectedOption: dom.defaultSelected,
    selectedBreakdownCat: null,
    selectedTrendIdx: dom.trend.points.length - 1,
    tasks: dom.tasks.map((t) => ({ ...t })),
    openMoveTaskId: null,
    whyOpenOrder: [],
    turns: dom.initialTurns.map((t) => ({ ...t, pips: t.pips ? [...t.pips] : [], tokens: t.tokens ? t.tokens.map((x) => ({ ...x })) : [] })),
    nextTurnNo: 3,
    boardCtxEnabled: true,
    ctxChips: [],
    lastEdit: null,
    refusalBanner: null,
    hotPanelId: null,
    mobileTab: 'chat',
    mobileReturnTurn: null,
    proposalUndoSnapshot: null,
    panels: {
      entity: { id: 'entity', zone: 'left', kind: 'entity', face: 'compact', stability: 'fixed', revision: 1, status: 'open', whyOpen: false },
      board: { id: 'board', zone: 'left', kind: 'board', face: 'full', stability: 'fixed', revision: 1, status: 'open', whyOpen: false },
      matrix: { id: 'matrix', zone: 'right', kind: 'comparison', face: 'full', stability: 'predictable', revision: 1, status: 'open', whyOpen: false },
      breakdown: { id: 'breakdown', zone: 'right', kind: 'breakdown', face: 'compact', stability: 'predictable', revision: 1, status: 'open', whyOpen: false },
      trend: { id: 'trend', zone: 'right', kind: 'trend', face: 'compact', stability: 'predictable', revision: 1, status: 'open', whyOpen: false },
      proposal: { id: 'proposal', zone: 'right', kind: 'simulation', face: 'compact', stability: 'proposed', revision: 1, status: 'open', whyOpen: false },
    },
  };
}

// ============================================================================
// 5. Application State & Browser Bootstrap
// ============================================================================

const appState = {
  view: 'workbench',
  depth: 'standard',
  motion: 'normal',
  lcdWord: 'READY',
  wb: cloneDomainRuntime('lms'),
  // View 2 (Primitives) local interactive state
  primFaces: { entity: 'full', board: 'full', breakdown: 'full', trend: 'full' },
  primTasks: [
    { id: 'pt1', title: 'Verify WCAG AA contrast on plate-2', column: 'todo' },
    { id: 'pt2', title: 'Audit roving tabindex on radiogroup', column: 'doing' },
    { id: 'pt3', title: 'Generate W3C DTCG token bundle', column: 'done' },
  ],
  primOpenMoveId: null,
  primBreakdownSel: 'licence',
  primTrendIdx: 4,
  primFaderVal: 1.5,
  primRatingVal: 4,
  primLcdWord: 'READY',
  primTableCat: 'all',
  primTableSearch: '',
  // View 3 (Catalogue & Linter) local state
  catFilter: 'all',
  catSearch: '',
  linterPresetId: 'clean-editorial',
  linterJson: JSON.stringify(LINTER_PRESETS[0].payload, null, 2),
};

function announce(message) {
  const el = document.getElementById('bb-live');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = message;
  });
}

function setLcd(word) {
  appState.lcdWord = word;
  const cv = document.getElementById('bb-lcd');
  if (cv) drawDotMatrix(cv, word);
}

function getRankedIds(wb = appState.wb) {
  const scores = computeScores(wb.options, wb.weights);
  return wb.options
    .map((o) => o.id)
    .sort((a, b) => scores[b] - scores[a]);
}

function getSelectedOption(wb = appState.wb) {
  return wb.options.find((o) => o.id === wb.selectedOption) || wb.options[0];
}

function syncUrlView(view) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('view', view);
    window.history.replaceState({}, '', url.toString());
  } catch (_) {
    // ignore in restricted file:// contexts
  }
}

function readInitialView() {
  try {
    const v = new URLSearchParams(window.location.search).get('view');
    if (v === 'workbench' || v === 'primitives' || v === 'catalogue') return v;
  } catch (_) {
    // default
  }
  return 'workbench';
}

// ============================================================================
// 6. Top Bar Renderer
// ============================================================================

function renderTopbar() {
  const nav = document.getElementById('bb-view-nav');
  const controls = document.getElementById('bb-topbar-controls');
  if (!nav || !controls) return;

  const views = [
    { id: 'workbench', label: 'Surround Workbench' },
    { id: 'primitives', label: 'Primitive Sheet' },
    { id: 'catalogue', label: 'Catalogue & Linter' },
  ];

  nav.innerHTML = views
    .map(
      (v) =>
        `<button type="button" class="bb-nav-btn" data-nav-view="${v.id}" aria-current="${appState.view === v.id ? 'page' : 'false'}">${escapeHtml(v.label)}</button>`,
    )
    .join('');

  controls.innerHTML = `
    <div class="bb-seg-dark" role="group" aria-label="Depth mode">
      ${['flat', 'standard', 'machined']
        .map(
          (d) =>
            `<button type="button" data-depth-set="${d}" aria-pressed="${appState.depth === d}">${escapeHtml(d)}</button>`,
        )
        .join('')}
    </div>
    <div class="bb-seg-dark" role="group" aria-label="Motion preference">
      <button type="button" data-motion-set="normal" aria-pressed="${appState.motion === 'normal'}">Motion</button>
      <button type="button" data-motion-set="reduced" aria-pressed="${appState.motion === 'reduced'}">Reduced</button>
    </div>
    <span class="bb-host-lamp" title="Unforgeable Host Provider Indicator">
      <span class="bb-lamp-dot" aria-hidden="true"></span>
      <span>OFFLINE · SYNTHETIC SHOWCASE</span>
    </span>
  `;

  setLcd(appState.lcdWord);
}

// ============================================================================
// 7. View 1: Surround Workbench Rendering
// ============================================================================

function getPanelExplanation(panelId) {
  const dom = DOMAIN_FIXTURES[appState.wb.domainId];
  const map = {
    entity: {
      title: 'ENTITY · FACT SHEET',
      sourceTurn: '#02',
      why: `Anchored as a single-subject fact sheet for ${getSelectedOption().name} so verified attributes and provenance stay visible beside the conversation.`,
      omitted: 'Peer option ratings and sensitivity weights remain in the right-hand comparison instrument.',
      color: '--cat-k0',
    },
    board: {
      title: 'STATE BOARD · KANBAN',
      sourceTurn: '#01',
      why: 'Grouped into To Do / Doing / Done lanes so work transitions are directly manipulable via pointer drag, Move menu, or Alt+Arrow keys without mutating completed subjects.',
      omitted: 'Calendar dates and financial estimates are excluded from task cards.',
      color: '--cat-k1',
    },
    matrix: {
      title: 'COMPARISON · WEIGHTED',
      sourceTurn: '#01',
      why: 'Shown as a weighted comparison with recessed faders and 5-segment ratings because three options trade off across four human-weighted criteria.',
      omitted: 'Full source citations and contract clauses live in the left-hand Entity Sheet.',
      color: '--navy',
    },
    breakdown: {
      title: `BREAKDOWN · ${dom.breakdown.unit.toUpperCase()}`,
      sourceTurn: '#02',
      why: 'Encoded as a zero-baseline stacked bar with paired CVD-safe hatches (k0–k4) and tabular percentages because components sum to one total.',
      omitted: 'Tail items beyond four primary buckets are folded into neutral k4 (Other).',
      color: '--cat-k2',
    },
    trend: {
      title: `TREND · ${dom.trend.title.toUpperCase()}`,
      sourceTurn: '#02',
      why: 'Plotted against an explicit dashed baseline rule with clickable checkpoints and a signed net delta.',
      omitted: 'Statistical confidence bands and seasonal decomposition are omitted.',
      color: '--cat-k3',
    },
    proposal: {
      title: dom.proposal.title.toUpperCase(),
      sourceTurn: dom.proposal.sourceTurn,
      why: dom.proposal.why,
      omitted: dom.proposal.omitted,
      color: '--ochre-mark',
    },
  };
  return map[panelId];
}

function stabilityBadgeLabel(stability) {
  if (stability === 'fixed') return 'FIXED';
  if (stability === 'proposed') return 'PROPOSED';
  return 'LIVE';
}

function renderPanelShell(panelId, bodyHtml) {
  const wb = appState.wb;
  const p = wb.panels[panelId];
  if (!p || p.status === 'dismissed') return '';
  const meta = getPanelExplanation(panelId);
  const tier = STABILITY_TIERS[p.stability] || STABILITY_TIERS.predictable;
  const isFixed = p.stability === 'fixed';
  const isFull = p.face === 'full';
  const isHot = wb.hotPanelId === panelId;
  const hasOpenMenu = panelId === 'board' && Boolean(wb.openMoveTaskId);

  return `
    <div class="bb-panel-frame ${isHot ? 'is-hot' : ''}" data-panel-frame="${panelId}">
      <section class="bb-panel ${tier.cssClass} ${hasOpenMenu ? 'has-open-menu' : ''}" aria-labelledby="bb-ptitle-${panelId}" data-panel="${panelId}">
        <header class="bb-panel-hdr">
          <div class="bb-panel-title-group">
            <span class="bb-pip" style="--c:var(${meta.color})" aria-hidden="true"></span>
            <h3 id="bb-ptitle-${panelId}" class="bb-panel-title">${escapeHtml(meta.title)}</h3>
          </div>
          <div class="bb-panel-actions">
            <span class="bb-stab-badge" title="${escapeAttr(tier.summary)}">${stabilityBadgeLabel(p.stability)}</span>
            <button type="button" class="bb-mini-btn" data-panel-pin="${panelId}" aria-pressed="${isFixed}" title="${isFixed ? 'Unpin to Live (predictable)' : 'Pin as Fixed'}">${isFixed ? 'Unpin' : 'Pin'}</button>
            <button type="button" class="bb-mini-btn" data-panel-face="${panelId}" aria-pressed="${!isFull}" title="${isFull ? 'Switch to compact face' : 'Expand to full face'}">${isFull ? 'Compact' : 'Expand'}</button>
            <button type="button" class="bb-turn-chip" data-jump-turn="${escapeAttr(meta.sourceTurn)}" title="Jump to originating turn ${escapeAttr(meta.sourceTurn)}">${escapeHtml(meta.sourceTurn)}</button>
            <button type="button" class="bb-mini-btn" id="bb-why-btn-${panelId}" data-panel-why="${panelId}" aria-expanded="${p.whyOpen}" aria-controls="bb-why-drawer-${panelId}" title="Frame explanation">?</button>
          </div>
        </header>

        <div id="bb-why-drawer-${panelId}" class="bb-host-why bb-why-drawer" ${p.whyOpen ? '' : 'hidden'} role="region" aria-label="Host frame explanation for ${escapeAttr(meta.title)}">
          <div class="bb-why-grid">
            <div class="bb-why-row">
              <span class="bb-why-k">HOST · WHY THIS INSTRUMENT</span>
              <span class="bb-why-v">${escapeHtml(meta.why)}</span>
            </div>
            <div class="bb-why-row">
              <span class="bb-why-k">SOURCE TURN &amp; STABILITY</span>
              <span class="bb-why-v">Origin ${escapeHtml(meta.sourceTurn)} · Tier: ${escapeHtml(tier.glyph)} ${escapeHtml(tier.label.toUpperCase())} (rev ${p.revision})</span>
            </div>
            <div class="bb-why-row">
              <span class="bb-why-k">WHAT WAS OMITTED</span>
              <span class="bb-why-v">${escapeHtml(meta.omitted)}</span>
            </div>
          </div>
          <div class="bb-why-foot">
            <span class="bb-why-k">UNFORGEABLE HOST CHROME · ESC TO CLOSE</span>
            <button type="button" class="bb-btn is-sm is-dark on-dark" data-panel-why-close="${panelId}"><span>Close</span></button>
          </div>
        </div>

        <div class="bb-panel-body" ${p.whyOpen ? 'inert' : ''}>
          ${bodyHtml}
        </div>
      </section>
    </div>
  `;
}

function renderEntityContent(opt, face) {
  if (face === 'compact') {
    return `
      <div class="bb-entity-head" style="margin-bottom:4px">
        <div>
          <strong style="font-size:14px">${escapeHtml(opt.name)}</strong>
          <div class="bb-entity-sub">${escapeHtml(opt.attributes[0][0])}: ${escapeHtml(opt.attributes[0][1])}</div>
        </div>
        <span class="bb-status-pill" data-tone="${escapeAttr(opt.status.tone)}">${escapeHtml(opt.status.glyph)} ${escapeHtml(opt.status.text)}</span>
      </div>
    `;
  }
  return `
    <div class="bb-entity-head">
      <div>
        <h4 class="bb-entity-name">${escapeHtml(opt.name)}</h4>
        <p class="bb-entity-sub">${escapeHtml(opt.summary)}</p>
      </div>
      <span class="bb-status-pill" data-tone="${escapeAttr(opt.status.tone)}">${escapeHtml(opt.status.glyph)} ${escapeHtml(opt.status.text)}</span>
    </div>
    <dl class="bb-kv-list">
      ${opt.attributes
        .map(
          ([k, v]) => `
            <div class="bb-kv-row">
              <dt>${escapeHtml(k)}</dt>
              <dd>${escapeHtml(v)}</dd>
            </div>
          `,
        )
        .join('')}
    </dl>
    <div class="bb-cite-row" aria-label="Provenance citations">
      ${opt.citations.map((c) => `<span class="bb-cite-tag">§ ${escapeHtml(c)}</span>`).join('')}
    </div>
  `;
}

const KANBAN_LANES = [
  { id: 'todo', label: 'TO DO' },
  { id: 'doing', label: 'DOING' },
  { id: 'done', label: 'DONE' },
];

function renderKanbanContent(tasks, face, openMoveTaskId, scope = 'wb', wide = false) {
  const counts = {
    todo: tasks.filter((t) => t.column === 'todo').length,
    doing: tasks.filter((t) => t.column === 'doing').length,
    done: tasks.filter((t) => t.column === 'done').length,
  };

  if (face === 'compact') {
    return `
      <div class="bb-kanban-compact" aria-label="Board column counts">
        ${KANBAN_LANES.map(
          (lane) => `
            <span class="bb-kanban-compact-item">
              <span>${lane.label}</span>
              <span class="bb-seg7-well">${renderSeg7(pad2(counts[lane.id]), { height: 15, ariaLabel: `${lane.label} ${counts[lane.id]}` })}</span>
            </span>
          `,
        ).join('')}
      </div>
    `;
  }

  return `
    <p class="bb-kanban-hint">Drag cards, use Move ▾, or focus a card + Alt+← / Alt+→</p>
    <div class="bb-kanban-lanes ${wide ? 'is-wide' : ''}" data-kanban-scope="${scope}">
      ${KANBAN_LANES.map((lane) => {
        const laneTasks = tasks.filter((t) => t.column === lane.id);
        return `
          <div class="bb-lane" data-lane="${lane.id}" data-kanban-scope="${scope}" role="region" aria-label="${lane.label} (${laneTasks.length})">
            <div class="bb-lane-hdr">
              <span>${lane.label}</span>
              <span class="bb-lane-count num">${pad2(laneTasks.length)}</span>
            </div>
            ${laneTasks
              .map((t) => {
                const menuOpen = openMoveTaskId === t.id;
                const targets = KANBAN_LANES.filter((l) => l.id !== t.column);
                return `
                  <article class="bb-task-card ${lane.id === 'done' ? 'is-done' : ''}"
                    tabindex="0"
                    draggable="true"
                    data-task-card="${escapeAttr(t.id)}"
                    data-task-col="${lane.id}"
                    data-kanban-scope="${scope}"
                    aria-label="${escapeAttr(t.title)}, in ${lane.label}. Press Alt+Left or Alt+Right to move.">
                    <div class="bb-task-title">${escapeHtml(t.title)}</div>
                    <div class="bb-task-foot">
                      <span class="bb-task-meta">${t.subject ? `${escapeHtml(t.subject)} · ` : ''}${escapeHtml(t.turn || 'LIVE')}</span>
                      <div class="bb-move-wrap">
                        <button type="button"
                          class="bb-move-btn"
                          data-move-toggle="${escapeAttr(t.id)}"
                          data-kanban-scope="${scope}"
                          aria-haspopup="menu"
                          aria-expanded="${menuOpen}">Move ▾</button>
                        ${
                          menuOpen
                            ? `<div class="bb-move-menu" role="menu" aria-label="Move task ${escapeAttr(t.title)}">
                                ${targets
                                  .map(
                                    (trg) =>
                                      `<button type="button" role="menuitem" data-move-task="${escapeAttr(t.id)}" data-move-to="${trg.id}" data-kanban-scope="${scope}">→ ${trg.label}</button>`,
                                  )
                                  .join('')}
                              </div>`
                            : ''
                        }
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderComparisonContent() {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const scores = computeScores(wb.options, wb.weights);
  const ranked = getRankedIds(wb);

  if (wb.panels.matrix.face === 'compact') {
    return `
      <div class="bb-compact-strip" role="group" aria-label="Ranked options">
        ${ranked
          .map((id, idx) => {
            const opt = wb.options.find((o) => o.id === id);
            const sc = scores[id];
            const isSel = wb.selectedOption === id;
            return `
              <button type="button" class="bb-compact-pill ${isSel ? 'is-selected' : ''}" data-select-option="${id}" aria-pressed="${isSel}">
                <span><strong class="num">${idx + 1}</strong> ${escapeHtml(opt.name)}</span>
                <span class="bb-seg7-well">${renderSeg7(String(sc), { height: 14, variant: idx === 0 ? 'is-orange' : 'is-dark', ariaLabel: `${opt.name} score ${sc}` })}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div class="bb-fader-group" aria-label="Criterion weights">
      ${dom.criteria
        .map((crit, idx) => {
          const w = wb.weights[idx];
          const norm = Math.max(0, Math.min(1, w / 3));
          return `
            <div class="bb-fader-item">
              <div class="bb-fader-meta">
                <span>${escapeHtml(crit)}</span>
                <strong class="num" data-fader-readout="wb-${idx}">×${w.toFixed(1)}</strong>
              </div>
              <div class="bb-fader"
                role="slider"
                tabindex="0"
                style="--v:${norm.toFixed(4)}"
                data-fader="wb"
                data-crit-idx="${idx}"
                aria-label="${escapeAttr(crit)} weight"
                aria-valuemin="0"
                aria-valuemax="3"
                aria-valuenow="${w.toFixed(1)}"
                aria-valuetext="times ${w.toFixed(1)}">
                <div class="bb-fader-groove"><div class="bb-fader-fill"></div></div>
                <div class="bb-fader-cap"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>

    <div class="bb-matrix-list">
      ${ranked
        .map((id, rankIdx) => {
          const opt = wb.options.find((o) => o.id === id);
          const sc = scores[id];
          const isSel = wb.selectedOption === id;
          return `
            <div class="bb-option-card ${isSel ? 'is-selected' : ''} ${rankIdx === 0 ? 'is-leader' : ''}" data-option-card="${id}">
              <div class="bb-option-top">
                <button type="button" class="bb-option-select" data-select-option="${id}" aria-pressed="${isSel}">
                  <span class="bb-rank-badge num">${rankIdx + 1}</span>
                  <span>${escapeHtml(opt.name)}</span>
                </button>
                <span class="bb-option-score-wrap">
                  ${renderSeg7(String(sc), { height: 18, variant: rankIdx === 0 ? 'is-orange' : 'is-dark', ariaLabel: `${opt.name} weighted score ${sc} out of 100` })}
                </span>
              </div>
              <div class="bb-rating-grid">
                ${dom.criteria
                  .map((crit, cIdx) => {
                    const val = opt.ratings[cIdx];
                    return `
                      <div class="bb-rating-row">
                        <span class="bb-rating-label">${escapeHtml(crit)}</span>
                        <div class="bb-rating" role="radiogroup" aria-label="${escapeAttr(opt.name)} ${escapeAttr(crit)} rating">
                          ${[1, 2, 3, 4, 5]
                            .map(
                              (seg) => `
                                <button type="button"
                                  class="bb-rating-seg ${seg <= val ? 'is-filled' : ''}"
                                  role="radio"
                                  aria-checked="${seg === val}"
                                  tabindex="${seg === val ? '0' : '-1'}"
                                  data-rating-opt="${id}"
                                  data-rating-crit="${cIdx}"
                                  data-rating-val="${seg}"
                                  aria-label="${seg} of 5"></button>
                              `,
                            )
                            .join('')}
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderBreakdownContent(breakdown, face, selectedCat, scope = 'wb') {
  const total = breakdown.segments.reduce((a, s) => a + s.value, 0) || 1;
  const glyphByCat = Object.fromEntries(CATEGORICAL_RAMP.map((c) => [c.id, c.glyph]));

  if (face === 'compact') {
    const top2 = breakdown.segments.slice(0, 2);
    return `
      <div class="bb-breakdown-head" style="margin-bottom:6px">
        <span class="bb-breakdown-total num">${total.toLocaleString('en-US')} ${escapeHtml(breakdown.unit)}</span>
        <span class="bb-breakdown-unit">${escapeHtml(top2.map((s) => `${s.label.split(' ')[0]} ${Math.round((s.value / total) * 100)}%`).join(' · '))}</span>
      </div>
      <div class="bb-stacked-bar is-compact" role="img" aria-label="${escapeAttr(breakdown.title)} total ${total} ${escapeAttr(breakdown.unit)}">
        ${breakdown.segments
          .map((s) => `<span class="bb-stacked-seg bb-cat-${s.cat}" style="width:${((s.value / total) * 100).toFixed(2)}%"></span>`)
          .join('')}
      </div>
    `;
  }

  return `
    <div class="bb-breakdown-head">
      <span class="bb-breakdown-total num">${total.toLocaleString('en-US')} <small>${escapeHtml(breakdown.unit)}</small></span>
      <span class="bb-breakdown-unit">ZERO-BASED · 100% STACK</span>
    </div>
    <div class="bb-stacked-bar" role="group" aria-label="${escapeAttr(breakdown.title)} stacked segments">
      ${breakdown.segments
        .map((s) => {
          const pct = Math.round((s.value / total) * 100);
          const pressed = selectedCat === s.id;
          return `<button type="button"
            class="bb-stacked-seg bb-cat-${s.cat}"
            style="width:${((s.value / total) * 100).toFixed(2)}%"
            data-breakdown-seg="${escapeAttr(s.id)}"
            data-breakdown-scope="${scope}"
            aria-pressed="${pressed}"
            title="${escapeAttr(`${s.label}: ${s.value} ${breakdown.unit} (${pct}%)`)}"
            aria-label="${escapeAttr(`${s.label} ${s.value} ${breakdown.unit}, ${pct} percent`)}"></button>`;
        })
        .join('')}
    </div>
    <div class="bb-breakdown-legend">
      ${breakdown.segments
        .map((s) => {
          const pct = Math.round((s.value / total) * 100);
          return `
            <div class="bb-breakdown-row ${selectedCat === s.id ? 'is-active' : ''}">
              <span class="bb-cat-swatch bb-cat-${s.cat}" aria-hidden="true">${glyphByCat[s.cat] || '●'}</span>
              <span>${escapeHtml(s.label)}</span>
              <span class="bb-breakdown-val num">${s.value.toLocaleString('en-US')} ${escapeHtml(breakdown.unit)}</span>
              <span class="bb-breakdown-pct num">${pct}%</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderTrendContent(trend, face, selectedIdx, scope = 'wb') {
  const pts = trend.points;
  const first = pts[0].value;
  const last = pts[pts.length - 1].value;
  const delta = last - first;
  const dir = delta >= 0 ? 'up' : 'down';
  const sign = delta >= 0 ? '+' : '';
  const activeIdx = Math.max(0, Math.min(pts.length - 1, selectedIdx));
  const activePt = pts[activeIdx];

  const vals = [...pts.map((p) => p.value), trend.baseline];
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(1, maxV - minV);
  const padMin = minV - span * 0.14;
  const padMax = maxV + span * 0.14;

  const w = 280;
  const h = face === 'compact' ? 54 : 126;
  const pl = face === 'compact' ? 14 : 18;
  const pr = face === 'compact' ? 14 : 18;
  const ptTop = face === 'compact' ? 10 : 28;
  const pb = face === 'compact' ? 10 : 28;
  const plotW = w - pl - pr;
  const plotH = h - ptTop - pb;

  const xAt = (i) => pl + (pts.length > 1 ? (i / (pts.length - 1)) * plotW : plotW / 2);
  const yAt = (v) => ptTop + (1 - (v - padMin) / (padMax - padMin)) * plotH;
  const baseY = yAt(trend.baseline);
  const poly = pts.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`).join(' ');

  if (face === 'compact') {
    return `
      <div class="bb-trend-top" style="margin-bottom:4px">
        <span class="bb-trend-latest num">${last}${escapeHtml(trend.unit)}</span>
        <span class="bb-delta-pill num" data-dir="${dir}">${delta >= 0 ? '▲' : '▼'} ${sign}${delta}${escapeHtml(trend.unit)}</span>
      </div>
      <svg class="bb-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeAttr(`${trend.title}: latest ${last}${trend.unit}, change ${sign}${delta}${trend.unit}`)}">
        <line x1="${pl}" y1="${baseY.toFixed(1)}" x2="${w - pr}" y2="${baseY.toFixed(1)}" stroke="var(--ochre-mark)" stroke-width="1.2" stroke-dasharray="4 3" />
        <polyline fill="none" stroke="var(--navy)" stroke-width="2" points="${poly}" />
        <circle cx="${xAt(pts.length - 1).toFixed(1)}" cy="${yAt(last).toFixed(1)}" r="3.5" fill="var(--orange-mark)" stroke="var(--ink)" stroke-width="1" />
      </svg>
    `;
  }

  return `
    <div class="bb-trend-top">
      <div>
        <span class="bb-trend-latest num">${last}${escapeHtml(trend.unit)}</span>
        <span class="bb-breakdown-unit" style="margin-left:6px">${escapeHtml(trend.baselineLabel)}</span>
      </div>
      <span class="bb-delta-pill num" data-dir="${dir}">${delta >= 0 ? '▲' : '▼'} ${sign}${delta}${escapeHtml(trend.unit)}</span>
    </div>
    <div class="bb-trend-svg-wrap">
      <svg class="bb-trend-svg" viewBox="0 0 ${w} ${h}" role="group" aria-label="${escapeAttr(`${trend.title} sparkline with ${pts.length} clickable points`)}">
        <text x="276" y="14" text-anchor="end" class="bb-trend-baseline-label">┄ ${escapeHtml(trend.baselineLabel)}</text>
        <line x1="${pl}" y1="${baseY.toFixed(1)}" x2="${w - pr}" y2="${baseY.toFixed(1)}" stroke="var(--ochre-mark)" stroke-width="1.4" stroke-dasharray="4 3" />
        <polyline fill="none" stroke="var(--navy)" stroke-width="2.2" stroke-linejoin="round" points="${poly}" />
        ${pts
          .map((p, i) => {
            const cx = xAt(i).toFixed(1);
            const cy = yAt(p.value).toFixed(1);
            const isSel = i === activeIdx;
            return `
              <g class="bb-trend-point"
                tabindex="0"
                role="button"
                data-trend-idx="${i}"
                data-trend-scope="${scope}"
                aria-pressed="${isSel}"
                aria-label="${escapeAttr(`${p.label}: ${p.value}${trend.unit}. ${p.note}`)}">
                <circle cx="${cx}" cy="${cy}" r="${isSel ? 5.5 : 4}" fill="${isSel ? 'var(--orange-mark)' : 'var(--paper)'}" stroke="var(--ink)" stroke-width="1.5" />
                <text x="${cx}" y="${h - 6}" text-anchor="middle">${escapeHtml(p.label)}</text>
              </g>
            `;
          })
          .join('')}
      </svg>
    </div>
    <div class="bb-trend-readout">
      <span><strong>${escapeHtml(activePt.label)}</strong> · ${escapeHtml(activePt.note)}</span>
      <strong class="num">${activePt.value}${escapeHtml(trend.unit)}</strong>
    </div>
  `;
}

function renderProposalContent() {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const p = wb.panels.proposal;
  const isAccepted = p.stability === 'fixed';
  const isFull = p.face === 'full';

  return `
    <p class="bb-proposal-copy">${escapeHtml(dom.proposal.summary)}</p>
    ${isFull ? `<p class="bb-proposal-copy" style="color:var(--ink-2)"><strong>Impact:</strong> ${escapeHtml(dom.proposal.effect)}</p>` : ''}
    <div class="bb-host-approval bb-approval-dock" role="region" aria-label="Host approval dock">
      <div class="bb-approval-kicker">
        <span>HOST · ${isAccepted ? 'COMMITTED (FIXED)' : 'APPROVAL REQUIRED'}</span>
        <span>REV ${p.revision}</span>
      </div>
      <p class="bb-approval-effect">
        ${
          isAccepted
            ? 'Human confirmed via host chrome. Object promoted to ■ FIXED and protected against assistant eviction.'
            : 'Model-proposed scenario change. Confirming promotes this object from ◇ PROPOSED to ■ FIXED via host chrome.'
        }
      </p>
      <div class="bb-approval-actions">
        ${
          !isAccepted
            ? `
              <button type="button" class="bb-btn is-sm is-dark on-dark" data-proposal-action="cancel"><span>Cancel</span></button>
              <button type="button" class="bb-btn is-sm is-orange on-dark" data-proposal-action="confirm"><span>Confirm</span></button>
            `
            : `
              <button type="button" class="bb-btn is-sm is-ochre on-dark" data-proposal-action="undo"><span>Undo to Proposed</span></button>
            `
        }
      </div>
    </div>
  `;
}

function renderChatColumn() {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const visibleCount = Object.values(wb.panels).filter((p) => p.status !== 'dismissed').length;

  const refusalHtml = wb.refusalBanner
    ? `
      <div class="bb-refusal-slot">
        <div class="bb-host-refusal" role="alert">
          <div class="bb-refusal-hdr">
            <span class="bb-refusal-code">✕ HOST REFUSAL · ${escapeHtml(wb.refusalBanner.code)}</span>
            <button type="button" class="bb-btn is-sm is-dark on-dark" data-dismiss-refusal="1"><span>Dismiss</span></button>
          </div>
          <p class="bb-refusal-msg">${escapeHtml(wb.refusalBanner.reason)}</p>
        </div>
      </div>
    `
    : '';

  return `
    <div class="bb-chat-bezel">
      <section class="bb-chat-screen" aria-label="Paper conversation transcript">
        <header class="bb-chat-hdr">
          <div class="bb-chat-title-wrap">
            <div class="bb-chat-kicker">${escapeHtml(dom.kicker)}</div>
            <h2 class="bb-chat-title">${escapeHtml(dom.title)}</h2>
          </div>
          <div class="bb-onboard-pips" aria-label="${visibleCount} objects on board">
            <span>ON BOARD</span>
            <span class="bb-pip-row">
              ${Object.values(wb.panels)
                .filter((p) => p.status !== 'dismissed')
                .map((p) => `<i class="bb-pip" style="--c:var(${getPanelExplanation(p.id).color})"></i>`)
                .join('')}
            </span>
          </div>
        </header>

        <div id="bb-thread-scroll" class="bb-thread-scroll">
          ${wb.turns
            .map((t, idx) => {
              if (t.role === 'user') {
                return `
                  <article class="bb-turn" id="bb-turn-${pad2(t.no)}" data-turn-no="${t.no}">
                    <div class="bb-turn-rail">
                      <span class="bb-turn-no">#${pad2(t.no)}</span>
                    </div>
                    <div class="bb-turn-user-wrap">
                      ${
                        t.ctx && t.ctx.length
                          ? `<div class="bb-turn-ctx-row">${t.ctx
                              .map(
                                (c) =>
                                  `<span class="bb-turn-ctx-tag"><i class="bb-pip" style="--c:var(${c.color})"></i>${escapeHtml(c.label)}</span>`,
                              )
                              .join('')}</div>`
                          : ''
                      }
                      <div class="bb-turn-user-bubble">${escapeHtml(t.text)}</div>
                    </div>
                  </article>
                `;
              }
              return `
                <article class="bb-turn" data-turn-reply="${t.no}" data-turn-idx="${idx}">
                  <div class="bb-turn-rail">
                    <span class="bb-turn-no" aria-hidden="true">AI</span>
                    <div class="bb-turn-pips">
                      ${(t.pips || []).map((c) => `<i class="bb-pip" style="--c:var(${c})"></i>`).join('')}
                    </div>
                  </div>
                  <div class="bb-turn-body">
                    ${t.html}
                    ${
                      t.liftingSlip
                        ? `<div class="bb-slip" aria-live="polite">
                            <div class="bb-slip-head"><span>INLINE PROJECTION · LIFTING TO BOARD</span><span>${escapeHtml(t.liftingSlip.zone)}</span></div>
                            <div class="bb-slip-scan"></div>
                            <div class="bb-slip-preview">${escapeHtml(t.liftingSlip.preview)}</div>
                          </div>`
                        : ''
                    }
                    ${(t.tokens || [])
                      .map(
                        (tk) => `
                          <button type="button" class="bb-return-token" data-focus-panel="${tk.panelId}" data-from-turn="${pad2(t.no)}">
                            <i class="bb-pip" style="--c:var(${tk.color})" aria-hidden="true"></i>
                            <span class="bb-return-token-label">↗ ${escapeHtml(tk.label)}</span>
                            <span class="bb-return-token-meta">ON BOARD ${escapeHtml(tk.zone)}</span>
                          </button>
                        `,
                      )
                      .join('')}
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>

        ${refusalHtml}

        <div class="bb-composer-dock">
          <div class="bb-quick-chips" role="group" aria-label="Quick prompts">
            <button type="button" class="bb-quick-chip" data-quick-ask="Why did the ranking change?">Why did the ranking change?</button>
            <button type="button" class="bb-quick-chip" data-quick-ask="${escapeAttr(dom.breakdownChip)}">${escapeHtml(dom.breakdownChip)}</button>
            <button type="button" class="bb-quick-chip" data-quick-ask="Propose a compensation">Propose a compensation</button>
            <button type="button" class="bb-quick-chip" data-quick-ask="Reconsider another option">Reconsider another option</button>
            <button type="button" class="bb-quick-chip" data-kind="test" data-test-evict="1">Test assistant evicting fixed panel</button>
          </div>

          <form id="bb-composer-form" class="bb-composer-box">
            ${
              wb.ctxChips.length
                ? `<div class="bb-ctx-strip ${wb.boardCtxEnabled ? '' : 'is-muted'}" aria-label="Attached context from board">
                    <span class="bb-ctx-label">FROM BOARD${wb.boardCtxEnabled ? '' : ' (WITHHELD)'}</span>
                    ${wb.ctxChips
                      .map(
                        (c) => `
                          <span class="bb-ctx-chip">
                            <i class="bb-pip" style="--c:var(${c.color})" aria-hidden="true"></i>
                            <span>${escapeHtml(c.label)}</span>
                            <button type="button" data-remove-ctx="${escapeAttr(c.key)}" aria-label="Withhold ${escapeAttr(c.label)}">×</button>
                          </span>
                        `,
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <label for="bb-composer-input" class="sr-only">Ask Blackboard about the active workspace</label>
            <textarea id="bb-composer-input" class="bb-composer-input" rows="2" placeholder="Ask about weights, trade-offs, or next tasks…"></textarea>
            <div class="bb-composer-row">
              <button type="button" class="bb-ctx-toggle" data-toggle-board-ctx="1" aria-pressed="${wb.boardCtxEnabled}">
                <span class="bb-ctx-toggle-dot" aria-hidden="true"></span>
                <span>Board Context: ${wb.boardCtxEnabled ? 'Shared' : 'Withheld'}</span>
              </button>
              <button type="submit" class="bb-btn is-orange"><span>Send ↗</span></button>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;
}

function renderWorkbench() {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const boardSnapshot = buildDomainBoardSnapshot(wb.domainId, wb.panels);
  const layoutLint = lintBoardLayout(boardSnapshot);
  const lintStatus = !layoutLint.ok ? 'error' : layoutLint.warnings.length ? 'warn' : 'ok';
  const lintGlyph = !layoutLint.ok ? '✕' : layoutLint.warnings.length ? '▲' : '✓';
  const visiblePanelsCount = Object.values(wb.panels).filter((p) => p.status !== 'dismissed').length;

  const isPhone = typeof window !== 'undefined' && window.innerWidth < 768;
  const chatHidden = isPhone && wb.mobileTab !== 'chat';
  const boardHidden = isPhone && wb.mobileTab !== 'board';

  const leftPanelsHtml = [
    renderPanelShell('entity', renderEntityContent(getSelectedOption(wb), wb.panels.entity.face)),
    renderPanelShell('board', renderKanbanContent(wb.tasks, wb.panels.board.face, wb.openMoveTaskId, 'wb', false)),
  ].join('');

  const rightPanelsHtml = [
    renderPanelShell('matrix', renderComparisonContent()),
    renderPanelShell('breakdown', renderBreakdownContent(dom.breakdown, wb.panels.breakdown.face, wb.selectedBreakdownCat, 'wb')),
    renderPanelShell('trend', renderTrendContent(dom.trend, wb.panels.trend.face, wb.selectedTrendIdx, 'wb')),
    renderPanelShell('proposal', renderProposalContent()),
  ].join('');

  const backTurnBar = wb.mobileReturnTurn
    ? `
      <div class="bb-host-bar bb-back-turn-bar">
        <span>FOCUSED INSTRUMENT</span>
        <button type="button" class="bb-btn is-sm is-dark on-dark" data-mobile-back-turn="${escapeAttr(wb.mobileReturnTurn)}">
          <span>← Back to turn #${escapeHtml(wb.mobileReturnTurn)}</span>
        </button>
      </div>
    `
    : '';

  return `
    <div class="bb-workbench-bar">
      <div class="bb-domain-switcher" role="group" aria-label="Switch domain">
        <span class="bb-domain-label">DOMAIN</span>
        ${Object.values(DOMAIN_FIXTURES)
          .map(
            (d) =>
              `<button type="button" class="bb-domain-btn" data-switch-domain="${d.id}" aria-pressed="${wb.domainId === d.id}">${escapeHtml(d.label)}</button>`,
          )
          .join('')}
      </div>

      <div class="bb-lint-pill" data-status="${lintStatus}" role="status" title="Live result from lintBoardLayout()">
        <span>${lintGlyph} BOARD LINT</span>
        <span class="num">${layoutLint.errors.length} ERR · ${layoutLint.warnings.length} WARN</span>
      </div>
    </div>

    <div class="bb-mobile-tabs" role="tablist" aria-label="Workspace view on mobile" ${isPhone ? '' : 'hidden'}>
      <button type="button"
        id="bb-mtab-chat"
        class="bb-mobile-tab"
        role="tab"
        aria-selected="${wb.mobileTab === 'chat'}"
        ${isPhone ? 'aria-controls="bb-mpanel-chat"' : ''}
        tabindex="${wb.mobileTab === 'chat' ? '0' : '-1'}"
        data-mobile-tab="chat">Chat</button>
      <button type="button"
        id="bb-mtab-board"
        class="bb-mobile-tab"
        role="tab"
        aria-selected="${wb.mobileTab === 'board'}"
        ${isPhone ? 'aria-controls="bb-mpanel-board"' : ''}
        tabindex="${wb.mobileTab === 'board' ? '0' : '-1'}"
        data-mobile-tab="board">Board (${visiblePanelsCount})</button>
    </div>

    ${
      isPhone
        ? `
          <div id="bb-mpanel-chat" role="tabpanel" aria-labelledby="bb-mtab-chat" ${chatHidden ? 'hidden' : ''}>
            ${renderChatColumn()}
          </div>
          <div id="bb-mpanel-board" role="tabpanel" aria-labelledby="bb-mtab-board" ${boardHidden ? 'hidden' : ''}>
            ${backTurnBar}
            <div class="bb-mobile-board-stack">
              <div class="bb-zone">
                <div class="bb-zone-heading"><strong>LEFT · ESTABLISHED</strong><span>ANCHORED WORK</span></div>
                ${leftPanelsHtml}
              </div>
              <div class="bb-zone">
                <div class="bb-zone-heading"><strong>RIGHT · EXPLORING</strong><span>LIVE INSTRUMENTS</span></div>
                ${rightPanelsHtml}
              </div>
            </div>
          </div>
        `
        : `
          <div class="bb-surround">
            <aside class="bb-zone bb-zone-left" aria-label="Left established zone">
              <div class="bb-zone-heading"><strong>LEFT · ESTABLISHED</strong><span>ENTITY · BOARD</span></div>
              ${leftPanelsHtml}
            </aside>

            <div class="bb-zone bb-zone-center">
              ${renderChatColumn()}
            </div>

            <aside class="bb-zone bb-zone-right" aria-label="Right exploring zone">
              <div class="bb-zone-heading"><strong>RIGHT · EXPLORING</strong><span>COMPARE · BREAKDOWN · TREND</span></div>
              ${rightPanelsHtml}
            </aside>
          </div>
        `
    }
  `;
}

// ============================================================================
// 8. View 2: Primitive Sheet Rendering
// ============================================================================

function renderPrimitiveSheet() {
  const dom = DOMAIN_FIXTURES.lms;
  const selOpt = dom.options[0];

  const signalTokens = [
    { name: 'Navy (Light)', hex: TOKENS.color.signal.navy.light.$value, oklch: TOKENS.color.signal.navy.light.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.navy.light.$extensions['dev.blackboard.color'].contrast, fg: '#eef0f2' },
    { name: 'Positive (Light)', hex: TOKENS.color.signal.positive.light.$value, oklch: TOKENS.color.signal.positive.light.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.positive.light.$extensions['dev.blackboard.color'].contrast, fg: '#eef0f2' },
    { name: 'Ochre Text', hex: TOKENS.color.signal.ochre.text.$value, oklch: TOKENS.color.signal.ochre.text.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.ochre.text.$extensions['dev.blackboard.color'].contrast, fg: '#eef0f2' },
    { name: 'Ochre Mark', hex: TOKENS.color.signal.ochre.mark.$value, oklch: TOKENS.color.signal.ochre.mark.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.ochre.mark.$extensions['dev.blackboard.color'].contrast, barOnly: true },
    { name: 'Orange Text', hex: TOKENS.color.signal.orange.text.$value, oklch: TOKENS.color.signal.orange.text.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.orange.text.$extensions['dev.blackboard.color'].contrast, fg: '#eef0f2' },
    { name: 'Orange Mark (Dark Ink!)', hex: TOKENS.color.signal.orange.mark.$value, oklch: TOKENS.color.signal.orange.mark.$extensions['dev.blackboard.color'].oklch, note: TOKENS.color.signal.orange.mark.$extensions['dev.blackboard.color'].contrast, fg: '#1a1c1e' },
  ];

  const cats = ['all', 'layout', 'text', 'data', 'control', 'escape-hatch'];
  const q = appState.primTableSearch.trim().toLowerCase();
  const filteredPrims = PRIMITIVES.filter((pr) => {
    if (appState.primTableCat !== 'all' && pr.category !== appState.primTableCat) return false;
    if (!q) return true;
    return (
      pr.id.toLowerCase().includes(q) ||
      pr.displayName.toLowerCase().includes(q) ||
      pr.category.toLowerCase().includes(q) ||
      pr.bertinChannels.join(' ').toLowerCase().includes(q)
    );
  });

  const faderNorm = Math.max(0, Math.min(1, appState.primFaderVal / 3));
  const faderScore = Math.round((appState.primFaderVal / 3) * 100);

  return `
    <div class="bb-page">
      <header class="bb-hero-plate">
        <div>
          <div class="bb-chat-kicker">LAYER 1 &amp; 2 · EDITORIAL INSTRUMENT SPECIMENS</div>
          <h1>Primitive Sheet (${PRIMITIVES.length} Primitives)</h1>
          <p>Live specimens of the 4 new pragmatic v1 primitives (<code>entity</code>, <code>board</code>, <code>breakdown</code>, <code>trend</code>), tactile hardware controls, OKLCH &amp; CVD-safe categorical ramps, unforgeable host chrome vs model callouts, and all 3 stability tiers.</p>
        </div>
        <span class="bb-stab-badge">WCAG 2.1 AA · ZERO DEPS</span>
      </header>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>1. Four New Pragmatic v1 Primitives (Full ↔ Compact)</h2>
          <p>Toggle any specimen between full working view and compact strip</p>
        </div>
        <div class="bb-grid-2">
          <div class="bb-sheet-card">
            <div class="bb-panel-hdr" style="margin:-14px -14px 12px;border-radius:var(--bb-radius-grid) var(--bb-radius-grid) 0 0">
              <div class="bb-panel-title-group"><span class="bb-pip" style="--c:var(--cat-k0)"></span><h3 class="bb-panel-title">entity · Fact Sheet</h3></div>
              <button type="button" class="bb-mini-btn" data-prim-face="entity">${appState.primFaces.entity === 'full' ? 'Compact' : 'Expand'}</button>
            </div>
            ${renderEntityContent(selOpt, appState.primFaces.entity)}
          </div>

          <div class="bb-sheet-card">
            <div class="bb-panel-hdr" style="margin:-14px -14px 12px;border-radius:var(--bb-radius-grid) var(--bb-radius-grid) 0 0">
              <div class="bb-panel-title-group"><span class="bb-pip" style="--c:var(--cat-k1)"></span><h3 class="bb-panel-title">board · State Kanban</h3></div>
              <button type="button" class="bb-mini-btn" data-prim-face="board">${appState.primFaces.board === 'full' ? 'Compact' : 'Expand'}</button>
            </div>
            ${renderKanbanContent(appState.primTasks, appState.primFaces.board, appState.primOpenMoveId, 'prim', false)}
          </div>

          <div class="bb-sheet-card">
            <div class="bb-panel-hdr" style="margin:-14px -14px 12px;border-radius:var(--bb-radius-grid) var(--bb-radius-grid) 0 0">
              <div class="bb-panel-title-group"><span class="bb-pip" style="--c:var(--cat-k2)"></span><h3 class="bb-panel-title">breakdown · Part-to-Whole</h3></div>
              <button type="button" class="bb-mini-btn" data-prim-face="breakdown">${appState.primFaces.breakdown === 'full' ? 'Compact' : 'Expand'}</button>
            </div>
            ${renderBreakdownContent(dom.breakdown, appState.primFaces.breakdown, appState.primBreakdownSel, 'prim')}
          </div>

          <div class="bb-sheet-card">
            <div class="bb-panel-hdr" style="margin:-14px -14px 12px;border-radius:var(--bb-radius-grid) var(--bb-radius-grid) 0 0">
              <div class="bb-panel-title-group"><span class="bb-pip" style="--c:var(--cat-k3)"></span><h3 class="bb-panel-title">trend · Baseline Sparkline</h3></div>
              <button type="button" class="bb-mini-btn" data-prim-face="trend">${appState.primFaces.trend === 'full' ? 'Compact' : 'Expand'}</button>
            </div>
            ${renderTrendContent(dom.trend, appState.primFaces.trend, appState.primTrendIdx, 'prim')}
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>2. Tactile Hardware Instrument Controls</h2>
          <p>Recessed ARIA slider · 7-segment SVG readout · 5-segment radiogroup · 23×7 Dot-Matrix LCD</p>
        </div>
        <div class="bb-grid-3">
          <div class="bb-sheet-card">
            <div class="bb-fader-meta" style="margin-bottom:8px">
              <span>RECESSED FADER</span>
              <strong class="num" data-fader-readout="prim-0">×${appState.primFaderVal.toFixed(1)}</strong>
            </div>
            <div class="bb-fader"
              role="slider"
              tabindex="0"
              style="--v:${faderNorm.toFixed(4)}"
              data-fader="prim"
              data-crit-idx="0"
              aria-label="Specimen fader"
              aria-valuemin="0"
              aria-valuemax="3"
              aria-valuenow="${appState.primFaderVal.toFixed(1)}"
              aria-valuetext="times ${appState.primFaderVal.toFixed(1)}">
              <div class="bb-fader-groove"><div class="bb-fader-fill"></div></div>
              <div class="bb-fader-cap"></div>
            </div>
            <div style="margin-top:14px;display:flex;align-items:center;justify-content:space-between;gap:8px">
              <span class="bb-rating-label">LINKED 7-SEG DISPLAY</span>
              <span class="bb-option-score-wrap" id="bb-prim-seg7-wrap">${renderSeg7(pad2(faderScore), { height: 24, variant: 'is-orange', ariaLabel: `Specimen score ${faderScore}` })}</span>
            </div>
          </div>

          <div class="bb-sheet-card">
            <div class="bb-fader-meta" style="margin-bottom:10px">
              <span>5-SEGMENT RATING (RADIOGROUP)</span>
              <strong class="num">${appState.primRatingVal} / 5</strong>
            </div>
            <div class="bb-rating" role="radiogroup" aria-label="Specimen 5-segment rating">
              ${[1, 2, 3, 4, 5]
                .map(
                  (seg) => `
                    <button type="button"
                      class="bb-rating-seg ${seg <= appState.primRatingVal ? 'is-filled' : ''}"
                      role="radio"
                      aria-checked="${seg === appState.primRatingVal}"
                      tabindex="${seg === appState.primRatingVal ? '0' : '-1'}"
                      data-prim-rating="${seg}"
                      aria-label="${seg} of 5"></button>
                  `,
                )
                .join('')}
            </div>
            <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="bb-btn is-sm"><span>Plate Cap</span></button>
              <button type="button" class="bb-btn is-sm is-navy"><span>Navy Cap</span></button>
              <button type="button" class="bb-btn is-sm is-orange"><span>Orange · Dark Ink</span></button>
            </div>
          </div>

          <div class="bb-sheet-card">
            <div class="bb-fader-meta" style="margin-bottom:10px">
              <span>23×7 DOT-MATRIX CANVAS</span>
              <strong>${escapeHtml(appState.primLcdWord)}</strong>
            </div>
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
              <span class="bb-lcd-bezel">
                <canvas id="bb-prim-lcd" class="bb-dm-canvas" width="69" height="21" role="img" aria-label="Specimen LCD: ${escapeAttr(appState.primLcdWord)}"></canvas>
              </span>
              <span class="bb-breakdown-unit">5×3 GLYPH MATRIX</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${['READY', 'THINK', 'LIFT', 'CHECK']
                .map(
                  (w) =>
                    `<button type="button" class="bb-mini-btn" data-prim-lcd="${w}" aria-pressed="${appState.primLcdWord === w}">${w}</button>`,
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>3. OKLCH Signal Palette &amp; CVD-Verified k0–k4 Categorical Ramp</h2>
          <p>Pulled directly from tokens/generated/tokens.mjs · paired colour + hatch + glyph</p>
        </div>
        <div class="bb-sheet-card">
          <div class="bb-swatch-grid" style="margin-bottom:14px">
            ${signalTokens
              .map(
                (t) => `
                  <div class="bb-swatch-card">
                    ${
                      t.barOnly
                        ? `<div class="bb-swatch-chip bb-swatch-bar-split">
                            <span class="bb-swatch-color-bar" style="background:${t.hex}" aria-hidden="true"></span>
                            <span class="bb-swatch-plate-label">
                              <span>${escapeHtml(t.name)}</span>
                              <span class="num">${t.hex}</span>
                            </span>
                          </div>`
                        : `<div class="bb-swatch-chip" style="background:${t.hex};color:${t.fg}">
                            <span>${escapeHtml(t.name)}</span>
                            <span class="num">${t.hex}</span>
                          </div>`
                    }
                    <div class="bb-swatch-meta">${escapeHtml(t.oklch)}<br>${escapeHtml(t.note)}</div>
                  </div>
                `,
              )
              .join('')}
          </div>
          <div class="bb-swatch-grid">
            ${CATEGORICAL_RAMP.map(
              (c) => `
                <div class="bb-swatch-card">
                  <div class="bb-swatch-chip bb-cat-${c.id}">
                    <span class="bb-swatch-scrim">${c.glyph} ${c.id.toUpperCase()} (${escapeHtml(c.hatch)})</span>
                    <span class="bb-swatch-scrim num">${c.light}</span>
                  </div>
                  <div class="bb-swatch-meta">Light: ${escapeHtml(c.oklchLight)}<br>Dark: ${c.dark} · ${escapeHtml(c.oklchDark)}</div>
                </div>
              `,
            ).join('')}
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>4. Unforgeable Host Chrome vs. Model-Authored Callouts (T2)</h2>
          <p>Dark display ground + 3px diagonal knurl + 4px rail reserved exclusively for host chrome</p>
        </div>
        <div class="bb-grid-2">
          <div class="bb-sheet-card" style="display:grid;gap:10px">
            <div class="bb-fader-meta"><span>UNFORGEABLE HOST CHROME (.bb-host-*)</span><strong>TRUSTED HOST</strong></div>
            <div class="bb-host-why"><strong>HOST · WHY THIS VIEW</strong> — Provenance &amp; omission drawer owned by host chrome.</div>
            <div class="bb-host-approval"><strong>HOST · APPROVAL REQUIRED</strong> — Consequential action confirmation dock (T3).</div>
            <div class="bb-host-refusal"><strong>✕ SYSTEM REFUSAL</strong> — Policy &amp; stability protection banner (T5).</div>
            <div><span class="bb-host-lamp"><span class="bb-lamp-dot"></span><span>OFFLINE · SYNTHETIC SHOWCASE</span></span></div>
          </div>
          <div class="bb-sheet-card" style="display:grid;gap:10px">
            <div class="bb-fader-meta"><span>MODEL-AUTHORED CALLOUTS (LIGHT PLATE)</span><strong>DECLARATIVE</strong></div>
            <div class="bb-callout" data-tone="neutral"><span class="bb-callout-title">● Neutral Note</span><span>Informational framing generated inside a light surface plate.</span></div>
            <div class="bb-callout" data-tone="positive"><span class="bb-callout-title">✓ Positive Signal</span><span>Verified headroom or threshold met, always paired with text/glyph.</span></div>
            <div class="bb-callout" data-tone="caution"><span class="bb-callout-title">▲ Caution Trade-off</span><span>Uses calibrated ochre text (#7c5d26, ≥4.95:1 AA on plate-2).</span></div>
            <div class="bb-callout" data-tone="critical"><span class="bb-callout-title">✕ Critical Exception</span><span>Scarce orange signal (#b83511 text / #ee5a32 mark with dark ink).</span></div>
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>5. Stability Tiers (4-Channel Grammar) — Light Plate &amp; Dark Field</h2>
          <p>Simultaneous border/texture + glyph (■ / ● / ◇) + text badge + calibrated colour</p>
        </div>
        <div class="bb-grid-2">
          <div class="bb-sheet-card" style="display:grid;gap:10px">
            <div class="bb-fader-meta"><span>ON LIGHT PLATE</span><strong>.bb-stab-*</strong></div>
            ${Object.values(STABILITY_TIERS)
              .map(
                (t) => `
                  <div class="${t.cssClass}" style="padding:10px 12px;border-radius:var(--bb-radius-cap);display:grid;gap:6px">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                      <span class="bb-stab-badge">${escapeHtml(t.label)}</span>
                      <span class="bb-task-meta">${escapeHtml(t.borderStyle)}</span>
                    </div>
                    <span style="font-size:12.5px;color:var(--ink-2)">${escapeHtml(t.summary)}</span>
                  </div>
                `,
              )
              .join('')}
          </div>
          <div class="bb-dark-field" style="display:grid;gap:10px">
            <div class="bb-zone-heading"><strong>ON DARK FIELD</strong><span>HIGH-CONTRAST DARK CALIBRATION</span></div>
            ${Object.values(STABILITY_TIERS)
              .map(
                (t) => `
                  <div class="bb-dark-stab-card" data-tier="${t.id}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                      <span class="bb-dark-stab-badge">${t.glyph} ${escapeHtml(t.label)}</span>
                      <span style="font-family:var(--mono);font-size:9.5px;color:var(--ink-on-dark-muted)">${escapeHtml(t.borderStyle)}</span>
                    </div>
                    <span style="font-size:12.5px;color:var(--bb-color-ink-on-dark-secondary)">${escapeHtml(t.whoCanMutate)}</span>
                  </div>
                `,
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>6. Complete 37-Primitive Reference Table</h2>
          <p>Pulled live from design-system/catalogue/catalogue.mjs (${filteredPrims.length} of ${PRIMITIVES.length} shown)</p>
        </div>
        <div class="bb-sheet-card">
          <div class="bb-filter-bar">
            ${cats
              .map(
                (c) =>
                  `<button type="button" class="bb-mini-btn" data-prim-cat="${c}" aria-pressed="${appState.primTableCat === c}">${escapeHtml(c)}</button>`,
              )
              .join('')}
            <label for="bb-prim-search" class="sr-only">Filter primitives</label>
            <input id="bb-prim-search" class="bb-search-input" type="search" value="${escapeAttr(appState.primTableSearch)}" placeholder="Search ID, name, or Bertin channel…">
          </div>
          <div class="bb-table-wrap">
            <table class="bb-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Display Name</th>
                  <th>Category</th>
                  <th>Bertin Channels</th>
                  <th>Cleveland Rank</th>
                  <th>Data Types</th>
                  <th>Compact</th>
                  <th>ARIA Pattern</th>
                  <th>Maturity</th>
                </tr>
              </thead>
              <tbody>
                ${filteredPrims
                  .map(
                    (pr) => `
                      <tr>
                        <td><code>${escapeHtml(pr.id)}</code></td>
                        <td><strong>${escapeHtml(pr.displayName)}</strong></td>
                        <td><span class="bb-tag">${escapeHtml(pr.category)}</span></td>
                        <td><div class="bb-tag-list">${pr.bertinChannels.length ? pr.bertinChannels.map((ch) => `<span class="bb-tag">${escapeHtml(ch)}</span>`).join('') : '<span class="bb-task-meta">—</span>'}</div></td>
                        <td class="num">${pr.clevelandRank ?? '—'}</td>
                        <td><div class="bb-tag-list">${pr.dataTypes.map((dt) => `<span class="bb-tag">${escapeHtml(dt)}</span>`).join('')}</div></td>
                        <td>${pr.supportsCompact ? '✓ Yes' : '— No'}</td>
                        <td><code>${escapeHtml(pr.ariaPattern || '—')}</code></td>
                        <td><span class="bb-tag" data-tone="${pr.maturity === 'proven' ? 'proven' : 'v1'}">${escapeHtml(pr.maturity)}</span></td>
                      </tr>
                    `,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  `;
}

// ============================================================================
// 9. View 3: Catalogue & Perceptual Linter Rendering
// ============================================================================

function evaluateLinterPayload(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    if (parsed && typeof parsed === 'object' && 'current' in parsed && 'transition' in parsed) {
      const res = checkStabilityTransition(parsed.current, parsed.transition);
      return { kind: 'stability', result: res };
    }
    const res = lintSurface(parsed, { zone: 'right' });
    return { kind: 'surface', result: res };
  } catch (err) {
    return { kind: 'parse-error', message: err.message };
  }
}

function renderLinterDiagnostics(evalRes) {
  if (evalRes.kind === 'parse-error') {
    return `
      <div class="bb-diag" data-sev="error">
        <div class="bb-diag-head"><span class="bb-diag-sev">✕ JSON PARSE ERROR</span><span>INPUT</span></div>
        <div class="bb-diag-msg">${escapeHtml(evalRes.message)}</div>
      </div>
    `;
  }

  if (evalRes.kind === 'stability') {
    const r = evalRes.result;
    if (r.allowed) {
      return `
        <div class="bb-diag" data-sev="pass">
          <div class="bb-diag-head"><span class="bb-diag-sev">✓ TRANSITION ALLOWED</span><span>rev ${r.nextState.revision}</span></div>
          <div class="bb-diag-msg">Next stability: <strong>${escapeHtml(r.nextState.stability)}</strong> · status: <strong>${escapeHtml(r.nextState.status)}</strong></div>
          <div class="bb-diag-sug">Audit entry recorded for actor="${escapeHtml(r.auditEntry.actor)}" via origin="${escapeHtml(r.auditEntry.origin)}".</div>
        </div>
      `;
    }
    return `
      <div class="bb-host-refusal" role="alert">
        <div class="bb-refusal-hdr"><span class="bb-refusal-code">✕ STABILITY REFUSAL · ${escapeHtml(r.code)}</span></div>
        <p class="bb-refusal-msg">${escapeHtml(r.reason)}</p>
      </div>
    `;
  }

  const { ok, errors, warnings, diagnostics } = evalRes.result;
  if (!diagnostics.length) {
    return `
      <div class="bb-diag" data-sev="pass">
        <div class="bb-diag-head"><span class="bb-diag-sev">✓ PASS · 0 ERRORS · 0 WARNINGS</span><span>10 RULES CHECKED</span></div>
        <div class="bb-diag-msg">Surface passes all 10 deterministic perceptual &amp; trust rules in lintSurface().</div>
      </div>
    `;
  }

  return `
    <div class="bb-diag" data-sev="${ok ? 'warning' : 'error'}">
      <div class="bb-diag-head">
        <span class="bb-diag-sev">${ok ? '▲ PASSED WITH WARNINGS' : '✕ FAILED PERCEPTUAL LINT'}</span>
        <span class="num">${errors.length} ERR · ${warnings.length} WARN</span>
      </div>
    </div>
    ${diagnostics
      .map(
        (d) => `
          <div class="bb-diag" data-sev="${d.severity}">
            <div class="bb-diag-head">
              <span class="bb-diag-sev">${d.severity === 'error' ? '✕ ERROR' : '▲ WARN'} · ${escapeHtml(d.rule)}</span>
              <span>${d.nodeId ? `node: ${escapeHtml(d.nodeId)}` : 'surface'}</span>
            </div>
            <div class="bb-diag-msg">${escapeHtml(d.message)}</div>
            ${d.suggestion ? `<div class="bb-diag-sug">→ ${escapeHtml(d.suggestion)}</div>` : ''}
          </div>
        `,
      )
      .join('')}
  `;
}

function renderCatalogueView() {
  const sum = getCatalogueSummary();
  const q = appState.catSearch.trim().toLowerCase();
  const families = FAMILIES.filter((f) => {
    if (appState.catFilter !== 'all' && f.status !== appState.catFilter) return false;
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.question.toLowerCase().includes(q) ||
      f.primitives.join(' ').toLowerCase().includes(q)
    );
  });

  const evalRes = evaluateLinterPayload(appState.linterJson);

  return `
    <div class="bb-page">
      <header class="bb-hero-plate">
        <div>
          <div class="bb-chat-kicker">LAYER 2 &amp; 3 · UNIFIED CATALOGUE &amp; VALIDATOR</div>
          <h1>18-Family Reconciliation &amp; Perceptual Linter</h1>
          <p>Single source of truth imported directly from <code>catalogue.mjs</code> and <code>perceptual-lint.mjs</code>: ${sum.families.total} representation families (${sum.families.covered} covered, ${sum.families.v1New} new v1, ${sum.families.deferred} deferred), ${sum.specimens.total} form specimens, ${sum.behaviourRules} behaviour rules, ${sum.trustRules} trust rules, and ${sum.primitives.total} primitives.</p>
        </div>
        <div class="bb-tag-list">
          <span class="bb-tag" data-tone="proven">${sum.families.covered} Covered</span>
          <span class="bb-tag" data-tone="v1">${sum.families.v1New} New v1</span>
          <span class="bb-tag" data-tone="deferred">${sum.families.deferred} Deferred</span>
        </div>
      </header>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>1. Interactive 18-Family Morphology Matrix</h2>
          <p>Showing ${families.length} of ${FAMILIES.length} families</p>
        </div>
        <div class="bb-sheet-card">
          <div class="bb-filter-bar">
            <button type="button" class="bb-mini-btn" data-cat-filter="all" aria-pressed="${appState.catFilter === 'all'}">All (${sum.families.total})</button>
            <button type="button" class="bb-mini-btn" data-cat-filter="covered" aria-pressed="${appState.catFilter === 'covered'}">Covered (${sum.families.covered})</button>
            <button type="button" class="bb-mini-btn" data-cat-filter="v1-new" aria-pressed="${appState.catFilter === 'v1-new'}">New v1 (${sum.families.v1New})</button>
            <button type="button" class="bb-mini-btn" data-cat-filter="deferred" aria-pressed="${appState.catFilter === 'deferred'}">Deferred (${sum.families.deferred})</button>
            <label for="bb-cat-search" class="sr-only">Search families</label>
            <input id="bb-cat-search" class="bb-search-input" type="search" value="${escapeAttr(appState.catSearch)}" placeholder="Search family, question, or primitive…">
          </div>
          <div class="bb-table-wrap">
            <table class="bb-table">
              <thead>
                <tr>
                  <th>Family</th>
                  <th>Representation Question</th>
                  <th>Status</th>
                  <th>Maturity</th>
                  <th>Primitives</th>
                  <th>Surround / Notes</th>
                </tr>
              </thead>
              <tbody>
                ${families
                  .map((f) => {
                    const tone = f.status === 'covered' ? 'proven' : f.status === 'v1-new' ? 'v1' : 'deferred';
                    return `
                      <tr>
                        <td><strong>${escapeHtml(f.name)}</strong></td>
                        <td>${escapeHtml(f.question)}</td>
                        <td><span class="bb-tag" data-tone="${tone}">${escapeHtml(f.status)}</span></td>
                        <td><span class="bb-tag">${escapeHtml(f.maturity)}</span></td>
                        <td><div class="bb-tag-list">${f.primitives.map((p) => `<span class="bb-tag">${escapeHtml(p)}</span>`).join('')}</div></td>
                        <td>
                          ${f.surroundObject ? `<strong>${escapeHtml(f.surroundObject)}</strong>` : ''}
                          ${f.deferralReason ? `<div>${escapeHtml(f.deferralReason)}</div><div style="margin-top:4px;color:var(--ink-muted)"><strong>Promotion:</strong> ${escapeHtml(f.promotionCriteria)}</div>` : ''}
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>2. Behaviour Rules (6) &amp; Trust Rules (5)</h2>
          <p>Behaviour separated from UI form · host &amp; human invariants explicit</p>
        </div>
        <div class="bb-grid-2">
          <div class="bb-sheet-card" style="display:grid;gap:10px">
            <div class="bb-fader-meta"><span>BEHAVIOUR RULES (P1, P20–P24)</span><strong>${BEHAVIOUR_RULES.length} RULES</strong></div>
            ${BEHAVIOUR_RULES.map(
              (r) => `
                <div class="bb-callout" data-tone="neutral">
                  <span class="bb-callout-title">${escapeHtml(r.id)} · ${escapeHtml(r.name)}</span>
                  <span style="font-size:12.5px"><strong>Host:</strong> ${escapeHtml(r.hostInvariant)}</span>
                  <span style="font-size:12.5px;color:var(--ink-2)"><strong>Human:</strong> ${escapeHtml(r.humanInvariant)}</span>
                </div>
              `,
            ).join('')}
          </div>
          <div class="bb-sheet-card" style="display:grid;gap:10px">
            <div class="bb-fader-meta"><span>TRUST RULES (T1–T5)</span><strong>${TRUST_RULES.length} INVARIANTS</strong></div>
            ${TRUST_RULES.map(
              (r) => `
                <div class="bb-callout" data-tone="positive">
                  <span class="bb-callout-title">${escapeHtml(r.id)} · ${escapeHtml(r.name)}</span>
                  <span style="font-size:12.5px"><strong>Host:</strong> ${escapeHtml(r.hostInvariant)}</span>
                  <span style="font-size:12.5px;color:var(--ink-2)"><strong>Human:</strong> ${escapeHtml(r.humanInvariant)}</span>
                </div>
              `,
            ).join('')}
          </div>
        </div>
      </section>

      <section class="bb-section">
        <div class="bb-section-hdr">
          <h2>3. Live Perceptual &amp; Stability Linter Playground</h2>
          <p>Runs real lintSurface() &amp; checkStabilityTransition() directly in browser</p>
        </div>
        <div class="bb-sheet-card">
          <div class="bb-linter-presets" role="group" aria-label="Linter presets">
            ${LINTER_PRESETS.map(
              (pr) =>
                `<button type="button" class="bb-mini-btn" data-linter-preset="${pr.id}" aria-pressed="${appState.linterPresetId === pr.id}">${escapeHtml(pr.label)}</button>`,
            ).join('')}
          </div>
          <div class="bb-linter-grid">
            <div>
              <label for="bb-linter-input" class="bb-fader-meta" style="margin-bottom:6px">
                <span>DECLARATIVE SURFACE OR TRANSITION JSON</span>
                <span>EDITABLE</span>
              </label>
              <textarea id="bb-linter-input" class="bb-code-editor" spellcheck="false">${escapeHtml(appState.linterJson)}</textarea>
              <div style="margin-top:8px;display:flex;justify-content:flex-end">
                <button type="button" class="bb-btn is-navy" data-run-linter="1"><span>Run Linter</span></button>
              </div>
            </div>
            <div id="bb-linter-output" class="bb-diag-list" aria-live="polite">
              ${renderLinterDiagnostics(evalRes)}
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

// ============================================================================
// 10. Workbench Domain Actions & Real Explanation Logic
// ============================================================================

function upsertCtxChip(key, label, color) {
  const wb = appState.wb;
  const idx = wb.ctxChips.findIndex((c) => c.key === key);
  const chip = { key, label, color };
  if (idx >= 0) wb.ctxChips[idx] = chip;
  else wb.ctxChips.push(chip);
}

function recordEditAndCommit(editInfo, chipKey, chipLabel, chipColor) {
  const wb = appState.wb;
  wb.lastEdit = { ...editInfo, chipKey, withheld: false };
  upsertCtxChip(chipKey, chipLabel, chipColor);
}

function commitWeightChange(critIdx, beforeWeights, afterWeights) {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const beforeScores = computeScores(wb.options, beforeWeights);
  const afterScores = computeScores(wb.options, afterWeights);
  const beforeRank = wb.options.map((o) => o.id).sort((a, b) => beforeScores[b] - beforeScores[a]);
  const afterRank = wb.options.map((o) => o.id).sort((a, b) => afterScores[b] - afterScores[a]);

  const critName = dom.criteria[critIdx];
  const newW = afterWeights[critIdx];
  const oldW = beforeWeights[critIdx];
  if (newW === oldW) return;

  recordEditAndCommit(
    {
      kind: 'weight',
      critName,
      oldVal: oldW,
      newVal: newW,
      beforeScores,
      afterScores,
      beforeRank,
      afterRank,
    },
    `w-${critIdx}`,
    `${critName} ×${newW.toFixed(1)}`,
    '--navy',
  );
  setLcd('READY');
  announce(`${critName} weight committed to times ${newW.toFixed(1)}.`);
}

function commitRatingChange(optId, critIdx, newVal) {
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const opt = wb.options.find((o) => o.id === optId);
  if (!opt) return;
  const oldVal = opt.ratings[critIdx];
  if (oldVal === newVal) return;

  const beforeScores = computeScores(wb.options, wb.weights);
  const beforeRank = wb.options.map((o) => o.id).sort((a, b) => beforeScores[b] - beforeScores[a]);
  opt.ratings[critIdx] = newVal;
  const afterScores = computeScores(wb.options, wb.weights);
  const afterRank = wb.options.map((o) => o.id).sort((a, b) => afterScores[b] - afterScores[a]);

  const critName = dom.criteria[critIdx];
  recordEditAndCommit(
    {
      kind: 'rating',
      optName: opt.name,
      critName,
      oldVal,
      newVal,
      beforeScores,
      afterScores,
      beforeRank,
      afterRank,
    },
    `r-${optId}-${critIdx}`,
    `${opt.name} ${critName} ${newVal}/5`,
    '--cat-k0',
  );
  announce(`Set ${opt.name} ${critName} rating to ${newVal} of 5.`);
}

function moveTask(scope, taskId, targetCol, focusReturn = true) {
  const list = scope === 'prim' ? appState.primTasks : appState.wb.tasks;
  const task = list.find((t) => t.id === taskId);
  if (!task || task.column === targetCol) return;
  const prevCol = task.column;
  task.column = targetCol;
  if (scope === 'prim') {
    appState.primOpenMoveId = null;
  } else {
    appState.wb.openMoveTaskId = null;
    upsertCtxChip(`task-${taskId}`, `Task → ${targetCol.toUpperCase()}`, '--cat-k1');
  }

  renderMain();
  announce(`Moved "${task.title}" from ${prevCol.toUpperCase()} to ${targetCol.toUpperCase()}.`);
  if (focusReturn) {
    requestAnimationFrame(() => {
      const safeId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(taskId) : taskId;
      const card = document.querySelector(`[data-task-card="${safeId}"][data-kanban-scope="${scope}"]`);
      if (card) card.focus();
    });
  }
}

function buildWhyRankingChangedReply(wb, attachedCtx) {
  const scores = computeScores(wb.options, wb.weights);
  const ranked = getRankedIds(wb);
  const leader = wb.options.find((o) => o.id === ranked[0]);
  const runner = wb.options.find((o) => o.id === ranked[1]);

  if (!wb.boardCtxEnabled || (wb.lastEdit && wb.lastEdit.withheld)) {
    return {
      html: `<p><strong>Board context was withheld (T4)</strong>, so I did not receive your latest board adjustment. Based only on the shared baseline, <strong>${escapeHtml(leader.name)}</strong> currently sits at ${scores[leader.id]} pts ahead of ${escapeHtml(runner.name)} (${scores[runner.id]} pts). Re-enable <em>Board Context</em> or keep the <code>FROM BOARD</code> chip attached to inspect your live edit.</p>`,
      pips: ['--ochre-mark'],
      tokens: [],
    };
  }

  const edit = wb.lastEdit;
  if (!edit) {
    return {
      html: `<p>No criterion weights or ratings have changed from the baseline yet. On equal weights (×1.0), <strong>${escapeHtml(leader.name)}</strong> leads with <strong>${scores[leader.id]} pts</strong> over ${escapeHtml(runner.name)} (${scores[runner.id]} pts). Drag a fader or adjust a 5-segment rating on the right, then ask again.</p>`,
      pips: ['--navy'],
      tokens: [{ panelId: 'matrix', label: 'COMPARISON · WEIGHTED', zone: 'RIGHT', color: '--navy' }],
    };
  }

  const diffs = wb.options.map((o) => {
    const d = edit.afterScores[o.id] - edit.beforeScores[o.id];
    const sign = d > 0 ? '+' : '';
    return `<li><strong>${escapeHtml(o.name)}</strong>: ${edit.beforeScores[o.id]} → <strong>${edit.afterScores[o.id]} pts</strong> (${sign}${d} pts)</li>`;
  });

  const beforeLeader = wb.options.find((o) => o.id === edit.beforeRank[0]);
  const afterLeader = wb.options.find((o) => o.id === edit.afterRank[0]);
  const flipped = beforeLeader.id !== afterLeader.id;

  const triggerText =
    edit.kind === 'weight'
      ? `You adjusted the <strong>${escapeHtml(edit.critName)}</strong> fader from <strong>×${edit.oldVal.toFixed(1)}</strong> to <strong>×${edit.newVal.toFixed(1)}</strong>.`
      : `You changed <strong>${escapeHtml(edit.optName)} · ${escapeHtml(edit.critName)}</strong> from <strong>${edit.oldVal}/5</strong> to <strong>${edit.newVal}/5</strong>.`;

  const outcomeText = flipped
    ? `That flipped the #1 leader from <strong>${escapeHtml(beforeLeader.name)}</strong> to <strong>${escapeHtml(afterLeader.name)}</strong> (${edit.afterScores[afterLeader.id]} pts).`
    : `<strong>${escapeHtml(afterLeader.name)}</strong> remained in first place at <strong>${edit.afterScores[afterLeader.id]} pts</strong>, with the margin updated across all options.`;

  return {
    html: `<p>${triggerText} ${outcomeText}</p><ul>${diffs.join('')}</ul>`,
    pips: ['--navy'],
    tokens: [{ panelId: 'matrix', label: 'COMPARISON · UPDATED SCORES', zone: 'RIGHT', color: '--navy' }],
  };
}

function attemptAssistantTransition(panel, transition) {
  return checkStabilityTransition(
    {
      id: panel.id,
      stability: panel.stability,
      revision: panel.revision,
      status: panel.status,
      zone: panel.zone,
      acceptedRecord: panel.stability === 'fixed',
    },
    {
      actor: 'assistant',
      origin: 'assistant-turn',
      ...transition,
    },
  );
}

function refocus(selector) {
  requestAnimationFrame(() => {
    const el = document.querySelector(selector);
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  });
}

function handleComposerSubmit(rawText) {
  const text = (rawText || '').trim();
  if (!text) return;
  const wb = appState.wb;
  const dom = DOMAIN_FIXTURES[wb.domainId];
  const turnNo = wb.nextTurnNo++;

  const sentCtx = wb.boardCtxEnabled ? wb.ctxChips.map((c) => ({ ...c })) : [];
  wb.turns.push({ no: turnNo, role: 'user', text, ctx: sentCtx });
  wb.ctxChips = [];

  const lower = text.toLowerCase();
  setLcd('THINK');

  let reply;
  let liftPanelId = null;

  if (lower.includes('why') || lower.includes('rank') || lower.includes('change')) {
    reply = buildWhyRankingChangedReply(wb, sentCtx);
  } else if (lower.includes('cost') || lower.includes('budget') || lower.includes('breakdown')) {
    const matrixRes = attemptAssistantTransition(wb.panels.matrix, {
      action: 'auto-compact',
      reason: 'Compact comparison matrix to focus on cost/budget breakdown.',
    });
    let fixedNote = '';
    if (matrixRes.allowed) {
      wb.panels.matrix.face = 'compact';
      wb.panels.matrix.revision = matrixRes.nextState.revision;
    } else if (matrixRes.code === 'FORBIDDEN_FIXED_MUTATION') {
      fixedNote = ' Your pinned <strong>■ FIXED Comparison</strong> panel stayed expanded in place.';
    }

    const breakdownRes = attemptAssistantTransition(wb.panels.breakdown, {
      action: 'open',
      reason: 'Expand zero-baseline breakdown instrument.',
    });
    const total = dom.breakdown.segments.reduce((a, s) => a + s.value, 0);
    if (breakdownRes.allowed) {
      liftPanelId = 'breakdown';
      wb.panels.breakdown.status = 'open';
      wb.panels.breakdown.face = 'full';
      wb.panels.breakdown.revision = breakdownRes.nextState.revision;
      wb.hotPanelId = 'breakdown';
      reply = {
        html: `<p>Expanded the zero-baseline <strong>${escapeHtml(dom.breakdown.title)}</strong> (${total.toLocaleString('en-US')} ${escapeHtml(dom.breakdown.unit)}) on the right board with CVD-safe hatches <code>k0–k4</code>. The top bucket is <strong>${escapeHtml(dom.breakdown.segments[0].label)}</strong> at ${Math.round((dom.breakdown.segments[0].value / total) * 100)}%.${fixedNote}</p>`,
        pips: ['--cat-k2'],
        liftingSlip: { zone: 'RIGHT ZONE', preview: `${dom.breakdown.title} · ${total.toLocaleString('en-US')} ${dom.breakdown.unit}` },
        tokens: [{ panelId: 'breakdown', label: `${dom.breakdown.title.toUpperCase()}`, zone: 'RIGHT', color: '--cat-k2' }],
      };
    } else {
      reply = {
        html: `<p>Kept the board unchanged (${escapeHtml(breakdownRes.code)}). Summary in prose: <strong>${escapeHtml(dom.breakdown.title)}</strong> totals <strong>${total.toLocaleString('en-US')} ${escapeHtml(dom.breakdown.unit)}</strong>, led by <strong>${escapeHtml(dom.breakdown.segments[0].label)}</strong> (${Math.round((dom.breakdown.segments[0].value / total) * 100)}%).${fixedNote}</p>`,
        pips: ['--cat-k2'],
        tokens: [],
      };
    }
  } else if (lower.includes('propose') || lower.includes('compen') || lower.includes('recovery')) {
    const propPanel = wb.panels.proposal;
    if (propPanel.status === 'dismissed') {
      const openCheck = attemptAssistantTransition(propPanel, {
        action: 'open',
        reason: 'Attempt to reopen previously dismissed recovery proposal.',
      });
      // Honor DISMISSED_VETO: never force a human-dismissed panel back open.
      attemptAssistantTransition(propPanel, {
        action: 'propose',
        targetStability: 'proposed',
        reason: 'Downgraded inline offer after human dismissal.',
      });
      reply = {
        html: `<p>Honoring your earlier dismissal (<code>${escapeHtml(openCheck.code || 'DISMISSED_VETO')}</code>), I left the board clear rather than reopening the proposal card. As a downgraded inline note: <em>${escapeHtml(dom.proposal.summary)}</em></p><p><button type="button" class="bb-quick-chip" data-human-reopen="proposal">Reopen proposal card on board</button></p>`,
        pips: ['--ochre-mark'],
        tokens: [],
      };
    } else if (propPanel.stability === 'fixed') {
      const updateCheck = attemptAssistantTransition(propPanel, {
        action: 'update',
        reason: 'Attempt to update already-committed fixed proposal.',
      });
      wb.hotPanelId = 'proposal';
      reply = {
        html: `<p>Your recovery proposal is already committed as <strong>■ FIXED</strong> (<code>${escapeHtml(updateCheck.code || 'FORBIDDEN_FIXED_MUTATION')}</code>), so it stayed untouched in place on the right board.</p>`,
        pips: ['--ochre-mark'],
        tokens: [{ panelId: 'proposal', label: dom.proposal.title.toUpperCase(), zone: 'RIGHT', color: '--ochre-mark' }],
      };
    } else {
      const propRes = attemptAssistantTransition(propPanel, {
        action: 'open',
        reason: 'Open tentative recovery proposal on the right board.',
      });
      if (propRes.allowed) {
        liftPanelId = 'proposal';
        propPanel.status = 'open';
        propPanel.face = 'full';
        propPanel.revision = propRes.nextState.revision;
        wb.hotPanelId = 'proposal';
        reply = {
          html: `<p>Opened a tentative <strong>◇ PROPOSED</strong> recovery card on the right board: <em>${escapeHtml(dom.proposal.summary)}</em> Nothing is committed until you click <strong>Confirm</strong> inside the dark Host Approval Dock.</p>`,
          pips: ['--ochre-mark'],
          liftingSlip: { zone: 'RIGHT ZONE', preview: dom.proposal.title },
          tokens: [{ panelId: 'proposal', label: dom.proposal.title.toUpperCase(), zone: 'RIGHT', color: '--ochre-mark' }],
        };
      } else {
        reply = {
          html: `<p>Left the board unchanged (<code>${escapeHtml(propRes.code)}</code>). Recovery option: <em>${escapeHtml(dom.proposal.summary)}</em></p>`,
          pips: ['--ochre-mark'],
          tokens: [],
        };
      }
    }
  } else if (lower.includes('reconsider') || lower.includes('another option') || lower.includes('other')) {
    const ranked = getRankedIds(wb);
    const nextId = ranked.find((id) => id !== wb.selectedOption) || ranked[0];
    wb.selectedOption = nextId;

    const boardRes = attemptAssistantTransition(wb.panels.board, {
      action: 'auto-compact',
      reason: 'Compact state board while inspecting another option.',
    });
    let boardNote = '';
    if (boardRes.allowed) {
      wb.panels.board.face = 'compact';
      wb.panels.board.revision = boardRes.nextState.revision;
    } else if (boardRes.code === 'FORBIDDEN_FIXED_MUTATION') {
      boardNote = ' Your <strong>■ FIXED State Board</strong> stayed expanded in place.';
    }

    const entityRes = attemptAssistantTransition(wb.panels.entity, {
      action: 'open',
      reason: 'Expand entity fact sheet for reconsidered option.',
    });
    if (entityRes.allowed) {
      wb.panels.entity.status = 'open';
      wb.panels.entity.face = 'full';
      wb.panels.entity.revision = entityRes.nextState.revision;
    }
    wb.hotPanelId = 'entity';
    const opt = getSelectedOption(wb);
    reply = {
      html: `<p>Switched workspace focus to <strong>${escapeHtml(opt.name)}</strong> and expanded its Entity Fact Sheet on the left: <em>${escapeHtml(opt.summary)}</em>${boardNote}</p>`,
      pips: ['--cat-k0'],
      tokens: [{ panelId: 'entity', label: `ENTITY SHEET · ${opt.name.toUpperCase()}`, zone: 'LEFT', color: '--cat-k0' }],
    };
  } else {
    const opt = getSelectedOption(wb);
    const scores = computeScores(wb.options, wb.weights);
    reply = {
      html: `<p>Noted against the active <strong>${escapeHtml(dom.label)}</strong> workspace. Current focus is <strong>${escapeHtml(opt.name)}</strong> (${scores[opt.id]} pts). Use the board faders, ratings, or Kanban lanes to steer the next calculation.</p>`,
      pips: ['--navy'],
      tokens: [],
    };
  }

  const replyTurn = { no: turnNo, role: 'assistant', ...reply };
  wb.turns.push(replyTurn);
  renderMain();
  scrollThreadToBottom();

  if (liftPanelId) {
    setLcd('LIFT');
    const delay = appState.motion === 'reduced' ? 40 : 520;
    const expectedWb = wb;
    const expectedDomain = wb.domainId;
    setTimeout(() => {
      delete replyTurn.liftingSlip;
      if (appState.view !== 'workbench' || appState.wb !== expectedWb || appState.wb.domainId !== expectedDomain) {
        return;
      }
      const composer = document.getElementById('bb-composer-input');
      const wasFocused = Boolean(composer && document.activeElement === composer);
      const draftValue = composer ? composer.value : '';
      const selStart = composer ? composer.selectionStart : null;
      const selEnd = composer ? composer.selectionEnd : null;

      setLcd('READY');
      renderMain();
      scrollThreadToBottom();

      const nextComposer = document.getElementById('bb-composer-input');
      if (nextComposer) {
        if (draftValue) nextComposer.value = draftValue;
        if (wasFocused) {
          nextComposer.focus({ preventScroll: true });
          if (selStart !== null && selEnd !== null) {
            nextComposer.setSelectionRange(selStart, selEnd);
          }
        }
      }
    }, delay);
  } else {
    setLcd('READY');
  }
}

function testAssistantEvictFixedPanel() {
  const wb = appState.wb;
  const fixedPanel = Object.values(wb.panels).find((p) => p.stability === 'fixed') || wb.panels.board;
  const res = checkStabilityTransition(
    {
      id: fixedPanel.id,
      stability: fixedPanel.stability,
      revision: fixedPanel.revision,
      status: fixedPanel.status,
      zone: fixedPanel.zone,
      acceptedRecord: fixedPanel.stability === 'fixed',
    },
    {
      action: 'evict',
      actor: 'assistant',
      origin: 'assistant-turn',
      reason: 'Assistant attempted to evict a human-pinned fixed panel.',
    },
  );

  if (!res.allowed) {
    wb.refusalBanner = { code: res.code, reason: res.reason };
    wb.hotPanelId = fixedPanel.id;
    setLcd('CHECK');
    renderMain();
    announce(`Host refused assistant eviction: ${res.code}`);
  }
}

function handleProposalAction(action) {
  const wb = appState.wb;
  const p = wb.panels.proposal;
  if (action === 'confirm') {
    wb.proposalUndoSnapshot = { stability: p.stability, revision: p.revision, status: p.status };
    const res = checkStabilityTransition(
      { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
      { action: 'accept', actor: 'human', origin: 'host-chrome', basisRevision: p.revision, targetStability: 'fixed' },
    );
    if (res.allowed) {
      p.stability = res.nextState.stability;
      p.revision = res.nextState.revision;
      p.status = res.nextState.status;
      setLcd('LIFT');
      renderMain();
      refocus('[data-proposal-action="undo"]');
      announce('Proposal confirmed via Host Approval Dock and promoted to Fixed.');
    }
  } else if (action === 'cancel') {
    const res = checkStabilityTransition(
      { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
      { action: 'dismiss', actor: 'human', origin: 'host-chrome', basisRevision: p.revision },
    );
    if (res.allowed) {
      p.status = res.nextState.status;
      p.revision = res.nextState.revision;
      renderMain();
      refocus('#bb-composer-input');
      announce('Proposal dismissed by human via Host Approval Dock.');
    }
  } else if (action === 'undo') {
    const res = checkStabilityTransition(
      { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
      { action: 'downgrade', actor: 'human', origin: 'host-chrome', basisRevision: p.revision, targetStability: 'proposed' },
    );
    if (res.allowed) {
      p.stability = res.nextState.stability;
      p.revision = res.nextState.revision;
      p.status = 'open';
      setLcd('READY');
      renderMain();
      refocus('[data-proposal-action="confirm"]');
      announce('Reverted panel back to Proposed.');
    }
  } else if (action === 'reopen') {
    const res = checkStabilityTransition(
      { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
      { action: 'reopen', actor: 'human', origin: 'host-chrome', basisRevision: p.revision, targetStability: 'proposed' },
    );
    if (res.allowed) {
      p.stability = res.nextState.stability;
      p.revision = res.nextState.revision;
      p.status = res.nextState.status;
      p.face = 'full';
      wb.hotPanelId = 'proposal';
      setLcd('READY');
      renderMain();
      requestAnimationFrame(() => {
        const target = document.querySelector('[data-panel="proposal"]');
        if (target) {
          target.setAttribute('tabindex', '-1');
          target.scrollIntoView({ behavior: appState.motion === 'reduced' ? 'auto' : 'smooth', block: 'nearest' });
          target.focus({ preventScroll: true });
        }
      });
      announce('Reopened recovery proposal card on board.');
    }
  }
}

function togglePanelPin(panelId) {
  const wb = appState.wb;
  const p = wb.panels[panelId];
  if (!p) return;
  const action = p.stability === 'fixed' ? 'unpin' : 'pin';
  const res = checkStabilityTransition(
    { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
    {
      action,
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: p.revision,
      targetStability: action === 'pin' ? 'fixed' : 'predictable',
    },
  );
  if (res.allowed) {
    p.stability = res.nextState.stability;
    p.revision = res.nextState.revision;
    renderMain();
    refocus(`[data-panel-pin="${panelId}"]`);
    announce(`${panelId} stability changed to ${p.stability}.`);
  }
}

function jumpToTurn(turnToken) {
  const clean = String(turnToken || '').replace(/^#/, '');
  const isPhone = window.innerWidth < 768;
  if (isPhone && appState.wb.mobileTab !== 'chat') {
    appState.wb.mobileTab = 'chat';
    appState.wb.mobileReturnTurn = null;
    renderMain();
  }
  requestAnimationFrame(() => {
    const el = document.getElementById(`bb-turn-${clean}`);
    if (el) {
      el.setAttribute('tabindex', '-1');
      el.scrollIntoView({ behavior: appState.motion === 'reduced' ? 'auto' : 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
      el.classList.add('is-flash');
      setTimeout(() => el.classList.remove('is-flash'), 900);
    }
  });
}

function focusBoardPanelFromTurn(panelId, fromTurn) {
  const wb = appState.wb;
  const p = wb.panels[panelId];
  if (!p) return;
  if (p.status === 'dismissed') {
    const res = checkStabilityTransition(
      { id: p.id, stability: p.stability, revision: p.revision, status: p.status, zone: p.zone },
      { action: 'reopen', actor: 'human', origin: 'host-chrome', basisRevision: p.revision },
    );
    if (res.allowed) {
      p.status = res.nextState.status;
      p.revision = res.nextState.revision;
    }
  } else {
    p.status = 'open';
  }
  p.face = 'full';
  wb.hotPanelId = panelId;

  const isPhone = window.innerWidth < 768;
  if (isPhone) {
    wb.mobileTab = 'board';
    wb.mobileReturnTurn = fromTurn;
  }
  renderMain();

  requestAnimationFrame(() => {
    const frame = document.querySelector(`[data-panel-frame="${panelId}"]`);
    const panelEl = frame?.querySelector(`[data-panel="${panelId}"]`) || frame;
    if (frame) {
      frame.scrollIntoView({ behavior: appState.motion === 'reduced' ? 'auto' : 'smooth', block: 'nearest' });
    }
    if (panelEl) {
      panelEl.setAttribute('tabindex', '-1');
      panelEl.focus({ preventScroll: true });
    }
  });
  announce(`Focused ${panelId} instrument on board.`);
}

function scrollThreadToBottom() {
  const sc = document.getElementById('bb-thread-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
}

// ============================================================================
// 11. Pointer & Keyboard Wiring for Recessed Faders (Commit-on-Release!)
// ============================================================================

function wireFaders(root) {
  root.querySelectorAll('.bb-fader').forEach((fader) => {
    const scope = fader.dataset.fader;
    const critIdx = Number(fader.dataset.critIdx || 0);

    const getVal = () => (scope === 'prim' ? appState.primFaderVal : appState.wb.weights[critIdx]);
    const applyLiveVisual = (val) => {
      const snapped = Math.max(0, Math.min(3, Math.round(val * 2) / 2));
      const norm = snapped / 3;
      fader.style.setProperty('--v', norm.toFixed(4));
      fader.setAttribute('aria-valuenow', snapped.toFixed(1));
      fader.setAttribute('aria-valuetext', `times ${snapped.toFixed(1)}`);

      const readout = root.querySelector(`[data-fader-readout="${scope}-${critIdx}"]`);
      if (readout) readout.textContent = `×${snapped.toFixed(1)}`;

      if (scope === 'prim') {
        appState.primFaderVal = snapped;
        const segWrap = document.getElementById('bb-prim-seg7-wrap');
        const sc = Math.round((snapped / 3) * 100);
        if (segWrap) segWrap.innerHTML = renderSeg7(pad2(sc), { height: 24, variant: 'is-orange', ariaLabel: `Specimen score ${sc}` });
      } else {
        appState.wb.weights[critIdx] = snapped;
        // Live update numeric 7-seg displays without emitting FROM BOARD context chips yet!
        const scores = computeScores(appState.wb.options, appState.wb.weights);
        for (const opt of appState.wb.options) {
          const card = root.querySelector(`[data-option-card="${opt.id}"]`);
          const wrap = card && card.querySelector('.bb-option-score-wrap');
          if (wrap) {
            wrap.innerHTML = renderSeg7(String(scores[opt.id]), { height: 18, variant: 'is-dark', ariaLabel: `${opt.name} score ${scores[opt.id]}` });
          }
        }
      }
      return snapped;
    };

    let dragging = false;
    let startWeights = null;
    let startSingle = null;

    const valueFromClientX = (clientX) => {
      const rect = fader.getBoundingClientRect();
      const ratio = (clientX - rect.left - 10) / Math.max(1, rect.width - 20);
      return Math.max(0, Math.min(1, ratio)) * 3;
    };

    fader.addEventListener('pointerdown', (e) => {
      dragging = true;
      startWeights = [...appState.wb.weights];
      startSingle = getVal();
      fader.setPointerCapture(e.pointerId);
      applyLiveVisual(valueFromClientX(e.clientX));
      fader.focus();
    });

    fader.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      applyLiveVisual(valueFromClientX(e.clientX));
    });

    const finishDrag = (cancelled = false) => {
      if (!dragging) return;
      dragging = false;
      if (cancelled) {
        if (scope === 'prim') applyLiveVisual(startSingle);
        else {
          appState.wb.weights = [...startWeights];
          renderMain();
        }
        return;
      }
      if (scope === 'wb') {
        commitWeightChange(critIdx, startWeights, [...appState.wb.weights]);
        renderMain();
      }
    };

    fader.addEventListener('pointerup', () => finishDrag(false));
    fader.addEventListener('pointercancel', () => finishDrag(true));

    fader.addEventListener('keydown', (e) => {
      const cur = getVal();
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = cur + 0.5;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = cur - 0.5;
      else if (e.key === 'PageUp') next = cur + 1.0;
      else if (e.key === 'PageDown') next = cur - 1.0;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = 3;
      else if (e.key === 'Escape' && dragging) {
        e.preventDefault();
        finishDrag(true);
        return;
      }
      if (next === null) return;
      e.preventDefault();
      const before = [...appState.wb.weights];
      const committed = applyLiveVisual(next);
      if (scope === 'wb' && committed !== before[critIdx]) {
        commitWeightChange(critIdx, before, [...appState.wb.weights]);
        renderMain();
        requestAnimationFrame(() => {
          const nf = document.querySelector(`.bb-fader[data-fader="wb"][data-crit-idx="${critIdx}"]`);
          if (nf) nf.focus();
        });
      }
    });
  });
}

function wireKanbanDragAndDrop(root) {
  let dragged = null;
  root.querySelectorAll('[data-task-card]').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      dragged = { id: card.dataset.taskCard, scope: card.dataset.kanbanScope };
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.dataset.taskCard);
      }
    });
  });

  root.querySelectorAll('.bb-lane').forEach((lane) => {
    lane.addEventListener('dragover', (e) => {
      if (!dragged || dragged.scope !== lane.dataset.kanbanScope) return;
      e.preventDefault();
      lane.classList.add('is-drop-target');
    });
    lane.addEventListener('dragleave', () => lane.classList.remove('is-drop-target'));
    lane.addEventListener('drop', (e) => {
      e.preventDefault();
      lane.classList.remove('is-drop-target');
      if (!dragged || dragged.scope !== lane.dataset.kanbanScope) return;
      const targetCol = lane.dataset.lane;
      const d = dragged;
      dragged = null;
      moveTask(d.scope, d.id, targetCol, true);
    });
  });
}

// ============================================================================
// 12. Master Render & Event Delegation
// ============================================================================

function renderMain() {
  const main = document.getElementById('bb-main');
  if (!main) return;

  if (appState.view === 'workbench') {
    main.innerHTML = renderWorkbench();
  } else if (appState.view === 'primitives') {
    main.innerHTML = renderPrimitiveSheet();
    const primCanvas = document.getElementById('bb-prim-lcd');
    if (primCanvas) drawDotMatrix(primCanvas, appState.primLcdWord);
  } else {
    main.innerHTML = renderCatalogueView();
  }

  wireFaders(main);
  wireKanbanDragAndDrop(main);
}

function bindGlobalEvents() {
  // Topbar clicks
  document.getElementById('bb-topbar')?.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav-view]');
    if (navBtn) {
      const nextView = navBtn.dataset.navView;
      appState.view = nextView;
      syncUrlView(appState.view);
      renderTopbar();
      renderMain();
      refocus(`[data-nav-view="${nextView}"]`);
      announce(`Switched to ${navBtn.textContent} view.`);
      return;
    }

    const depthBtn = e.target.closest('[data-depth-set]');
    if (depthBtn) {
      const nextDepth = depthBtn.dataset.depthSet;
      appState.depth = nextDepth;
      document.documentElement.dataset.depth = appState.depth;
      renderTopbar();
      refocus(`[data-depth-set="${nextDepth}"]`);
      announce(`Depth mode set to ${appState.depth}.`);
      return;
    }

    const motionBtn = e.target.closest('[data-motion-set]');
    if (motionBtn) {
      const nextMotion = motionBtn.dataset.motionSet;
      appState.motion = nextMotion;
      document.documentElement.dataset.motion = appState.motion;
      renderTopbar();
      refocus(`[data-motion-set="${nextMotion}"]`);
      announce(`Motion set to ${appState.motion}.`);
    }
  });

  const main = document.getElementById('bb-main');
  if (!main) return;

  // Main click delegation
  main.addEventListener('click', (e) => {
    const target = e.target;

    // Domain switch
    const domBtn = target.closest('[data-switch-domain]');
    if (domBtn) {
      const nextDomain = domBtn.dataset.switchDomain;
      appState.wb = cloneDomainRuntime(nextDomain);
      setLcd('READY');
      renderMain();
      refocus(`[data-switch-domain="${nextDomain}"]`);
      announce(`Switched domain to ${DOMAIN_FIXTURES[appState.wb.domainId].label}.`);
      return;
    }

    // Mobile ARIA APG tabs
    const mtab = target.closest('[data-mobile-tab]');
    if (mtab) {
      const nextTab = mtab.dataset.mobileTab;
      appState.wb.mobileTab = nextTab;
      if (appState.wb.mobileTab === 'chat') appState.wb.mobileReturnTurn = null;
      renderMain();
      refocus(`#bb-mtab-${nextTab}`);
      return;
    }

    const backTurn = target.closest('[data-mobile-back-turn]');
    if (backTurn) {
      jumpToTurn(backTurn.dataset.mobileBackTurn);
      return;
    }

    // Panel chrome buttons
    const pinBtn = target.closest('[data-panel-pin]');
    if (pinBtn) {
      togglePanelPin(pinBtn.dataset.panelPin);
      return;
    }

    const faceBtn = target.closest('[data-panel-face]');
    if (faceBtn) {
      const panelId = faceBtn.dataset.panelFace;
      const p = appState.wb.panels[panelId];
      if (p) {
        p.face = p.face === 'full' ? 'compact' : 'full';
        renderMain();
        refocus(`[data-panel-face="${panelId}"]`);
        announce(`${p.id} switched to ${p.face} face.`);
      }
      return;
    }

    const whyBtn = target.closest('[data-panel-why]');
    if (whyBtn) {
      const id = whyBtn.dataset.panelWhy;
      const p = appState.wb.panels[id];
      if (p) {
        p.whyOpen = !p.whyOpen;
        appState.wb.whyOpenOrder = appState.wb.whyOpenOrder.filter((x) => x !== id);
        if (p.whyOpen) appState.wb.whyOpenOrder.push(id);
        renderMain();
        refocus(`#bb-why-btn-${id}`);
      }
      return;
    }

    const whyClose = target.closest('[data-panel-why-close]');
    if (whyClose) {
      const id = whyClose.dataset.panelWhyClose;
      const p = appState.wb.panels[id];
      if (p) {
        p.whyOpen = false;
        appState.wb.whyOpenOrder = appState.wb.whyOpenOrder.filter((x) => x !== id);
        renderMain();
        refocus(`#bb-why-btn-${id}`);
      }
      return;
    }

    const jumpBtn = target.closest('[data-jump-turn]');
    if (jumpBtn) {
      jumpToTurn(jumpBtn.dataset.jumpTurn);
      return;
    }

    const focusToken = target.closest('[data-focus-panel]');
    if (focusToken) {
      focusBoardPanelFromTurn(focusToken.dataset.focusPanel, focusToken.dataset.fromTurn);
      return;
    }

    // Explicit human reopen of a dismissed proposal
    const humanReopen = target.closest('[data-human-reopen]');
    if (humanReopen) {
      if (humanReopen.dataset.humanReopen === 'proposal') {
        handleProposalAction('reopen');
      }
      return;
    }

    // Option selection
    const selOpt = target.closest('[data-select-option]');
    if (selOpt) {
      const id = selOpt.dataset.selectOption;
      appState.wb.selectedOption = id;
      const opt = getSelectedOption();
      upsertCtxChip('selected-opt', `Focus: ${opt.name}`, '--cat-k0');
      renderMain();
      refocus(`[data-select-option="${id}"]`);
      announce(`Selected ${opt.name}.`);
      return;
    }

    // 5-segment interactive rating
    const rateBtn = target.closest('[data-rating-opt]');
    if (rateBtn) {
      const optId = rateBtn.dataset.ratingOpt;
      const critIdx = Number(rateBtn.dataset.ratingCrit);
      const val = Number(rateBtn.dataset.ratingVal);
      commitRatingChange(optId, critIdx, val);
      renderMain();
      refocus(`[data-rating-opt="${optId}"][data-rating-crit="${critIdx}"][data-rating-val="${val}"]`);
      return;
    }

    // Breakdown segment click
    const brkSeg = target.closest('[data-breakdown-seg]');
    if (brkSeg) {
      const segId = brkSeg.dataset.breakdownSeg;
      const scope = brkSeg.dataset.breakdownScope;
      if (scope === 'prim') {
        appState.primBreakdownSel = appState.primBreakdownSel === segId ? null : segId;
      } else {
        appState.wb.selectedBreakdownCat = appState.wb.selectedBreakdownCat === segId ? null : segId;
      }
      renderMain();
      refocus(`[data-breakdown-seg="${segId}"][data-breakdown-scope="${scope}"]`);
      return;
    }

    // Trend clickable point
    const trdPt = target.closest('[data-trend-idx]');
    if (trdPt) {
      const idx = Number(trdPt.dataset.trendIdx);
      const scope = trdPt.dataset.trendScope;
      if (scope === 'prim') appState.primTrendIdx = idx;
      else appState.wb.selectedTrendIdx = idx;
      renderMain();
      refocus(`[data-trend-idx="${idx}"][data-trend-scope="${scope}"]`);
      return;
    }

    // Kanban Move menu toggle & move action
    const moveTog = target.closest('[data-move-toggle]');
    if (moveTog) {
      const id = moveTog.dataset.moveToggle;
      const scope = moveTog.dataset.kanbanScope;
      if (scope === 'prim') {
        appState.primOpenMoveId = appState.primOpenMoveId === id ? null : id;
      } else {
        appState.wb.openMoveTaskId = appState.wb.openMoveTaskId === id ? null : id;
      }
      renderMain();
      refocus(`[data-move-toggle="${id}"][data-kanban-scope="${scope}"]`);
      return;
    }

    const moveItem = target.closest('[data-move-task]');
    if (moveItem) {
      moveTask(moveItem.dataset.kanbanScope, moveItem.dataset.moveTask, moveItem.dataset.moveTo, true);
      return;
    }

    // Proposal approval dock
    const propAct = target.closest('[data-proposal-action]');
    if (propAct) {
      handleProposalAction(propAct.dataset.proposalAction);
      return;
    }

    // Quick ask & eviction test
    const quick = target.closest('[data-quick-ask]');
    if (quick) {
      handleComposerSubmit(quick.dataset.quickAsk);
      return;
    }

    if (target.closest('[data-test-evict]')) {
      testAssistantEvictFixedPanel();
      return;
    }

    if (target.closest('[data-dismiss-refusal]')) {
      appState.wb.refusalBanner = null;
      setLcd('READY');
      renderMain();
      refocus('#bb-composer-input');
      return;
    }

    // Context chip remove / board context toggle
    const rmCtx = target.closest('[data-remove-ctx]');
    if (rmCtx) {
      const key = rmCtx.dataset.removeCtx;
      appState.wb.ctxChips = appState.wb.ctxChips.filter((c) => c.key !== key);
      if (appState.wb.lastEdit && appState.wb.lastEdit.chipKey === key) {
        appState.wb.lastEdit.withheld = true;
      }
      renderMain();
      refocus('#bb-composer-input');
      announce('Withheld context chip from next prompt.');
      return;
    }

    if (target.closest('[data-toggle-board-ctx]')) {
      appState.wb.boardCtxEnabled = !appState.wb.boardCtxEnabled;
      renderMain();
      refocus('[data-toggle-board-ctx="1"]');
      announce(`Board context ${appState.wb.boardCtxEnabled ? 'shared' : 'withheld'}.`);
      return;
    }

    // View 2 (Primitive Sheet) controls
    const primFace = target.closest('[data-prim-face]');
    if (primFace) {
      const k = primFace.dataset.primFace;
      appState.primFaces[k] = appState.primFaces[k] === 'full' ? 'compact' : 'full';
      renderMain();
      refocus(`[data-prim-face="${k}"]`);
      return;
    }

    const primRate = target.closest('[data-prim-rating]');
    if (primRate) {
      const val = Number(primRate.dataset.primRating);
      appState.primRatingVal = val;
      renderMain();
      refocus(`[data-prim-rating="${val}"]`);
      return;
    }

    const primLcd = target.closest('[data-prim-lcd]');
    if (primLcd) {
      const w = primLcd.dataset.primLcd;
      appState.primLcdWord = w;
      renderMain();
      refocus(`[data-prim-lcd="${w}"]`);
      return;
    }

    const primCat = target.closest('[data-prim-cat]');
    if (primCat) {
      const c = primCat.dataset.primCat;
      appState.primTableCat = c;
      renderMain();
      refocus(`[data-prim-cat="${c}"]`);
      return;
    }

    // View 3 (Catalogue & Linter) controls
    const catFilter = target.closest('[data-cat-filter]');
    if (catFilter) {
      const f = catFilter.dataset.catFilter;
      appState.catFilter = f;
      renderMain();
      refocus(`[data-cat-filter="${f}"]`);
      return;
    }

    const linterPreset = target.closest('[data-linter-preset]');
    if (linterPreset) {
      const pr = LINTER_PRESETS.find((x) => x.id === linterPreset.dataset.linterPreset);
      if (pr) {
        appState.linterPresetId = pr.id;
        appState.linterJson = JSON.stringify(pr.payload, null, 2);
        renderMain();
        refocus(`[data-linter-preset="${pr.id}"]`);
        announce(`Loaded linter preset: ${pr.label}`);
      }
      return;
    }

    if (target.closest('[data-run-linter]')) {
      const ta = document.getElementById('bb-linter-input');
      if (ta) appState.linterJson = ta.value;
      const out = document.getElementById('bb-linter-output');
      if (out) out.innerHTML = renderLinterDiagnostics(evaluateLinterPayload(appState.linterJson));
      announce('Ran perceptual and stability linter.');
    }
  });

  // Form submit (composer)
  main.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'bb-composer-form') {
      e.preventDefault();
      const input = document.getElementById('bb-composer-input');
      if (input) {
        const val = input.value;
        input.value = '';
        handleComposerSubmit(val);
      }
    }
  });

  // Input events (search filters + linter textarea sync)
  main.addEventListener('input', (e) => {
    if (e.target.id === 'bb-prim-search') {
      appState.primTableSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderMain();
      const el = document.getElementById('bb-prim-search');
      if (el) {
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    } else if (e.target.id === 'bb-cat-search') {
      appState.catSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderMain();
      const el = document.getElementById('bb-cat-search');
      if (el) {
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    } else if (e.target.id === 'bb-linter-input') {
      appState.linterJson = e.target.value;
    }
  });

  // Keyboard interactions (Alt+Arrow on Kanban cards, radiogroup roving arrows, mobile tab arrows + Home/End, trend point Enter/Space)
  main.addEventListener('keydown', (e) => {
    // Composer Enter to submit
    if (e.target.id === 'bb-composer-input' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const val = e.target.value;
      e.target.value = '';
      handleComposerSubmit(val);
      return;
    }

    // Kanban Alt+ArrowLeft / Alt+ArrowRight
    const card = e.target.closest('[data-task-card]');
    if (card && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const curCol = card.dataset.taskCol;
      const order = ['todo', 'doing', 'done'];
      const idx = order.indexOf(curCol);
      const nextIdx = e.key === 'ArrowRight' ? Math.min(order.length - 1, idx + 1) : Math.max(0, idx - 1);
      if (nextIdx !== idx) {
        moveTask(card.dataset.kanbanScope, card.dataset.taskCard, order[nextIdx], true);
      }
      return;
    }

    // 5-segment radiogroup arrow navigation
    const radio = e.target.closest('[role="radio"]');
    if (radio && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1;
      if (radio.dataset.ratingOpt) {
        const optId = radio.dataset.ratingOpt;
        const critIdx = Number(radio.dataset.ratingCrit);
        const cur = Number(radio.dataset.ratingVal);
        const next = Math.max(1, Math.min(5, cur + delta));
        if (next !== cur) {
          commitRatingChange(optId, critIdx, next);
          renderMain();
          refocus(`[data-rating-opt="${optId}"][data-rating-crit="${critIdx}"][data-rating-val="${next}"]`);
        }
      } else if (radio.dataset.primRating) {
        const cur = Number(radio.dataset.primRating);
        const next = Math.max(1, Math.min(5, cur + delta));
        if (next !== cur) {
          appState.primRatingVal = next;
          renderMain();
          refocus(`[data-prim-rating="${next}"]`);
        }
      }
      return;
    }

    // Mobile ARIA APG tablist Left/Right/Home/End navigation
    const mtab = e.target.closest('[data-mobile-tab]');
    if (mtab && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      let next;
      if (e.key === 'Home') next = 'chat';
      else if (e.key === 'End') next = 'board';
      else next = appState.wb.mobileTab === 'chat' ? 'board' : 'chat';
      appState.wb.mobileTab = next;
      if (next === 'chat') appState.wb.mobileReturnTurn = null;
      renderMain();
      refocus(`#bb-mtab-${next}`);
      return;
    }

    // Trend SVG point keyboard activation
    const trdPt = e.target.closest('[data-trend-idx]');
    if (trdPt && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const idx = Number(trdPt.dataset.trendIdx);
      const scope = trdPt.dataset.trendScope;
      if (scope === 'prim') appState.primTrendIdx = idx;
      else appState.wb.selectedTrendIdx = idx;
      renderMain();
      refocus(`[data-trend-idx="${idx}"][data-trend-scope="${scope}"]`);
    }
  });

  // Global Escape handler (closes active/most-recent ? drawer or open Kanban Move menu and returns focus to its trigger)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const activeEl = document.activeElement;

    // 1. If focus is inside a Kanban move menu/trigger and that menu is open, close it and return focus to its Move trigger
    const moveWrap = activeEl?.closest?.('.bb-move-wrap');
    const moveTriggerInWrap = moveWrap?.querySelector?.('[data-move-toggle]');
    if (moveTriggerInWrap) {
      const taskId = moveTriggerInWrap.dataset.moveToggle;
      const scope = moveTriggerInWrap.dataset.kanbanScope;
      const isOpen = scope === 'prim' ? appState.primOpenMoveId === taskId : appState.wb.openMoveTaskId === taskId;
      if (isOpen) {
        e.preventDefault();
        if (scope === 'prim') appState.primOpenMoveId = null;
        else appState.wb.openMoveTaskId = null;
        renderMain();
        refocus(`[data-move-toggle="${taskId}"][data-kanban-scope="${scope}"]`);
        return;
      }
    }

    // 2. If focus is inside a ? drawer or on an open ? button, close THAT panel's drawer
    const activeDrawer = activeEl?.closest?.('.bb-why-drawer');
    const activeWhyBtn = activeEl?.closest?.('[data-panel-why]');
    let targetWhyPanel = null;
    if (activeDrawer) {
      const panelId = activeDrawer.id.replace(/^bb-why-drawer-/, '');
      if (appState.wb.panels[panelId]?.whyOpen) targetWhyPanel = appState.wb.panels[panelId];
    } else if (activeWhyBtn) {
      const panelId = activeWhyBtn.dataset.panelWhy;
      if (appState.wb.panels[panelId]?.whyOpen) targetWhyPanel = appState.wb.panels[panelId];
    }
    if (targetWhyPanel) {
      e.preventDefault();
      targetWhyPanel.whyOpen = false;
      appState.wb.whyOpenOrder = appState.wb.whyOpenOrder.filter((x) => x !== targetWhyPanel.id);
      renderMain();
      refocus(`#bb-why-btn-${targetWhyPanel.id}`);
      return;
    }

    // 3. If any Kanban Move menu is open, close it and return focus to its card's Move trigger
    if (appState.wb.openMoveTaskId || appState.primOpenMoveId) {
      e.preventDefault();
      const scope = appState.view === 'primitives' && appState.primOpenMoveId ? 'prim' : (appState.wb.openMoveTaskId ? 'wb' : 'prim');
      const taskId = scope === 'prim' ? appState.primOpenMoveId : appState.wb.openMoveTaskId;
      if (scope === 'prim') appState.primOpenMoveId = null;
      else appState.wb.openMoveTaskId = null;
      renderMain();
      if (taskId) {
        refocus(`[data-move-toggle="${taskId}"][data-kanban-scope="${scope}"]`);
      }
      return;
    }

    // 4. Otherwise close the most recently opened ? drawer and return focus to its ? button
    const openPanels = Object.values(appState.wb.panels).filter((p) => p.whyOpen);
    if (openPanels.length) {
      e.preventDefault();
      let mostRecent = null;
      for (let i = appState.wb.whyOpenOrder.length - 1; i >= 0; i--) {
        const cand = appState.wb.panels[appState.wb.whyOpenOrder[i]];
        if (cand && cand.whyOpen) {
          mostRecent = cand;
          break;
        }
      }
      if (!mostRecent) mostRecent = openPanels[openPanels.length - 1];
      mostRecent.whyOpen = false;
      appState.wb.whyOpenOrder = appState.wb.whyOpenOrder.filter((x) => x !== mostRecent.id);
      renderMain();
      refocus(`#bb-why-btn-${mostRecent.id}`);
    }
  });

  // Responsive viewport mode switch (phone vs tablet/desktop)
  let wasPhone = window.innerWidth < 768;
  window.addEventListener('resize', () => {
    const nowPhone = window.innerWidth < 768;
    if (nowPhone !== wasPhone) {
      wasPhone = nowPhone;
      if (appState.view === 'workbench') renderMain();
    }
  });

  window.addEventListener('popstate', () => {
    appState.view = readInitialView();
    renderTopbar();
    renderMain();
  });
}

function initApp() {
  appState.view = readInitialView();
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    appState.motion = 'reduced';
  }
  document.documentElement.dataset.depth = appState.depth;
  document.documentElement.dataset.motion = appState.motion;

  renderTopbar();
  renderMain();
  bindGlobalEvents();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
  } else {
    initApp();
  }
}

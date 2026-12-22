/* ==========================================================================
   PANEL / Teenage Wasteboard · Mission 06 ("Return to Instruments")
   Shared Reactive Blackboard State Store & Pure Deterministic Calculators
   Zero-dependency pure ESM — safe in both browser & Node unit tests.
   ========================================================================== */

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseIsoDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysIso(iso, days) {
  const ms = parseIsoDate(iso) + Math.round(days) * 86400000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysIso(isoA, isoB) {
  return Math.round((parseIsoDate(isoA) - parseIsoDate(isoB)) / 86400000);
}

export function formatShortDate(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return `${d} ${MONTHS_SHORT[(m || 1) - 1] || ''}`;
}

export function formatFullDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${d} ${MONTHS_SHORT[(m || 1) - 1] || ''} ${y}`;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/* ═════════ TWO RICH SYNTHETIC DOMAINS ═════════ */
export const DOMAINS = {
  'learning-platform': {
    id: 'learning-platform',
    title: 'Autumn Learning Platform',
    subtitle: 'Synthetic university brief · 3 platforms · 14 Sep 2027 semester start',
    syntheticNote: 'Fictional university dataset for deterministic workspace evaluation.',
    criteria: [
      { id: 'cost', label: 'COST', fullLabel: '5-yr Cost', color: '--gray' },
      { id: 'ops', label: 'OPS', fullLabel: 'Ops Load', color: '--navy' },
      { id: 'teaching', label: 'TEACH', fullLabel: 'Teaching UX', color: '--ochre' },
      { id: 'fit', label: 'FIT', fullLabel: 'Campus Fit', color: '--ink' },
    ],
    defaultWeights: { cost: 1, ops: 1, teaching: 1, fit: 1 },
    defaultSelectedOptionId: 'lumen',
    options: [
      {
        id: 'harbor',
        name: 'Harbor',
        short: 'HRB',
        migWeeks: 6,
        scores: { cost: 3, ops: 5, teaching: 3, fit: 4 },
        pros: [
          'Lowest operational workload in the reference group',
          'Swiss hosting included in base licence',
        ],
        cons: [
          'Dated authoring tools: teachers rated UX 3 of 5',
          'Licence fee rises 12% in year three',
        ],
        conflict: {
          id: 'conf-harbor-import',
          topic: 'Quiz import effort',
          claimA: { source: 'Vendor sheet', text: 'Moodle import is one click' },
          claimB: { source: 'Pilot report', text: 'Quizzes needed manual rework' },
          status: 'unresolved',
          omitted: 'Custom question banks and LTI plugins excluded from vendor benchmark.',
        },
      },
      {
        id: 'lumen',
        name: 'Lumen',
        short: 'LMN',
        migWeeks: 10,
        scores: { cost: 3, ops: 2, teaching: 5, fit: 4 },
        pros: [
          'Best-rated teaching experience across faculty trials',
          'Strong mobile companion app for students',
        ],
        cons: [
          'Heaviest migration of the three platforms (10 wk planned)',
          'Small support team based in Switzerland',
        ],
        conflict: {
          id: 'conf-lumen-mig',
          topic: 'Migration duration (6 vs 14 wk)',
          claimA: { source: 'Vendor brief', text: 'Vendor claims migration finishes in 6 weeks' },
          claimB: { source: 'Case study · Bern FH', text: 'Comparable university migration took 14 weeks' },
          status: 'unresolved',
          omitted: 'Public holidays, legacy SCORM packages, and external contractors are excluded.',
        },
      },
      {
        id: 'kiln',
        name: 'Kiln',
        short: 'KLN',
        migWeeks: 8,
        scores: { cost: 5, ops: 3, teaching: 2, fit: 3 },
        pros: [
          'Lowest total licence cost over five years',
          'Open-source core with zero vendor lock-in',
        ],
        cons: [
          'Needs ~1.5 FTE internal engineering to operate',
          'Analytics module costs extra',
        ],
        conflict: {
          id: 'conf-kiln-uptime',
          topic: 'Semester uptime',
          claimA: { source: 'Vendor SLA', text: 'Advertises 99.9% uptime guarantee' },
          claimB: { source: 'Reference call', text: 'Three exam-week outages in one semester' },
          status: 'unresolved',
          omitted: 'Self-hosted database tuning was handled in-house at the reference site.',
        },
      },
    ],
    schedule: {
      startDate: '2027-03-01',
      deadline: '2027-09-14',
      deadlineLabel: '14 Sep 2027 · Semester start',
      totalWeeks: 32,
      phaseLabels: {
        procurement: 'Procurement',
        pilot: 'Pilot (movable)',
        migration: 'Migration',
        training: 'Training',
      },
      procurementWeeks: 6,
      pilotWeeks: 6,
      trainingWeeks: 4,
      overlaps: {
        parallelTraining: {
          id: 'parallelTraining',
          label: 'Parallel training',
          saveWeeks: 3,
          summary: 'Train faculty during the last 3 weeks of migration instead of waiting.',
        },
        earlyMigration: {
          id: 'earlyMigration',
          label: 'Early migration',
          saveWeeks: 2,
          summary: 'Migrate top 40 courses while the pilot is still running.',
        },
      },
    },
    initialTasks: [
      { id: 't1', title: 'Request Lumen sandbox', col: 'todo', turn: 1, optionId: 'lumen', owner: '' },
      { id: 't2', title: 'Verify 6 vs 14 wk migration with Bern FH', col: 'doing', turn: 2, optionId: 'lumen', owner: '' },
      { id: 't3', title: 'Confirm Swiss hosting DPA terms', col: 'todo', turn: 1, optionId: 'harbor', owner: '' },
      { id: 't4', title: 'Lock pilot faculty cohort (12 courses)', col: 'todo', turn: 3, optionId: 'lumen', owner: '' },
      { id: 't5', title: 'Draft parallel training workshop slots', col: 'todo', turn: 4, optionId: 'lumen', owner: '' },
      { id: 't6', title: 'Audit top 40 courses for early migration', col: 'done', turn: 4, optionId: 'lumen', owner: '' },
    ],
    initialMemory: [
      {
        id: 'mem-1',
        rev: 1,
        turn: 1,
        label: 'Shortlist & equal weights',
        summary: 'Harbor 75 · Lumen 70 · Kiln 65 on equal weights (1/1/1/1).',
        pinned: true,
        snapshot: {
          weights: { cost: 1, ops: 1, teaching: 1, fit: 1 },
          selectedOptionId: 'harbor',
          pilotShiftWeeks: 0,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'mem-2',
        rev: 2,
        turn: 2,
        label: 'Teaching ×3 · Lumen selected',
        summary: 'Lumen moves to #1 (80, +10 vs baseline). 6 vs 14 wk migration conflict flagged.',
        pinned: false,
        snapshot: {
          weights: { cost: 1, ops: 1, teaching: 3, fit: 1 },
          selectedOptionId: 'lumen',
          pilotShiftWeeks: 0,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'mem-3',
        rev: 3,
        turn: 3,
        label: 'Pilot +4 wk stress test',
        summary: 'Go-live slips from 30 Aug (15d early) to 27 Sep (13d late vs 14 Sep).',
        pinned: false,
        snapshot: {
          weights: { cost: 1, ops: 1, teaching: 3, fit: 1 },
          selectedOptionId: 'lumen',
          pilotShiftWeeks: 4,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'mem-4',
        rev: 4,
        turn: 4,
        label: 'Parallel training accepted',
        summary: 'Overlap saves 3 weeks → go-live 6 Sep (8d early). Baseline preserved.',
        pinned: true,
        snapshot: {
          weights: { cost: 1, ops: 1, teaching: 3, fit: 1 },
          selectedOptionId: 'lumen',
          pilotShiftWeeks: 4,
          overlaps: { parallelTraining: true, earlyMigration: false },
        },
      },
    ],
    initialProposals: [
      {
        id: 'prop-parallel-training',
        title: 'Accept parallel training (-3 wk)',
        reason: 'Recovers 21 calendar days if the pilot slips by 4 weeks.',
        kind: 'overlap',
        payload: { overlapId: 'parallelTraining', value: true },
        status: 'pending',
      },
      {
        id: 'prop-early-migration',
        title: 'Accept early migration (-2 wk)',
        reason: 'Starts top 40 courses during the final two weeks of pilot.',
        kind: 'overlap',
        payload: { overlapId: 'earlyMigration', value: true },
        status: 'pending',
      },
      {
        id: 'prop-open-evidence',
        title: 'Inspect 6 vs 14 wk migration conflict',
        reason: 'Vendor brief and Bern FH case study disagree by 8 weeks.',
        kind: 'open-instrument',
        payload: { instrumentId: 'evidence' },
        status: 'pending',
      },
    ],
    initialContext: {
      synthetic: true,
      usedK: 14.2,
      budgetK: 32,
      maxK: 64,
      breakdown: { system: 2.4, board: 4.1, chat: 5.3, pinned: 2.4 },
      grains: [
        { cat: 'system', count: 6 },
        { cat: 'board', count: 10 },
        { cat: 'chat', count: 13 },
        { cat: 'pinned', count: 6 },
      ],
    },
    initialTranscript: [
      {
        id: 'turn-1',
        role: 'user',
        turn: 1,
        text: 'What are our options for the autumn learning platform before 14 Sep 2027?',
        contextChips: [],
      },
      {
        id: 'turn-2',
        role: 'assistant',
        turn: 1,
        text: 'Three platforms pass SSO, Moodle import, and Swiss hosting: Harbor (75), Lumen (70), and Kiln (65) on equal weights. Adjust any criterion fader on the Weighted Matrix or shift the pilot block on the Timeline, then ask why the result moved.',
        derived: { leader: 'Harbor', score: 75 },
      },
    ],
  },

  'concert-venue': {
    id: 'concert-venue',
    title: 'Autumn Showcase Venue',
    subtitle: 'Synthetic Basel event brief · 3 halls · 16 Oct 2027 opening night',
    syntheticNote: 'Fictional concert-venue dataset proving domain independence.',
    criteria: [
      { id: 'rent', label: 'RENT', fullLabel: 'Venue Rent', color: '--gray' },
      { id: 'acoustics', label: 'ACOUST', fullLabel: 'Acoustics', color: '--ochre' },
      { id: 'train', label: 'TRAIN', fullLabel: 'Last Train', color: '--navy' },
      { id: 'capacity', label: 'CAP', fullLabel: 'Capacity', color: '--ink' },
    ],
    defaultWeights: { rent: 1, acoustics: 1, train: 1, capacity: 1 },
    defaultSelectedOptionId: 'kaserne',
    options: [
      {
        id: 'kaserne',
        name: 'Kaserne Hall',
        short: 'KSR',
        migWeeks: 8,
        scores: { rent: 3, acoustics: 5, train: 4, capacity: 4 },
        pros: [
          'Warm timber acoustics verified for unamplified ensembles',
          '12-minute tram connection to Basel SBB',
        ],
        cons: [
          'Longest acoustic rigging and permit lead time (8 wk)',
          'Strict courtyard noise monitoring after evening sets',
        ],
        conflict: {
          id: 'conf-kaserne-curfew',
          topic: 'Curfew window (22:00 vs 23:00)',
          claimA: { source: 'Venue contract', text: 'Load-out curfew fixed at 22:00 sharp' },
          claimB: { source: 'City permit memo', text: 'Permits 23:00 finish when acoustic curtain is hung' },
          status: 'unresolved',
          omitted: 'Sunday matinee rules and outdoor merch tent clearance are excluded.',
        },
      },
      {
        id: 'rhein',
        name: 'Rhein Pavillon',
        short: 'RHN',
        migWeeks: 5,
        scores: { rent: 4, acoustics: 3, train: 5, capacity: 3 },
        pros: [
          'Five-minute walk to direct late-night rail lines',
          'Fastest house PA turnaround (5 wk)',
        ],
        cons: [
          'Glass waterfront facade creates mid-frequency slap echo',
          'Seated capacity caps at 380 guests',
        ],
        conflict: {
          id: 'conf-rhein-soundcheck',
          topic: 'Soundcheck window (2h vs 4h)',
          claimA: { source: 'Booking sheet', text: 'Includes 4-hour afternoon soundcheck' },
          claimB: { source: 'House tech note', text: 'Shared foyer limits full-volume check to 2 hours' },
          status: 'unresolved',
          omitted: 'Backline storage overnight requires separate guard sign-off.',
        },
      },
      {
        id: 'werkstatt',
        name: 'Werkstatt Hof',
        short: 'WRK',
        migWeeks: 6,
        scores: { rent: 5, acoustics: 3, train: 2, capacity: 4 },
        pros: [
          'Lowest hall rent across the three nights',
          'Flexible flat-floor staging up to 620 standing',
        ],
        cons: [
          'Last direct suburban train leaves at 23:18',
          'Requires rented mobile acoustic baffles',
        ],
        conflict: {
          id: 'conf-werkstatt-ramp',
          topic: 'Load-in step access',
          claimA: { source: 'Listing PDF', text: 'Step-free ground-level load-in bay' },
          claimB: { source: 'Site walk photo', text: 'Three concrete steps before freight double doors' },
          status: 'unresolved',
          omitted: 'Portable aluminium ramp rental cost not included in base quote.',
        },
      },
    ],
    schedule: {
      startDate: '2027-04-19',
      deadline: '2027-10-16',
      deadlineLabel: '16 Oct 2027 · Opening night',
      totalWeeks: 30,
      phaseLabels: {
        procurement: 'Booking & Permit',
        pilot: 'Lead Window (movable)',
        migration: 'PA & Rigging',
        training: 'Dress & Ticketing',
      },
      procurementWeeks: 6,
      pilotWeeks: 6,
      trainingWeeks: 4,
      overlaps: {
        parallelTraining: {
          id: 'parallelTraining',
          label: 'Parallel lighting + dress',
          saveWeeks: 3,
          summary: 'Run lighting programming during final 3 weeks of rigging.',
        },
        earlyMigration: {
          id: 'earlyMigration',
          label: 'Early PA pre-rig',
          saveWeeks: 2,
          summary: 'Pre-hang line arrays during the acoustic test window.',
        },
      },
    },
    initialTasks: [
      { id: 'v1', title: 'Confirm 22:00 vs 23:00 curfew with Basel permit desk', col: 'doing', turn: 2, optionId: 'kaserne', owner: '' },
      { id: 'v2', title: 'Book acoustic curtain inspection at Kaserne Hall', col: 'todo', turn: 1, optionId: 'kaserne', owner: '' },
      { id: 'v3', title: 'Compare late-train timetable for Rhein Pavillon', col: 'todo', turn: 1, optionId: 'rhein', owner: '' },
      { id: 'v4', title: 'Hold acoustic test window (6 wk block)', col: 'todo', turn: 3, optionId: 'kaserne', owner: '' },
      { id: 'v5', title: 'Schedule parallel lighting & dress crew', col: 'todo', turn: 4, optionId: 'kaserne', owner: '' },
      { id: 'v6', title: 'Sign noise-floor measurement spec', col: 'done', turn: 1, optionId: 'kaserne', owner: '' },
    ],
    initialMemory: [
      {
        id: 'vmem-1',
        rev: 1,
        turn: 1,
        label: 'Three Basel venues · equal weights',
        summary: 'Kaserne Hall 80 · Rhein Pavillon 75 · Werkstatt Hof 70.',
        pinned: true,
        snapshot: {
          weights: { rent: 1, acoustics: 1, train: 1, capacity: 1 },
          selectedOptionId: 'kaserne',
          pilotShiftWeeks: 0,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'vmem-2',
        rev: 2,
        turn: 2,
        label: 'Curfew conflict logged',
        summary: '22:00 venue contract vs 23:00 city permit flagged before deposit.',
        pinned: false,
        snapshot: {
          weights: { rent: 1, acoustics: 2, train: 1, capacity: 1 },
          selectedOptionId: 'kaserne',
          pilotShiftWeeks: 0,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'vmem-3',
        rev: 3,
        turn: 3,
        label: 'Lead shift +4 wk tested',
        summary: 'Ready date moves 4 Oct (12d early) → 1 Nov (16d late vs 16 Oct).',
        pinned: false,
        snapshot: {
          weights: { rent: 1, acoustics: 2, train: 1, capacity: 1 },
          selectedOptionId: 'kaserne',
          pilotShiftWeeks: 4,
          overlaps: { parallelTraining: false, earlyMigration: false },
        },
      },
      {
        id: 'vmem-4',
        rev: 4,
        turn: 4,
        label: 'Parallel lighting accepted',
        summary: 'Overlap saves 3 weeks → ready 11 Oct (5d early vs 16 Oct).',
        pinned: true,
        snapshot: {
          weights: { rent: 1, acoustics: 2, train: 1, capacity: 1 },
          selectedOptionId: 'kaserne',
          pilotShiftWeeks: 4,
          overlaps: { parallelTraining: true, earlyMigration: false },
        },
      },
    ],
    initialProposals: [
      {
        id: 'vprop-parallel',
        title: 'Accept parallel lighting + dress (-3 wk)',
        reason: 'Recovers 21 days to beat the 16 Oct opening night deadline.',
        kind: 'overlap',
        payload: { overlapId: 'parallelTraining', value: true },
        status: 'pending',
      },
      {
        id: 'vprop-early-rig',
        title: 'Accept early PA pre-rig (-2 wk)',
        reason: 'Adds 14 days of buffer ahead of dress rehearsals.',
        kind: 'overlap',
        payload: { overlapId: 'earlyMigration', value: true },
        status: 'pending',
      },
      {
        id: 'vprop-curfew',
        title: 'Inspect 22:00 vs 23:00 curfew conflict',
        reason: 'Contract curfew contradicts city permit acoustic-curtain memo.',
        kind: 'open-instrument',
        payload: { instrumentId: 'evidence' },
        status: 'pending',
      },
    ],
    initialContext: {
      synthetic: true,
      usedK: 11.6,
      budgetK: 32,
      maxK: 64,
      breakdown: { system: 2.2, board: 3.4, chat: 4.0, pinned: 2.0 },
      grains: [
        { cat: 'system', count: 5 },
        { cat: 'board', count: 8 },
        { cat: 'chat', count: 10 },
        { cat: 'pinned', count: 5 },
      ],
    },
    initialTranscript: [
      {
        id: 'vturn-1',
        role: 'user',
        turn: 1,
        text: 'Compare Basel venues for our 16 Oct 2027 autumn showcase.',
        contextChips: [],
      },
      {
        id: 'vturn-2',
        role: 'assistant',
        turn: 1,
        text: 'Three halls fit the brief: Kaserne Hall (80), Rhein Pavillon (75), and Werkstatt Hof (70) on equal weights. Move Rent, Acoustics, or Last Train faders or shift the lead window, then ask why the ranking or readiness date moved.',
        derived: { leader: 'Kaserne Hall', score: 80 },
      },
    ],
  },
};

/* ═════════ PURE DETERMINISTIC CALCULATORS ═════════ */

/**
 * Pure ranking computation:
 * score = Math.round(sum(rawScore[c] * weight[c]) / sum(weights) / 5 * 100)
 * Also computes equal-weight baselineScore and delta = score - baselineScore.
 */
export function computeRankings(state) {
  const domain = DOMAINS[state.domainId] || DOMAINS['learning-platform'];
  const criteriaIds = domain.criteria.map((c) => c.id);
  const weights = state.weights || domain.defaultWeights;
  const totalW = criteriaIds.reduce((sum, id) => sum + (Number(weights[id]) || 0), 0);

  const rows = domain.options.map((opt, idx) => {
    const baseAvg =
      criteriaIds.reduce((sum, id) => sum + (opt.scores[id] || 0), 0) /
      Math.max(1, criteriaIds.length);
    const baselineScore = Math.round((baseAvg / 5) * 100);

    let score = baselineScore;
    if (totalW > 0) {
      const weighted =
        criteriaIds.reduce((sum, id) => sum + (opt.scores[id] || 0) * (Number(weights[id]) || 0), 0) /
        totalW;
      score = Math.round((weighted / 5) * 100);
    }

    return {
      id: opt.id,
      name: opt.name,
      short: opt.short,
      score,
      baselineScore,
      delta: score - baselineScore,
      migWeeks: opt.migWeeks,
      rawScores: { ...opt.scores },
      isSelected: state.selectedOptionId === opt.id,
      _order: idx,
    };
  });

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.baselineScore !== a.baselineScore) return b.baselineScore - a.baselineScore;
    return a._order - b._order;
  });

  return rows.map((row, i) => ({
    id: row.id,
    name: row.name,
    short: row.short,
    score: row.score,
    baselineScore: row.baselineScore,
    delta: row.delta,
    rank: i + 1,
    migWeeks: row.migWeeks,
    rawScores: row.rawScores,
    isSelected: row.isSelected,
  }));
}

function buildScheduleTrack(cfg, migWeeks, shiftWeeks, overlaps) {
  const procStart = 0;
  const procDur = cfg.procurementWeeks;
  const pilotStart = procStart + procDur + shiftWeeks;
  const pilotDur = cfg.pilotWeeks;
  const earlySave = overlaps.earlyMigration ? cfg.overlaps.earlyMigration.saveWeeks : 0;
  const parallelSave = overlaps.parallelTraining ? cfg.overlaps.parallelTraining.saveWeeks : 0;

  const migStart = Math.max(procDur, pilotStart + pilotDur - earlySave);
  const migDur = migWeeks;
  const trainStart = Math.max(migStart, migStart + migDur - parallelSave);
  const trainDur = cfg.trainingWeeks;
  const goLiveWeek = trainStart + trainDur;

  const goLiveIso = addDaysIso(cfg.startDate, goLiveWeek * 7);
  const marginDays = diffDaysIso(cfg.deadline, goLiveIso); // positive = early, negative = late

  return {
    pilotShiftWeeks: shiftWeeks,
    overlaps: {
      parallelTraining: Boolean(overlaps.parallelTraining),
      earlyMigration: Boolean(overlaps.earlyMigration),
    },
    phases: [
      {
        id: 'procurement',
        label: cfg.phaseLabels.procurement,
        startWeek: procStart,
        durationWeeks: procDur,
        startIso: addDaysIso(cfg.startDate, procStart * 7),
        endIso: addDaysIso(cfg.startDate, (procStart + procDur) * 7),
        movable: false,
      },
      {
        id: 'pilot',
        label: cfg.phaseLabels.pilot,
        startWeek: pilotStart,
        durationWeeks: pilotDur,
        startIso: addDaysIso(cfg.startDate, pilotStart * 7),
        endIso: addDaysIso(cfg.startDate, (pilotStart + pilotDur) * 7),
        movable: true,
      },
      {
        id: 'migration',
        label: cfg.phaseLabels.migration,
        startWeek: migStart,
        durationWeeks: migDur,
        startIso: addDaysIso(cfg.startDate, migStart * 7),
        endIso: addDaysIso(cfg.startDate, (migStart + migDur) * 7),
        movable: false,
      },
      {
        id: 'training',
        label: cfg.phaseLabels.training,
        startWeek: trainStart,
        durationWeeks: trainDur,
        startIso: addDaysIso(cfg.startDate, trainStart * 7),
        endIso: addDaysIso(cfg.startDate, (trainStart + trainDur) * 7),
        movable: false,
      },
    ],
    goLiveWeek,
    goLiveIso,
    goLiveLabel: formatShortDate(goLiveIso),
    goLiveFull: formatFullDate(goLiveIso),
    marginDays,
    onTime: marginDays >= 0,
    marginText:
      marginDays > 0
        ? `${marginDays}d early`
        : marginDays === 0
        ? 'On deadline'
        : `${Math.abs(marginDays)}d late`,
  };
}

/**
 * Pure deterministic schedule calculator.
 * Always computes BOTH untouched baseline (shift=0, no overlaps) and live scenario.
 */
export function computeSchedule(state, optionIdOverride = null) {
  const domain = DOMAINS[state.domainId] || DOMAINS['learning-platform'];
  const cfg = domain.schedule;
  const optId = optionIdOverride || state.selectedOptionId || domain.defaultSelectedOptionId;
  const opt = domain.options.find((o) => o.id === optId) || domain.options[0];
  const shift = Number(state.pilotShiftWeeks) || 0;
  const overlaps = state.overlaps || { parallelTraining: false, earlyMigration: false };

  // Baseline is ALWAYS immutable: shift 0, no overlaps.
  const baseline = buildScheduleTrack(cfg, opt.migWeeks, 0, {
    parallelTraining: false,
    earlyMigration: false,
  });

  const scenario = buildScheduleTrack(cfg, opt.migWeeks, shift, overlaps);
  const deadlineWeek = diffDaysIso(cfg.deadline, cfg.startDate) / 7;

  return {
    optionId: opt.id,
    optionName: opt.name,
    migWeeks: opt.migWeeks,
    startDate: cfg.startDate,
    deadlineIso: cfg.deadline,
    deadlineShort: formatShortDate(cfg.deadline),
    deadlineLabel: cfg.deadlineLabel,
    deadlineWeek,
    totalWeeks: Math.max(cfg.totalWeeks, scenario.goLiveWeek + 2, Math.ceil(deadlineWeek) + 2),
    baseline,
    scenario,
    deltaDays: diffDaysIso(scenario.goLiveIso, baseline.goLiveIso),
  };
}

/**
 * Pure deterministic 2D sensitivity tipping-map calculator for 08 Scenario Controller.
 * Evaluates a 6x6 weight grid (0..5 × 0..5) for any two criteria using computeRankings().
 */
export function computeSensitivityMap(state, axisXId = null, axisYId = null) {
  const domain = DOMAINS[state.domainId] || DOMAINS['learning-platform'];
  const crits = domain.criteria;
  const xCrit = crits.find((c) => c.id === axisXId) || crits[2] || crits[0];
  const yCrit =
    crits.find((c) => c.id === axisYId && c.id !== xCrit.id) ||
    crits.find((c) => c.id !== xCrit.id) ||
    crits[0];

  const baseWeights = { ...(state.weights || domain.defaultWeights) };
  const cells = [];

  for (let y = 0; y <= 5; y++) {
    const row = [];
    for (let x = 0; x <= 5; x++) {
      const simState = {
        ...state,
        weights: { ...baseWeights, [xCrit.id]: x, [yCrit.id]: y },
      };
      const ranks = computeRankings(simState);
      const top1 = ranks[0];
      const top2 = ranks[1] || top1;
      row.push({
        x,
        y,
        leaderId: top1.id,
        leaderName: top1.name,
        leaderShort: top1.short,
        leaderScore: top1.score,
        runnerUpShort: top2.short,
        margin: top1.score - top2.score,
        isBoundary: false,
      });
    }
    cells.push(row);
  }

  // Mark tipping-point boundaries where adjacent cells switch #1 leader
  const leaderCounts = {};
  for (let y = 0; y <= 5; y++) {
    for (let x = 0; x <= 5; x++) {
      const cell = cells[y][x];
      leaderCounts[cell.leaderId] = (leaderCounts[cell.leaderId] || 0) + 1;
      const neighbors = [
        y > 0 ? cells[y - 1][x] : null,
        y < 5 ? cells[y + 1][x] : null,
        x > 0 ? cells[y][x - 1] : null,
        x < 5 ? cells[y][x + 1] : null,
      ].filter(Boolean);
      cell.isBoundary = neighbors.some((n) => n.leaderId !== cell.leaderId);
    }
  }

  return {
    domainId: domain.id,
    axisX: { id: xCrit.id, label: xCrit.label, fullLabel: xCrit.fullLabel },
    axisY: { id: yCrit.id, label: yCrit.label, fullLabel: yCrit.fullLabel },
    currentX: Math.max(0, Math.min(5, Math.round(Number(baseWeights[xCrit.id]) || 0))),
    currentY: Math.max(0, Math.min(5, Math.round(Number(baseWeights[yCrit.id]) || 0))),
    baselineX: domain.defaultWeights[xCrit.id] ?? 1,
    baselineY: domain.defaultWeights[yCrit.id] ?? 1,
    cells,
    leaderCounts,
  };
}

/**
 * Pure deterministic causal dependency graph for 09 Dependency Patch Bay.
 * Connects real live inputs (weights, pilot shift, unresolved evidence, overlaps)
 * to downstream outputs without mutating any state during inspection.
 */
export function computeDependencyGraph(state) {
  const domain = DOMAINS[state.domainId] || DOMAINS['learning-platform'];
  const rankings = computeRankings(state);
  const sched = computeSchedule(state);
  const leader = rankings[0];
  const selectedOpt = domain.options.find((o) => o.id === state.selectedOptionId) || domain.options[0];
  const conflictStatus = state.conflictStatuses?.[selectedOpt.id] || selectedOpt.conflict.status;
  const conflictBlocked = conflictStatus !== 'verified';
  const openTasksForOpt = state.tasks.filter((t) => t.optionId === selectedOpt.id && t.col !== 'done');
  const overlapCount =
    (state.overlaps?.parallelTraining ? 1 : 0) + (state.overlaps?.earlyMigration ? 1 : 0);
  const weightChanged = domain.criteria.some(
    (c) => (state.weights?.[c.id] ?? 1) !== (domain.defaultWeights[c.id] ?? 1)
  );

  const inputs = [
    {
      id: 'in-weights',
      port: 'IN 1',
      label: 'Weights',
      value: weightChanged ? `${leader.short} #1 (${leader.score})` : `Equal ×1 (${leader.short})`,
      status: weightChanged ? 'active' : 'nominal',
      sourceInstrument: 'matrix',
    },
    {
      id: 'in-pilot',
      port: 'IN 2',
      label: domain.id === 'concert-venue' ? 'Lead Shift' : 'Pilot Shift',
      value: `${state.pilotShiftWeeks > 0 ? '+' : ''}${state.pilotShiftWeeks} wk`,
      status: state.pilotShiftWeeks > 0 && !sched.scenario.onTime ? 'blocked' : state.pilotShiftWeeks !== 0 ? 'active' : 'nominal',
      sourceInstrument: 'timeline',
    },
    {
      id: 'in-conflict',
      port: 'IN 3',
      label: 'Conflict',
      value: conflictStatus.toUpperCase(),
      status: conflictBlocked ? 'blocked' : 'mitigated',
      sourceInstrument: 'evidence',
    },
    {
      id: 'in-overlaps',
      port: 'IN 4',
      label: 'Overlaps',
      value: overlapCount ? `${overlapCount} active` : 'None off',
      status: overlapCount > 0 ? 'mitigated' : 'nominal',
      sourceInstrument: 'timeline',
    },
  ];

  const marginShort =
    sched.scenario.marginDays > 0
      ? `+${sched.scenario.marginDays}d`
      : sched.scenario.marginDays === 0
      ? '0d'
      : `${sched.scenario.marginDays}d`;

  const outputs = [
    {
      id: 'out-leader',
      port: 'OUT A',
      label: 'Leader',
      value: `${leader.name} · ${leader.score}`,
      status: leader.delta !== 0 ? 'active' : 'nominal',
      targetInstrument: 'matrix',
    },
    {
      id: 'out-migration',
      port: 'OUT B',
      label: domain.schedule.phaseLabels.migration,
      value: `${selectedOpt.migWeeks}w · W${sched.scenario.phases[2].startWeek}–W${sched.scenario.phases[2].startWeek + sched.scenario.phases[2].durationWeeks}`,
      status: conflictBlocked ? 'blocked' : overlapCount > 0 ? 'mitigated' : 'nominal',
      targetInstrument: 'timeline',
    },
    {
      id: 'out-deadline',
      port: 'OUT C',
      label: `DL ${sched.deadlineShort}`,
      value: `${sched.scenario.goLiveLabel} · ${marginShort}`,
      status: !sched.scenario.onTime ? 'blocked' : overlapCount > 0 ? 'mitigated' : 'nominal',
      targetInstrument: 'timeline',
    },
    {
      id: 'out-tasks',
      port: 'OUT D',
      label: 'Actions',
      value: `${openTasksForOpt.length} open (${selectedOpt.short})`,
      status: openTasksForOpt.length > 0 && conflictBlocked ? 'blocked' : openTasksForOpt.length > 0 ? 'active' : 'mitigated',
      targetInstrument: 'tasks',
    },
  ];

  const routes = [
    {
      id: 'rt-weights-leader',
      from: 'in-weights',
      to: 'out-leader',
      label: 'Weighting → Ranking',
      status: weightChanged ? 'active' : 'nominal',
      consequence: weightChanged
        ? `Custom weights place ${leader.name} at #1 (${leader.score}/100, ${leader.delta >= 0 ? '+' : ''}${leader.delta} vs equal baseline ${leader.baselineScore}).`
        : `Equal weights (×1) keep baseline ranking: ${rankings.map((r) => `${r.short} ${r.score}`).join(' · ')}.`,
    },
    {
      id: 'rt-weights-mig',
      from: 'in-weights',
      to: 'out-migration',
      label: 'Selected Option → Duration',
      status: 'active',
      consequence: `Selected option ${selectedOpt.name} locks ${domain.schedule.phaseLabels.migration.toLowerCase()} duration at ${selectedOpt.migWeeks} weeks.`,
    },
    {
      id: 'rt-pilot-mig',
      from: 'in-pilot',
      to: 'out-migration',
      label: 'Pilot Shift → Phase Start',
      status: state.pilotShiftWeeks > 0 ? 'active' : 'nominal',
      consequence:
        state.pilotShiftWeeks === 0
          ? `Zero shift keeps ${domain.schedule.phaseLabels.migration.toLowerCase()} anchored at baseline W${sched.baseline.phases[2].startWeek}.`
          : `Shifting ${state.pilotShiftWeeks > 0 ? '+' : ''}${state.pilotShiftWeeks} wk moves ${domain.schedule.phaseLabels.migration.toLowerCase()} start to W${sched.scenario.phases[2].startWeek} (baseline W${sched.baseline.phases[2].startWeek} preserved).`,
    },
    {
      id: 'rt-pilot-deadline',
      from: 'in-pilot',
      to: 'out-deadline',
      label: 'Pilot Shift → Go-Live Margin',
      status: !sched.scenario.onTime ? 'blocked' : state.pilotShiftWeeks !== 0 ? 'active' : 'nominal',
      consequence: !sched.scenario.onTime
        ? `BLOCKED PATH: ${state.pilotShiftWeeks > 0 ? '+' : ''}${state.pilotShiftWeeks} wk shift pushes go-live to ${sched.scenario.goLiveLabel} (${sched.scenario.marginText} past ${sched.deadlineShort}).`
        : `Go-live lands on ${sched.scenario.goLiveLabel} (${sched.scenario.marginText} vs ${sched.deadlineShort}).`,
    },
    {
      id: 'rt-conflict-mig',
      from: 'in-conflict',
      to: 'out-migration',
      label: 'Conflict → Scope Risk',
      status: conflictBlocked ? 'blocked' : 'mitigated',
      consequence: conflictBlocked
        ? `BLOCKED PATH (${conflictStatus.toUpperCase()}): "${selectedOpt.conflict.topic}" — ${selectedOpt.conflict.claimA.source} vs ${selectedOpt.conflict.claimB.source}. Resolve in 02 Evidence Inspector.`
        : `Verified conflict ("${selectedOpt.conflict.topic}") clears sign-off on ${selectedOpt.name} duration.`,
    },
    {
      id: 'rt-conflict-tasks',
      from: 'in-conflict',
      to: 'out-tasks',
      label: 'Conflict → Verification Tasks',
      status: conflictBlocked && openTasksForOpt.length > 0 ? 'blocked' : 'mitigated',
      consequence: conflictBlocked
        ? `${openTasksForOpt.length} open task(s) for ${selectedOpt.name} remain gated by unresolved evidence ("${selectedOpt.conflict.topic}").`
        : `Evidence verified; ${openTasksForOpt.length} remaining task(s) for ${selectedOpt.name} are unblocked.`,
    },
    {
      id: 'rt-overlaps-deadline',
      from: 'in-overlaps',
      to: 'out-deadline',
      label: 'Overlaps → Schedule Recovery',
      status: overlapCount > 0 ? 'mitigated' : 'nominal',
      consequence:
        overlapCount > 0
          ? `Active overlaps recover ${(state.overlaps.parallelTraining ? domain.schedule.overlaps.parallelTraining.saveWeeks : 0) + (state.overlaps.earlyMigration ? domain.schedule.overlaps.earlyMigration.saveWeeks : 0)} wk → go-live ${sched.scenario.goLiveLabel} (${sched.scenario.marginText}).`
          : `No schedule overlaps active. Accepting parallel training (-${domain.schedule.overlaps.parallelTraining.saveWeeks}w) or early migration (-${domain.schedule.overlaps.earlyMigration.saveWeeks}w) can offset pilot slip.`,
    },
  ];

  const blockedCount = routes.filter((r) => r.status === 'blocked').length;
  return {
    domainId: domain.id,
    selectedOptionId: selectedOpt.id,
    selectedOptionName: selectedOpt.name,
    inputs,
    outputs,
    routes,
    blockedCount,
  };
}

/* ═════════ DETERMINISTIC TWO-WAY REPLY GENERATOR ═════════ */
export function generateDeterministicReply(state, userText, attachedEdits = [], withheldCount = 0) {
  const domain = DOMAINS[state.domainId] || DOMAINS['learning-platform'];
  const rankings = computeRankings(state);
  const schedule = computeSchedule(state);
  const leader = rankings[0];
  const selectedRank = rankings.find((r) => r.id === state.selectedOptionId) || leader;
  const selectedOpt = domain.options.find((o) => o.id === selectedRank.id) || domain.options[0];
  const q = String(userText || '').toLowerCase();

  const withheldNote =
    withheldCount > 0
      ? ` (${withheldCount} withheld board edit${withheldCount > 1 ? 's were' : ' was'} excluded from this reply.)`
      : '';

  const weightChanged = domain.criteria.some(
    (c) => (state.weights[c.id] ?? 1) !== (domain.defaultWeights[c.id] ?? 1)
  );
  const activeWeightsDesc = domain.criteria
    .map((c) => `${c.label} ×${state.weights[c.id] ?? 1}`)
    .join(', ');

  // 1. "Why did that change?" / "Why did that move?"
  if (/(why|change|move|flip|rank|score|went up|went down|shift)/.test(q)) {
    const parts = [];
    const hasWeightEdit = attachedEdits.some((e) => e.kind === 'weight');
    const hasShiftEdit = attachedEdits.some((e) => e.kind === 'shift' || e.kind === 'overlap');

    if (hasWeightEdit || (!hasShiftEdit && weightChanged)) {
      const moved = rankings.filter((r) => r.delta !== 0);
      if (moved.length === 0) {
        parts.push(
          `The ranking did not move: ${leader.name} remains #1 at ${leader.score}/100 under ${activeWeightsDesc}.`
        );
      } else {
        const biggest = moved.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
        const sign = biggest.delta > 0 ? `+${biggest.delta}` : String(biggest.delta);
        const topCrit = domain.criteria
          .slice()
          .sort((a, b) => (state.weights[b.id] ?? 1) - (state.weights[a.id] ?? 1))[0];
        parts.push(
          `With ${activeWeightsDesc}, ${leader.name} leads at ${leader.score}/100 (${leader.delta >= 0 ? '+' : ''}${leader.delta} vs equal-weight baseline ${leader.baselineScore}). ${biggest.name} moved ${sign} pts largely because ${topCrit.fullLabel} (${topCrit.label} ×${state.weights[topCrit.id]}) amplifies its raw ${biggest.rawScores[topCrit.id]}/5 score.`
        );
      }
    }

    if (hasShiftEdit || schedule.deltaDays !== 0) {
      const b = schedule.baseline;
      const s = schedule.scenario;
      const ovs = [];
      if (s.overlaps.parallelTraining) ovs.push(domain.schedule.overlaps.parallelTraining.label.toLowerCase());
      if (s.overlaps.earlyMigration) ovs.push(domain.schedule.overlaps.earlyMigration.label.toLowerCase());
      const ovText = ovs.length ? ` with ${ovs.join(' + ')} accepted` : ' with no overlaps accepted';
      parts.push(
        `For ${schedule.optionName}, the baseline stays untouched at ${b.goLiveLabel} (${b.marginText}). Your scenario (shift ${s.pilotShiftWeeks >= 0 ? '+' : ''}${s.pilotShiftWeeks} wk${ovText}) places go-live on ${s.goLiveLabel} — ${s.marginText} vs ${schedule.deadlineShort}.`
      );
    }

    if (parts.length === 0) {
      parts.push(
        `Nothing moved from equal-weight baseline yet: ${leader.name} leads at ${leader.score}/100 and ${schedule.optionName} lands on ${schedule.scenario.goLiveLabel} (${schedule.scenario.marginText}).`
      );
    }

    return {
      text: parts.join(' ') + withheldNote,
      derived: {
        leaderId: leader.id,
        leaderScore: leader.score,
        goLiveLabel: schedule.scenario.goLiveLabel,
        marginDays: schedule.scenario.marginDays,
      },
    };
  }

  // 2. "How could we compensate?"
  if (/(compensat|recover|save|faster|catch up|overlap|late|slip)/.test(q)) {
    const s = schedule.scenario;
    const hypShift = s.pilotShiftWeeks || 4;
    const withParallel = computeSchedule({
      ...state,
      pilotShiftWeeks: hypShift,
      overlaps: { ...s.overlaps, parallelTraining: true },
    });
    const withBoth = computeSchedule({
      ...state,
      pilotShiftWeeks: hypShift,
      overlaps: { parallelTraining: true, earlyMigration: true },
    });
    const ovA = domain.schedule.overlaps.parallelTraining;
    const ovB = domain.schedule.overlaps.earlyMigration;
    return {
      text:
        `At a +${hypShift} wk shift for ${schedule.optionName}, two governed proposals can recover time without touching your ${schedule.baseline.goLiveLabel} baseline: ` +
        `(1) ${ovA.label} saves ${ovA.saveWeeks} wk → ${withParallel.scenario.goLiveLabel} (${withParallel.scenario.marginText}); ` +
        `(2) adding ${ovB.label} saves another ${ovB.saveWeeks} wk → ${withBoth.scenario.goLiveLabel} (${withBoth.scenario.marginText}). ` +
        `Accept or dismiss either proposal directly on the board.` +
        withheldNote,
      derived: {
        withParallel: withParallel.scenario.goLiveLabel,
        withBoth: withBoth.scenario.goLiveLabel,
      },
    };
  }

  // 3. "What speaks against..." / conflict / risk / evidence
  if (/(against|risk|conflict|object|problem|weak|con|evidence|curfew|migrat)/.test(q)) {
    const c = selectedOpt.conflict;
    return {
      text:
        `Key objections against ${selectedOpt.name} (#${selectedRank.rank}, ${selectedRank.score}/100): ` +
        `${selectedOpt.cons.join('; ')}. ` +
        `Unresolved conflict (${c.topic}): ${c.claimA.source} says "${c.claimA.text}", while ${c.claimB.source} says "${c.claimB.text}".` +
        withheldNote,
      derived: {
        optionId: selectedOpt.id,
        conflictId: c.id,
        conflictStatus: state.conflictStatuses[selectedOpt.id] || c.status,
      },
    };
  }

  // 4. Tasks / project plan
  if (/(plan|task|work|board|todo|owner|next)/.test(q)) {
    const todo = state.tasks.filter((t) => t.col === 'todo').length;
    const doing = state.tasks.filter((t) => t.col === 'doing').length;
    const done = state.tasks.filter((t) => t.col === 'done').length;
    return {
      text:
        `The workspace holds ${state.tasks.length} tracked tasks (${todo} to-do, ${doing} active, ${done} done) tied to their original turns and option IDs. ` +
        `Owners stay empty until you assign them; switching the selected option will never overwrite a completed task's identity.` +
        withheldNote,
      derived: { todo, doing, done },
    };
  }

  // 5. Default factual summary derived from live state
  return {
    text:
      `Current board (${domain.title}): ${rankings.map((r) => `${r.name} ${r.score}`).join(' · ')}. ` +
      `${schedule.optionName} scenario lands on ${schedule.scenario.goLiveLabel} (${schedule.scenario.marginText} vs ${schedule.deadlineShort}; baseline ${schedule.baseline.goLiveLabel}). ` +
      `Ask "Why did that change?", "What speaks against ${selectedOpt.name}?", or "How could we compensate?" to inspect live derivations.` +
      withheldNote,
    derived: {
      leaderId: leader.id,
      leaderScore: leader.score,
      goLiveLabel: schedule.scenario.goLiveLabel,
    },
  };
}

/* ═════════ REACTIVE SHARED WASTEBOARD STORE ═════════ */
function buildInitialState(domainId = 'learning-platform') {
  const domain = DOMAINS[domainId] || DOMAINS['learning-platform'];
  const conflictStatuses = {};
  domain.options.forEach((o) => {
    conflictStatuses[o.id] = o.conflict.status;
  });

  return {
    domainId: domain.id,
    revision: 4,
    weights: { ...domain.defaultWeights },
    selectedOptionId: domain.defaultSelectedOptionId,
    pilotShiftWeeks: 0,
    overlaps: { parallelTraining: false, earlyMigration: false },
    conflictStatuses,
    tasks: deepClone(domain.initialTasks),
    pins: new Set(['matrix', 'memory']),
    openInstruments: new Set(['matrix', 'timeline', 'evidence', 'memory', 'tasks', 'context']),
    proposals: deepClone(domain.initialProposals),
    memory: deepClone(domain.initialMemory),
    inspectedMemoryId: null,
    context: deepClone(domain.initialContext),
    transcript: deepClone(domain.initialTranscript),
    pendingEdits: [],
    boardContextEnabled: true,
    hoveredEntity: null,
  };
}

function recalcContext(ctx) {
  const b = ctx.breakdown;
  const used = Math.round((b.system + b.board + b.chat + b.pinned) * 10) / 10;
  ctx.usedK = used;
  ctx.grains = [
    { cat: 'system', count: Math.max(1, Math.round(b.system * 2.5)) },
    { cat: 'board', count: Math.max(1, Math.round(b.board * 2.5)) },
    { cat: 'chat', count: Math.max(1, Math.round(b.chat * 2.5)) },
    { cat: 'pinned', count: Math.max(1, Math.round(b.pinned * 2.5)) },
  ];
}

export function createWasteboardStore(initialDomain = 'learning-platform') {
  let state = buildInitialState(initialDomain);
  const listeners = new Set();
  let editSeq = 1;

  const notify = (actionType = 'update', meta = {}) => {
    listeners.forEach((fn) => {
      try {
        fn(state, actionType, meta);
      } catch (err) {
        console.error('[wasteboard-store] subscriber error:', err);
      }
    });
  };

  const pushEdit = (kind, summary, detail, color, payload = {}) => {
    // Coalesce repeated edits of the same key so dragging/tuning keeps one clean chip.
    const key = `${kind}:${payload.key || ''}`;
    const existing = state.pendingEdits.find((e) => e.key === key && !e.withheld);
    if (existing) {
      existing.summary = summary;
      existing.detail = detail;
      existing.payload = payload;
      existing.timestamp = Date.now();
    } else {
      state.pendingEdits.push({
        id: `edit-${editSeq++}`,
        key,
        kind,
        summary,
        detail,
        color,
        payload,
        withheld: false,
        timestamp: Date.now(),
      });
    }
    state.context.breakdown.board = Math.min(18, Math.round((state.context.breakdown.board + 0.2) * 10) / 10);
    recalcContext(state.context);
  };

  return {
    getState() {
      return state;
    },

    getDomain() {
      return DOMAINS[state.domainId] || DOMAINS['learning-platform'];
    },

    getRankings() {
      return computeRankings(state);
    },

    getSchedule(optionIdOverride = null) {
      return computeSchedule(state, optionIdOverride);
    },

    getSensitivityMap(axisXId = null, axisYId = null) {
      return computeSensitivityMap(state, axisXId, axisYId);
    },

    getDependencyGraph() {
      return computeDependencyGraph(state);
    },

    applyScenario({ weights, pilotShiftWeeks, overlaps, label } = {}) {
      const domain = this.getDomain();
      if (weights && typeof weights === 'object') {
        const nextW = { ...state.weights };
        domain.criteria.forEach((c) => {
          if (c.id in weights) {
            nextW[c.id] = Math.max(0, Math.min(5, Math.round(Number(weights[c.id]) || 0)));
          }
        });
        state.weights = nextW;
      }
      if (typeof pilotShiftWeeks === 'number') {
        state.pilotShiftWeeks = Math.max(-2, Math.min(8, Math.round(pilotShiftWeeks)));
      }
      if (overlaps && typeof overlaps === 'object') {
        state.overlaps = {
          parallelTraining: Boolean(overlaps.parallelTraining),
          earlyMigration: Boolean(overlaps.earlyMigration),
        };
        state.proposals.forEach((p) => {
          if (p.kind === 'overlap' && p.payload?.overlapId) {
            p.status = state.overlaps[p.payload.overlapId] ? 'accepted' : 'pending';
          }
        });
      }
      const rankings = computeRankings(state);
      const sched = computeSchedule(state);
      const entry = this.commitSnapshot(
        label || `Scenario accepted · ${rankings[0].name} #1`,
        `${rankings[0].name} ${rankings[0].score} · shift ${state.pilotShiftWeeks >= 0 ? '+' : ''}${state.pilotShiftWeeks}w → ${sched.scenario.goLiveLabel} (${sched.scenario.marginText}).`
      );
      pushEdit(
        'scenario',
        `Scenario: ${rankings[0].short} ${rankings[0].score} · ${sched.scenario.goLiveLabel}`,
        `Human accepted staged scenario (rev ${entry.rev}); baseline ${sched.baseline.goLiveLabel} untouched`,
        '--navy',
        { key: 'scenario-accept', rev: entry.rev }
      );
      notify('apply-scenario', { entry });
      return entry;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    setDomain(domainId) {
      if (!DOMAINS[domainId]) return state;
      state = buildInitialState(domainId);
      notify('domain', { domainId });
      return state;
    },

    setWeight(criterionId, rawValue) {
      const domain = this.getDomain();
      const crit = domain.criteria.find((c) => c.id === criterionId);
      if (!crit) return state;
      const val = Math.max(0, Math.min(5, Math.round(Number(rawValue) || 0)));
      const prev = state.weights[criterionId];
      if (prev === val) return state;
      state.weights = { ...state.weights, [criterionId]: val };
      const rankings = computeRankings(state);
      const leader = rankings[0];
      pushEdit(
        'weight',
        `${crit.label} ×${val}`,
        `${crit.fullLabel} weight ${prev} → ${val}; leader ${leader.name} (${leader.score})`,
        crit.color,
        { key: criterionId, criterionId, prev, next: val }
      );
      notify('weight', { criterionId, prev, next: val });
      return state;
    },

    resetWeights() {
      const domain = this.getDomain();
      state.weights = { ...domain.defaultWeights };
      pushEdit('weight', 'Weights reset', 'Restored equal weights (×1)', '--gray', { key: 'reset' });
      notify('reset-weights');
      return state;
    },

    selectOption(optionId) {
      const domain = this.getDomain();
      const opt = domain.options.find((o) => o.id === optionId);
      if (!opt || state.selectedOptionId === optionId) return state;
      const prev = state.selectedOptionId;
      state.selectedOptionId = optionId;
      pushEdit(
        'select',
        `Focus: ${opt.name}`,
        `Selected ${opt.name} for timeline & evidence inspection`,
        '--navy',
        { key: 'selectedOption', prev, next: optionId }
      );
      notify('select', { prev, next: optionId });
      return state;
    },

    setPilotShift(weeks) {
      const clamped = Math.max(-2, Math.min(8, Math.round(Number(weeks) || 0)));
      const prev = state.pilotShiftWeeks;
      if (prev === clamped) return state;
      state.pilotShiftWeeks = clamped;
      const sched = computeSchedule(state);
      const sign = clamped > 0 ? `+${clamped}` : String(clamped);
      pushEdit(
        'shift',
        `Pilot ${sign} wk`,
        `Scenario go-live ${sched.scenario.goLiveLabel} (${sched.scenario.marginText}); baseline untouched at ${sched.baseline.goLiveLabel}`,
        '--ochre',
        { key: 'pilotShift', prev, next: clamped }
      );
      notify('shift', { prev, next: clamped });
      return state;
    },

    toggleOverlap(overlapId, forceValue = undefined) {
      if (!(overlapId in state.overlaps)) return state;
      const domain = this.getDomain();
      const prev = state.overlaps[overlapId];
      const next = forceValue === undefined ? !prev : Boolean(forceValue);
      if (prev === next) return state;
      state.overlaps = { ...state.overlaps, [overlapId]: next };

      // Keep corresponding proposal status synced when toggled directly
      const prop = state.proposals.find((p) => p.kind === 'overlap' && p.payload?.overlapId === overlapId);
      if (prop) prop.status = next ? 'accepted' : 'pending';

      const ovMeta = domain.schedule.overlaps[overlapId];
      const sched = computeSchedule(state);
      pushEdit(
        'overlap',
        `${ovMeta.label}: ${next ? 'ON' : 'OFF'}`,
        `Scenario go-live ${sched.scenario.goLiveLabel} (${sched.scenario.marginText})`,
        next ? '--navy' : '--gray',
        { key: overlapId, overlapId, prev, next }
      );
      notify('overlap', { overlapId, prev, next });
      return state;
    },

    moveTask(taskId, col) {
      if (!['todo', 'doing', 'done'].includes(col)) return state;
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.col === col) return state;
      const prev = task.col;
      task.col = col;
      pushEdit(
        'task',
        `${task.title} → ${col.toUpperCase()}`,
        `Task ${task.id} (${task.optionId}) moved ${prev} → ${col}`,
        col === 'done' ? '--ink' : '--navy',
        { key: taskId, taskId, prev, next: col }
      );
      notify('task', { taskId, prev, next: col });
      return state;
    },

    toggleTaskDone(taskId) {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return state;
      return this.moveTask(taskId, task.col === 'done' ? 'todo' : 'done');
    },

    assignTaskOwner(taskId, owner) {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return state;
      task.owner = String(owner || '').trim();
      notify('task-owner', { taskId, owner: task.owner });
      return state;
    },

    setConflictStatus(optionId, status) {
      if (!['unresolved', 'verified', 'disputed'].includes(status)) return state;
      const domain = this.getDomain();
      const opt = domain.options.find((o) => o.id === optionId);
      if (!opt) return state;
      state.conflictStatuses = { ...state.conflictStatuses, [optionId]: status };
      pushEdit(
        'evidence',
        `${opt.name} conflict: ${status.toUpperCase()}`,
        `${opt.conflict.topic} marked ${status}`,
        status === 'verified' ? '--navy' : '--orange',
        { key: `conflict-${optionId}`, optionId, status }
      );
      notify('conflict-status', { optionId, status });
      return state;
    },

    /* ── Governed Adaptation: Pins, Open/Close, Proposals, Memory ── */
    isPinned(instrumentId) {
      return state.pins.has(instrumentId);
    },

    togglePin(instrumentId) {
      const next = new Set(state.pins);
      const pinned = !next.has(instrumentId);
      if (pinned) next.add(instrumentId);
      else next.delete(instrumentId);
      state.pins = next;
      state.context.breakdown.pinned = Math.round(state.pins.size * 1.2 * 10) / 10;
      recalcContext(state.context);
      notify('pin', { instrumentId, pinned });
      return pinned;
    },

    openInstrument(instrumentId, { source = 'user' } = {}) {
      // Direct user requests open immediately; inferred proposals do not force-open.
      if (source !== 'user') return false;
      const next = new Set(state.openInstruments);
      next.add(instrumentId);
      state.openInstruments = next;
      notify('open-instrument', { instrumentId, source });
      return true;
    },

    closeInstrument(instrumentId, { force = false } = {}) {
      // Pinned instruments are NEVER auto-closed.
      if (!force && state.pins.has(instrumentId)) {
        return false;
      }
      const next = new Set(state.openInstruments);
      next.delete(instrumentId);
      state.openInstruments = next;
      // Accepted decisions & memory stay intact!
      notify('close-instrument', { instrumentId });
      return true;
    },

    acceptProposal(proposalId) {
      const prop = state.proposals.find((p) => p.id === proposalId);
      if (!prop || prop.status === 'accepted') return false;
      prop.status = 'accepted';
      if (prop.kind === 'overlap' && prop.payload?.overlapId) {
        state.overlaps = { ...state.overlaps, [prop.payload.overlapId]: Boolean(prop.payload.value) };
        const sched = computeSchedule(state);
        pushEdit(
          'proposal',
          `Accepted: ${prop.title}`,
          `Scenario go-live now ${sched.scenario.goLiveLabel} (${sched.scenario.marginText})`,
          '--navy',
          { key: proposalId, proposalId }
        );
      } else if (prop.kind === 'open-instrument' && prop.payload?.instrumentId) {
        const next = new Set(state.openInstruments);
        next.add(prop.payload.instrumentId);
        state.openInstruments = next;
      }
      notify('accept-proposal', { proposalId });
      return true;
    },

    dismissProposal(proposalId) {
      const prop = state.proposals.find((p) => p.id === proposalId);
      if (!prop) return false;
      prop.status = 'dismissed';
      notify('dismiss-proposal', { proposalId });
      return true;
    },

    commitSnapshot(label = '', summary = '') {
      const rankings = computeRankings(state);
      const sched = computeSchedule(state);
      const nextRev = state.memory.length ? state.memory[state.memory.length - 1].rev + 1 : 1;
      const turnNum = state.transcript.reduce((m, t) => Math.max(m, t.turn || 0), 1);
      const entry = {
        id: `mem-${nextRev}-${Date.now()}`,
        rev: nextRev,
        turn: turnNum,
        label: label || `${rankings[0].name} #1 · rev ${nextRev}`,
        summary:
          summary ||
          `${rankings[0].name} ${rankings[0].score} · ${sched.optionName} ${sched.scenario.goLiveLabel} (${sched.scenario.marginText}).`,
        pinned: false,
        snapshot: {
          weights: { ...state.weights },
          selectedOptionId: state.selectedOptionId,
          pilotShiftWeeks: state.pilotShiftWeeks,
          overlaps: { ...state.overlaps },
        },
      };
      // Append immutably — prior revisions are never rewritten.
      state.memory = [...state.memory, entry];
      state.revision = nextRev;
      notify('commit-snapshot', { entry });
      return entry;
    },

    inspectMemory(memoryId) {
      state.inspectedMemoryId = memoryId || null;
      notify('inspect-memory', { memoryId: state.inspectedMemoryId });
      return state.memory.find((m) => m.id === state.inspectedMemoryId) || null;
    },

    compareWithMemory(memoryId) {
      const entry = state.memory.find((m) => m.id === memoryId);
      if (!entry) return null;
      const snapState = {
        ...state,
        weights: { ...entry.snapshot.weights },
        selectedOptionId: entry.snapshot.selectedOptionId,
        pilotShiftWeeks: entry.snapshot.pilotShiftWeeks,
        overlaps: { ...entry.snapshot.overlaps },
      };
      const snapRankings = computeRankings(snapState);
      const liveRankings = computeRankings(state);
      const snapSchedule = computeSchedule(snapState);
      const liveSchedule = computeSchedule(state);
      return {
        entry,
        snapRankings,
        liveRankings,
        snapSchedule,
        liveSchedule,
        leaderChanged: snapRankings[0].id !== liveRankings[0].id,
        goLiveDeltaDays: diffDaysIso(liveSchedule.scenario.goLiveIso, snapSchedule.scenario.goLiveIso),
      };
    },

    restoreSnapshot(memoryId) {
      const entry = state.memory.find((m) => m.id === memoryId);
      if (!entry) return null;
      state.weights = { ...entry.snapshot.weights };
      state.selectedOptionId = entry.snapshot.selectedOptionId;
      state.pilotShiftWeeks = entry.snapshot.pilotShiftWeeks;
      state.overlaps = { ...entry.snapshot.overlaps };
      state.inspectedMemoryId = null;

      // Sync overlap proposals to restored state
      state.proposals.forEach((p) => {
        if (p.kind === 'overlap' && p.payload?.overlapId) {
          p.status = state.overlaps[p.payload.overlapId] ? 'accepted' : 'pending';
        }
      });

      // Append a new revision recording the restore — NEVER rewrite history!
      const newEntry = this.commitSnapshot(
        `Restored rev ${entry.rev} (${entry.label})`,
        `Human-initiated restore from rev ${entry.rev}; prior history preserved.`
      );
      pushEdit(
        'restore',
        `Restored rev ${entry.rev}`,
        `Board restored to "${entry.label}" as rev ${newEntry.rev}`,
        '--navy',
        { key: 'restore', fromRev: entry.rev, toRev: newEntry.rev }
      );
      notify('restore-snapshot', { from: entry, created: newEntry });
      return newEntry;
    },

    /* ── Synthetic Token Jar & Context Controls ── */
    addSyntheticTokens(kind = 'small') {
      const b = state.context.breakdown;
      if (kind === 'clear') {
        b.chat = 2.0;
        b.board = 2.4;
      } else if (kind === 'big') {
        b.chat = Math.min(36, Math.round((b.chat + 8.4) * 10) / 10);
      } else {
        b.chat = Math.min(36, Math.round((b.chat + 2.1) * 10) / 10);
      }
      recalcContext(state.context);
      notify('context-tokens', { kind, usedK: state.context.usedK });
      return state.context;
    },

    setTokenBudget(budgetK) {
      const clamped = Math.max(12, Math.min(state.context.maxK || 64, Math.round(Number(budgetK) || 32)));
      state.context.budgetK = clamped;
      notify('context-budget', { budgetK: clamped });
      return state.context;
    },

    /* ── Two-Way Workspace ↔ Conversation Sync ── */
    withholdEdit(editId) {
      const item = state.pendingEdits.find((e) => e.id === editId);
      if (!item) return false;
      item.withheld = !item.withheld;
      notify('withhold-edit', { editId, withheld: item.withheld });
      return item.withheld;
    },

    removeEdit(editId) {
      state.pendingEdits = state.pendingEdits.filter((e) => e.id !== editId);
      notify('remove-edit', { editId });
    },

    toggleBoardContext(forceVal = undefined) {
      state.boardContextEnabled = forceVal === undefined ? !state.boardContextEnabled : Boolean(forceVal);
      notify('board-context', { enabled: state.boardContextEnabled });
      return state.boardContextEnabled;
    },

    setHoveredEntity(entityId) {
      if (state.hoveredEntity === entityId) return;
      state.hoveredEntity = entityId || null;
      notify('hover-entity', { entityId: state.hoveredEntity });
    },

    sendUserMessage(rawText) {
      const text = String(rawText || '').trim();
      if (!text) return null;

      const nextTurn = state.transcript.reduce((m, t) => Math.max(m, t.turn || 0), 0) + 1;
      const withheldEdits = state.pendingEdits.filter((e) => e.withheld);
      const attachedEdits = state.boardContextEnabled
        ? state.pendingEdits.filter((e) => !e.withheld)
        : [];

      const userTurn = {
        id: `u-${nextTurn}-${Date.now()}`,
        role: 'user',
        turn: nextTurn,
        text,
        contextChips: attachedEdits.map((e) => ({
          id: e.id,
          kind: e.kind,
          summary: e.summary,
          color: e.color,
        })),
        withheldCount: state.boardContextEnabled ? withheldEdits.length : state.pendingEdits.length,
      };

      const reply = generateDeterministicReply(
        state,
        text,
        attachedEdits,
        userTurn.withheldCount
      );

      const assistantTurn = {
        id: `a-${nextTurn}-${Date.now()}`,
        role: 'assistant',
        turn: nextTurn,
        text: reply.text,
        derived: reply.derived,
      };

      // Clear only the edits that were actually sent; keep withheld edits visible as withheld.
      if (state.boardContextEnabled) {
        state.pendingEdits = withheldEdits;
      }

      state.transcript = [...state.transcript, userTurn, assistantTurn];
      state.context.breakdown.chat = Math.min(36, Math.round((state.context.breakdown.chat + 1.4) * 10) / 10);
      recalcContext(state.context);

      notify('message', { userTurn, assistantTurn });
      return assistantTurn;
    },
  };
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BEHAVIOUR_RULES,
  BERTIN_CHANNELS,
  FAMILIES,
  MATURITY_LEVELS,
  PRIMITIVES,
  SPECIMENS,
  STABILITY_TIERS,
  TRUST_RULES,
  getCatalogueSummary,
} from '../catalogue/catalogue.mjs';
import { buildCatalogueJson } from '../catalogue/export-json.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CATALOGUE_JSON_PATH = resolve(__dirname, '../catalogue/catalogue.json');

test('Exact reconciliation counts across all catalogue tables', () => {
  assert.equal(FAMILIES.length, 18, 'Must reconcile all 18 families from MORPHOLOGY.md');

  const covered = FAMILIES.filter((f) => f.status === 'covered');
  const v1New = FAMILIES.filter((f) => f.status === 'v1-new');
  const deferred = FAMILIES.filter((f) => f.status === 'deferred');

  assert.equal(covered.length, 11, 'Expected 11 covered families');
  assert.equal(v1New.length, 4, 'Expected 4 new v1 families');
  assert.equal(deferred.length, 3, 'Expected 3 deferred families');
  assert.deepEqual(
    v1New.map((f) => f.id).sort(),
    ['composition', 'entity', 'evolution', 'state']
  );
  assert.deepEqual(
    deferred.map((f) => f.id).sort(),
    ['anatomy', 'hierarchy', 'spatial']
  );

  assert.equal(BEHAVIOUR_RULES.length, 6, 'Expected 6 behaviour rules (P1, P20–P24)');
  assert.deepEqual(
    BEHAVIOUR_RULES.map((r) => r.id),
    ['P1', 'P20', 'P21', 'P22', 'P23', 'P24']
  );

  assert.equal(TRUST_RULES.length, 5, 'Expected 5 trust rules (T1–T5)');
  assert.deepEqual(
    TRUST_RULES.map((r) => r.id),
    ['T1', 'T2', 'T3', 'T4', 'T5']
  );

  assert.deepEqual(
    Object.keys(STABILITY_TIERS),
    ['fixed', 'predictable', 'proposed'],
    'Stability tiers must remain distinct from maturity levels'
  );

  assert.equal(SPECIMENS.length, 22, 'Expected 22 form specimens (#2–#19 + #25–#28)');
  assert.deepEqual(
    SPECIMENS.map((s) => s.number),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 25, 26, 27, 28]
  );

  assert.equal(PRIMITIVES.length, 37, 'Expected 37 primitives (33 existing + 4 new v1)');
  for (const v1Prim of ['entity', 'board', 'breakdown', 'trend']) {
    assert.ok(
      PRIMITIVES.some((p) => p.id === v1Prim),
      `Missing new v1 primitive "${v1Prim}"`
    );
  }

  const summary = getCatalogueSummary();
  assert.equal(summary.families.total, 18);
  assert.equal(summary.families.covered, 11);
  assert.equal(summary.families.v1New, 4);
  assert.equal(summary.families.deferred, 3);
  assert.equal(summary.behaviourRules, 6);
  assert.equal(summary.trustRules, 5);
  assert.equal(summary.stabilityTiers, 3);
  assert.equal(summary.specimens.total, 22);
  assert.equal(summary.primitives.total, 37);
});

test('Referential integrity between families, specimens, and primitives', () => {
  const familyIds = new Set(FAMILIES.map((f) => f.id));
  const specimenIds = new Set(SPECIMENS.map((s) => s.id));
  const primitiveIds = new Set(PRIMITIVES.map((p) => p.id));

  assert.equal(familyIds.size, FAMILIES.length, 'Duplicate family IDs found');
  assert.equal(specimenIds.size, SPECIMENS.length, 'Duplicate specimen IDs found');
  assert.equal(primitiveIds.size, PRIMITIVES.length, 'Duplicate primitive IDs found');

  for (const specimen of SPECIMENS) {
    assert.ok(
      familyIds.has(specimen.family),
      `Specimen "${specimen.id}" references unknown family "${specimen.family}"`
    );
    assert.ok(specimen.primitives.length > 0, `Specimen "${specimen.id}" has no primitives`);
    for (const primId of specimen.primitives) {
      assert.ok(
        primitiveIds.has(primId),
        `Specimen "${specimen.id}" references unknown primitive "${primId}"`
      );
    }
  }

  for (const family of FAMILIES) {
    for (const patternId of family.patterns) {
      assert.ok(
        specimenIds.has(patternId),
        `Family "${family.id}" references unknown specimen "${patternId}"`
      );
    }
    assert.ok(family.primitives.length > 0, `Family "${family.id}" has no primitives`);
    for (const primId of family.primitives) {
      assert.ok(
        primitiveIds.has(primId),
        `Family "${family.id}" references unknown primitive "${primId}"`
      );
    }
    if (family.status === 'deferred') {
      assert.ok(
        typeof family.deferralReason === 'string' && family.deferralReason.length > 15,
        `Deferred family "${family.id}" must explain deferralReason`
      );
      assert.ok(
        typeof family.promotionCriteria === 'string' && family.promotionCriteria.length > 15,
        `Deferred family "${family.id}" must state promotionCriteria`
      );
    }
  }

  const hierarchy = FAMILIES.find((f) => f.id === 'hierarchy');
  assert.ok(
    hierarchy.deferralReason.includes('disclosure') && hierarchy.primitives.includes('disclosure'),
    'Deferred hierarchy family must document simple outline coverage via disclosure'
  );
});

test('Specimen metadata: stability vs maturity, lifecycle, state, and explanationTemplate', () => {
  const validStability = new Set(Object.keys(STABILITY_TIERS));
  const validMaturity = new Set(MATURITY_LEVELS);

  for (const s of SPECIMENS) {
    assert.ok(validStability.has(s.stability), `Invalid stability "${s.stability}" on ${s.id}`);
    assert.ok(validMaturity.has(s.maturity), `Invalid maturity "${s.maturity}" on ${s.id}`);
    assert.ok(s.useWhen.length > 5, `Empty useWhen on ${s.id}`);
    assert.ok(s.avoidWhen.length > 5, `Empty avoidWhen on ${s.id}`);

    assert.ok(Array.isArray(s.state.local), `state.local must be array on ${s.id}`);
    assert.ok(Array.isArray(s.state.shared), `state.shared must be array on ${s.id}`);
    assert.ok(Array.isArray(s.state.effect), `state.effect must be array on ${s.id}`);

    for (const phase of ['inline', 'working', 'compact', 'context']) {
      assert.ok(
        typeof s.lifecycle[phase] === 'string' && s.lifecycle[phase].length > 5,
        `Missing lifecycle.${phase} on ${s.id}`
      );
    }

    assert.ok(
      typeof s.explanationTemplate?.why === 'string' && s.explanationTemplate.why.length > 10,
      `Missing explanationTemplate.why on ${s.id}`
    );
    assert.ok(
      typeof s.explanationTemplate?.omitted === 'string' && s.explanationTemplate.omitted.length > 10,
      `Missing explanationTemplate.omitted on ${s.id}`
    );
  }
});

test('Primitive Bertin channels and Cleveland-McGill rank validity', () => {
  const validBertin = new Set(BERTIN_CHANNELS);
  const validMaturity = new Set(MATURITY_LEVELS);
  const validCategories = new Set(['layout', 'text', 'data', 'control', 'escape-hatch']);

  for (const p of PRIMITIVES) {
    assert.ok(validCategories.has(p.category), `Invalid category "${p.category}" on ${p.id}`);
    assert.ok(validMaturity.has(p.maturity), `Invalid maturity "${p.maturity}" on ${p.id}`);
    assert.equal(typeof p.supportsCompact, 'boolean', `supportsCompact must be boolean on ${p.id}`);
    assert.ok(Array.isArray(p.dataTypes) && p.dataTypes.length > 0, `Missing dataTypes on ${p.id}`);

    assert.ok(Array.isArray(p.bertinChannels), `bertinChannels must be array on ${p.id}`);
    for (const ch of p.bertinChannels) {
      assert.ok(validBertin.has(ch), `Invalid Bertin channel "${ch}" on ${p.id}`);
    }

    if (p.clevelandRank !== null) {
      assert.ok(
        Number.isInteger(p.clevelandRank) && p.clevelandRank >= 1 && p.clevelandRank <= 7,
        `Invalid clevelandRank ${p.clevelandRank} on ${p.id} (must be integer 1..7 or null)`
      );
    }
  }
});

test('Deterministic catalogue.json export matches live catalogue module', () => {
  const { serialized } = buildCatalogueJson({ write: false });
  const disk = readFileSync(CATALOGUE_JSON_PATH, 'utf8');
  assert.equal(disk, serialized, 'catalogue/catalogue.json is out of date with catalogue.mjs');
});

#!/usr/bin/env node
/**
 * Deterministic JSON Exporter for Blackboard Surround Catalogue (Issue #44).
 *
 * Exports `catalogue/catalogue.mjs` into machine-readable `catalogue/catalogue.json`
 * for model prompt grounding, CI checks, and static documentation tools.
 */

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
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
} from './catalogue.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, 'catalogue.json');

export function buildCatalogueJson({ write = true } = {}) {
  const payload = {
    schemaVersion: '1.0.0',
    source: 'design-system/catalogue/catalogue.mjs',
    summary: getCatalogueSummary(),
    vocabularies: {
      bertinChannels: BERTIN_CHANNELS,
      maturityLevels: MATURITY_LEVELS,
      stabilityTiers: Object.keys(STABILITY_TIERS),
    },
    stabilityTiers: STABILITY_TIERS,
    families: FAMILIES,
    behaviourRules: BEHAVIOUR_RULES,
    trustRules: TRUST_RULES,
    specimens: SPECIMENS,
    primitives: PRIMITIVES,
  };

  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  if (write) {
    writeFileSync(OUT_PATH, serialized, 'utf8');
  }
  return { payload, serialized };
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const { payload } = buildCatalogueJson({ write: true });
  const s = payload.summary;
  console.log(
    `Exported catalogue.json: ${s.families.total} families (${s.families.covered}+${s.families.v1New}+${s.families.deferred}), ${s.behaviourRules} behaviour rules, ${s.trustRules} trust rules, ${s.specimens.total} specimens, ${s.primitives.total} primitives.`
  );
}

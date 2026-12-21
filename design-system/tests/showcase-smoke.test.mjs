import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DOMAIN_FIXTURES,
  LINTER_PRESETS,
  buildDomainSurfaces,
  buildDomainBoardSnapshot,
  computeScores,
} from '../showcase/app.mjs';
import {
  lintSurface,
  lintBoardLayout,
  checkStabilityTransition,
} from '../validator/perceptual-lint.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('index.html has semantic shell, token/app links, skip link, noscript, and single polite live region', () => {
  const htmlPath = path.join(rootDir, 'index.html');
  assert.equal(fs.existsSync(htmlPath), true, 'design-system/index.html must exist');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.match(html, /<link\s+rel="stylesheet"\s+href="tokens\/generated\/tokens\.css"/i);
  assert.match(html, /<link\s+rel="stylesheet"\s+href="showcase\/app\.css"/i);
  assert.match(html, /<script\s+type="module"\s+src="showcase\/app\.mjs"/i);
  assert.match(html, /<a\s+[^>]*href="#bb-main"[^>]*>Skip to workspace<\/a>/i);
  assert.match(html, /<noscript>[\s\S]*<\/noscript>/i);

  const liveMatches = html.match(/id="bb-live"/g) || [];
  assert.equal(liveMatches.length, 1, 'must have exactly one #bb-live region');
  assert.match(html, /id="bb-live"[^>]*role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/i);
  assert.match(html, /<canvas\s+[^>]*id="bb-lcd"[^>]*role="img"/i, '#bb-lcd canvas must have role="img"');
});

test('showcase/app.mjs imports real catalogue, perceptual-lint, and tokens modules directly', () => {
  const mjsPath = path.join(rootDir, 'showcase', 'app.mjs');
  const src = fs.readFileSync(mjsPath, 'utf8');

  assert.match(src, /from\s+['"]\.\.\/catalogue\/catalogue\.mjs['"]/);
  assert.match(src, /from\s+['"]\.\.\/validator\/perceptual-lint\.mjs['"]/);
  assert.match(src, /from\s+['"]\.\.\/tokens\/generated\/tokens\.mjs['"]/);
  assert.doesNotMatch(src, /function\s+lintSurface\s*\(/, 'must not duplicate lintSurface');
  assert.doesNotMatch(src, /function\s+checkStabilityTransition\s*\(/, 'must not duplicate checkStabilityTransition');
  assert.doesNotMatch(src, /var\(--ink-on-dark-secondary\)/, 'must not reference undefined --ink-on-dark-secondary');
  assert.doesNotMatch(src, /class="bb-compact-strip"[^>]*role="list"/, '.bb-compact-strip must not use role="list" directly wrapping .bb-compact-pill buttons');
  assert.match(src, /class="bb-compact-strip"[^>]*role="group"/, '.bb-compact-strip must use role="group"');
  assert.match(src, /class="bb-compact-pill[^"]*"[^>]*aria-pressed=/, '.bb-compact-pill must expose aria-pressed');
  assert.match(src, /<canvas\s+[^>]*id="bb-prim-lcd"[^>]*role="img"/i, '#bb-prim-lcd canvas must have role="img"');
});

test('showcase/app.css uses only defined tokens and never puts white text on orange fills', () => {
  const tokensCss = fs.readFileSync(path.join(rootDir, 'tokens', 'generated', 'tokens.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(rootDir, 'showcase', 'app.css'), 'utf8');

  const definedVars = new Set();
  for (const m of tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
    definedVars.add(m[1]);
  }
  for (const m of appCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
    definedVars.add(m[1]);
  }
  // Scoped inline component custom properties set via style="..."
  for (const inlineProp of ['--v', '--c', '--h', '--seg-on', '--seg-off']) {
    definedVars.add(inlineProp);
  }

  const missingVars = [];
  for (const m of appCss.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) {
    if (!definedVars.has(m[1])) {
      missingVars.push(m[1]);
    }
  }
  assert.deepEqual(missingVars, [], `Undefined CSS variables in showcase/app.css: ${missingVars.join(', ')}`);

  // Ensure no CSS rule pairs orange background with white text
  const blocks = appCss.split('}');
  for (const block of blocks) {
    const hasOrangeBg = /background(?:-color)?\s*:[^;]*(?:--orange-mark|#ee5a32|--orange-screen|#ff784f)/i.test(block);
    if (hasOrangeBg) {
      const hasWhiteText = /color\s*:\s*(?:#fff(?:fff)?\b|white\b|var\(--ink-on-dark)/i.test(block);
      assert.equal(hasWhiteText, false, `Orange fill block must use dark ink, never white text:\n${block}`);
    }
  }
});

test('all showcase domain fixtures pass lintSurface() and lintBoardLayout() with zero errors', () => {
  const domainIds = Object.keys(DOMAIN_FIXTURES);
  assert.deepEqual(domainIds.sort(), ['lms', 'venue']);

  for (const domainId of domainIds) {
    const surfaces = buildDomainSurfaces(domainId);
    for (const [surfaceKey, surface] of Object.entries(surfaces)) {
      const res = lintSurface(surface, { zone: surfaceKey === 'entity' || surfaceKey === 'board' ? 'left' : 'right' });
      assert.equal(
        res.ok,
        true,
        `${domainId}.${surfaceKey} failed lintSurface(): ${JSON.stringify(res.errors)}`,
      );
      assert.equal(res.errors.length, 0);
    }

    const boardSnapshot = buildDomainBoardSnapshot(domainId);
    const layoutRes = lintBoardLayout(boardSnapshot);
    assert.equal(
      layoutRes.ok,
      true,
      `${domainId} failed lintBoardLayout(): ${JSON.stringify(layoutRes.errors)}`,
    );
    assert.equal(layoutRes.errors.length, 0);
    assert.equal(layoutRes.warnings.length, 0, `${domainId} initial board should have 0 warnings too`);
  }
});

test('weighted comparison scores match expected baseline and update dynamically', () => {
  const lms = DOMAIN_FIXTURES.lms;
  const lmsScores = computeScores(lms.options, lms.defaultWeights);
  assert.deepEqual(lmsScores, { lumen: 80, harbor: 70, kiln: 65 });

  // Increasing Ops weight flips Harbor into the lead
  const opsHeavy = computeScores(lms.options, [1, 3, 1, 1]);
  assert.ok(opsHeavy.harbor > opsHeavy.lumen, 'raising Ops weight should lift Harbor above Lumen');

  const venue = DOMAIN_FIXTURES.venue;
  const venueScores = computeScores(venue.options, venue.defaultWeights);
  assert.deepEqual(venueScores, { kaserne: 80, rhein: 75, werkstatt: 65 });
});

test('all 7 linter playground presets produce expected perceptual and stability outcomes', () => {
  assert.equal(LINTER_PRESETS.length, 7);

  const byId = Object.fromEntries(LINTER_PRESETS.map((p) => [p.id, p]));

  const clean = lintSurface(byId['clean-editorial'].payload, { zone: 'right' });
  assert.equal(clean.ok, true);
  assert.equal(clean.errors.length, 0);
  assert.equal(clean.warnings.length, 0);

  const heat = lintSurface(byId['color-only-heat'].payload, { zone: 'right' });
  assert.equal(heat.ok, false);
  assert.ok(heat.errors.some((e) => e.rule === 'perceptual/no-color-only-quantitative'));

  const forged = lintSurface(byId['forged-host-chrome'].payload, { zone: 'right' });
  assert.equal(forged.ok, false);
  assert.ok(forged.errors.some((e) => e.rule === 'perceptual/unforgeable-host-chrome'));

  const nonZero = lintSurface(byId['non-zero-baseline'].payload, { zone: 'right' });
  assert.equal(nonZero.ok, false);
  assert.ok(nonZero.errors.some((e) => e.rule === 'perceptual/zero-baseline-bars'));

  const overload = lintSurface(byId['working-memory-overload'].payload, { zone: 'right' });
  assert.equal(overload.ok, false);
  assert.ok(overload.errors.some((e) => e.rule === 'perceptual/working-memory-zone-budget'));

  const orange = lintSurface(byId['orange-alert-fatigue'].payload, { zone: 'right' });
  assert.ok(orange.warnings.some((w) => w.rule === 'perceptual/orange-signal-scarcity'));

  const evict = byId['illegal-fixed-eviction'].payload;
  const evictRes = checkStabilityTransition(evict.current, evict.transition);
  assert.equal(evictRes.allowed, false);
  assert.equal(evictRes.code, 'FORBIDDEN_FIXED_MUTATION');
});

test('all initial domain provenance sourceTurn and task turn tokens resolve to existing initial turns', () => {
  for (const [domainId, dom] of Object.entries(DOMAIN_FIXTURES)) {
    const validTurns = new Set(
      dom.initialTurns
        .filter((t) => t.role === 'user')
        .map((t) => `#${String(t.no).padStart(2, '0')}`),
    );

    assert.equal(
      validTurns.has(dom.proposal.sourceTurn),
      true,
      `${domainId}.proposal.sourceTurn (${dom.proposal.sourceTurn}) must exist in initialTurns (${[...validTurns].join(', ')})`,
    );

    for (const task of dom.tasks) {
      assert.equal(
        validTurns.has(task.turn),
        true,
        `${domainId}.tasks[${task.id}].turn (${task.turn}) must exist in initialTurns (${[...validTurns].join(', ')})`,
      );
    }

    const snapshot = buildDomainBoardSnapshot(domainId);
    for (const panel of snapshot.panels) {
      assert.equal(
        validTurns.has(panel.sourceTurn),
        true,
        `${domainId} panel "${panel.id}" sourceTurn (${panel.sourceTurn}) must exist in initialTurns (${[...validTurns].join(', ')})`,
      );
    }
  }

  assert.notEqual(DOMAIN_FIXTURES.lms.proposal.sourceTurn, '#03', 'LMS proposal must not have dangling #03 sourceTurn');
  const lmsT5 = DOMAIN_FIXTURES.lms.tasks.find((t) => t.id === 't5');
  assert.equal(lmsT5?.turn, '#02', 'LMS task t5 must reference existing turn #02');
});

test('showcase/app.mjs uses only defined CSS custom properties and app.css avoids muted opacity fade', () => {
  const tokensCss = fs.readFileSync(path.join(rootDir, 'tokens', 'generated', 'tokens.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(rootDir, 'showcase', 'app.css'), 'utf8');
  const appMjs = fs.readFileSync(path.join(rootDir, 'showcase', 'app.mjs'), 'utf8');

  const definedVars = new Set();
  for (const m of tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
    definedVars.add(m[1]);
  }
  for (const m of appCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
    definedVars.add(m[1]);
  }

  const missingInMjs = [];
  for (const m of appMjs.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) {
    if (!definedVars.has(m[1])) {
      missingInMjs.push(m[1]);
    }
  }
  assert.deepEqual(missingInMjs, [], `Undefined CSS variables in showcase/app.mjs: ${missingInMjs.join(', ')}`);
  assert.doesNotMatch(appCss, /\.bb-ctx-strip\.is-muted\s*\{[^}]*opacity\s*:\s*0\.55/i, '.bb-ctx-strip.is-muted must not reduce contrast with opacity: 0.55');
});

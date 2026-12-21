import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileTokens } from '../tokens/build-tokens.mjs';
import {
  CATEGORICAL_RAMP,
  CSS_VARS,
  DEPTH_MODES,
  FLAT_TOKENS,
  MOTION_TOKENS,
  TOKENS,
} from '../tokens/generated/tokens.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DTCG_PATH = resolve(__dirname, '../tokens/tokens.dtcg.json');
const CSS_PATH = resolve(__dirname, '../tokens/generated/tokens.css');
const MJS_PATH = resolve(__dirname, '../tokens/generated/tokens.mjs');

// ── Real WCAG 2.1 Relative Luminance & Contrast Ratio Computation ──

function hexToRgb(hex) {
  assert.match(hex, /^#[0-9a-fA-F]{6}$/, `Invalid 6-digit hex color: ${hex}`);
  const intVal = parseInt(hex.slice(1), 16);
  return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
}

function srgbChannelToLinear(channel8) {
  const s = channel8 / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbChannelToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function assertContrast(label, fgHex, bgHex, minRatio) {
  const ratio = contrastRatio(fgHex, bgHex);
  assert.ok(
    ratio >= minRatio,
    `${label} (${fgHex} on ${bgHex}) contrast is ${ratio.toFixed(2)}:1, expected >= ${minRatio}:1`
  );
}

test('W3C DTCG schema validity and color OKLCH metadata', () => {
  const dtcg = JSON.parse(readFileSync(DTCG_PATH, 'utf8'));
  assert.equal(typeof dtcg.$schema, 'string');
  assert.ok(Object.keys(FLAT_TOKENS).length >= 60, 'Expected full token set');

  const validTypes = new Set([
    'color',
    'dimension',
    'number',
    'fontFamily',
    'typography',
    'cubicBezier',
    'duration',
  ]);

  for (const [dotPath, entry] of Object.entries(FLAT_TOKENS)) {
    assert.ok(validTypes.has(entry.type), `Unexpected $type "${entry.type}" at ${dotPath}`);
    assert.ok(entry.description.length > 0, `Missing $description at ${dotPath}`);
    if (entry.type === 'color') {
      assert.match(entry.value, /^#[0-9a-fA-F]{6}$/, `Expected hex color at ${dotPath}`);
      const ext = entry.extensions?.['dev.blackboard.color'];
      assert.ok(ext, `Missing $extensions["dev.blackboard.color"] at ${dotPath}`);
      assert.match(
        ext.oklch,
        /^oklch\(\d+\.\d+% \d+\.\d+ \d+(\.\d+)?\)$/,
        `Invalid oklch string at ${dotPath}: ${ext.oklch}`
      );
      assert.ok(typeof ext.contrast === 'string' && ext.contrast.length > 0);
    }
  }

  // Enforce typography floor contracts
  assert.equal(parseFloat(TOKENS.typography.legend.md.$value.fontSize), 10.5);
  assert.equal(parseFloat(TOKENS.typography.legend.sm.$value.fontSize), 9.5);
});

test('WCAG 2.1 AA/AAA ink contrast on light and dark surfaces', () => {
  const s = TOKENS.color.surface;
  const ink = TOKENS.color.ink;

  // Light surfaces (paper, plate, worst-case plate-2)
  for (const bgKey of ['paper', 'plate', 'plate-2']) {
    const bg = s[bgKey].$value;
    assertContrast(`ink.primary on ${bgKey}`, ink.primary.$value, bg, 7.0);
    assertContrast(`ink.secondary on ${bgKey}`, ink.secondary.$value, bg, 4.5);
    assertContrast(`ink.muted on ${bgKey}`, ink.muted.$value, bg, 4.5);
  }

  // ink.muted must NOT be the old failing #8d9297; #8d9297 is restricted to ink.disabled
  assert.equal(ink.muted.$value.toLowerCase(), '#5f646a');
  assert.equal(ink.disabled.$value.toLowerCase(), '#8d9297');
  assert.ok(
    contrastRatio(ink.disabled.$value, s['plate-2'].$value) < 4.5,
    'Confirmed #8d9297 fails AA on plate-2 and must stay restricted to disabled'
  );

  // Dark surfaces (display, cap-dark, field)
  for (const bgKey of ['display', 'cap-dark', 'field']) {
    const bg = s[bgKey].$value;
    assertContrast(`ink.on-dark.primary on ${bgKey}`, ink['on-dark'].primary.$value, bg, 7.0);
    assertContrast(`ink.on-dark.secondary on ${bgKey}`, ink['on-dark'].secondary.$value, bg, 7.0);
    assertContrast(`ink.on-dark.muted on ${bgKey}`, ink['on-dark'].muted.$value, bg, 4.5);
  }
});

test('WCAG 2.1 AA signal contrast (navy, positive, ochre, orange)', () => {
  const s = TOKENS.color.surface;
  const sig = TOKENS.color.signal;
  const inkPrimary = TOKENS.color.ink.primary.$value;

  // Navy
  assertContrast('signal.navy.light on plate-2', sig.navy.light.$value, s['plate-2'].$value, 4.5);
  assertContrast('signal.navy.dark on field', sig.navy.dark.$value, s.field.$value, 4.5);
  assertContrast('signal.navy.dark on display', sig.navy.dark.$value, s.display.$value, 4.5);

  // Positive
  assertContrast('signal.positive.light on plate-2', sig.positive.light.$value, s['plate-2'].$value, 4.5);
  assertContrast('signal.positive.dark on field', sig.positive.dark.$value, s.field.$value, 4.5);
  assertContrast('signal.positive.dark on display', sig.positive.dark.$value, s.display.$value, 4.5);

  // Ochre (text >= 4.5, graphical mark >= 3.0, screen >= 4.5)
  assertContrast('signal.ochre.text on plate-2', sig.ochre.text.$value, s['plate-2'].$value, 4.5);
  assertContrast('signal.ochre.mark on plate-2', sig.ochre.mark.$value, s['plate-2'].$value, 3.0);
  assertContrast('signal.ochre.screen on field', sig.ochre.screen.$value, s.field.$value, 4.5);
  assertContrast('signal.ochre.screen on display', sig.ochre.screen.$value, s.display.$value, 4.5);

  // Orange (text >= 4.5, graphical mark >= 3.0 on plate, dark ink #1a1c1e on orange.mark >= 4.5)
  assertContrast('signal.orange.text on plate-2', sig.orange.text.$value, s['plate-2'].$value, 4.5);
  assertContrast('signal.orange.mark on plate', sig.orange.mark.$value, s.plate.$value, 3.0);
  assertContrast('ink.primary on signal.orange.mark', inkPrimary, sig.orange.mark.$value, 4.5);
  assert.ok(
    contrastRatio('#ffffff', sig.orange.mark.$value) < 4.5,
    'White text on orange.mark (#ee5a32) fails AA; dark ink.primary must be paired instead'
  );
  assertContrast('signal.orange.screen on field', sig.orange.screen.$value, s.field.$value, 4.5);
  assertContrast('signal.orange.screen on display', sig.orange.screen.$value, s.display.$value, 4.5);
});

test('WCAG 2.1 AA contrast & paired hatch/glyph metadata for k0..k4 categorical ramp', () => {
  const plate2 = TOKENS.color.surface['plate-2'].$value;
  const field = TOKENS.color.surface.field.$value;

  assert.equal(CATEGORICAL_RAMP.length, 5);
  assert.deepEqual(
    CATEGORICAL_RAMP.map((c) => c.id),
    ['k0', 'k1', 'k2', 'k3', 'k4']
  );

  const hatches = new Set();
  const glyphs = new Set();
  for (const series of CATEGORICAL_RAMP) {
    assertContrast(`cat.${series.id}.light on plate-2`, series.light, plate2, 4.5);
    assertContrast(`cat.${series.id}.dark on field`, series.dark, field, 4.5);
    assert.ok(series.hatch.length > 0, `Missing hatch for ${series.id}`);
    assert.ok(series.glyph.length > 0, `Missing glyph for ${series.id}`);
    hatches.add(series.hatch);
    glyphs.add(series.glyph);
  }
  assert.equal(hatches.size, 5, 'Every categorical series k0..k4 must have a distinct hatch');
  assert.equal(glyphs.size, 5, 'Every categorical series k0..k4 must have a distinct glyph');
});

function resolveCssColorToken(rawValue, cssVars) {
  const trimmed = String(rawValue || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  const varMatch = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i.exec(trimmed);
  if (varMatch && varMatch[1] in cssVars) {
    return cssVars[varMatch[1]];
  }
  return null;
}

function getDepthPlateSurfaces(cssText, cssVars, mode) {
  const defaultPlate = TOKENS.color.surface.plate.$value;
  const defaultPlate2 = TOKENS.color.surface['plate-2'].$value;
  const blockRe = new RegExp(`\\[data-depth="${mode}"\\]\\s*\\{([^}]*)\\}`, 'm');
  const match = blockRe.exec(cssText);
  assert.ok(match, `Missing CSS block for [data-depth="${mode}"]`);

  const body = match[1];
  const plateMatch = /--plate\s*:\s*([^;]+);/.exec(body);
  const plate2Match = /--plate-2\s*:\s*([^;]+);/.exec(body);

  const plate = plateMatch ? resolveCssColorToken(plateMatch[1], cssVars) : defaultPlate;
  const plate2 = plate2Match ? resolveCssColorToken(plate2Match[1], cssVars) : defaultPlate2;
  assert.ok(plate, `Unable to resolve --plate for depth mode "${mode}"`);
  assert.ok(plate2, `Unable to resolve --plate-2 for depth mode "${mode}"`);
  return { plate, plate2 };
}

test('WCAG 2.1 AA contrast across flat, standard, AND machined depth modes', () => {
  const { css, cssVars } = compileTokens({ write: false });
  const ink = TOKENS.color.ink;
  const sig = TOKENS.color.signal;

  for (const mode of ['flat', 'standard', 'machined']) {
    const { plate, plate2 } = getDepthPlateSurfaces(css, cssVars, mode);

    assert.equal(plate.toLowerCase(), '#f3f4f5', `[data-depth="${mode}"] must keep --plate at #f3f4f5`);
    assert.equal(plate2.toLowerCase(), '#e6e8ea', `[data-depth="${mode}"] must keep --plate-2 at #e6e8ea`);

    // Light inks on plate and plate-2
    assertContrast(`[${mode}] ink.primary on plate-2`, ink.primary.$value, plate2, 7.0);
    assertContrast(`[${mode}] ink.secondary on plate-2`, ink.secondary.$value, plate2, 4.5);
    assertContrast(`[${mode}] ink.muted on plate-2`, ink.muted.$value, plate2, 4.5);

    // All light signals
    assertContrast(`[${mode}] signal.navy.light on plate-2`, sig.navy.light.$value, plate2, 4.5);
    assertContrast(`[${mode}] signal.positive.light on plate-2`, sig.positive.light.$value, plate2, 4.5);
    assertContrast(`[${mode}] signal.ochre.text on plate-2`, sig.ochre.text.$value, plate2, 4.5);
    assertContrast(`[${mode}] signal.ochre.mark on plate-2`, sig.ochre.mark.$value, plate2, 3.0);
    assertContrast(`[${mode}] signal.orange.text on plate-2`, sig.orange.text.$value, plate2, 4.5);
    assertContrast(`[${mode}] signal.orange.mark on plate`, sig.orange.mark.$value, plate, 3.0);

    // All categorical k0..k4 light series
    for (const series of CATEGORICAL_RAMP) {
      assertContrast(`[${mode}] cat.${series.id}.light on plate-2`, series.light, plate2, 4.5);
    }
  }

  // .bb-cat-label solid pill for text atop hatched swatches
  assert.match(css, /\.bb-cat-label\s*\{[^}]*background:\s*var\(--display\);[^}]*color:\s*var\(--ink-on-dark\);/s);
  assertContrast(
    '.bb-cat-label ink.on-dark.primary on display',
    ink['on-dark'].primary.$value,
    TOKENS.color.surface.display.$value,
    7.0
  );
});

test('Deterministic build output and required CSS primitives', () => {
  const first = compileTokens({ write: false });
  const second = compileTokens({ write: false });

  assert.equal(first.css, second.css, 'CSS build output must be byte-identical across runs');
  assert.equal(first.mjs, second.mjs, 'MJS build output must be byte-identical across runs');

  const diskCss = readFileSync(CSS_PATH, 'utf8');
  const diskMjs = readFileSync(MJS_PATH, 'utf8');
  assert.equal(diskCss, first.css, 'generated/tokens.css is out of date with tokens.dtcg.json');
  assert.equal(diskMjs, first.mjs, 'generated/tokens.mjs is out of date with tokens.dtcg.json');

  // Depth modes & motion overrides
  assert.deepEqual(Object.keys(DEPTH_MODES), ['flat', 'standard', 'machined']);
  assert.equal(MOTION_TOKENS.duration.press, '90ms');
  assert.equal(MOTION_TOKENS.duration.state, '220ms');
  assert.equal(MOTION_TOKENS.duration.reveal, '380ms');
  assert.equal(MOTION_TOKENS.duration.lift, '820ms');
  assert.equal(MOTION_TOKENS.duration.reduced, '0ms');

  for (const requiredSnippet of [
    '[data-depth="flat"]',
    '[data-depth="standard"]',
    '[data-depth="machined"]',
    '@media (prefers-reduced-motion: reduce)',
    '[data-motion="reduced"]',
    '.bb-host-bar',
    '.bb-host-why',
    '.bb-host-approval',
    '.bb-host-refusal',
    '.bb-host-lamp',
    '.bb-stab-fixed',
    '.bb-stab-predictable',
    '.bb-stab-proposed',
    '.bb-cat-label',
  ]) {
    assert.ok(
      diskCss.includes(requiredSnippet),
      `Expected tokens.css to contain "${requiredSnippet}"`
    );
  }

  assert.equal(CSS_VARS['--bb-space-none'], '0px');
  assert.equal(CSS_VARS['--bb-space-tight'], '4px');
  assert.equal(CSS_VARS['--bb-space-normal'], '12px');
  assert.equal(CSS_VARS['--bb-space-loose'], '24px');
});

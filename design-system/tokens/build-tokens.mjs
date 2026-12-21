#!/usr/bin/env node
/**
 * Deterministic W3C DTCG Token Compiler for Blackboard Surround (Issue #44).
 *
 * Reads `tokens/tokens.dtcg.json` and emits:
 *   - `tokens/generated/tokens.css`
 *   - `tokens/generated/tokens.mjs`
 *
 * Output is strictly deterministic (no timestamps, sorted keys) so CI and tests
 * can verify byte-for-byte reproducibility.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const INPUT_PATH = resolve(__dirname, 'tokens.dtcg.json');
const OUT_DIR = resolve(__dirname, 'generated');
const CSS_OUT = resolve(OUT_DIR, 'tokens.css');
const MJS_OUT = resolve(OUT_DIR, 'tokens.mjs');

function isTokenLeaf(node) {
  return node !== null && typeof node === 'object' && '$value' in node && '$type' in node;
}

function resolveRef(value, root) {
  if (typeof value === 'string' && /^\{[a-zA-Z0-9._-]+\}$/.test(value)) {
    const path = value.slice(1, -1).split('.');
    let cur = root;
    for (const seg of path) {
      if (cur && typeof cur === 'object' && seg in cur) {
        cur = cur[seg];
      } else {
        throw new Error(`Unresolved DTCG token reference: ${value}`);
      }
    }
    if (!isTokenLeaf(cur)) {
      throw new Error(`DTCG reference does not point to a leaf token: ${value}`);
    }
    return resolveRef(cur.$value, root);
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveRef(item, root));
  }
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = resolveRef(v, root);
    }
    return out;
  }
  return value;
}

function toCssVarName(pathParts) {
  return `--bb-${pathParts.join('-')}`;
}

function formatCssValue(type, value) {
  if (type === 'cubicBezier' && Array.isArray(value)) {
    return `cubic-bezier(${value.join(', ')})`;
  }
  return String(value);
}

function walkTokens(node, root, prefix = [], flat = {}, cssVars = {}) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    const nextPath = [...prefix, key];
    if (isTokenLeaf(child)) {
      const dotPath = nextPath.join('.');
      const resolvedValue = resolveRef(child.$value, root);
      const baseVar = toCssVarName(nextPath);

      flat[dotPath] = {
        type: child.$type,
        value: resolvedValue,
        cssVar: baseVar,
        description: child.$description ?? '',
        extensions: child.$extensions ?? {},
      };

      if (child.$type === 'typography' && resolvedValue && typeof resolvedValue === 'object') {
        cssVars[`${baseVar}-family`] = String(resolvedValue.fontFamily);
        cssVars[`${baseVar}-size`] = String(resolvedValue.fontSize);
        cssVars[`${baseVar}-weight`] = String(resolvedValue.fontWeight);
        cssVars[`${baseVar}-line-height`] = String(resolvedValue.lineHeight);
        cssVars[`${baseVar}-letter-spacing`] = String(resolvedValue.letterSpacing);
      } else {
        cssVars[baseVar] = formatCssValue(child.$type, resolvedValue);
      }
    } else if (child && typeof child === 'object') {
      walkTokens(child, root, nextPath, flat, cssVars);
    }
  }
  return { flat, cssVars };
}

function buildCss(dtcg, cssVars) {
  const lines = [
    '/* ==========================================================================',
    ' * GENERATED FILE — DO NOT EDIT DIRECTLY.',
    ' * Source: design-system/tokens/tokens.dtcg.json',
    ' * Compiler: design-system/tokens/build-tokens.mjs',
    ' * ========================================================================== */',
    '',
    ':root {',
    '  /* ── Canonical DTCG custom properties ── */',
  ];

  for (const [varName, val] of Object.entries(cssVars)) {
    lines.push(`  ${varName}: ${val};`);
  }

  lines.push(
    '',
    '  /* ── Semantic Surround aliases ── */',
    '  --field: var(--bb-color-surface-field);',
    '  --substrate: var(--bb-color-surface-substrate);',
    '  --paper: var(--bb-color-surface-paper);',
    '  --plate: var(--bb-color-surface-plate);',
    '  --plate-2: var(--bb-color-surface-plate-2);',
    '  --plate-3: var(--bb-color-surface-plate-3);',
    '  --cap: var(--bb-color-surface-cap);',
    '  --cap-dark: var(--bb-color-surface-cap-dark);',
    '  --display: var(--bb-color-surface-display);',
    '  --display-2: var(--bb-color-surface-display-2);',
    '  --glass: var(--bb-color-surface-glass);',
    '  --alu: var(--bb-color-surface-alu);',
    '  --alu-hi: var(--bb-color-surface-alu-hi);',
    '  --alu-lo: var(--bb-color-surface-alu-lo);',
    '  --highlight: var(--bb-color-surface-highlight);',
    '',
    '  --ink: var(--bb-color-ink-primary);',
    '  --ink-2: var(--bb-color-ink-secondary);',
    '  --ink-muted: var(--bb-color-ink-muted);',
    '  --ink-disabled: var(--bb-color-ink-disabled);',
    '  --ink-on-dark: var(--bb-color-ink-on-dark-primary);',
    '  --ink-on-dark-2: var(--bb-color-ink-on-dark-secondary);',
    '  --ink-on-dark-muted: var(--bb-color-ink-on-dark-muted);',
    '',
    '  --navy: var(--bb-color-signal-navy-light);',
    '  --navy-dark: var(--bb-color-signal-navy-dark);',
    '  --positive: var(--bb-color-signal-positive-light);',
    '  --positive-dark: var(--bb-color-signal-positive-dark);',
    '  --ochre-text: var(--bb-color-signal-ochre-text);',
    '  --ochre-mark: var(--bb-color-signal-ochre-mark);',
    '  --ochre-screen: var(--bb-color-signal-ochre-screen);',
    '  --orange-text: var(--bb-color-signal-orange-text);',
    '  --orange-mark: var(--bb-color-signal-orange-mark);',
    '  --orange-screen: var(--bb-color-signal-orange-screen);',
    '',
    '  --cat-k0: var(--bb-color-cat-k0-light);',
    '  --cat-k1: var(--bb-color-cat-k1-light);',
    '  --cat-k2: var(--bb-color-cat-k2-light);',
    '  --cat-k3: var(--bb-color-cat-k3-light);',
    '  --cat-k4: var(--bb-color-cat-k4-light);',
    '  --cat-k0-dark: var(--bb-color-cat-k0-dark);',
    '  --cat-k1-dark: var(--bb-color-cat-k1-dark);',
    '  --cat-k2-dark: var(--bb-color-cat-k2-dark);',
    '  --cat-k3-dark: var(--bb-color-cat-k3-dark);',
    '  --cat-k4-dark: var(--bb-color-cat-k4-dark);',
    '',
    '  --sans: var(--bb-typography-family-sans);',
    '  --mono: var(--bb-typography-family-mono);',
    '  --ease-instrument: var(--bb-motion-ease-instrument);',
    '  --ease-ui: var(--bb-motion-ease-ui);',
    '  --t-press: var(--bb-motion-duration-press);',
    '  --t-state: var(--bb-motion-duration-state);',
    '  --t-reveal: var(--bb-motion-duration-reveal);',
    '  --t-lift: var(--bb-motion-duration-lift);',
    '',
    '  /* ── Default depth scalars (standard mode) ── */',
    '  --seam: var(--bb-depth-standard-seam);',
    '  --lift: var(--bb-depth-standard-lift);',
    '  --hi: var(--bb-depth-standard-hi);',
    '  --edge: inset 0 1px 0 rgb(255 255 255 / calc(0.9 * var(--hi))), inset 0 -1px 0 rgb(0 0 0 / calc(0.07 * var(--hi)));',
    '  --edge-dark: inset 0 1px 0 rgb(255 255 255 / calc(0.14 * var(--hi))), inset 0 -1px 0 rgb(0 0 0 / calc(0.3 * var(--hi)));',
    '  --contact: 0 calc(1px * var(--lift)) calc(1px * var(--lift)) rgb(10 14 20 / 0.22), 0 calc(2.5px * var(--lift)) calc(5px * var(--lift)) rgb(10 14 20 / 0.14);',
    '  --contact-pressed: 0 calc(0.5px * var(--lift)) calc(0.5px * var(--lift)) rgb(10 14 20 / 0.25);',
    '  --recess: inset 0 calc(1px * var(--lift)) calc(2.5px * var(--lift)) rgb(0 0 0 / 0.26), inset 0 -1px 0 rgb(255 255 255 / calc(0.7 * var(--hi)));',
    '  --recess-deep: inset 0 calc(2px * var(--lift)) calc(6px * var(--lift)) rgb(0 0 0 / 0.7), inset 0 0 0 1px rgb(255 255 255 / 0.04);',
    '  --float: 0 calc(10px * var(--lift)) calc(22px * var(--lift)) rgb(10 14 20 / 0.22), 0 2px 4px rgb(10 14 20 / 0.12);',
    '',
    '  /* ── Unforgeable Host Chrome knurl & rail tokens ── */',
    '  --bb-host-knurl-bg: repeating-linear-gradient(',
    '    -45deg,',
    '    rgb(255 255 255 / 0.045) 0 1px,',
    '    transparent 1px var(--bb-space-shell-host-knurl)',
    '  );',
    '}',
    '',
    '/* ── Depth Modes ── */',
    ':root[data-depth="flat"],',
    '[data-depth="flat"] {',
    '  --seam: var(--bb-depth-flat-seam);',
    '  --lift: var(--bb-depth-flat-lift);',
    '  --hi: var(--bb-depth-flat-hi);',
    '}',
    '',
    ':root[data-depth="standard"],',
    '[data-depth="standard"] {',
    '  --seam: var(--bb-depth-standard-seam);',
    '  --lift: var(--bb-depth-standard-lift);',
    '  --hi: var(--bb-depth-standard-hi);',
    '}',
    '',
    ':root[data-depth="machined"],',
    '[data-depth="machined"] {',
    '  --seam: var(--bb-depth-machined-seam);',
    '  --lift: var(--bb-depth-machined-lift);',
    '  --hi: var(--bb-depth-machined-hi);',
    '  --plate: var(--bb-color-surface-plate);',
    '  --plate-2: var(--bb-color-surface-plate-2);',
    '  --edge: inset 0 1px 0 rgb(255 255 255 / 0.98), inset 0 -1px 0 rgb(0 0 0 / 0.14);',
    '  --edge-dark: inset 0 1px 0 rgb(255 255 255 / 0.2), inset 0 -1px 0 rgb(0 0 0 / 0.42);',
    '  --contact: 0 calc(1px * var(--lift)) calc(1.5px * var(--lift)) rgb(10 14 20 / 0.28), 0 calc(3px * var(--lift)) calc(6px * var(--lift)) rgb(10 14 20 / 0.18);',
    '  --recess: inset 0 calc(1.5px * var(--lift)) calc(3px * var(--lift)) rgb(0 0 0 / 0.34), inset 0 -1px 0 rgb(255 255 255 / 0.85);',
    '}',
    '',
    '/* ── Reduced Motion Overrides ── */',
    '@media (prefers-reduced-motion: reduce) {',
    '  :root {',
    '    --t-press: var(--bb-motion-duration-reduced);',
    '    --t-state: var(--bb-motion-duration-reduced);',
    '    --t-reveal: var(--bb-motion-duration-reduced);',
    '    --t-lift: var(--bb-motion-duration-reduced);',
    '    --bb-motion-duration-press: 0ms;',
    '    --bb-motion-duration-state: 0ms;',
    '    --bb-motion-duration-reveal: 0ms;',
    '    --bb-motion-duration-lift: 0ms;',
    '  }',
    '  *, *::before, *::after {',
    '    animation-duration: 0.01ms !important;',
    '    animation-iteration-count: 1 !important;',
    '    transition-duration: 0.01ms !important;',
    '    scroll-behavior: auto !important;',
    '  }',
    '}',
    '',
    ':root[data-motion="reduced"],',
    '[data-motion="reduced"] {',
    '  --t-press: var(--bb-motion-duration-reduced);',
    '  --t-state: var(--bb-motion-duration-reduced);',
    '  --t-reveal: var(--bb-motion-duration-reduced);',
    '  --t-lift: var(--bb-motion-duration-reduced);',
    '  --bb-motion-duration-press: 0ms;',
    '  --bb-motion-duration-state: 0ms;',
    '  --bb-motion-duration-reveal: 0ms;',
    '  --bb-motion-duration-lift: 0ms;',
    '}',
    '',
    '[data-motion="reduced"] *,',
    '[data-motion="reduced"] *::before,',
    '[data-motion="reduced"] *::after {',
    '  animation-duration: 0.01ms !important;',
    '  animation-iteration-count: 1 !important;',
    '  transition-duration: 0.01ms !important;',
    '  scroll-behavior: auto !important;',
    '}',
    '',
    '/* ==========================================================================',
    ' * Unforgeable Host Chrome Primitives',
    ' * Dark display/cap-dark ground + 3px diagonal knurl + 4px left rail.',
    ' * Generated surfaces cannot emit markup, styles, or dark-rail host chrome.',
    ' * ========================================================================== */',
    '.bb-host-bar,',
    '.bb-host-why,',
    '.bb-host-approval,',
    '.bb-host-refusal,',
    '.bb-host-lamp {',
    '  font-family: var(--mono);',
    '  color: var(--ink-on-dark);',
    '  background-color: var(--display);',
    '  background-image: var(--bb-host-knurl-bg);',
    '  border-left: var(--bb-space-shell-host-rail) solid var(--glass);',
    '  box-shadow: var(--edge-dark);',
    '}',
    '',
    '.bb-host-bar {',
    '  min-height: var(--bb-space-shell-topbar-height);',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: var(--bb-space-normal);',
    '  padding: 0 var(--bb-space-loose);',
    '  border-left-color: var(--navy-dark);',
    '  border-bottom: 1px solid rgb(255 255 255 / 0.08);',
    '  font-size: var(--bb-typography-legend-md-size);',
    '  letter-spacing: var(--bb-typography-legend-md-letter-spacing);',
    '}',
    '',
    '.bb-host-why {',
    '  background-color: var(--cap-dark);',
    '  border-left-color: var(--glass);',
    '  border-radius: var(--bb-radius-plate);',
    '  padding: var(--bb-space-normal);',
    '  font-size: 12px;',
    '  line-height: 1.5;',
    '}',
    '',
    '.bb-host-approval {',
    '  background-color: var(--display);',
    '  border-left-color: var(--ochre-screen);',
    '  border-radius: var(--bb-radius-plate);',
    '  padding: var(--bb-space-normal);',
    '  box-shadow: var(--edge-dark), var(--float);',
    '}',
    '',
    '.bb-host-refusal {',
    '  background-color: var(--display-2);',
    '  border-left-color: var(--orange-screen);',
    '  border-radius: var(--bb-radius-plate);',
    '  padding: var(--bb-space-normal);',
    '  color: var(--ink-on-dark);',
    '}',
    '',
    '.bb-host-lamp {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 8px;',
    '  background-color: var(--cap-dark);',
    '  border-left-color: var(--positive-dark);',
    '  border-radius: var(--bb-radius-cap);',
    '  padding: 4px 10px;',
    '  font-size: var(--bb-typography-legend-sm-size);',
    '  letter-spacing: var(--bb-typography-legend-sm-letter-spacing);',
    '  text-transform: uppercase;',
    '}',
    '',
    '/* ==========================================================================',
    ' * 4-Channel Stability Grammar (Issue #44)',
    ' * Simultaneous: (1) border/texture, (2) geometric glyph, (3) text badge,',
    ' * (4) WCAG-calibrated colour. Never relies on hue alone.',
    ' * ========================================================================== */',
    '.bb-stab-fixed {',
    '  border: 1.5px solid var(--navy);',
    '  background-color: var(--plate);',
    '  --bb-stab-color: var(--navy);',
    '  --bb-stab-glyph: "■";',
    '}',
    '',
    '.bb-stab-predictable {',
    '  border: 1px solid var(--ink-muted);',
    '  background-color: var(--plate);',
    '  --bb-stab-color: var(--ink-2);',
    '  --bb-stab-glyph: "●";',
    '}',
    '',
    '.bb-stab-proposed {',
    '  border: 1.5px dashed var(--ochre-mark);',
    '  background-color: var(--plate);',
    '  background-image: repeating-linear-gradient(',
    '    -45deg,',
    '    rgb(158 125 71 / 0.08) 0 4px,',
    '    transparent 4px 10px',
    '  );',
    '  --bb-stab-color: var(--ochre-text);',
    '  --bb-stab-glyph: "◇";',
    '}',
    '',
    '.bb-stab-badge {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 5px;',
    '  padding: 2px 7px;',
    '  border-radius: var(--bb-radius-cap);',
    '  font-family: var(--mono);',
    '  font-size: var(--bb-typography-legend-sm-size);',
    '  letter-spacing: var(--bb-typography-legend-sm-letter-spacing);',
    '  text-transform: uppercase;',
    '  font-weight: 600;',
    '  color: var(--bb-stab-color, var(--ink-2));',
    '  border: 1px solid currentColor;',
    '  background: var(--cap);',
    '}',
    '',
    '.bb-stab-badge::before {',
    '  content: var(--bb-stab-glyph, "●");',
    '  font-size: 10px;',
    '  line-height: 1;',
    '}',
    '',
    '/* ── CVD-Safe Categorical Fill + Paired Hatch Patterns ── */',
    '.bb-cat-k0 {',
    '  background-color: var(--cat-k0);',
    '  color: #ffffff;',
    '}',
    '.bb-cat-k1 {',
    '  background-color: var(--cat-k1);',
    '  background-image: repeating-linear-gradient(45deg, rgb(255 255 255 / 0.24) 0 2px, transparent 2px 6px);',
    '  color: #ffffff;',
    '}',
    '.bb-cat-k2 {',
    '  background-color: var(--cat-k2);',
    '  background-image: repeating-linear-gradient(45deg, rgb(255 255 255 / 0.22) 0 1.5px, transparent 1.5px 6px), repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.22) 0 1.5px, transparent 1.5px 6px);',
    '  color: #ffffff;',
    '}',
    '.bb-cat-k3 {',
    '  background-color: var(--cat-k3);',
    '  background-image: radial-gradient(rgb(255 255 255 / 0.36) 1.25px, transparent 1.35px);',
    '  background-size: 6px 6px;',
    '  color: #ffffff;',
    '}',
    '.bb-cat-k4 {',
    '  background-color: var(--cat-k4);',
    '  background-image: repeating-linear-gradient(0deg, rgb(255 255 255 / 0.24) 0 1.5px, transparent 1.5px 5px);',
    '  color: #ffffff;',
    '}',
    '.bb-cat-label {',
    '  display: inline-block;',
    '  background: var(--display);',
    '  color: var(--ink-on-dark);',
    '  padding: 1px 6px;',
    '  border-radius: 3px;',
    '}',
    ''
  );

  return lines.join('\n');
}

function buildMjs(dtcg, flat, cssVars) {
  const catOrder = ['k0', 'k1', 'k2', 'k3', 'k4'];
  const categoricalRamp = catOrder.map((id) => {
    const lightNode = dtcg.color.cat[id].light;
    const darkNode = dtcg.color.cat[id].dark;
    const meta = lightNode.$extensions['dev.blackboard.categorical'];
    return {
      id,
      index: meta.index,
      light: lightNode.$value,
      dark: darkNode.$value,
      hatch: meta.hatch,
      glyph: meta.glyph,
      glyphName: meta.glyphName,
      oklchLight: lightNode.$extensions['dev.blackboard.color'].oklch,
      oklchDark: darkNode.$extensions['dev.blackboard.color'].oklch,
    };
  });

  const depthModes = {
    flat: {
      seam: dtcg.depth.flat.seam.$value,
      lift: dtcg.depth.flat.lift.$value,
      hi: dtcg.depth.flat.hi.$value,
    },
    standard: {
      seam: dtcg.depth.standard.seam.$value,
      lift: dtcg.depth.standard.lift.$value,
      hi: dtcg.depth.standard.hi.$value,
    },
    machined: {
      seam: dtcg.depth.machined.seam.$value,
      lift: dtcg.depth.machined.lift.$value,
      hi: dtcg.depth.machined.hi.$value,
    },
  };

  const motionTokens = {
    ease: {
      instrument: formatCssValue('cubicBezier', dtcg.motion.ease.instrument.$value),
      ui: formatCssValue('cubicBezier', dtcg.motion.ease.ui.$value),
    },
    duration: {
      press: dtcg.motion.duration.press.$value,
      state: dtcg.motion.duration.state.$value,
      reveal: dtcg.motion.duration.reveal.$value,
      lift: dtcg.motion.duration.lift.$value,
      reduced: dtcg.motion.duration.reduced.$value,
    },
  };

  return [
    '/**',
    ' * GENERATED FILE — DO NOT EDIT DIRECTLY.',
    ' * Source: design-system/tokens/tokens.dtcg.json',
    ' * Compiler: design-system/tokens/build-tokens.mjs',
    ' */',
    '',
    `export const TOKENS = Object.freeze(${JSON.stringify(dtcg, null, 2)});`,
    '',
    `export const FLAT_TOKENS = Object.freeze(${JSON.stringify(flat, null, 2)});`,
    '',
    `export const CSS_VARS = Object.freeze(${JSON.stringify(cssVars, null, 2)});`,
    '',
    `export const CATEGORICAL_RAMP = Object.freeze(${JSON.stringify(categoricalRamp, null, 2)});`,
    '',
    `export const DEPTH_MODES = Object.freeze(${JSON.stringify(depthModes, null, 2)});`,
    '',
    `export const MOTION_TOKENS = Object.freeze(${JSON.stringify(motionTokens, null, 2)});`,
    '',
  ].join('\n');
}

export function compileTokens({ write = true } = {}) {
  const raw = readFileSync(INPUT_PATH, 'utf8');
  const dtcg = JSON.parse(raw);
  const { flat, cssVars } = walkTokens(dtcg, dtcg);
  const css = buildCss(dtcg, cssVars);
  const mjs = buildMjs(dtcg, flat, cssVars);

  if (write) {
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(CSS_OUT, css, 'utf8');
    writeFileSync(MJS_OUT, mjs, 'utf8');
  }

  return { dtcg, flat, cssVars, css, mjs };
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const { flat, cssVars } = compileTokens({ write: true });
  console.log(
    `Compiled ${Object.keys(flat).length} DTCG tokens → ${Object.keys(cssVars).length} CSS custom properties.`
  );
}

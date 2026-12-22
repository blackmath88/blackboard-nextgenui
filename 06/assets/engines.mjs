/* ==========================================================================
   PANEL / Teenage Wasteboard · Mission 06 ("Return to Instruments")
   Authentic Mechanical Engines (Zero-Dependency Pure ESM)
   Exports:
     - nestRadii(root)
     - F, ICON, DM
     - SEG, SR, seg7(str, cls, h), setSeg(el, str)
     - ticks(svg, v, n), encHtml(label, capVar, v, opts), wireEnc(el, opts)
     - wireVF(el, opts), wireHF(el, opts), wireSlot(el, onChange)
     - AU, blip(f, d, type, g), arp(fs, step), NOTES
     - initShellControls(root)
   ========================================================================== */

const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined';

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/* ═════════ R14 CONCENTRIC CORNER CALCULATOR ═════════ */
export function nestRadii(root = HAS_DOM ? document : null) {
  if (!root || typeof root.querySelectorAll !== 'function') return;

  // Apply declared outer body radii first so parent radii are accurate.
  root.querySelectorAll('[data-r]').forEach((el) => {
    const r = parseFloat(el.dataset.r);
    if (!Number.isNaN(r)) {
      el.style.borderRadius = `${r}px`;
      el.style.setProperty('--r-own', String(r));
    }
  });

  // Compute concentric nested radii: max(2px, parentRadius - inset).
  root.querySelectorAll('[data-nest]').forEach((el) => {
    const parent = el.parentElement && el.parentElement.closest('[data-r],[data-nest]');
    if (!parent) return;
    const pr =
      parseFloat(parent.dataset.r || parent.style.getPropertyValue('--r-own')) ||
      parseFloat(getComputedStyle(parent).borderTopLeftRadius) ||
      0;
    const a = parent.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const inset = Math.max(
      0,
      Math.min(b.left - a.left, b.top - a.top, a.right - b.right, a.bottom - b.bottom)
    );
    const r = Math.max(2, Math.round(pr - inset));
    el.style.borderRadius = `${r}px`;
    el.style.setProperty('--r-own', String(r));
  });
}

if (HAS_DOM) {
  let _nestRaf = 0;
  const scheduleNest = () => {
    if (_nestRaf) cancelAnimationFrame(_nestRaf);
    _nestRaf = requestAnimationFrame(() => {
      _nestRaf = 0;
      nestRadii(document);
    });
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => nestRadii(document), { once: true });
  } else {
    queueMicrotask(() => nestRadii(document));
  }
  window.addEventListener('resize', scheduleNest, { passive: true });
}

/* ═════════ SOUND ENGINE (WebAudio · Strictly OFF by default, L10) ═════════ */
export const AU = {
  ctx: null,
  on: false,
};

export const NOTES = [
  261.6, 293.7, 329.6, 392.0,
  440.0, 523.3, 587.3, 659.3,
  784.0, 880.0, 1046.5, 1174.7,
  1318.5, 1568.0, 1760.0, 2093.0,
];

export function blip(f = 880, d = 0.05, type = 'square', g = 0.04) {
  if (!AU.on || !HAS_DOM) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!AU.ctx) AU.ctx = new AudioCtx();
    if (AU.ctx.state === 'suspended') {
      AU.ctx.resume().catch(() => {});
    }
    const c = AU.ctx;
    const o = c.createOscillator();
    const v = c.createGain();
    const clampedGain = Math.min(0.06, Math.max(0.001, g));
    const clampedDur = Math.min(0.2, Math.max(0.01, d));
    o.type = type;
    o.frequency.value = f;
    v.gain.setValueAtTime(clampedGain, c.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + clampedDur);
    o.connect(v).connect(c.destination);
    o.start();
    o.stop(c.currentTime + clampedDur + 0.025);
  } catch {
    // Ignore audio context autoplay restrictions cleanly.
  }
}

export function arp(fs = [], step = 70) {
  if (!AU.on) return;
  fs.forEach((f, i) => {
    setTimeout(() => blip(f, 0.075, 'square', 0.045), i * step);
  });
}

/* ═════════ DOT MATRIX (3×5 Pixel Font, 7×7 Icons, R4 Log & ARIA Mirror) ═════════ */
export const F = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5],
  I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
  M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4],
  Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5],
  Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7],
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [6, 1, 2, 4, 7], '3': [6, 1, 2, 1, 6],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 6, 1, 6], '6': [3, 4, 6, 5, 2], '7': [7, 1, 2, 2, 2],
  '8': [2, 5, 2, 5, 2], '9': [2, 5, 3, 1, 6],
  ' ': [0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 2], '-': [0, 0, 7, 0, 0], ':': [0, 2, 0, 2, 0],
  '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2], '/': [1, 1, 2, 4, 4], '+': [0, 2, 7, 2, 0],
  '>': [4, 2, 1, 2, 4], '<': [1, 2, 4, 2, 1], '#': [5, 7, 5, 7, 5], '%': [5, 1, 2, 4, 5],
  '=': [0, 7, 0, 7, 0], '*': [5, 2, 7, 2, 5], '_': [0, 0, 0, 0, 7], ',': [0, 0, 0, 2, 4],
  "'": [2, 2, 0, 0, 0], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4], '&': [2, 5, 2, 5, 3],
  '~': [5, 7, 7, 2, 0], '@': [2, 5, 7, 4, 3],
};

export const ICON = {
  sun:   [73, 42, 28, 93, 28, 42, 73],
  note:  [12, 14, 11, 8, 56, 120, 48],
  wave:  [62, 65, 28, 34, 8, 0, 8],
  heart: [54, 127, 127, 127, 62, 28, 8],
  bolt:  [6, 12, 24, 62, 12, 24, 48],
  x:     [65, 34, 20, 8, 20, 34, 65],
  ok:    [1, 2, 4, 72, 80, 32, 0],
  cass:  [127, 65, 93, 93, 65, 127, 0],
  mic:   [28, 28, 28, 28, 62, 8, 28],
  pin:   [28, 28, 62, 8, 8, 8, 0],
  lock:  [28, 34, 34, 127, 127, 119, 127],
  warn:  [8, 20, 20, 42, 42, 127, 0],
};

export class DM {
  static all = new Set();

  constructor(cv, cols, rows, o = {}) {
    this.cv = cv;
    this.cols = cols;
    this.rows = rows;
    this.p = o.pitch || 6;
    this.on = o.on || '#a9d6f2';
    this.off = o.off || '#202428';
    this.buf = new Array(cols * rows).fill(null);
    this.log = new Set();
    this.txt = [];
    this.alt = o.alt || 'Dot matrix readout';
    this.lab = '';

    cv.setAttribute('role', 'img');
    cv.dataset.dmLog = '';
    DM.all.add(this);

    const dpr = (HAS_DOM ? window.devicePixelRatio : 1) || 1;
    cv.width = Math.round(cols * this.p * dpr);
    cv.height = Math.round(rows * this.p * dpr);
    cv.style.width = `${cols * this.p}px`;
    cv.style.height = `${rows * this.p}px`;
    this.ctx = cv.getContext('2d');
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  clear() {
    this.buf.fill(null);
    this.txt = [];
    return this;
  }

  px(x, y, c = this.on) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (rx >= 0 && ry >= 0 && rx < this.cols && ry < this.rows) {
      this.buf[ry * this.cols + rx] = c;
    }
    return this;
  }

  rect(x, y, w, h, c = this.on) {
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) {
        this.px(x + i, y + j, c);
      }
    }
    return this;
  }

  text(s, x = 0, y = 0, c = this.on) {
    const color = c == null ? this.on : c;
    const str = String(s).toUpperCase();
    // R4 compliance log: record every drawn string so audits can verify brevity.
    if (!this.log.has(str)) {
      this.log.add(str);
      this.cv.dataset.dmLog = [...this.log].join('|');
    }
    this.txt.push(str.trim());
    let cx = x;
    for (const ch of str) {
      const g = F[ch] || F['?'];
      for (let r = 0; r < 5; r++) {
        for (let k = 0; k < 3; k++) {
          if (g[r] & (4 >> k)) this.px(cx + k, y + r, color);
        }
      }
      cx += 4;
    }
    return this;
  }

  icon(rows, x, y, c = this.on, altLabel = '') {
    const color = c == null ? this.on : c;
    if (altLabel) this.txt.push(altLabel);
    rows.forEach((v, r) => {
      for (let k = 0; k < 7; k++) {
        if (v & (64 >> k)) this.px(x + k, y + r, color);
      }
    });
    return this;
  }

  static w(s) {
    const str = String(s);
    return str.length ? str.length * 4 - 1 : 0;
  }

  draw() {
    const lab = this.txt.filter(Boolean).join(' ') || this.alt;
    if (lab !== this.lab) {
      this.lab = lab;
      this.cv.setAttribute('aria-label', lab);
    }
    if (!this.ctx) return this;
    const c = this.ctx;
    const p = this.p;
    const r = p * 0.38;
    c.clearRect(0, 0, this.cols * p, this.rows * p);
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const v = this.buf[y * this.cols + x];
        c.fillStyle = v || this.off;
        c.beginPath();
        c.arc(x * p + p / 2, y * p + p / 2, r, 0, Math.PI * 2);
        c.fill();
      }
    }
    return this;
  }
}

/* ═════════ 7-SEGMENT SVG ENGINE (Skewed -6°, ARIA Image Mirror) ═════════ */
export const SEG = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg',
  '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  '-': 'g', '+': 'g', ' ': '', '_': 'd',
  A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', F: 'aefg',
  G: 'acdef', H: 'bcefg', I: 'ef', J: 'bcde', K: 'bcefg', L: 'def',
  N: 'ceg', O: 'cdeg', P: 'abefg', R: 'eg', S: 'acdfg', T: 'defg',
  U: 'bcdef', Y: 'bcdfg',
};

export const SR = {
  a: [4, 0, 12, 3.6],
  d: [4, 32.4, 12, 3.6],
  g: [4, 16.2, 12, 3.6],
  f: [0, 3, 3.6, 13.4],
  b: [16.4, 3, 3.6, 13.4],
  e: [0, 19.6, 3.6, 13.4],
  c: [16.4, 19.6, 3.6, 13.4],
};

export function seg7(str, cls = '', h = 40) {
  let x = 0;
  let s = '';
  const chars = [];
  for (const ch of String(str).toUpperCase()) {
    if (ch === '.' && chars.length) {
      chars[chars.length - 1].dot = true;
      continue;
    }
    chars.push({ ch, dot: false });
  }
  chars.forEach(({ ch, dot }) => {
    const on = SEG[ch] || '';
    const rects = Object.entries(SR)
      .map(([k, [a, b, w, hh]]) =>
        `<rect x="${a}" y="${b}" width="${w}" height="${hh}" rx="1.4" class="${on.includes(k) ? 'on' : ''}"/>`
      )
      .join('');
    s += `<g transform="translate(${x},0) skewX(-6)">${rects}<circle cx="22.6" cy="34" r="1.9" class="${dot ? 'on' : ''}"/></g>`;
    x += 27;
  });
  const vw = Math.max(24, x + 2);
  const clsName = cls ? `seg7 ${cls}` : 'seg7';
  return `<svg class="${escapeAttr(clsName)}" style="--h:${h}px" viewBox="-3 -1 ${vw} 38" role="img" aria-label="${escapeAttr(str)}">${s}</svg>`;
}

export function setSeg(el, str) {
  if (!el) return null;
  const cls = (el.getAttribute('class') || '').replace(/\bseg7\b/, '').trim();
  const h = parseFloat(el.style.getPropertyValue('--h')) || 40;
  const wrap = document.createElement('div');
  wrap.innerHTML = seg7(str, cls, h);
  const next = wrap.firstElementChild;
  if (next) el.replaceWith(next);
  return next;
}

/* ═════════ ROTARY ENCODER (21-Detent Ticks, Flash, Pointer/Wheel/Key) ═════════ */
export function ticks(svg, v, n = 21) {
  if (!svg) return;
  const count = Math.max(2, n);
  let s = '';
  for (let i = 0; i < count; i++) {
    const a = (-135 + (i * 270) / (count - 1)) * (Math.PI / 180);
    const r2 = i % 5 === 0 ? 38 : 41;
    const x1 = (50 + Math.sin(a) * 44).toFixed(1);
    const y1 = (50 - Math.cos(a) * 44).toFixed(1);
    const x2 = (50 + Math.sin(a) * r2).toFixed(1);
    const y2 = (50 - Math.cos(a) * r2).toFixed(1);
    const isOn = i / (count - 1) <= v + 1e-6;
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${isOn ? 'on' : ''}"/>`;
  }
  svg.innerHTML = s;
}

export function encHtml(label, capVar = '--navy', v = 0.5, opts = {}) {
  const clamped = Math.max(0, Math.min(1, Number(v) || 0));
  const valText = opts.fmt ? opts.fmt(clamped) : String(Math.round(clamped * 100));
  const szStyle = opts.sz ? `--sz:${opts.sz}px;` : '';
  const cls = opts.cls ? `enc ${opts.cls}` : 'enc';
  const idAttr = opts.id ? `id="${escapeAttr(opts.id)}"` : '';
  const encKey = opts.dataEnc ?? opts.id ?? '';
  const capBg = capVar.startsWith('--') ? `var(${capVar})` : capVar;
  return `<button type="button" ${idAttr} class="${escapeAttr(cls)}" data-enc="${escapeAttr(encKey)}" style="--v:${clamped};${szStyle}" role="slider" aria-label="${escapeAttr(label || 'Encoder')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(clamped * 100)}" aria-valuetext="${escapeAttr(valText)}"><svg class="t" viewBox="0 0 100 100" aria-hidden="true"></svg><span class="well"><span class="cap" style="background:${escapeAttr(capBg)}"><span class="face" data-turns></span></span></span>${label && !opts.nolab ? `<span class="lab">${escapeAttr(label)}</span>` : ''}${opts.noval ? '' : `<span class="val">${escapeAttr(valText)}</span>`}</button>`;
}

export function wireEnc(el, opts = {}) {
  if (!el) return null;
  const steps = opts.steps ?? 20;
  const n = opts.n ?? (steps ? steps + 1 : 21);
  const onLive = opts.onInput || opts.on || null;
  const onCommit = opts.onCommit || null;
  let lastDetent = -1;
  let y0 = null;
  let v0 = 0;
  let startVal = 0;

  const get = () => {
    const raw = parseFloat(el.style.getPropertyValue('--v'));
    return Number.isFinite(raw) ? raw : 0;
  };

  const render = (v, fromUser = false, silent = false) => {
    let next = Math.max(0, Math.min(1, Number(v) || 0));
    if (steps > 0) next = Math.round(next * steps) / steps;
    el.style.setProperty('--v', String(next));
    const pct = Math.round(next * 100);
    const text = opts.fmt ? String(opts.fmt(next)) : String(pct);
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
    el.setAttribute('aria-valuenow', String(pct));
    el.setAttribute('aria-valuetext', text);

    const valEl = el.querySelector('.val');
    if (valEl) valEl.textContent = text;

    const svg = el.querySelector('svg.t');
    ticks(svg, next, n);

    const q = Math.round(next * (steps || 20));
    if (q !== lastDetent) {
      if (fromUser) {
        blip(500 + q * 40, 0.02, 'square', 0.03);
        const lines = svg ? svg.querySelectorAll('line') : [];
        const target = lines[Math.round(next * (n - 1))];
        if (target) {
          target.classList.remove('flash');
          void target.getBoundingClientRect();
          target.classList.add('flash');
        }
      }
      lastDetent = q;
    }

    if (!silent && onLive) onLive(next, fromUser);
    return next;
  };

  render(get(), false, true);

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    y0 = e.clientY;
    v0 = get();
    startVal = v0;
    if (el.setPointerCapture) {
      try { el.setPointerCapture(e.pointerId); } catch {}
    }
    el.focus({ preventScroll: true });
  };

  const onPointerMove = (e) => {
    if (y0 === null) return;
    render(v0 + (y0 - e.clientY) / 160, true);
  };

  const finishDrag = () => {
    if (y0 === null) return;
    y0 = null;
    const cur = get();
    if (onCommit && Math.abs(cur - startVal) > 1e-6) {
      onCommit(cur, startVal);
    }
  };

  const onWheel = (e) => {
    e.preventDefault();
    const prev = get();
    const delta = steps ? 1 / steps : 0.05;
    const next = render(prev - Math.sign(e.deltaY) * delta, true);
    if (onCommit && Math.abs(next - prev) > 1e-6) {
      onCommit(next, prev);
    }
  };

  const onKeyDown = (e) => {
    const step = steps ? 1 / steps : 0.05;
    const prev = get();
    let target = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') target = prev + step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') target = prev - step;
    else if (e.key === 'PageUp') target = prev + step * 3;
    else if (e.key === 'PageDown') target = prev - step * 3;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = 1;
    else if (e.key === 'Escape' && y0 !== null) {
      e.preventDefault();
      y0 = null;
      render(startVal, false);
      return;
    }
    if (target === null) return;
    e.preventDefault();
    const next = render(target, true);
    if (onCommit && Math.abs(next - prev) > 1e-6) {
      onCommit(next, prev);
    }
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', finishDrag);
  el.addEventListener('pointercancel', finishDrag);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('keydown', onKeyDown);

  return {
    set(v, silent = true) {
      return render(v, false, silent);
    },
    get,
    destroy() {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', finishDrag);
      el.removeEventListener('pointercancel', finishDrag);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('keydown', onKeyDown);
    },
  };
}

/* ═════════ CALIBRATED VERTICAL & HORIZONTAL FADERS ═════════ */
function wireFader(el, axis, optsOrCb = {}) {
  if (!el) return null;
  const opts = typeof optsOrCb === 'function' ? { onInput: optsOrCb } : (optsOrCb || {});
  const steps = opts.steps || 0;
  const keyStep = opts.step || (steps ? 1 / steps : 0.05);
  const onLive = opts.onInput || opts.on || null;
  const onCommit = opts.onCommit || null;

  el.setAttribute('role', 'slider');
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
  el.setAttribute('aria-orientation', axis === 'v' ? 'vertical' : 'horizontal');
  el.setAttribute('aria-valuemin', String(opts.min ?? 0));
  el.setAttribute('aria-valuemax', String(opts.max ?? 100));

  let dragging = false;
  let startVal = 0;
  let lastDetent = -1;

  const get = () => {
    const raw = parseFloat(el.style.getPropertyValue('--v'));
    return Number.isFinite(raw) ? raw : 0;
  };

  const apply = (v, fromUser = false, silent = false) => {
    let next = Math.max(0, Math.min(1, Number(v) || 0));
    if (steps > 0) next = Math.round(next * steps) / steps;
    el.style.setProperty('--v', String(next));
    const min = opts.min ?? 0;
    const max = opts.max ?? 100;
    const scaled = min + next * (max - min);
    const valNow = Math.round(scaled * 100) / 100;
    el.setAttribute('aria-valuenow', String(valNow));
    el.setAttribute('aria-valuetext', opts.fmt ? String(opts.fmt(next)) : String(Math.round(scaled)));

    if (fromUser && steps > 0) {
      const q = Math.round(next * steps);
      if (q !== lastDetent) {
        blip(460 + q * 55, 0.018, 'square', 0.025);
        lastDetent = q;
      }
    }
    if (!silent && onLive) onLive(next, fromUser);
    return next;
  };

  apply(get(), false, true);

  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    if (axis === 'v') {
      const span = Math.max(1, r.height - 16);
      return apply(1 - (e.clientY - r.top - 8) / span, true);
    }
    const span = Math.max(1, r.width - 20);
    return apply((e.clientX - r.left - 10) / span, true);
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    startVal = get();
    lastDetent = steps ? Math.round(startVal * steps) : -1;
    if (el.setPointerCapture) {
      try { el.setPointerCapture(e.pointerId); } catch {}
    }
    el.focus({ preventScroll: true });
    fromEvent(e);
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    fromEvent(e);
  };

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    const cur = get();
    if (onCommit && Math.abs(cur - startVal) > 1e-6) {
      onCommit(cur, startVal);
    }
  };

  const onKeyDown = (e) => {
    const prev = get();
    let target = null;
    if (e.key === 'Escape') {
      if (dragging) {
        e.preventDefault();
        dragging = false;
        apply(startVal, false);
      }
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') target = prev + keyStep;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') target = prev - keyStep;
    else if (e.key === 'PageUp') target = prev + keyStep * 3;
    else if (e.key === 'PageDown') target = prev - keyStep * 3;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = 1;
    if (target === null) return;
    e.preventDefault();
    const next = apply(target, true);
    if (onCommit && Math.abs(next - prev) > 1e-6) {
      onCommit(next, prev);
    }
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', finishDrag);
  el.addEventListener('pointercancel', finishDrag);
  el.addEventListener('keydown', onKeyDown);

  return {
    set(v, silent = true) {
      return apply(v, false, silent);
    },
    get,
    destroy() {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', finishDrag);
      el.removeEventListener('pointercancel', finishDrag);
      el.removeEventListener('keydown', onKeyDown);
    },
  };
}

export function wireVF(el, opts = {}) {
  return wireFader(el, 'v', opts);
}

export function wireHF(el, opts = {}) {
  return wireFader(el, 'h', opts);
}

/* ═════════ CAPSULE SEGMENTED SLOT ═════════ */
export function wireSlot(el, onChange) {
  if (!el) return null;
  const buttons = [...el.querySelectorAll('button')];
  el.style.setProperty('--n', String(buttons.length || 1));

  const setIndex = (index, fromUser = false) => {
    const i = Math.max(0, Math.min(buttons.length - 1, index));
    el.style.setProperty('--i', String(i));
    buttons.forEach((btn, idx) => {
      btn.setAttribute('aria-selected', String(idx === i));
    });
    if (fromUser) blip(720, 0.025, 'square', 0.03);
    if (onChange) onChange(i, buttons[i]?.dataset?.val ?? buttons[i]?.textContent?.trim(), fromUser);
  };

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const idx = buttons.indexOf(btn);
    if (idx !== -1) setIndex(idx, true);
  });

  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const cur = buttons.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    e.preventDefault();
    setIndex(next, true);
    buttons[next]?.focus();
  });

  return { setIndex };
}

/* ═════════ GLOBAL SHELL CONTROLS (Depth, Sound, Motion, Expose) ═════════ */
const DEPTH_MODES = ['flat', 'layered', 'machined'];
const SESSION_KEYS = {
  depth: 'bb-m06-depth',
  motion: 'bb-m06-motion',
  expose: 'bb-m06-expose',
};

function safeSessionGet(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function safeSessionSet(key, val) {
  try { sessionStorage.setItem(key, val); } catch {}
}

export function initShellControls(root = HAS_DOM ? document : null) {
  if (!HAS_DOM || !root) return null;

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let depth = safeSessionGet(SESSION_KEYS.depth) || document.body.dataset.depth || 'flat';
  if (!DEPTH_MODES.includes(depth)) depth = 'flat';

  let motion = safeSessionGet(SESSION_KEYS.motion) || (prefersReduced ? 'reduced' : 'normal');
  let expose = safeSessionGet(SESSION_KEYS.expose) === 'true';

  // Sound is ALWAYS off on initial load (L10).
  AU.on = false;

  const notify = (detail) => {
    document.dispatchEvent(new CustomEvent('m6:shell-change', { detail }));
  };

  const applyDepth = (nextDepth, persist = true) => {
    if (!DEPTH_MODES.includes(nextDepth)) return;
    depth = nextDepth;
    document.body.dataset.depth = depth;
    if (persist) safeSessionSet(SESSION_KEYS.depth, depth);

    const idx = DEPTH_MODES.indexOf(depth);
    root.querySelectorAll('[data-shell="depth"], #m6-depth').forEach((slotEl) => {
      slotEl.style.setProperty('--i', String(idx));
      const btns = [...slotEl.querySelectorAll('button')];
      btns.forEach((b, i) => {
        const match = (b.dataset.depth || DEPTH_MODES[i]) === depth;
        b.setAttribute('aria-selected', String(match));
      });
    });

    requestAnimationFrame(() => nestRadii(document));
    notify({ depth, motion, expose, sound: AU.on });
  };

  const applyMotion = (nextMotion, persist = true) => {
    motion = nextMotion === 'reduced' ? 'reduced' : 'normal';
    document.body.dataset.motion = motion;
    if (persist) safeSessionSet(SESSION_KEYS.motion, motion);
    root.querySelectorAll('[data-shell="motion"], #m6-motion').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(motion === 'reduced'));
    });
    notify({ depth, motion, expose, sound: AU.on });
  };

  const applyExpose = (nextExpose, persist = true) => {
    expose = Boolean(nextExpose);
    document.body.dataset.expose = expose ? 'true' : 'false';
    if (persist) safeSessionSet(SESSION_KEYS.expose, String(expose));
    root.querySelectorAll('[data-shell="expose"], #m6-expose').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(expose));
    });
    requestAnimationFrame(() => nestRadii(document));
    notify({ depth, motion, expose, sound: AU.on });
  };

  const applySound = (nextOn) => {
    AU.on = Boolean(nextOn);
    root.querySelectorAll('[data-shell="sound"], #m6-sound').forEach((swEl) => {
      swEl.setAttribute('aria-checked', String(AU.on));
    });
    if (AU.on) blip(880, 0.04, 'square', 0.04);
    notify({ depth, motion, expose, sound: AU.on });
  };

  // Wire Depth segmented slots
  root.querySelectorAll('[data-shell="depth"], #m6-depth').forEach((slotEl) => {
    const btns = [...slotEl.querySelectorAll('button')];
    slotEl.style.setProperty('--n', String(btns.length || 3));
    slotEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const idx = btns.indexOf(btn);
      const next = btn.dataset.depth || DEPTH_MODES[idx] || 'flat';
      blip(740, 0.025, 'square', 0.03);
      applyDepth(next, true);
    });
  });

  // Wire Sound switches
  root.querySelectorAll('[data-shell="sound"], #m6-sound').forEach((swEl) => {
    swEl.setAttribute('role', 'switch');
    swEl.setAttribute('aria-checked', 'false');
    swEl.addEventListener('click', () => applySound(!AU.on));
  });

  // Wire Expose Seams toggles
  root.querySelectorAll('[data-shell="expose"], #m6-expose').forEach((btn) => {
    btn.addEventListener('click', () => {
      blip(620, 0.025, 'square', 0.03);
      applyExpose(!expose, true);
    });
  });

  // Wire Reduced Motion toggles
  root.querySelectorAll('[data-shell="motion"], #m6-motion').forEach((btn) => {
    btn.addEventListener('click', () => {
      blip(560, 0.025, 'square', 0.03);
      applyMotion(motion === 'reduced' ? 'normal' : 'reduced', true);
    });
  });

  applyDepth(depth, false);
  applyMotion(motion, false);
  applyExpose(expose, false);
  applySound(false);

  return {
    getState: () => ({ depth, motion, expose, sound: AU.on }),
    setDepth: (d) => applyDepth(d, true),
    setMotion: (m) => applyMotion(m, true),
    setExpose: (x) => applyExpose(x, true),
    setSound: (s) => applySound(s),
  };
}

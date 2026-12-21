/* ==========================================================================
   PANEL / Teenage Wasteboard · Mission 06 ("Return to Instruments")
   10 Flagship Physical Instruments — Pure Zero-Dependency ESM
   Exports:
     - INSTRUMENT_META
     - mountDecisionMixer
     - mountEvidenceInspector
     - mountTimelineSequencer
     - mountTaskRegister
     - mountRoutingBoard
     - mountCommunicationReceiver
     - mountContextMeter
     - mountScenarioController
     - mountDependencyPatchBay
     - mountProjectMemory
   ========================================================================== */

import {
  nestRadii,
  seg7,
  setSeg,
  encHtml,
  wireEnc,
  wireVF,
  blip,
  arp,
} from '../assets/engines.mjs';
import {
  computeRankings,
  computeSchedule,
  computeSensitivityMap,
  addDaysIso,
  formatShortDate,
} from '../assets/data.mjs';

const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isReducedMotion() {
  if (!HAS_DOM) return true;
  if (document.body?.dataset?.motion === 'reduced') return true;
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function scheduleNest(el) {
  if (!HAS_DOM || !el) return;
  requestAnimationFrame(() => nestRadii(el));
}

function pad2(n) {
  return String(Math.max(0, Math.round(Number(n) || 0))).padStart(2, '0');
}

/* ═════════ INSTRUMENT CATALOGUE METADATA ═════════ */
export const INSTRUMENT_META = [
  {
    id: 'matrix',
    code: '01',
    name: 'Decision Mixer',
    role: 'Weighted criteria console & live leader readout',
    housing: 'Aluminium',
    housingClass: '',
    silhouette: 'Tall vertical mixing console',
    gesture: 'Slide 4 calibrated vertical faders · press orange COMMIT',
    reference: '04 / 19 · Console Faders',
    referenceAnchor: '#sec-audit',
    widthHint: 360,
    feedbackId: 'inst-01',
    mountKey: 'mountDecisionMixer',
  },
  {
    id: 'evidence',
    code: '02',
    name: 'Evidence Inspector',
    role: 'Split FOR/AGAINST analyser & unresolved conflict bridge',
    housing: 'Graphite',
    housingClass: 'graphite',
    silhouette: 'Landscape signal analyser',
    gesture: 'Turn rotary Source encoder · inspect & triage orange Conflict',
    reference: '21 · Signal Analyser',
    referenceAnchor: '#sec-audit',
    widthHint: 430,
    feedbackId: 'inst-02',
    mountKey: 'mountEvidenceInspector',
  },
  {
    id: 'timeline',
    code: '03',
    name: 'Timeline Sequencer',
    role: 'Scenario schedule rail vs immutable dashed baseline',
    housing: 'Graphite',
    housingClass: 'graphite',
    silhouette: 'Wide horizontal sequencer',
    gesture: 'Drag orange Pilot bar or turn Time Wheel · flip overlap switches',
    reference: '14 · Step Sequencer',
    referenceAnchor: '#sec-audit',
    widthHint: 560,
    feedbackId: 'inst-03',
    mountKey: 'mountTimelineSequencer',
  },
  {
    id: 'tasks',
    code: '04',
    name: 'Task Register',
    role: 'Olive-LCD tally counter, round caps & inline task entry',
    housing: 'Ochre',
    housingClass: 'ochre',
    silhouette: 'Compact vertical tally register',
    gesture: 'Press round completion caps · cycle priority pips · add inline task',
    reference: '08 · Pocket Tally',
    referenceAnchor: '#sec-audit',
    widthHint: 300,
    feedbackId: 'inst-04',
    mountKey: 'mountTaskRegister',
  },
  {
    id: 'routing',
    code: '05',
    name: 'Routing Board',
    role: '3-track slotted cartridge router with lane seg7 counters',
    housing: 'Navy',
    housingClass: 'navy',
    silhouette: 'Wide 3-track routing board',
    gesture: 'Drag cartridges, press 3-dot levers, or Alt+ArrowLeft/Right',
    reference: '28 · Patch Router',
    referenceAnchor: '#sec-audit',
    widthHint: 520,
    feedbackId: 'inst-05',
    mountKey: 'mountRoutingBoard',
  },
  {
    id: 'receiver',
    code: '06',
    name: 'Communication Receiver',
    role: 'Harmonic oscilloscope, calm paper transcript & FROM BOARD chips',
    housing: 'Ochre',
    housingClass: 'ochre',
    silhouette: 'Tall desk Talkie receiver',
    gesture: 'Withhold or remove board chips · ask & press round orange TX',
    reference: '16 · Field Talkie',
    referenceAnchor: '#sec-audit',
    widthHint: 350,
    feedbackId: 'inst-06',
    mountKey: 'mountCommunicationReceiver',
  },
  {
    id: 'context',
    code: '07',
    name: 'Context Meter',
    role: '22×40 cellular-automata gravity sand jar & budget limit encoder',
    housing: 'Orange',
    housingClass: 'orange',
    silhouette: 'Vertical deep-glass Token Jar',
    gesture: 'Turn navy LIMIT encoder · tap Small / Big / Empty channel keys',
    reference: '35-options J2 · Token Jar',
    referenceAnchor: '#sec-lineage',
    widthHint: 320,
    feedbackId: 'inst-07',
    mountKey: 'mountContextMeter',
  },
  {
    id: 'scenario',
    code: '08',
    name: 'Scenario Controller',
    role: 'Non-destructive 2D sensitivity tipping map, twin encoders & explicit accept',
    housing: 'Navy',
    housingClass: 'navy',
    silhouette: 'Landscape navy 2D scope controller',
    gesture: 'Tune X/Y encoders or tap 6×6 tipping grid · compare & press ACCEPT',
    reference: '04 / 05 · Rotary Scope',
    referenceAnchor: '#plate-p6-title',
    widthHint: 452,
    feedbackId: 'inst-08',
    mountKey: 'mountScenarioController',
  },
  {
    id: 'patchbay',
    code: '09',
    name: 'Dependency Patch Bay',
    role: 'Read-only causal IN→OUT jack rack highlighting blocked downstream routes',
    housing: 'Graphite',
    housingClass: 'graphite',
    silhouette: 'Tall graphite TRS patch bay rack',
    gesture: 'Trace any jack or causal cable without mutating state · inspect blocked paths',
    reference: '05 / 11 · Signal Patch',
    referenceAnchor: '#plate-p6-title',
    widthHint: 424,
    feedbackId: 'inst-09',
    mountKey: 'mountDependencyPatchBay',
  },
  {
    id: 'memory',
    code: '10',
    name: 'Project Memory',
    role: 'Windable tape-reel revision bank & human restore governance',
    housing: 'Aluminium',
    housingClass: '',
    silhouette: 'Square tape-reel memory bank',
    gesture: 'Wind SVG tape reel circularly or Arrow keys · Restore as New Rev',
    reference: '12 · Wind Reel',
    referenceAnchor: '#plate-p1-title',
    widthHint: 310,
    feedbackId: 'inst-10',
    mountKey: 'mountProjectMemory',
  },
];

/* ═════════ SHARED HEADER PIN HELPER ═════════ */
function renderPinBtn(store, instrumentId) {
  const pinned = store.isPinned(instrumentId);
  return `<button type="button" class="inst-pin" data-act="pin" aria-pressed="${pinned}" title="Pin instrument so auto-layout never closes it"><i class="pip" aria-hidden="true"></i><span>${pinned ? 'Pinned' : 'Pin'}</span></button>`;
}

function syncPinBtn(root, store, instrumentId) {
  const btn = root.querySelector('[data-act="pin"]');
  if (!btn) return;
  const pinned = store.isPinned(instrumentId);
  btn.setAttribute('aria-pressed', String(pinned));
  const label = btn.querySelector('span');
  if (label) label.textContent = pinned ? 'Pinned' : 'Pin';
}

function handlePinClick(e, store, instrumentId, options) {
  const btn = e.target.closest('[data-act="pin"]');
  if (!btn) return false;
  const pinned = store.togglePin(instrumentId);
  blip(pinned ? 820 : 540, 0.03, 'square', 0.03);
  if (typeof options.onPin === 'function') options.onPin(instrumentId, pinned);
  return true;
}

/* ==========================================================================
   01 · DECISION MIXER (Tall Vertical Aluminium Mixing Console)
   ========================================================================== */
export function mountDecisionMixer(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let faderHandles = [];
  let renderedDomainId = null;
  let commitTimer = null;
  let commitFlashText = '';

  const root = document.createElement('section');
  root.className = `w inst inst-matrix${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'matrix';
  root.setAttribute('aria-label', '01 Decision Mixer');

  const cleanupFaders = () => {
    faderHandles.forEach((h) => h.destroy?.());
    faderHandles = [];
  };

  const buildShell = () => {
    cleanupFaders();
    const domain = store.getDomain();
    const state = store.getState();
    renderedDomainId = domain.id;

    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>01 · Decision Mixer</strong>
          <span>${esc(domain.id === 'concert-venue' ? 'BASEL' : 'UNI')}</span>
        </div>
        <div class="inst-head-right">
          <button type="button" class="inst-pin" data-act="reset" title="Reset all criteria weights to ×1">×1</button>
          ${renderPinBtn(store, 'matrix')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate dmix-readout">
          <div class="bezel">
            <div class="glass dmix-glass-inner">
              <div class="dmix-leader-col">
                <span class="legend" style="color:rgb(255 255 255 / .6)">#1 Leader</span>
                <div data-role="leader-seg">${seg7('75', 'blue', 38)}</div>
                <div class="dmix-leader-name" data-role="leader-name">Harbor</div>
                <div class="dmix-leader-delta" data-role="leader-delta">BASELINE</div>
              </div>
              <div class="dmix-rank-list" data-role="rank-list" role="group" aria-label="Ranked options"></div>
            </div>
          </div>
        </div>

        <div class="sub dmix-bank" data-role="fader-bank">
          ${domain.criteria.map((c) => {
            const w = state.weights[c.id] ?? 1;
            const norm = w / 5;
            const cName = c.color.replace('--', '');
            return `
              <div class="plate dmix-ch" data-crit="${esc(c.id)}">
                <div class="dmix-led-col" data-led="${esc(c.id)}" aria-hidden="true">
                  ${[1, 2, 3, 4, 5].map(() => `<i class="c-${esc(cName)}"></i>`).join('')}
                </div>
                <div class="dmix-vf-wrap">
                  <div class="dmix-scale" aria-hidden="true">
                    <span>5</span><span>3</span><span>1</span><span>0</span>
                  </div>
                  <div class="vf" data-vf="${esc(c.id)}" style="--v:${norm};--c:var(${esc(c.color)})" aria-label="${esc(c.fullLabel)} weight">
                    <span class="groove"></span>
                    <span class="fcap"></span>
                  </div>
                </div>
                <div class="dmix-ch-foot">
                  <span class="dmix-ch-val" data-val="${esc(c.id)}">×${w}</span>
                  <span class="dmix-ch-lab">${esc(c.label)}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="sub dmix-foot">
          <div class="plate dmix-meta-plate">
            <span class="legend" data-role="focus-tag">Focus · Lumen</span>
            <div class="dmix-meta-line" data-role="commit-note">Adjust faders to weigh criteria, then commit a revision.</div>
          </div>
          <div class="plate dmix-commit-plate">
            <button type="button" class="key" data-act="commit" aria-label="Commit current decision snapshot">
              <span class="well"><span class="cap orange">COMMIT</span></span>
            </button>
          </div>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <div class="bezel" style="padding:3px"><div class="glass" style="padding:4px 7px" data-role="compact-seg">${seg7('75', 'blue', 22)}</div></div>
            <div style="display:grid;gap:2px;min-width:0">
              <span class="legend">Leader</span>
              <span class="inst-compact-title" data-role="compact-leader">Harbor</span>
            </div>
          </div>
          <div class="dmix-compact-weights" data-role="compact-weights"></div>
          <div class="inst-compact-actions">
            <button type="button" class="inst-rcap orange" data-act="commit" title="Commit decision snapshot" aria-label="Commit decision snapshot"><span>OK</span></button>
          </div>
        </div>
      </div>
    `;

    // Wire 4 vertical calibrated faders
    domain.criteria.forEach((c) => {
      const vfEl = root.querySelector(`[data-vf="${c.id}"]`);
      if (!vfEl) return;
      const handle = wireVF(vfEl, {
        steps: 5,
        min: 0,
        max: 5,
        fmt: (norm) => `×${Math.round(norm * 5)}`,
        onInput: (norm, fromUser) => {
          if (!fromUser) return;
          const nextW = Math.round(norm * 5);
          store.setWeight(c.id, nextW);
        },
      });
      faderHandles.push({ id: c.id, ...handle });
    });

    scheduleNest(root);
  };

  const renderState = () => {
    const domain = store.getDomain();
    if (domain.id !== renderedDomainId) {
      buildShell();
    }
    const state = store.getState();
    const rankings = store.getRankings();
    const leader = rankings[0];
    const selectedOpt = domain.options.find((o) => o.id === state.selectedOptionId) || domain.options[0];

    syncPinBtn(root, store, 'matrix');

    // Leader seg7
    const segHost = root.querySelector('[data-role="leader-seg"] .seg7');
    if (segHost) {
      segHost.classList.toggle('glow', leader.delta !== 0);
      segHost.classList.toggle('blue', leader.delta === 0);
      setSeg(segHost, String(leader.score));
    }
    const nameEl = root.querySelector('[data-role="leader-name"]');
    if (nameEl) nameEl.textContent = leader.name;
    const deltaEl = root.querySelector('[data-role="leader-delta"]');
    if (deltaEl) {
      deltaEl.textContent =
        leader.delta === 0
          ? `BASE ${leader.baselineScore}`
          : `${leader.delta > 0 ? '+' : ''}${leader.delta} VS BASE`;
    }

    // Ranked options list
    const rankList = root.querySelector('[data-role="rank-list"]');
    if (rankList) {
      rankList.innerHTML = rankings
        .map((r) => {
          const dClass = r.delta > 0 ? 'pos' : r.delta < 0 ? 'neg' : '';
          const dText = r.delta === 0 ? '±0' : `${r.delta > 0 ? '+' : ''}${r.delta}`;
          const hit = state.hoveredEntity === r.id ? ' data-entity-hit="true"' : '';
          return `
            <button type="button" class="dmix-rank-row" data-opt="${esc(r.id)}" aria-pressed="${r.isSelected}"${hit}>
              <span class="dmix-rank-pos">#${r.rank}</span>
              <span class="dmix-rank-name">${esc(r.name)}</span>
              <span class="dmix-rank-score">${r.score}</span>
              <span class="dmix-rank-delta ${dClass}">${dText}</span>
            </button>
          `;
        })
        .join('');
    }

    // Fader positions + LED bars
    faderHandles.forEach((fh) => {
      const w = state.weights[fh.id] ?? 1;
      fh.set(w / 5, true);
      const valEl = root.querySelector(`[data-val="${fh.id}"]`);
      if (valEl) valEl.textContent = `×${w}`;
      const ledRow = root.querySelector(`[data-led="${fh.id}"]`);
      if (ledRow) {
        const raw = selectedOpt.scores[fh.id] ?? 0;
        const litCount = w === 0 ? 0 : Math.min(5, Math.max(1, Math.round((raw * w) / 5)));
        [...ledRow.children].forEach((cell, idx) => {
          cell.classList.toggle('on', idx < litCount);
        });
      }
    });

    const focusTag = root.querySelector('[data-role="focus-tag"]');
    if (focusTag) focusTag.textContent = `Focus · ${selectedOpt.name} (${selectedOpt.migWeeks}w mig)`;

    const noteEl = root.querySelector('[data-role="commit-note"]');
    if (noteEl) {
      noteEl.textContent =
        commitFlashText ||
        `${leader.name} leads at ${leader.score}/100 · rev ${pad2(state.revision)}`;
    }

    // Compact deck
    const cSeg = root.querySelector('[data-role="compact-seg"] .seg7');
    if (cSeg) setSeg(cSeg, String(leader.score));
    const cLead = root.querySelector('[data-role="compact-leader"]');
    if (cLead) cLead.textContent = `${leader.name} (#1)`;
    const cWeights = root.querySelector('[data-role="compact-weights"]');
    if (cWeights) {
      cWeights.innerHTML = domain.criteria
        .map((c) => {
          const w = state.weights[c.id] ?? 1;
          return `<button type="button" class="dmix-w-pill" data-bump-crit="${esc(c.id)}" title="Click to step ${esc(c.fullLabel)} weight (0–5)">${esc(c.label)} ×${w}</button>`;
        })
        .join('');
    }
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'matrix', opts)) return;

    const resetBtn = e.target.closest('[data-act="reset"]');
    if (resetBtn) {
      store.resetWeights();
      blip(440, 0.04, 'square', 0.03);
      return;
    }

    const commitBtn = e.target.closest('[data-act="commit"]');
    if (commitBtn) {
      const rankings = store.getRankings();
      const entry = store.commitSnapshot(
        `${rankings[0].name} #1 (${rankings[0].score})`,
        `Committed weights: ${store
          .getDomain()
          .criteria.map((c) => `${c.label} ×${store.getState().weights[c.id]}`)
          .join(', ')}.`
      );
      arp([523.3, 659.3, 784.0], 55);
      commitFlashText = `Saved REV ${pad2(entry.rev)} — ${entry.label}`;
      renderState();
      clearTimeout(commitTimer);
      commitTimer = setTimeout(() => {
        commitFlashText = '';
        renderState();
      }, 2400);
      return;
    }

    const optBtn = e.target.closest('[data-opt]');
    if (optBtn) {
      store.selectOption(optBtn.dataset.opt);
      blip(660, 0.025, 'square', 0.03);
      if (typeof opts.onFocus === 'function') opts.onFocus('matrix', optBtn.dataset.opt);
      return;
    }

    const bumpBtn = e.target.closest('[data-bump-crit]');
    if (bumpBtn) {
      const id = bumpBtn.dataset.bumpCrit;
      const cur = store.getState().weights[id] ?? 1;
      const next = cur >= 5 ? 0 : cur + 1;
      store.setWeight(id, next);
      blip(520 + next * 50, 0.02, 'square', 0.025);
    }
  };

  const onPointerOver = (e) => {
    const optBtn = e.target.closest('[data-opt]');
    if (optBtn) store.setHoveredEntity(optBtn.dataset.opt);
  };

  const onPointerLeave = () => {
    store.setHoveredEntity(null);
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerleave', onPointerLeave);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') {
        setCompact(nextOpts.compact);
      }
      renderState();
    },
    setCompact,
    destroy() {
      clearTimeout(commitTimer);
      unsub();
      cleanupFaders();
      root.removeEventListener('click', onClick);
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.remove();
    },
  };
}

/* ==========================================================================
   02 · EVIDENCE INSPECTOR (Landscape Graphite Signal Analyser)
   ========================================================================== */
export function mountEvidenceInspector(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let encHandle = null;
  let renderedDomainId = null;

  const root = document.createElement('section');
  root.className = `w graphite inst inst-evidence${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'evidence';
  root.setAttribute('aria-label', '02 Evidence Inspector');

  const cleanupEnc = () => {
    encHandle?.destroy?.();
    encHandle = null;
  };

  const buildShell = () => {
    cleanupEnc();
    const domain = store.getDomain();
    const state = store.getState();
    renderedDomainId = domain.id;
    const optIdx = Math.max(0, domain.options.findIndex((o) => o.id === state.selectedOptionId));
    const norm = domain.options.length > 1 ? optIdx / (domain.options.length - 1) : 0;

    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>02 · Evidence Inspector</strong>
          <span data-role="head-short">LMN</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'evidence')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="sub ev-body">
          <div class="plate ev-enc-bay">
            <div class="ev-enc-wrap">
              ${encHtml('Source option', '--navy', norm, { nolab: true, noval: true, sz: 96, dataEnc: 'ev-source' })}
              <div class="ev-enc-readout">
                <span class="legend">Source</span>
                <strong data-role="enc-opt-name">Lumen</strong>
              </div>
            </div>
            <div class="ev-source-dots" role="group" aria-label="Select evidence source" data-role="source-btns">
              ${domain.options.map((o) => `
                <button type="button" class="ev-src-btn" data-src="${esc(o.id)}" aria-pressed="${o.id === state.selectedOptionId}">
                  <i class="pip sm" aria-hidden="true"></i>
                  <span>${esc(o.short)}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="sub ev-right-col">
            <div class="plate ev-split-plate">
              <div class="bezel">
                <div class="glass ev-split-glass">
                  <div class="ev-half for">
                    <div class="ev-half-head"><i class="pip sm" style="background:var(--glass);box-shadow:none"></i>For</div>
                    <ul class="ev-list" data-role="pros-list"></ul>
                  </div>
                  <div class="ev-half against">
                    <div class="ev-half-head"><i class="pip sm" style="background:var(--ochre-s);box-shadow:none"></i>Against</div>
                    <ul class="ev-list" data-role="cons-list"></ul>
                  </div>
                </div>
              </div>
            </div>

            <div class="plate ev-conflict-plate">
              <div class="ev-conflict-bar" data-role="conflict-bar" data-status="unresolved">
                <div class="ev-conflict-topic">
                  <i class="pip sm hot" data-role="conflict-pip" aria-hidden="true"></i>
                  <span data-role="conflict-topic">Migration duration</span>
                </div>
                <span class="legend" data-role="conflict-badge">CONFLICT · UNRESOLVED</span>
              </div>

              <div class="ev-claims">
                <div class="ev-claim">
                  <span class="ev-claim-src" data-role="claim-a-src">Claim A</span>
                  <p class="inst-selectable" data-role="claim-a-text"></p>
                </div>
                <div class="ev-bridge-knot" aria-hidden="true">≠</div>
                <div class="ev-claim">
                  <span class="ev-claim-src" data-role="claim-b-src">Claim B</span>
                  <p class="inst-selectable" data-role="claim-b-text"></p>
                </div>
              </div>

              <div class="bezel">
                <div class="glass ev-omitted-glass">
                  <span class="legend" style="color:rgb(169 214 242 / .8)">Verbatim Scope Excerpt · Omitted</span>
                  <p class="inst-selectable" data-role="omitted-text"></p>
                </div>
              </div>

              <div class="ev-status-row">
                <span class="legend">Triage</span>
                <div class="ev-status-group" role="group" aria-label="Conflict resolution status">
                  <button type="button" class="ev-status-btn" data-st="unresolved" aria-pressed="true"><i class="pip sm hot" aria-hidden="true"></i>Unresolved</button>
                  <button type="button" class="ev-status-btn" data-st="verified" aria-pressed="false">Verified</button>
                  <button type="button" class="ev-status-btn" data-st="disputed" aria-pressed="false">Disputed</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <button type="button" class="inst-rcap navy" data-act="cycle-opt" title="Cycle inspected option" aria-label="Cycle inspected option"><span>SRC</span></button>
            <div style="display:grid;gap:2px;min-width:0">
              <span class="legend" data-role="compact-tally">2 FOR · 2 AGAINST</span>
              <span class="inst-compact-title" data-role="compact-title">Lumen · Migration duration</span>
            </div>
          </div>
          <span class="tag ev-compact-unresolved" data-role="compact-badge"><i class="pip sm hot" aria-hidden="true"></i>UNRESOLVED</span>
        </div>
      </div>
    `;

    const encEl = root.querySelector('[data-enc="ev-source"]');
    if (encEl) {
      encHandle = wireEnc(encEl, {
        steps: Math.max(1, domain.options.length - 1),
        n: 13,
        fmt: (v) => {
          const i = Math.round(v * (domain.options.length - 1));
          return domain.options[i]?.name || '';
        },
        onInput: (v, fromUser) => {
          if (!fromUser) return;
          const i = Math.round(v * (domain.options.length - 1));
          const target = domain.options[i];
          if (target) store.selectOption(target.id);
        },
      });
    }

    scheduleNest(root);
  };

  const renderState = () => {
    const domain = store.getDomain();
    if (domain.id !== renderedDomainId) buildShell();
    const state = store.getState();
    const idx = Math.max(0, domain.options.findIndex((o) => o.id === state.selectedOptionId));
    const opt = domain.options[idx] || domain.options[0];
    const cStatus = state.conflictStatuses[opt.id] || opt.conflict.status || 'unresolved';

    syncPinBtn(root, store, 'evidence');

    const headShort = root.querySelector('[data-role="head-short"]');
    if (headShort) headShort.textContent = `${opt.short} · ${opt.name}`;

    const encName = root.querySelector('[data-role="enc-opt-name"]');
    if (encName) encName.textContent = opt.name;

    if (encHandle && domain.options.length > 1) {
      encHandle.set(idx / (domain.options.length - 1), true);
    }

    root.querySelectorAll('[data-src]').forEach((btn) => {
      const match = btn.dataset.src === opt.id;
      btn.setAttribute('aria-pressed', String(match));
      btn.dataset.entityHit = String(state.hoveredEntity === btn.dataset.src);
    });

    const prosEl = root.querySelector('[data-role="pros-list"]');
    if (prosEl) prosEl.innerHTML = opt.pros.map((p) => `<li>${esc(p)}</li>`).join('');
    const consEl = root.querySelector('[data-role="cons-list"]');
    if (consEl) consEl.innerHTML = opt.cons.map((c) => `<li>${esc(c)}</li>`).join('');

    const bar = root.querySelector('[data-role="conflict-bar"]');
    if (bar) bar.dataset.status = cStatus;

    const pip = root.querySelector('[data-role="conflict-pip"]');
    if (pip) {
      pip.className = `pip sm ${cStatus === 'verified' ? 'navy' : cStatus === 'disputed' ? 'ochre' : 'hot'}`;
    }

    const topic = root.querySelector('[data-role="conflict-topic"]');
    if (topic) topic.textContent = opt.conflict.topic;

    const badge = root.querySelector('[data-role="conflict-badge"]');
    if (badge) badge.textContent = `CONFLICT · ${cStatus.toUpperCase()}`;

    const caSrc = root.querySelector('[data-role="claim-a-src"]');
    const caTxt = root.querySelector('[data-role="claim-a-text"]');
    const cbSrc = root.querySelector('[data-role="claim-b-src"]');
    const cbTxt = root.querySelector('[data-role="claim-b-text"]');
    const omTxt = root.querySelector('[data-role="omitted-text"]');
    if (caSrc) caSrc.textContent = opt.conflict.claimA.source;
    if (caTxt) caTxt.textContent = opt.conflict.claimA.text;
    if (cbSrc) cbSrc.textContent = opt.conflict.claimB.source;
    if (cbTxt) cbTxt.textContent = opt.conflict.claimB.text;
    if (omTxt) omTxt.textContent = opt.conflict.omitted;

    root.querySelectorAll('[data-st]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.st === cStatus));
    });

    // Compact
    const cTally = root.querySelector('[data-role="compact-tally"]');
    if (cTally) cTally.textContent = `${opt.pros.length} FOR · ${opt.cons.length} AGAINST`;
    const cTitle = root.querySelector('[data-role="compact-title"]');
    if (cTitle) cTitle.textContent = `${opt.name} · ${opt.conflict.topic}`;
    const cBadge = root.querySelector('[data-role="compact-badge"]');
    if (cBadge) {
      if (cStatus === 'unresolved') {
        cBadge.className = 'tag ev-compact-unresolved';
        cBadge.innerHTML = `<i class="pip sm hot" aria-hidden="true"></i>UNRESOLVED`;
      } else {
        cBadge.className = `tag ${cStatus === 'verified' ? 'navy' : 'ochre'}`;
        cBadge.textContent = cStatus.toUpperCase();
      }
    }
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'evidence', opts)) return;

    const srcBtn = e.target.closest('[data-src]');
    if (srcBtn) {
      store.selectOption(srcBtn.dataset.src);
      blip(640, 0.025, 'square', 0.03);
      return;
    }

    const cycleBtn = e.target.closest('[data-act="cycle-opt"]');
    if (cycleBtn) {
      const domain = store.getDomain();
      const idx = Math.max(0, domain.options.findIndex((o) => o.id === store.getState().selectedOptionId));
      const next = domain.options[(idx + 1) % domain.options.length];
      store.selectOption(next.id);
      blip(680, 0.025, 'square', 0.03);
      return;
    }

    const stBtn = e.target.closest('[data-st]');
    if (stBtn) {
      const optId = store.getState().selectedOptionId;
      store.setConflictStatus(optId, stBtn.dataset.st);
      blip(stBtn.dataset.st === 'verified' ? 860 : 500, 0.035, 'square', 0.03);
    }
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      cleanupEnc();
      root.removeEventListener('click', onClick);
      root.remove();
    },
  };
}

/* ==========================================================================
   03 · TIMELINE SEQUENCER (Wide Horizontal Graphite Sequencer)
   ========================================================================== */
export function mountTimelineSequencer(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let wheelHandle = null;
  let dragState = null;
  let zoomLevel = 1; // 1 = full horizon, 1.5 = focused window
  let playheadWeek = 12;

  const root = document.createElement('section');
  root.className = `w graphite inst inst-timeline${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'timeline';
  root.setAttribute('aria-label', '03 Timeline Sequencer');

  const shiftToNorm = (wk) => (Math.max(-2, Math.min(8, wk)) + 2) / 10;
  const normToShift = (norm) => Math.round(norm * 10) - 2;

  const buildShell = () => {
    wheelHandle?.destroy?.();
    wheelHandle = null;

    const state = store.getState();
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>03 · Timeline Sequencer</strong>
          <span data-role="head-opt">Lumen</span>
        </div>
        <div class="inst-head-right">
          <button type="button" class="inst-pin" data-act="toggle-zoom" aria-pressed="false" title="Toggle 1× full or 1.5× focused timeline zoom">1× ZOOM</button>
          ${renderPinBtn(store, 'timeline')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="sub tl-top">
          <div class="plate tl-readout-plate">
            <div class="bezel" style="display:grid">
              <div class="glass tl-readout-glass">
                <div class="tl-golive-block">
                  <span class="legend" style="color:rgb(255 255 255 / .62)">Scenario Go-Live</span>
                  <div class="tl-golive-date" data-role="golive-date">30 AUG</div>
                  <div class="tl-margin-line" data-role="margin-line">15d early vs 14 Sep</div>
                </div>
                <div class="tl-base-col">
                  <div class="tl-base-kv">
                    <span class="legend" style="color:rgb(255 255 255 / .55)">Baseline (Locked)</span>
                    <strong data-role="base-date">30 AUG · 15d early</strong>
                  </div>
                  <div class="tl-base-kv">
                    <span class="legend" style="color:var(--orange-s)">Deadline (DL)</span>
                    <strong data-role="dl-date">14 SEP 2027</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="plate tl-wheel-plate">
            ${encHtml('Time wheel pilot shift', '--ochre', shiftToNorm(state.pilotShiftWeeks), { nolab: true, noval: true, sz: 86, dataEnc: 'tl-wheel' })}
            <div class="tl-wheel-foot">
              <span class="legend">Time Wheel</span>
              <strong class="tl-wheel-val" data-role="shift-val">0 WK</strong>
              <button type="button" class="inst-rcap hollow" style="--sz:22px" data-act="zero-shift" title="Reset pilot shift to 0 weeks" aria-label="Reset pilot shift to zero"><span>0</span></button>
            </div>
          </div>
        </div>

        <div class="plate tl-rail-plate">
          <div class="tl-scale" data-role="week-scale" role="slider" tabindex="0" aria-label="Inspection playhead week cursor" aria-valuemin="0" aria-valuemax="32" aria-valuenow="12"></div>
          <div class="tl-tracks-wrap" data-role="tracks-wrap">
            <div class="tl-dl-rule" data-role="dl-rule"><span class="tl-dl-flag" data-role="dl-flag">DL</span></div>
            <div class="tl-playhead" data-role="playhead" aria-hidden="true"></div>

            <div class="tl-track-row">
              <div class="tl-track-meta">
                <span>Untouched Baseline (Ghost)</span>
                <span data-role="base-track-end">W26</span>
              </div>
              <div class="tl-lane baseline" data-role="lane-base"></div>
            </div>

            <div class="tl-track-row">
              <div class="tl-track-meta">
                <span>Live Scenario · Drag Orange Pilot Bar or Use ← / →</span>
                <span data-role="scen-track-end">W26</span>
              </div>
              <div class="tl-lane" data-role="lane-scen"></div>
            </div>
          </div>
          <div class="tl-cursor-bar">
            <span class="tl-cursor-readout" data-role="playhead-readout">CURSOR W12 · INSPECTING PHASE</span>
            <div class="tl-cursor-ctls">
              <button type="button" class="inst-rcap hollow" style="--sz:20px" data-step-ph="-2" aria-label="Move inspection cursor earlier"><span>◀</span></button>
              <button type="button" class="inst-rcap hollow" style="--sz:20px" data-step-ph="2" aria-label="Move inspection cursor later"><span>▶</span></button>
            </div>
          </div>
        </div>

        <div class="sub tl-overlaps">
          <div class="plate tl-ov-plate">
            <div class="tl-ov-copy">
              <strong data-role="ov-a-label">Parallel training</strong>
              <span data-role="ov-a-meta">Save -3w · Accept / Undo</span>
            </div>
            <button type="button" class="sw sm" data-ov="parallelTraining" role="switch" aria-checked="false" aria-label="Toggle parallel training overlap">
              <span class="track"><span class="knob"></span></span>
            </button>
          </div>
          <div class="plate tl-ov-plate">
            <div class="tl-ov-copy">
              <strong data-role="ov-b-label">Early migration</strong>
              <span data-role="ov-b-meta">Save -2w · Accept / Undo</span>
            </div>
            <button type="button" class="sw sm" data-ov="earlyMigration" role="switch" aria-checked="false" aria-label="Toggle early migration overlap">
              <span class="track"><span class="knob"></span></span>
            </button>
          </div>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <div style="display:grid;gap:2px">
              <span class="legend" data-role="compact-opt">Lumen</span>
              <span class="inst-compact-title" data-role="compact-date">30 Aug · 15d early</span>
            </div>
            <div class="tl-mini-bar" data-role="compact-bar" aria-hidden="true"></div>
          </div>
          <div class="inst-compact-actions">
            <button type="button" class="inst-rcap" data-step-shift="-1" aria-label="Shift pilot 1 week earlier"><span>−</span></button>
            <span class="legend num" data-role="compact-shift" style="min-width:34px;text-align:center">0W</span>
            <button type="button" class="inst-rcap" data-step-shift="1" aria-label="Shift pilot 1 week later"><span>+</span></button>
            <button type="button" class="m6-pill-btn" data-ov="parallelTraining" aria-pressed="false">-3W</button>
            <button type="button" class="m6-pill-btn" data-ov="earlyMigration" aria-pressed="false">-2W</button>
          </div>
        </div>
      </div>
    `;

    const wheelEl = root.querySelector('[data-enc="tl-wheel"]');
    if (wheelEl) {
      wheelHandle = wireEnc(wheelEl, {
        steps: 10,
        n: 21,
        fmt: (norm) => {
          const wk = normToShift(norm);
          return `${wk > 0 ? '+' : ''}${wk} wk`;
        },
        onInput: (norm, fromUser) => {
          if (!fromUser) return;
          store.setPilotShift(normToShift(norm));
        },
      });
    }

    scheduleNest(root);
  };

  const renderState = () => {
    const domain = store.getDomain();
    const state = store.getState();
    const sched = store.getSchedule();
    const totalW = zoomLevel > 1 ? Math.max(20, Math.round(sched.totalWeeks * 0.72)) : sched.totalWeeks;
    const minW = zoomLevel > 1 ? 4 : 0;
    const spanW = Math.max(12, totalW - minW);
    const pct = (w) => `${Math.max(0, Math.min(100, ((w - minW) / spanW) * 100))}%`;
    const pctW = (dur) => `${Math.max(2, (dur / spanW) * 100)}%`;

    syncPinBtn(root, store, 'timeline');
    const zoomBtn = root.querySelector('[data-act="toggle-zoom"]');
    if (zoomBtn) {
      zoomBtn.setAttribute('aria-pressed', String(zoomLevel > 1));
      zoomBtn.textContent = zoomLevel > 1 ? '1.5× ZOOM' : '1× ZOOM';
    }

    const headOpt = root.querySelector('[data-role="head-opt"]');
    if (headOpt) headOpt.textContent = `${sched.optionName} · ${sched.migWeeks}w mig`;

    const glDate = root.querySelector('[data-role="golive-date"]');
    if (glDate) {
      glDate.textContent = sched.scenario.goLiveLabel.toUpperCase();
      glDate.classList.toggle('late', !sched.scenario.onTime);
    }

    const mLine = root.querySelector('[data-role="margin-line"]');
    if (mLine) mLine.textContent = `${sched.scenario.marginText} vs ${sched.deadlineShort}`;

    const bDate = root.querySelector('[data-role="base-date"]');
    if (bDate) bDate.textContent = `${sched.baseline.goLiveLabel.toUpperCase()} · ${sched.baseline.marginText}`;

    const dlDate = root.querySelector('[data-role="dl-date"]');
    if (dlDate) dlDate.textContent = sched.deadlineShort.toUpperCase();

    const shiftTxt = `${state.pilotShiftWeeks > 0 ? '+' : ''}${state.pilotShiftWeeks} WK`;
    const sVal = root.querySelector('[data-role="shift-val"]');
    if (sVal) sVal.textContent = shiftTxt;
    if (wheelHandle) wheelHandle.set(shiftToNorm(state.pilotShiftWeeks), true);

    // Calibrated week scale + inspection playhead
    const scaleEl = root.querySelector('[data-role="week-scale"]');
    if (scaleEl) {
      const step = zoomLevel > 1 ? 2 : 4;
      const ticksHtml = [];
      for (let w = minW; w <= totalW; w += step) {
        ticksHtml.push(`<span class="tl-tick" style="left:${pct(w)}">W${w}</span>`);
      }
      scaleEl.innerHTML = ticksHtml.join('');
      scaleEl.setAttribute('aria-valuemin', String(minW));
      scaleEl.setAttribute('aria-valuemax', String(totalW));
      scaleEl.setAttribute('aria-valuenow', String(playheadWeek));
    }

    playheadWeek = Math.max(minW, Math.min(totalW, playheadWeek));
    const phEl = root.querySelector('[data-role="playhead"]');
    if (phEl) phEl.style.left = pct(playheadWeek);
    const phRead = root.querySelector('[data-role="playhead-readout"]');
    if (phRead) {
      const curIso = addDaysIso(sched.startDate, playheadWeek * 7);
      const activePhase = sched.scenario.phases.find(
        (p) => playheadWeek >= p.startWeek && playheadWeek <= p.startWeek + p.durationWeeks
      );
      const phaseTxt = activePhase ? activePhase.label.toUpperCase() : playheadWeek >= sched.scenario.goLiveWeek ? 'POST GO-LIVE' : 'IDLE';
      phRead.textContent = `PLAYHEAD W${playheadWeek} (${formatShortDate(curIso).toUpperCase()}) · ${phaseTxt}`;
    }

    // DL vertical orange rule
    const dlRule = root.querySelector('[data-role="dl-rule"]');
    if (dlRule) dlRule.style.left = pct(sched.deadlineWeek);
    const dlFlag = root.querySelector('[data-role="dl-flag"]');
    if (dlFlag) dlFlag.textContent = `DL ${sched.deadlineShort.toUpperCase()}`;

    const baseEnd = root.querySelector('[data-role="base-track-end"]');
    if (baseEnd) baseEnd.textContent = `W${sched.baseline.goLiveWeek} · ${sched.baseline.goLiveLabel}`;
    const scenEnd = root.querySelector('[data-role="scen-track-end"]');
    if (scenEnd) scenEnd.textContent = `W${sched.scenario.goLiveWeek} · ${sched.scenario.goLiveLabel}`;

    // Baseline ghost bars (clipped cleanly to visible zoom window [minW, totalW])
    const laneBase = root.querySelector('[data-role="lane-base"]');
    if (laneBase) {
      laneBase.innerHTML = sched.baseline.phases
        .map((p) => {
          const vs = Math.max(minW, p.startWeek);
          const ve = Math.min(totalW, p.startWeek + p.durationWeeks);
          if (ve <= vs) return '';
          return `<div class="tl-bar ghost" style="left:${pct(vs)};width:${pctW(ve - vs)}" title="Baseline ${esc(p.label)}: W${p.startWeek}–W${p.startWeek + p.durationWeeks}">${esc(p.id.slice(0, 4))}</div>`;
        })
        .join('');
    }

    // Live scenario bars (update in place so pilot drag capture & keyboard focus never drop!)
    const laneScen = root.querySelector('[data-role="lane-scen"]');
    if (laneScen) {
      const clsMap = { procurement: 'proc', pilot: 'pilot', migration: 'mig', training: 'train' };
      const shortMap = {
        procurement: 'PROC',
        pilot: `PILOT ${state.pilotShiftWeeks >= 0 ? '+' : ''}${state.pilotShiftWeeks}W`,
        migration: 'MIG',
        training: 'TRN',
      };
      sched.scenario.phases.forEach((p) => {
        const isPilot = p.id === 'pilot';
        let bar = laneScen.querySelector(`[data-phase="${p.id}"]`);
        if (!bar) {
          bar = document.createElement('div');
          bar.className = `tl-bar ${clsMap[p.id] || 'proc'}`;
          bar.dataset.phase = p.id;
          if (isPilot) {
            bar.dataset.dragPilot = 'true';
            bar.setAttribute('tabindex', '0');
            bar.setAttribute('role', 'slider');
            bar.setAttribute('aria-label', 'Drag pilot phase horizontally or use Left and Right Arrow keys');
            bar.setAttribute('aria-valuemin', '-2');
            bar.setAttribute('aria-valuemax', '8');
          }
          laneScen.appendChild(bar);
        }
        const vs = Math.max(minW, p.startWeek);
        const ve = Math.min(totalW, p.startWeek + p.durationWeeks);
        if (ve <= vs) {
          bar.style.display = 'none';
        } else {
          bar.style.display = '';
          bar.style.left = pct(vs);
          bar.style.width = pctW(ve - vs);
        }
        bar.title = `${p.label}: W${p.startWeek}–W${p.startWeek + p.durationWeeks}`;
        bar.textContent = shortMap[p.id] || p.label;
        if (isPilot) {
          bar.setAttribute('aria-valuenow', String(state.pilotShiftWeeks));
          bar.setAttribute('aria-valuetext', shiftTxt);
        }
      });
    }

    // Overlap switches
    const ovA = domain.schedule.overlaps.parallelTraining;
    const ovB = domain.schedule.overlaps.earlyMigration;
    const ovALab = root.querySelector('[data-role="ov-a-label"]');
    const ovAMeta = root.querySelector('[data-role="ov-a-meta"]');
    const ovBLab = root.querySelector('[data-role="ov-b-label"]');
    const ovBMeta = root.querySelector('[data-role="ov-b-meta"]');
    if (ovALab) ovALab.textContent = ovA.label;
    if (ovAMeta) ovAMeta.textContent = `-${ovA.saveWeeks}w · ${state.overlaps.parallelTraining ? 'Accepted (Undo)' : 'Off (Accept)'}`;
    if (ovBLab) ovBLab.textContent = ovB.label;
    if (ovBMeta) ovBMeta.textContent = `-${ovB.saveWeeks}w · ${state.overlaps.earlyMigration ? 'Accepted (Undo)' : 'Off (Accept)'}`;

    root.querySelectorAll('[data-ov]').forEach((btn) => {
      const active = Boolean(state.overlaps[btn.dataset.ov]);
      if (btn.getAttribute('role') === 'switch') btn.setAttribute('aria-checked', String(active));
      else btn.setAttribute('aria-pressed', String(active));
    });

    // Compact
    const cOpt = root.querySelector('[data-role="compact-opt"]');
    if (cOpt) cOpt.textContent = `${sched.optionName} · DL ${sched.deadlineShort}`;
    const cDate = root.querySelector('[data-role="compact-date"]');
    if (cDate) cDate.textContent = `${sched.scenario.goLiveLabel} (${sched.scenario.marginText})`;
    const cShift = root.querySelector('[data-role="compact-shift"]');
    if (cShift) cShift.textContent = `${state.pilotShiftWeeks > 0 ? '+' : ''}${state.pilotShiftWeeks}W`;
    const cBar = root.querySelector('[data-role="compact-bar"]');
    if (cBar) {
      const colMap = { procurement: 'var(--gray)', pilot: 'var(--orange)', migration: 'var(--navy)', training: 'var(--ochre)' };
      cBar.innerHTML =
        sched.scenario.phases
          .map(
            (p) =>
              `<i style="left:${pct(p.startWeek)};width:${pct(p.durationWeeks)};background:${colMap[p.id] || 'var(--ink)'}"></i>`
          )
          .join('') +
        `<i style="left:${pct(sched.deadlineWeek)};width:2px;top:0;bottom:0;background:var(--orange)"></i>`;
    }
  };

  const onPointerDown = (e) => {
    const pilotEl = e.target.closest('[data-drag-pilot]');
    if (!pilotEl) return;
    if (e.button !== undefined && e.button !== 0) return;
    const lane = root.querySelector('[data-role="lane-scen"]');
    if (!lane) return;
    const rect = lane.getBoundingClientRect();
    const totalW = store.getSchedule().totalWeeks;
    dragState = {
      startX: e.clientX,
      startShift: store.getState().pilotShiftWeeks,
      pxPerWeek: Math.max(4, rect.width / totalW),
    };
    pilotEl.focus({ preventScroll: true });
    if (pilotEl.setPointerCapture) {
      try { pilotEl.setPointerCapture(e.pointerId); } catch {}
    }
  };

  const onPointerMove = (e) => {
    if (!dragState) return;
    const deltaWeeks = Math.round((e.clientX - dragState.startX) / dragState.pxPerWeek);
    const next = Math.max(-2, Math.min(8, dragState.startShift + deltaWeeks));
    if (next !== store.getState().pilotShiftWeeks) {
      store.setPilotShift(next);
      blip(540 + (next + 2) * 32, 0.018, 'square', 0.025);
    }
  };

  const finishDrag = () => {
    dragState = null;
  };

  const onKeyDown = (e) => {
    const scaleEl = e.target.closest('[data-role="week-scale"]');
    if (scaleEl) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') playheadWeek += 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') playheadWeek -= 1;
      else if (e.key === 'Home') playheadWeek = 0;
      else if (e.key === 'End') playheadWeek = store.getSchedule().totalWeeks;
      else return;
      e.preventDefault();
      blip(640, 0.018, 'square', 0.025);
      renderState();
      return;
    }

    const pilotEl = e.target.closest('[data-drag-pilot]');
    if (!pilotEl) return;
    const cur = store.getState().pilotShiftWeeks;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = cur + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = cur - 1;
    else if (e.key === 'Home') next = -2;
    else if (e.key === 'End') next = 8;
    else if (e.key === '0') next = 0;
    if (next === null) return;
    e.preventDefault();
    store.setPilotShift(next);
    blip(600, 0.02, 'square', 0.025);
    // Keep keyboard focus on pilot bar after re-render
    requestAnimationFrame(() => root.querySelector('[data-drag-pilot]')?.focus({ preventScroll: true }));
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'timeline', opts)) return;

    const zoomBtn = e.target.closest('[data-act="toggle-zoom"]');
    if (zoomBtn) {
      zoomLevel = zoomLevel > 1 ? 1 : 1.5;
      blip(zoomLevel > 1 ? 760 : 520, 0.025, 'square', 0.03);
      renderState();
      return;
    }

    const phStep = e.target.closest('[data-step-ph]');
    if (phStep) {
      playheadWeek += Number(phStep.dataset.stepPh) || 0;
      blip(620, 0.018, 'square', 0.025);
      renderState();
      return;
    }

    const scaleClick = e.target.closest('[data-role="week-scale"]');
    if (scaleClick) {
      const rect = scaleClick.getBoundingClientRect();
      const sched = store.getSchedule();
      const totalW = zoomLevel > 1 ? Math.max(20, Math.round(sched.totalWeeks * 0.72)) : sched.totalWeeks;
      const minW = zoomLevel > 1 ? 4 : 0;
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      playheadWeek = Math.round(minW + frac * (totalW - minW));
      blip(660, 0.018, 'square', 0.025);
      renderState();
      return;
    }

    const zeroBtn = e.target.closest('[data-act="zero-shift"]');
    if (zeroBtn) {
      store.setPilotShift(0);
      blip(480, 0.03, 'square', 0.03);
      return;
    }

    const stepBtn = e.target.closest('[data-step-shift]');
    if (stepBtn) {
      const delta = Number(stepBtn.dataset.stepShift) || 0;
      store.setPilotShift(store.getState().pilotShiftWeeks + delta);
      blip(580, 0.02, 'square', 0.025);
      return;
    }

    const ovBtn = e.target.closest('[data-ov]');
    if (ovBtn) {
      store.toggleOverlap(ovBtn.dataset.ov);
      const isOn = store.getState().overlaps[ovBtn.dataset.ov];
      blip(isOn ? 780 : 460, 0.035, 'square', 0.03);
    }
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('click', onClick);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      wheelHandle?.destroy?.();
      root.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('click', onClick);
      root.remove();
    },
  };
}

/* ==========================================================================
   04 · TASK REGISTER (Compact Vertical Ochre Mechanical Tally)
   ========================================================================== */
export function mountTaskRegister(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let filter = 'all'; // 'all' | 'open' | 'done'
  let taskSeq = 100;

  const root = document.createElement('section');
  root.className = `w ochre inst inst-tasks${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'tasks';
  root.setAttribute('aria-label', '04 Task Register');

  const getPrio = (t) => {
    if (t.priority) return t.priority;
    if (t.col === 'doing') return 'high';
    if (t.turn <= 2) return 'med';
    return 'low';
  };

  const prioPipClass = (p) => (p === 'high' ? 'hot' : p === 'med' ? 'ochre' : 'gray');

  const buildShell = () => {
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>04 · Task Register</strong>
          <span>Tally</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'tasks')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate tr-lcd-plate">
          <div class="lcd">
            <div class="tr-lcd-inner">
              <div data-role="lcd-seg">${seg7('01-06', '', 32)}</div>
              <div class="tr-lcd-sub">
                <span>Done / Total</span>
                <span data-role="lcd-active">1 Active · 4 Open</span>
              </div>
            </div>
          </div>
        </div>

        <div class="plate tr-filter-plate">
          <span class="legend">Filter</span>
          <div class="tr-filter-group" role="group" aria-label="Task register filter">
            <button type="button" class="tr-filter-btn" data-filter="all" aria-pressed="true"><i class="pip sm" aria-hidden="true"></i>All</button>
            <button type="button" class="tr-filter-btn" data-filter="open" aria-pressed="false"><i class="pip sm ochre" aria-hidden="true"></i>Open</button>
            <button type="button" class="tr-filter-btn" data-filter="done" aria-pressed="false"><i class="pip sm navy" aria-hidden="true"></i>Done</button>
          </div>
        </div>

        <div class="plate tr-list-plate">
          <ul class="tr-list" data-role="task-list"></ul>
        </div>

        <form class="plate tr-add-plate" data-role="add-form">
          <label class="chan">
            <span class="vh">Add new task</span>
            <input type="text" data-role="add-input" placeholder="Add task to register…" maxlength="84" autocomplete="off">
          </label>
          <button type="submit" class="inst-rcap navy" style="--sz:32px" aria-label="Add task"><span>+</span></button>
        </form>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <div class="lcd" style="padding:4px 8px" data-role="compact-seg">${seg7('01-06', '', 20)}</div>
            <div style="display:grid;gap:2px;min-width:0">
              <span class="legend">Next Open</span>
              <span class="inst-compact-title" data-role="compact-next">Request Lumen sandbox</span>
            </div>
          </div>
          <div class="inst-compact-actions" data-role="compact-toggle-host"></div>
        </div>
      </div>
    `;
    scheduleNest(root);
  };

  const renderState = () => {
    const state = store.getState();
    const domain = store.getDomain();
    const tasks = state.tasks;
    const doneCount = tasks.filter((t) => t.col === 'done').length;
    const doingCount = tasks.filter((t) => t.col === 'doing').length;
    const openCount = tasks.length - doneCount;
    const optMap = Object.fromEntries(domain.options.map((o) => [o.id, o.short]));

    syncPinBtn(root, store, 'tasks');

    const tallyStr = `${pad2(doneCount)}-${pad2(tasks.length)}`;
    const segEl = root.querySelector('[data-role="lcd-seg"] .seg7');
    if (segEl) {
      const next = setSeg(segEl, tallyStr);
      if (next) next.setAttribute('aria-label', `${doneCount} of ${tasks.length} tasks done`);
    }
    const subEl = root.querySelector('[data-role="lcd-active"]');
    if (subEl) subEl.textContent = `${doingCount} Active · ${openCount} Open`;

    root.querySelectorAll('[data-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
    });

    const filtered = tasks.filter((t) => {
      if (filter === 'open') return t.col !== 'done';
      if (filter === 'done') return t.col === 'done';
      return true;
    });

    const listEl = root.querySelector('[data-role="task-list"]');
    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `<li class="rb-empty">No tasks in ${esc(filter)} view</li>`;
      } else {
        listEl.innerHTML = filtered
          .map((t) => {
            const isDone = t.col === 'done';
            const prio = getPrio(t);
            const optShort = optMap[t.optionId] || 'GEN';
            return `
              <li class="tr-item${isDone ? ' done' : ''}" data-task-id="${esc(t.id)}">
                <button type="button" class="chk" role="checkbox" aria-checked="${isDone}" data-toggle-task="${esc(t.id)}" aria-label="Mark ${esc(t.title)} as ${isDone ? 'open' : 'done'}">
                  <span class="box"><i></i></span>
                </button>
                <div class="tr-item-copy">
                  <span class="tr-item-title">${esc(t.title)}</span>
                  <span class="tr-item-meta">${esc(optShort)} · ${esc(t.col.toUpperCase())} · T${t.turn || 1}</span>
                </div>
                <button type="button" class="tr-prio" data-cycle-prio="${esc(t.id)}" title="Priority: ${esc(prio)} (click to cycle)" aria-label="Priority ${esc(prio)} for ${esc(t.title)}">
                  <i class="pip ${prioPipClass(prio)}" aria-hidden="true"></i>
                </button>
              </li>
            `;
          })
          .join('');
      }
    }

    // Compact
    const cSeg = root.querySelector('[data-role="compact-seg"] .seg7');
    if (cSeg) {
      const next = setSeg(cSeg, tallyStr);
      if (next) next.setAttribute('aria-label', `${doneCount} of ${tasks.length} tasks done`);
    }
    const nextOpen = tasks.find((t) => t.col !== 'done');
    const cNext = root.querySelector('[data-role="compact-next"]');
    if (cNext) cNext.textContent = nextOpen ? nextOpen.title : 'All tasks completed';
    const cHost = root.querySelector('[data-role="compact-toggle-host"]');
    if (cHost) {
      cHost.innerHTML = nextOpen
        ? `<button type="button" class="chk" role="checkbox" aria-checked="false" data-toggle-task="${esc(nextOpen.id)}" aria-label="Complete ${esc(nextOpen.title)}"><span class="box"><i></i></span></button>`
        : `<span class="tag navy">CLEAR</span>`;
    }
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'tasks', opts)) return;

    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) {
      filter = filterBtn.dataset.filter;
      blip(620, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const chk = e.target.closest('[data-toggle-task]');
    if (chk) {
      const id = chk.dataset.toggleTask;
      store.toggleTaskDone(id);
      const t = store.getState().tasks.find((x) => x.id === id);
      blip(t?.col === 'done' ? 840 : 480, 0.03, 'square', 0.03);
      return;
    }

    const prioBtn = e.target.closest('[data-cycle-prio]');
    if (prioBtn) {
      const t = store.getState().tasks.find((x) => x.id === prioBtn.dataset.cyclePrio);
      if (!t) return;
      const order = ['low', 'med', 'high'];
      const cur = getPrio(t);
      t.priority = order[(order.indexOf(cur) + 1) % order.length];
      blip(520 + order.indexOf(t.priority) * 110, 0.025, 'square', 0.025);
      // Broadcast cleanly to all subscribers
      store.assignTaskOwner(t.id, t.owner || '');
    }
  };

  const onSubmit = (e) => {
    const form = e.target.closest('[data-role="add-form"]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('[data-role="add-input"]');
    const title = String(input?.value || '').trim();
    if (!title) return;
    const state = store.getState();
    const latestTurn = state.transcript.reduce((m, t) => Math.max(m, t.turn || 1), 1);
    const id = `t-add-${++taskSeq}`;
    if (typeof store.addTask === 'function') {
      store.addTask({ id, title, col: 'todo', turn: latestTurn, optionId: state.selectedOptionId, owner: '', priority: 'med' });
    } else {
      state.tasks.push({
        id,
        title,
        col: 'todo',
        turn: latestTurn,
        optionId: state.selectedOptionId,
        owner: '',
        priority: 'med',
      });
      store.assignTaskOwner(id, '');
    }
    input.value = '';
    blip(740, 0.035, 'square', 0.03);
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      root.removeEventListener('click', onClick);
      root.removeEventListener('submit', onSubmit);
      root.remove();
    },
  };
}

/* ==========================================================================
   05 · ROUTING BOARD (Wide Navy 3-Track Slotted Routing Instrument)
   ========================================================================== */
export function mountRoutingBoard(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let draggedTaskId = null;

  const COLS = [
    { id: 'todo', label: 'To Do', segCls: 'blue' },
    { id: 'doing', label: 'Doing', segCls: 'ochre' },
    { id: 'done', label: 'Done', segCls: 'blue' },
  ];

  const root = document.createElement('section');
  root.className = `w navy inst inst-routing${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'routing';
  root.setAttribute('aria-label', '05 Routing Board');

  const buildShell = () => {
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>05 · Routing Board</strong>
          <span>Alt+←/→ Route</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'routing')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="sub rb-counters">
          ${COLS.map(
            (c) => `
              <div class="plate rb-counter-plate">
                <span class="legend">${esc(c.label)}</span>
                <div class="bezel" style="padding:3px">
                  <div class="glass rb-counter-glass" data-count-col="${c.id}">
                    ${seg7('00', c.segCls, 22)}
                  </div>
                </div>
              </div>
            `
          ).join('')}
        </div>

        <div class="sub rb-tracks">
          ${COLS.map(
            (c) => `
              <div class="plate rb-lane" data-col="${c.id}" role="region" aria-label="${esc(c.label)} routing lane">
                <div class="rb-lane-rail" aria-hidden="true"></div>
                <div style="display:grid;gap:7px" data-lane-list="${c.id}"></div>
              </div>
            `
          ).join('')}
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat" style="gap:10px">
            <span class="tag" data-role="c-todo">TODO 0</span>
            <span class="tag ochre" data-role="c-doing">DOING 0</span>
            <span class="tag navy" data-role="c-done">DONE 0</span>
          </div>
          <div class="inst-compact-stat" style="flex:1;min-width:120px">
            <span class="inst-compact-title" data-role="c-active">Active cartridge</span>
          </div>
          <div class="inst-compact-actions" data-role="c-action"></div>
        </div>
      </div>
    `;
    scheduleNest(root);
  };

  const renderState = () => {
    const state = store.getState();
    const domain = store.getDomain();
    const optMap = Object.fromEntries(domain.options.map((o) => [o.id, o.short]));

    syncPinBtn(root, store, 'routing');

    COLS.forEach((c) => {
      const laneTasks = state.tasks.filter((t) => t.col === c.id);
      const segEl = root.querySelector(`[data-count-col="${c.id}"] .seg7`);
      if (segEl) {
        const next = setSeg(segEl, pad2(laneTasks.length));
        if (next) next.setAttribute('aria-label', `${c.label}: ${laneTasks.length}`);
      }

      const listEl = root.querySelector(`[data-lane-list="${c.id}"]`);
      if (!listEl) return;
      if (laneTasks.length === 0) {
        listEl.innerHTML = `<div class="rb-empty">Empty track</div>`;
      } else {
        listEl.innerHTML = laneTasks
          .map((t) => {
            const optShort = optMap[t.optionId] || 'GEN';
            return `
              <article class="rb-cart" draggable="true" tabindex="0" data-cart="${esc(t.id)}" data-cur-col="${c.id}" aria-label="${esc(t.title)}, in ${esc(c.label)}. Press Alt plus Left or Right Arrow to route.">
                <div class="rb-cart-title">${esc(t.title)}</div>
                <div class="rb-cart-foot">
                  <span class="rb-cart-meta">${esc(optShort)} · T${t.turn || 1}</span>
                  <div class="rb-lever" role="group" aria-label="Route ${esc(t.title)}">
                    <button type="button" class="rb-dot" data-route-id="${esc(t.id)}" data-target="todo" aria-pressed="${t.col === 'todo'}" title="Route to To Do" aria-label="Route to To Do"></button>
                    <button type="button" class="rb-dot" data-route-id="${esc(t.id)}" data-target="doing" aria-pressed="${t.col === 'doing'}" title="Route to Doing" aria-label="Route to Doing"></button>
                    <button type="button" class="rb-dot" data-route-id="${esc(t.id)}" data-target="done" aria-pressed="${t.col === 'done'}" title="Route to Done" aria-label="Route to Done"></button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');
      }
    });

    // Compact
    const todoN = state.tasks.filter((t) => t.col === 'todo').length;
    const doingList = state.tasks.filter((t) => t.col === 'doing');
    const doneN = state.tasks.filter((t) => t.col === 'done').length;
    const cTodo = root.querySelector('[data-role="c-todo"]');
    const cDoing = root.querySelector('[data-role="c-doing"]');
    const cDone = root.querySelector('[data-role="c-done"]');
    if (cTodo) cTodo.textContent = `TO DO ${todoN}`;
    if (cDoing) cDoing.textContent = `DOING ${doingList.length}`;
    if (cDone) cDone.textContent = `DONE ${doneN}`;

    const activeTask = doingList[0] || state.tasks.find((t) => t.col === 'todo');
    const cActive = root.querySelector('[data-role="c-active"]');
    if (cActive) cActive.textContent = activeTask ? activeTask.title : 'All cartridges routed to Done';
    const cAct = root.querySelector('[data-role="c-action"]');
    if (cAct) {
      if (!activeTask) {
        cAct.innerHTML = `<span class="legend">COMPLETE</span>`;
      } else {
        const nextCol = activeTask.col === 'todo' ? 'doing' : 'done';
        cAct.innerHTML = `<button type="button" class="inst-rcap navy" data-route-id="${esc(activeTask.id)}" data-target="${nextCol}" title="Advance to ${nextCol.toUpperCase()}" aria-label="Advance ${esc(activeTask.title)} to ${nextCol}"><span>→</span></button>`;
      }
    }
  };

  const routeTask = (taskId, targetCol, restoreFocus = false) => {
    store.moveTask(taskId, targetCol);
    const freq = targetCol === 'done' ? 880 : targetCol === 'doing' ? 660 : 480;
    blip(freq, 0.03, 'square', 0.03);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        const safeId =
          typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(taskId)
            : String(taskId).replace(/"/g, '\\"');
        root.querySelector(`[data-cart="${safeId}"]`)?.focus({ preventScroll: true });
      });
    }
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'routing', opts)) return;
    const dot = e.target.closest('[data-route-id]');
    if (dot) {
      routeTask(dot.dataset.routeId, dot.dataset.target, false);
    }
  };

  const onKeyDown = (e) => {
    const cart = e.target.closest('[data-cart]');
    if (!cart) return;
    if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const order = ['todo', 'doing', 'done'];
    const curIdx = order.indexOf(cart.dataset.curCol);
    const nextIdx = curIdx + (e.key === 'ArrowRight' ? 1 : -1);
    if (nextIdx < 0 || nextIdx >= order.length) return;
    e.preventDefault();
    routeTask(cart.dataset.cart, order[nextIdx], true);
  };

  const onDragStart = (e) => {
    const cart = e.target.closest('[data-cart]');
    if (!cart) return;
    draggedTaskId = cart.dataset.cart;
    cart.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedTaskId);
    }
  };

  const onDragEnd = (e) => {
    const cart = e.target.closest('[data-cart]');
    if (cart) cart.classList.remove('dragging');
    root.querySelectorAll('.rb-lane.drag-over').forEach((l) => l.classList.remove('drag-over'));
    draggedTaskId = null;
  };

  const onDragOver = (e) => {
    const lane = e.target.closest('.rb-lane');
    if (!lane) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    root.querySelectorAll('.rb-lane').forEach((l) => l.classList.toggle('drag-over', l === lane));
  };

  const onDragLeave = (e) => {
    const lane = e.target.closest('.rb-lane');
    if (lane && !lane.contains(e.relatedTarget)) {
      lane.classList.remove('drag-over');
    }
  };

  const onDrop = (e) => {
    const lane = e.target.closest('.rb-lane');
    if (!lane) return;
    e.preventDefault();
    lane.classList.remove('drag-over');
    const id = draggedTaskId || e.dataTransfer?.getData('text/plain');
    if (id && lane.dataset.col) {
      routeTask(id, lane.dataset.col, false);
    }
    draggedTaskId = null;
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('dragstart', onDragStart);
  root.addEventListener('dragend', onDragEnd);
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('dragleave', onDragLeave);
  root.addEventListener('drop', onDrop);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('dragstart', onDragStart);
      root.removeEventListener('dragend', onDragEnd);
      root.removeEventListener('dragover', onDragOver);
      root.removeEventListener('dragleave', onDragLeave);
      root.removeEventListener('drop', onDrop);
      root.remove();
    },
  };
}

/* ==========================================================================
   06 · COMMUNICATION RECEIVER (Tall Ochre Talkie Receiver + 2-Layer Sine Scope)
   ========================================================================== */
export function mountCommunicationReceiver(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let scopeMode = 'idle'; // 'idle' | 'thinking' | 'replying'
  let phase = 0;
  let rafId = 0;
  let visible = true;
  let io = null;
  let modeTimers = [];

  const root = document.createElement('section');
  root.className = `w ochre inst inst-receiver${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'receiver';
  root.setAttribute('aria-label', '06 Communication Receiver');

  const clearTimers = () => {
    modeTimers.forEach((t) => clearTimeout(t));
    modeTimers = [];
  };

  const buildShell = () => {
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>06 · Comm Receiver</strong>
          <span data-role="mode-badge">IDLE</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'receiver')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate lgrille rx-grille" aria-hidden="true"></div>

        <div class="plate rx-scope-plate">
          <div class="bezel">
            <div class="hdglass rx-scope-glass">
              <div class="rx-scope-hud">
                <span>CH-06 · HARMONIC SCOPE</span>
                <span data-role="scope-state">CARRIER · IDLE</span>
              </div>
              <canvas data-role="scope-canvas" role="img" aria-label="Dual-layer sine-wave oscilloscope in idle state"></canvas>
            </div>
          </div>
        </div>

        <div class="plate rx-transcript-plate">
          <div class="rx-turns" data-role="turns" aria-live="polite"></div>
          <div class="rx-prompts" aria-label="Quick derivation questions">
            <button type="button" class="rx-prompt-btn" data-quick="Why did that change?">Why did that change?</button>
            <button type="button" class="rx-prompt-btn" data-quick="How could we compensate?">How could we compensate?</button>
            <button type="button" class="rx-prompt-btn" data-quick="What speaks against this option?">What speaks against?</button>
          </div>
        </div>

        <div class="plate rx-ctx-plate">
          <div class="rx-ctx-head">
            <span class="legend">From Board · Context Chips</span>
            <button type="button" class="sw sm" data-act="toggle-ctx" role="switch" aria-checked="true" aria-label="Include board context edits in next transmission">
              <span class="track"><span class="knob"></span></span>
            </button>
          </div>
          <div class="rx-chips" data-role="chips"></div>
        </div>

        <form class="plate rx-compose-plate" data-role="tx-form">
          <label class="chan">
            <span class="vh">Ask the board a question</span>
            <input type="text" data-role="tx-input" placeholder="Ask about scores, conflicts, or schedule…" autocomplete="off">
          </label>
          <button type="submit" class="key rx-tx-key" aria-label="Transmit message to board">
            <span class="well"><span class="cap orange">TX</span></span>
          </button>
        </form>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <span class="lgrille" style="width:26px;height:26px;padding:3px 2px;border-radius:3px;flex:none" aria-hidden="true"></span>
            <i class="pip sm navy" data-role="c-pip" aria-hidden="true"></i>
            <span class="legend" data-role="c-chips-count">0 BOARD CHIPS</span>
          </div>
          <form style="display:flex;align-items:center;gap:6px;flex:1;min-width:160px" data-role="c-tx-form">
            <label class="chan" style="height:30px;flex:1">
              <span class="vh">Quick ask</span>
              <input type="text" data-role="c-tx-input" placeholder="Ask why it moved…" style="font-size:12px" autocomplete="off">
            </label>
            <button type="submit" class="inst-rcap orange" style="--sz:30px" aria-label="Transmit"><span>TX</span></button>
          </form>
        </div>
      </div>
    `;
    scheduleNest(root);
  };

  const drawScopeFrame = () => {
    const cv = root.querySelector('[data-role="scope-canvas"]');
    if (!cv) return;
    const rect = cv.parentElement?.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect?.width || 320));
    const h = Math.max(70, Math.round(rect?.height || 78));
    const dpr = (HAS_DOM ? window.devicePixelRatio : 1) || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle oscilloscope graticule lines
    const midY = h * 0.56;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const amp1 = scopeMode === 'replying' ? 16 : scopeMode === 'thinking' ? 12 : 5.5;
    const amp2 = scopeMode === 'replying' ? 9 : scopeMode === 'thinking' ? 7 : 3;
    const freq1 = scopeMode === 'thinking' ? 0.045 : scopeMode === 'replying' ? 0.032 : 0.022;
    const freq2 = scopeMode === 'thinking' ? 0.085 : 0.052;

    // Layer 1: Warm ochre harmonic
    ctx.strokeStyle = 'rgba(240, 194, 122, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const env = Math.sin((x / w) * Math.PI);
      const y = midY + Math.sin(x * freq2 - phase * 1.45) * amp2 * env;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Layer 2: Crisp cyan glass carrier
    ctx.strokeStyle = '#a9d6f2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const env = Math.sin((x / w) * Math.PI);
      const y =
        midY +
        (Math.sin(x * freq1 + phase) * amp1 + Math.cos(x * freq1 * 2.1 - phase * 0.8) * (amp1 * 0.25)) * env;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const startLoop = () => {
    stopLoop();
    if (!visible || opts.compact || isReducedMotion()) {
      drawScopeFrame();
      return;
    }
    const tick = () => {
      if (!visible || opts.compact || isReducedMotion()) {
        drawScopeFrame();
        rafId = 0;
        return;
      }
      const speed = scopeMode === 'thinking' ? 0.14 : scopeMode === 'replying' ? 0.09 : 0.035;
      phase += speed;
      drawScopeFrame();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  };

  const setScopeMode = (nextMode) => {
    scopeMode = nextMode;
    const badge = root.querySelector('[data-role="mode-badge"]');
    const hud = root.querySelector('[data-role="scope-state"]');
    const cv = root.querySelector('[data-role="scope-canvas"]');
    const labelMap = { idle: 'IDLE', thinking: 'THINKING', replying: 'REPLYING' };
    if (badge) badge.textContent = labelMap[nextMode] || 'IDLE';
    if (hud) hud.textContent = `CARRIER · ${labelMap[nextMode] || 'IDLE'}`;
    if (cv) cv.setAttribute('aria-label', `Dual-layer sine-wave oscilloscope in ${nextMode} state`);
    drawScopeFrame();
  };

  const renderState = () => {
    const state = store.getState();
    syncPinBtn(root, store, 'receiver');

    const turnsEl = root.querySelector('[data-role="turns"]');
    if (turnsEl) {
      turnsEl.innerHTML = state.transcript
        .map((t) => {
          const isUser = t.role === 'user';
          const chipsHtml =
            isUser && t.contextChips && t.contextChips.length
              ? `<div class="rx-chips" style="margin-top:2px">${t.contextChips
                  .map(
                    (c) =>
                      `<span class="rx-chip" style="height:20px;padding:0 7px"><i class="pip sm" style="background:var(${esc(c.color || '--navy')});box-shadow:none"></i>${esc(c.summary)}</span>`
                  )
                  .join('')}</div>`
              : '';
          return `
            <div class="rx-turn ${isUser ? 'user' : 'assistant'}">
              <div class="rx-turn-head">
                <span>${isUser ? 'You' : 'Board Receiver'}</span>
                <span>T${t.turn || 1}</span>
              </div>
              <p class="inst-selectable">${esc(t.text)}</p>
              ${chipsHtml}
            </div>
          `;
        })
        .join('');
      turnsEl.scrollTop = turnsEl.scrollHeight;
    }

    const sw = root.querySelector('[data-act="toggle-ctx"]');
    if (sw) sw.setAttribute('aria-checked', String(state.boardContextEnabled));

    const chipsEl = root.querySelector('[data-role="chips"]');
    const activeEdits = state.pendingEdits.filter((e) => !e.withheld);
    if (scopeMode === 'idle') {
      const badge = root.querySelector('[data-role="mode-badge"]');
      const hud = root.querySelector('[data-role="scope-state"]');
      const idleLabel = activeEdits.length > 0 && state.boardContextEnabled ? `STAGED (${activeEdits.length})` : 'IDLE';
      if (badge) badge.textContent = idleLabel;
      if (hud) hud.textContent = `CARRIER · ${idleLabel}`;
    }
    if (chipsEl) {
      if (!state.boardContextEnabled) {
        chipsEl.innerHTML = `<span class="legend dim">Board context paused (${state.pendingEdits.length} held)</span>`;
      } else if (state.pendingEdits.length === 0) {
        chipsEl.innerHTML = `<span class="legend dim">Move a fader or pilot block to attach live board context</span>`;
      } else {
        chipsEl.innerHTML = state.pendingEdits
          .map(
            (ed) => `
              <span class="rx-chip${ed.withheld ? ' withheld' : ''}" title="${esc(ed.detail)}">
                <button type="button" class="rx-chip-toggle" data-withhold="${esc(ed.id)}" aria-pressed="${ed.withheld}" title="${ed.withheld ? 'Include edit in next message' : 'Withhold edit from next message'}">
                  <i class="pip sm" style="background:var(${esc(ed.color || '--navy')});box-shadow:none" aria-hidden="true"></i>
                  <span>${esc(ed.summary)}</span>
                </button>
                <button type="button" class="rx-chip-x" data-remove-edit="${esc(ed.id)}" aria-label="Remove ${esc(ed.summary)} context chip">×</button>
              </span>
            `
          )
          .join('');
      }
    }

    // Compact
    const cCount = root.querySelector('[data-role="c-chips-count"]');
    if (cCount) {
      cCount.textContent = `${activeEdits.length} BOARD CHIP${activeEdits.length === 1 ? '' : 'S'}`;
    }
  };

  const transmit = (text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    clearTimers();
    setScopeMode('thinking');
    blip(620, 0.03, 'square', 0.03);

    const thinkMs = isReducedMotion() ? 10 : 280;
    const t1 = setTimeout(() => {
      store.sendUserMessage(clean);
      setScopeMode('replying');
      arp([659.3, 880.0], 55);
      const t2 = setTimeout(() => setScopeMode('idle'), isReducedMotion() ? 20 : 1200);
      modeTimers.push(t2);
    }, thinkMs);
    modeTimers.push(t1);
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'receiver', opts)) return;

    const ctxBtn = e.target.closest('[data-act="toggle-ctx"]');
    if (ctxBtn) {
      const enabled = store.toggleBoardContext();
      blip(enabled ? 760 : 480, 0.03, 'square', 0.03);
      return;
    }

    const wh = e.target.closest('[data-withhold]');
    if (wh) {
      store.withholdEdit(wh.dataset.withhold);
      blip(560, 0.025, 'square', 0.025);
      return;
    }

    const rm = e.target.closest('[data-remove-edit]');
    if (rm) {
      store.removeEdit(rm.dataset.removeEdit);
      blip(420, 0.025, 'square', 0.025);
      return;
    }

    const quick = e.target.closest('[data-quick]');
    if (quick) {
      transmit(quick.dataset.quick);
    }
  };

  const onSubmit = (e) => {
    const form = e.target.closest('[data-role="tx-form"], [data-role="c-tx-form"]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input');
    if (!input) return;
    const text = input.value;
    input.value = '';
    transmit(text);
  };

  const onShellChange = () => startLoop();

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  if (HAS_DOM && typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((en) => en.isIntersecting);
        if (visible) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(root);
  }

  startLoop();
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  document.addEventListener('m6:shell-change', onShellChange);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
    requestAnimationFrame(() => startLoop());
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      clearTimers();
      stopLoop();
      io?.disconnect?.();
      unsub();
      root.removeEventListener('click', onClick);
      root.removeEventListener('submit', onSubmit);
      document.removeEventListener('m6:shell-change', onShellChange);
      root.remove();
    },
  };
}

/* ==========================================================================
   07 · CONTEXT METER (Vertical Orange Deep-Glass 22×40 Sand Physics Token Jar)
   ========================================================================== */
export function mountContextMeter(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let encHandle = null;
  let rafId = 0;
  let visible = true;
  let io = null;

  // REAL 22×40 cellular-automata gravity sand grid!
  const COLS = 22;
  const ROWS = 40;
  const TOTAL_CELLS = COLS * ROWS;
  const CAT_COLORS = {
    1: '#7393ff', // system (navy-s)
    2: '#f0c27a', // board (ochre-s)
    3: '#c6cbd1', // chat (gray-s)
    4: '#ff6d40', // pinned (orange-s)
  };
  const grid = new Uint8Array(TOTAL_CELLS);
  const spawnQueue = [];
  let parity = 0;
  let rngState = 1337;

  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const root = document.createElement('section');
  root.className = `w orange inst inst-context${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'context';
  root.setAttribute('aria-label', '07 Context Meter');

  const budgetToNorm = (k, maxK = 64) => Math.max(0, Math.min(1, (k - 12) / (maxK - 12)));
  const normToBudget = (v, maxK = 64) => Math.round(12 + v * (maxK - 12));

  const computeTargetCounts = (ctxState) => {
    const maxK = ctxState.maxK || 64;
    const scale = TOTAL_CELLS / maxK; // 880 / 64 = 13.75 grains per 1k tokens -> 32k hits 50% height!
    const b = ctxState.breakdown;
    return {
      1: Math.min(TOTAL_CELLS, Math.max(4, Math.round(b.system * scale))),
      2: Math.min(TOTAL_CELLS, Math.max(4, Math.round(b.board * scale))),
      3: Math.min(TOTAL_CELLS, Math.max(4, Math.round(b.chat * scale))),
      4: Math.min(TOTAL_CELLS, Math.max(2, Math.round(b.pinned * scale))),
    };
  };

  const countByCat = () => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (grid[i]) counts[grid[i]]++;
    }
    for (let i = 0; i < spawnQueue.length; i++) {
      counts[spawnQueue[i]]++;
    }
    return counts;
  };

  const settleStaticFromTargets = (targets) => {
    grid.fill(0);
    spawnQueue.length = 0;
    // Stratified settled fill from bottom row up (for initial paint & reduced motion)
    const sequence = [];
    [1, 4, 2, 3].forEach((cat) => {
      for (let i = 0; i < targets[cat]; i++) sequence.push(cat);
    });
    let idx = 0;
    for (let y = ROWS - 1; y >= 0 && idx < sequence.length; y--) {
      for (let x = 0; x < COLS && idx < sequence.length; x++) {
        // Slight terraced top contour on final row
        const colOrder = y % 2 === 0 ? x : COLS - 1 - x;
        grid[y * COLS + colOrder] = sequence[idx++];
      }
    }
  };

  const syncTargetsWithGrid = (ctxState, instant = false) => {
    const targets = computeTargetCounts(ctxState);
    if (instant || isReducedMotion()) {
      settleStaticFromTargets(targets);
      return;
    }
    const cur = countByCat();
    [1, 2, 3, 4].forEach((cat) => {
      const diff = targets[cat] - cur[cat];
      if (diff > 0) {
        for (let i = 0; i < diff; i++) spawnQueue.push(cat);
      } else if (diff < 0) {
        let toRemove = -diff;
        // Remove queued grains first
        for (let i = spawnQueue.length - 1; i >= 0 && toRemove > 0; i--) {
          if (spawnQueue[i] === cat) {
            spawnQueue.splice(i, 1);
            toRemove--;
          }
        }
        // Drain from top-most matching cells in tank
        for (let y = 0; y < ROWS && toRemove > 0; y++) {
          for (let x = 0; x < COLS && toRemove > 0; x++) {
            const p = y * COLS + x;
            if (grid[p] === cat) {
              grid[p] = 0;
              toRemove--;
            }
          }
        }
      }
    });
  };

  const stepSandPhysics = () => {
    let moved = false;

    // Spawn up to 4 grains per tick from top center-spread nozzle
    for (let s = 0; s < 4 && spawnQueue.length > 0; s++) {
      const cat = spawnQueue.shift();
      const spread = Math.floor(COLS / 2 + (nextRand() - 0.5) * 10);
      const sx = Math.max(1, Math.min(COLS - 2, spread));
      if (grid[sx] === 0) {
        grid[sx] = cat;
        moved = true;
      } else {
        // Find nearest free top cell
        for (let x = 0; x < COLS; x++) {
          if (grid[x] === 0) {
            grid[x] = cat;
            moved = true;
            break;
          }
        }
      }
    }

    // Bottom-up cellular-automata gravity + diagonal avalanche
    parity ^= 1;
    for (let y = ROWS - 2; y >= 0; y--) {
      const leftToRight = ((y + parity) & 1) === 0;
      for (let i = 0; i < COLS; i++) {
        const x = leftToRight ? i : COLS - 1 - i;
        const idx = y * COLS + x;
        const cell = grid[idx];
        if (!cell) continue;

        const below = (y + 1) * COLS + x;
        if (grid[below] === 0) {
          grid[below] = cell;
          grid[idx] = 0;
          moved = true;
          continue;
        }

        const dirA = ((x + y + parity) & 1) === 0 ? -1 : 1;
        const dirB = -dirA;
        const nxA = x + dirA;
        const nxB = x + dirB;
        if (nxA >= 0 && nxA < COLS && grid[(y + 1) * COLS + nxA] === 0) {
          grid[(y + 1) * COLS + nxA] = cell;
          grid[idx] = 0;
          moved = true;
        } else if (nxB >= 0 && nxB < COLS && grid[(y + 1) * COLS + nxB] === 0) {
          grid[(y + 1) * COLS + nxB] = cell;
          grid[idx] = 0;
          moved = true;
        }
      }
    }

    return moved || spawnQueue.length > 0;
  };

  const drawTank = () => {
    const cv = root.querySelector('[data-role="jar-canvas"]');
    if (!cv) return;
    const ctxState = store.getState().context;
    const maxK = ctxState.maxK || 64;
    const budgetK = ctxState.budgetK || 32;
    const overBudget = ctxState.usedK > budgetK;

    const w = 112;
    const h = 240;
    const dpr = (HAS_DOM ? window.devicePixelRatio : 1) || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const padX = 4;
    const padY = 6;
    const cellW = (w - padX * 2) / COLS;
    const cellH = (h - padY * 2) / ROWS;

    // Faint recessed tank cells
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < ROWS; y += 4) {
      ctx.fillRect(padX, padY + y * cellH, w - padX * 2, 0.75);
    }

    // Draw 22×40 sand grains
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = grid[y * COLS + x];
        if (!cell) continue;
        ctx.fillStyle = CAT_COLORS[cell] || '#c6cbd1';
        const gx = padX + x * cellW + 0.5;
        const gy = padY + y * cellH + 0.5;
        ctx.fillRect(gx, gy, Math.max(1.8, cellW - 1), Math.max(1.8, cellH - 1));
      }
    }

    // Dashed horizontal BUDGET line
    const budgetFrac = Math.max(0.05, Math.min(0.95, budgetK / maxK));
    const lineY = Math.round(padY + (1 - budgetFrac) * (h - padY * 2)) + 0.5;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = overBudget ? '#ff6d40' : '#a9d6f2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, lineY);
    ctx.lineTo(w - 2, lineY);
    ctx.stroke();
    ctx.restore();

    // Budget line micro-tag
    ctx.fillStyle = overBudget ? '#ff6d40' : '#a9d6f2';
    ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`BUDGET ${budgetK}K`, 5, Math.max(13, lineY - 4));

    cv.setAttribute(
      'aria-label',
      `Synthetic token jar: ${ctxState.usedK.toFixed(1)}k tokens used of ${budgetK}k budget (${overBudget ? 'over budget' : 'within budget'})`
    );
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const startLoop = () => {
    stopLoop();
    if (!visible || opts.compact || isReducedMotion()) {
      drawTank();
      return;
    }
    const tick = () => {
      if (!visible || opts.compact || isReducedMotion()) {
        drawTank();
        rafId = 0;
        return;
      }
      const active = stepSandPhysics();
      drawTank();
      if (active) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  const buildShell = () => {
    encHandle?.destroy?.();
    encHandle = null;
    const ctxState = store.getState().context;

    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>07 · Context Meter</strong>
          <span>Token Jar</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'context')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="sub cm-main">
          <div class="plate cm-tank-plate">
            <div class="bezel cm-tank-bezel">
              <div class="glass cm-tank-glass">
                <canvas data-role="jar-canvas" role="img" aria-label="Synthetic token jar physics"></canvas>
              </div>
            </div>
          </div>

          <div class="sub cm-right-col">
            <div class="plate cm-seg-plate">
              <div class="bezel">
                <div class="glass cm-seg-glass">
                  <span class="legend" style="color:rgb(255 255 255 / .62)">Tokens k</span>
                  <div data-role="tok-seg">${seg7('14.2', 'blue', 28)}</div>
                  <div class="cm-seg-foot">
                    <span data-role="tok-of">OF 32K</span>
                    <span data-role="tok-pct">44%</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="plate cm-enc-plate">
              ${encHtml('Token budget limit', '--navy', budgetToNorm(ctxState.budgetK, ctxState.maxK), { nolab: true, noval: true, sz: 92, dataEnc: 'cm-limit' })}
              <div class="cm-enc-legend">
                <span class="legend">Limit</span>
                <strong data-role="limit-val">${ctxState.budgetK}K</strong>
              </div>
            </div>

            <div class="plate cm-keys-plate">
              <div class="akeys" role="group" aria-label="Synthetic token jar test keys">
                <button type="button" class="akey" data-tok="small">
                  <span class="well"><span class="cap navy"></span></span>
                  <span class="legend">Small</span>
                  <small>+2.1k</small>
                </button>
                <button type="button" class="akey" data-tok="big">
                  <span class="well"><span class="cap ochre"></span></span>
                  <span class="legend">Big</span>
                  <small>+8.4k</small>
                </button>
                <button type="button" class="akey" data-tok="clear">
                  <span class="well"><span class="cap hollow"></span></span>
                  <span class="legend">Empty</span>
                  <small>Reset</small>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="plate cm-foot-plate">
          <div class="cm-cat-row" aria-label="Grain legend">
            <span class="cm-cat"><i style="background:#7393ff"></i>SYS</span>
            <span class="cm-cat"><i style="background:#f0c27a"></i>BRD</span>
            <span class="cm-cat"><i style="background:#c6cbd1"></i>CHT</span>
            <span class="cm-cat"><i style="background:#ff6d40"></i>PIN</span>
          </div>
          <span class="legend" style="color:var(--ink)">SYNTHETIC TELEMETRY</span>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <div class="bezel" style="padding:3px"><div class="glass" style="padding:3px 7px" data-role="c-seg">${seg7('14.2', 'blue', 20)}</div></div>
            <div class="cm-meter-bar" aria-hidden="true">
              <div class="cm-meter-fill" data-role="c-fill" style="width:22%"></div>
              <div class="cm-meter-mark" data-role="c-mark" style="left:50%"></div>
            </div>
            <span class="legend" data-role="c-meta">14.2K / 32K · SYNTHETIC</span>
          </div>
          <div class="inst-compact-actions">
            <button type="button" class="inst-rcap navy" data-tok="small" title="Add small token burst (+2.1k)" aria-label="Add small token burst"><span>+</span></button>
            <button type="button" class="inst-rcap hollow" data-tok="clear" title="Empty synthetic tokens" aria-label="Empty synthetic tokens"><span>0</span></button>
          </div>
        </div>
      </div>
    `;

    const encEl = root.querySelector('[data-enc="cm-limit"]');
    if (encEl) {
      encHandle = wireEnc(encEl, {
        steps: 13,
        n: 21,
        fmt: (v) => `${normToBudget(v, store.getState().context.maxK)}k`,
        onInput: (v, fromUser) => {
          if (!fromUser) return;
          store.setTokenBudget(normToBudget(v, store.getState().context.maxK));
        },
      });
    }

    scheduleNest(root);
  };

  const renderState = (instant = false) => {
    const ctxState = store.getState().context;
    const maxK = ctxState.maxK || 64;
    const over = ctxState.usedK > ctxState.budgetK;
    const pctBudget = Math.round((ctxState.usedK / Math.max(1, ctxState.budgetK)) * 100);

    syncPinBtn(root, store, 'context');

    const segEl = root.querySelector('[data-role="tok-seg"] .seg7');
    if (segEl) {
      segEl.classList.toggle('glow', over);
      segEl.classList.toggle('blue', !over);
      setSeg(segEl, ctxState.usedK.toFixed(1));
    }

    const tokOf = root.querySelector('[data-role="tok-of"]');
    const tokPct = root.querySelector('[data-role="tok-pct"]');
    if (tokOf) tokOf.textContent = `OF ${ctxState.budgetK}K`;
    if (tokPct) {
      tokPct.textContent = over ? `OVER ${pctBudget}%` : `${pctBudget}%`;
      tokPct.style.color = over ? 'var(--orange-s)' : '#b7c0c8';
    }

    const limVal = root.querySelector('[data-role="limit-val"]');
    if (limVal) limVal.textContent = `${ctxState.budgetK}K`;
    if (encHandle) encHandle.set(budgetToNorm(ctxState.budgetK, maxK), true);

    syncTargetsWithGrid(ctxState, instant);
    startLoop();

    // Compact
    const cSeg = root.querySelector('[data-role="c-seg"] .seg7');
    if (cSeg) {
      cSeg.classList.toggle('glow', over);
      cSeg.classList.toggle('blue', !over);
      setSeg(cSeg, ctxState.usedK.toFixed(1));
    }
    const cFill = root.querySelector('[data-role="c-fill"]');
    if (cFill) {
      cFill.style.width = `${Math.min(100, (ctxState.usedK / maxK) * 100)}%`;
      cFill.classList.toggle('over', over);
    }
    const cMark = root.querySelector('[data-role="c-mark"]');
    if (cMark) cMark.style.left = `${Math.min(98, (ctxState.budgetK / maxK) * 100)}%`;
    const cMeta = root.querySelector('[data-role="c-meta"]');
    if (cMeta) cMeta.textContent = `${ctxState.usedK.toFixed(1)}K / ${ctxState.budgetK}K · SYNTH`;
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'context', opts)) return;
    const tokBtn = e.target.closest('[data-tok]');
    if (tokBtn) {
      const kind = tokBtn.dataset.tok;
      store.addSyntheticTokens(kind);
      blip(kind === 'clear' ? 380 : kind === 'big' ? 760 : 620, 0.035, 'square', 0.03);
    }
  };

  const onShellChange = () => {
    if (isReducedMotion()) syncTargetsWithGrid(store.getState().context, true);
    startLoop();
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState(true);

  if (HAS_DOM && typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((en) => en.isIntersecting);
        if (visible) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(root);
  }

  root.addEventListener('click', onClick);
  document.addEventListener('m6:shell-change', onShellChange);
  const unsub = store.subscribe(() => renderState(false));

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
    requestAnimationFrame(() => startLoop());
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState(false);
    },
    setCompact,
    destroy() {
      stopLoop();
      io?.disconnect?.();
      encHandle?.destroy?.();
      unsub();
      root.removeEventListener('click', onClick);
      document.removeEventListener('m6:shell-change', onShellChange);
      root.remove();
    },
  };
}

/* ==========================================================================
   08 · SCENARIO CONTROLLER (Landscape Navy 2D Sensitivity Scope & What-If)
   ========================================================================== */
export function mountScenarioController(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let renderedDomainId = null;
  let axisXId = null;
  let axisYId = null;
  let stagedWeights = null;
  let stagedShift = 0;
  let stagedOverlaps = { parallelTraining: false, earlyMigration: false };
  let encXHandle = null;
  let encYHandle = null;
  let acceptFlash = '';
  let flashTimer = null;

  const root = document.createElement('section');
  root.className = `w navy inst inst-scenario${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'scenario';
  root.setAttribute('aria-label', '08 Scenario Controller');

  const syncStagedFromLive = () => {
    const state = store.getState();
    const domain = store.getDomain();
    stagedWeights = { ...state.weights };
    stagedShift = state.pilotShiftWeeks;
    stagedOverlaps = { ...state.overlaps };
    if (!axisXId || !domain.criteria.some((c) => c.id === axisXId)) {
      axisXId = domain.criteria[2]?.id || domain.criteria[0].id;
    }
    if (!axisYId || axisYId === axisXId || !domain.criteria.some((c) => c.id === axisYId)) {
      axisYId = (domain.criteria.find((c) => c.id !== axisXId) || domain.criteria[0]).id;
    }
  };

  const cleanupEncoders = () => {
    encXHandle?.destroy?.();
    encYHandle?.destroy?.();
    encXHandle = null;
    encYHandle = null;
  };

  const buildShell = () => {
    cleanupEncoders();
    const domain = store.getDomain();
    renderedDomainId = domain.id;
    syncStagedFromLive();

    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>08 · Scenario Controller</strong>
          <span data-role="head-mode">STAGED WHAT-IF</span>
        </div>
        <div class="inst-head-right">
          <button type="button" class="inst-pin" data-act="sync-live" title="Reset staged scenario to match current live board">Sync Live</button>
          ${renderPinBtn(store, 'scenario')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate sc-scope-plate">
          <div class="sc-axis-bar">
            <div class="sc-axis-ctls">
              <button type="button" class="m6-pill-btn" data-act="cycle-x" title="Change horizontal X criterion axis">X: <strong data-role="x-pill">TEACH</strong></button>
              <button type="button" class="m6-pill-btn" data-act="cycle-y" title="Change vertical Y criterion axis">Y: <strong data-role="y-pill">COST</strong></button>
            </div>
            <span class="legend" data-role="tip-summary">6×6 Tipping Surface · Tap cell to probe</span>
          </div>
          <div class="bezel">
            <div class="glass sc-glass-inner">
              <div class="sc-grid-wrap">
                <div class="sc-y-axis" data-role="y-axis-ticks" aria-hidden="true">
                  <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span><span>0</span>
                </div>
                <div class="sc-matrix" data-role="tip-grid" role="grid" aria-label="Two-dimensional sensitivity tipping map"></div>
              </div>
              <div class="sc-x-axis" aria-hidden="true">
                <span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
              </div>
              <div class="sc-legend-bar" data-role="opt-legend"></div>
            </div>
          </div>
        </div>

        <div class="sub sc-ctrl-row">
          <div class="plate sc-enc-plate">
            ${encHtml('X-Axis Weight', '--navy', (stagedWeights[axisXId] ?? 1) / 5, { nolab: true, noval: true, sz: 78, dataEnc: 'sc-x' })}
            <div class="sc-enc-foot">
              <span class="legend" data-role="enc-x-lab">TEACH</span>
              <strong data-role="enc-x-val">×1</strong>
            </div>
          </div>

          <div class="plate sc-enc-plate">
            ${encHtml('Y-Axis Weight', '--ochre', (stagedWeights[axisYId] ?? 1) / 5, { nolab: true, noval: true, sz: 78, dataEnc: 'sc-y' })}
            <div class="sc-enc-foot">
              <span class="legend" data-role="enc-y-lab">COST</span>
              <strong data-role="enc-y-val">×1</strong>
            </div>
          </div>

          <div class="plate sc-shift-plate">
            <span class="legend">Staged Pilot Shift</span>
            <div class="sc-shift-stepper">
              <button type="button" class="inst-rcap" style="--sz:26px" data-stage-shift="-1" aria-label="Decrease staged pilot shift"><span>−</span></button>
              <strong class="sc-shift-val" data-role="stage-shift">0 WK</strong>
              <button type="button" class="inst-rcap" style="--sz:26px" data-stage-shift="1" aria-label="Increase staged pilot shift"><span>+</span></button>
            </div>
            <div class="sc-ov-chips">
              <button type="button" class="m6-pill-btn" data-stage-ov="parallelTraining" aria-pressed="false">-3w Trn</button>
              <button type="button" class="m6-pill-btn" data-stage-ov="earlyMigration" aria-pressed="false">-2w Mig</button>
            </div>
          </div>
        </div>

        <div class="sub sc-cmp-strip">
          <div class="plate sc-cmp-cell">
            <span class="legend">Baseline (×1)</span>
            <strong data-role="cmp-base-lead">HRB 75</strong>
            <span class="sc-cmp-sub" data-role="cmp-base-date">30 Aug · +15d</span>
          </div>
          <div class="plate sc-cmp-cell">
            <span class="legend">Live Board</span>
            <strong data-role="cmp-live-lead">HRB 75</strong>
            <span class="sc-cmp-sub" data-role="cmp-live-date">30 Aug · +15d</span>
          </div>
          <div class="plate sc-cmp-cell is-staged">
            <span class="legend">Staged What-If</span>
            <strong data-role="cmp-stg-lead">HRB 75</strong>
            <span class="sc-cmp-sub" data-role="cmp-stg-date">30 Aug · +15d</span>
          </div>
        </div>

        <div class="plate sc-foot-plate">
          <div class="sc-foot-left">
            <button type="button" class="btn sm" data-act="restore-base"><span>Restore ×1</span></button>
            <span class="sc-status-note" data-role="sc-note">Tune X/Y or shift to compare against baseline.</span>
          </div>
          <button type="button" class="btn orange sm" data-act="accept-scenario" data-role="accept-btn" disabled><span>Accept Scenario</span></button>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <span class="tag navy" data-role="c-axes">X/Y</span>
            <span class="inst-compact-title" data-role="c-delta">Matches live board</span>
          </div>
          <div class="inst-compact-actions">
            <button type="button" class="m6-pill-btn" data-c-bump="x">X+</button>
            <button type="button" class="m6-pill-btn" data-c-bump="y">Y+</button>
            <button type="button" class="inst-rcap orange" data-act="accept-scenario" data-role="c-accept" aria-label="Accept staged scenario" disabled><span>OK</span></button>
          </div>
        </div>
      </div>
    `;

    const ex = root.querySelector('[data-enc="sc-x"]');
    if (ex) {
      encXHandle = wireEnc(ex, {
        steps: 5,
        n: 21,
        fmt: (v) => `×${Math.round(v * 5)}`,
        onInput: (v, fromUser) => {
          if (!fromUser) return;
          stagedWeights = { ...stagedWeights, [axisXId]: Math.round(v * 5) };
          renderState();
        },
      });
    }
    const ey = root.querySelector('[data-enc="sc-y"]');
    if (ey) {
      encYHandle = wireEnc(ey, {
        steps: 5,
        n: 21,
        fmt: (v) => `×${Math.round(v * 5)}`,
        onInput: (v, fromUser) => {
          if (!fromUser) return;
          stagedWeights = { ...stagedWeights, [axisYId]: Math.round(v * 5) };
          renderState();
        },
      });
    }

    scheduleNest(root);
  };

  const renderState = () => {
    const domain = store.getDomain();
    if (domain.id !== renderedDomainId) {
      buildShell();
    }
    const state = store.getState();
    syncPinBtn(root, store, 'scenario');

    const simState = {
      ...state,
      weights: { ...stagedWeights },
      pilotShiftWeeks: stagedShift,
      overlaps: { ...stagedOverlaps },
    };

    const sens = computeSensitivityMap(simState, axisXId, axisYId);
    const liveRanks = computeRankings(state);
    const stgRanks = computeRankings(simState);
    const liveSched = computeSchedule(state);
    const stgSched = computeSchedule(simState);

    const optTone = {};
    domain.options.forEach((o, i) => {
      optTone[o.id] = i === 0 ? 'opt-a' : i === 1 ? 'opt-b' : 'opt-c';
    });

    const xPill = root.querySelector('[data-role="x-pill"]');
    if (xPill) xPill.textContent = sens.axisX.label;
    const yPill = root.querySelector('[data-role="y-pill"]');
    if (yPill) yPill.textContent = sens.axisY.label;

    const encXLab = root.querySelector('[data-role="enc-x-lab"]');
    if (encXLab) encXLab.textContent = sens.axisX.label;
    const encYLab = root.querySelector('[data-role="enc-y-lab"]');
    if (encYLab) encYLab.textContent = sens.axisY.label;
    const encXVal = root.querySelector('[data-role="enc-x-val"]');
    if (encXVal) encXVal.textContent = `×${sens.currentX}`;
    const encYVal = root.querySelector('[data-role="enc-y-val"]');
    if (encYVal) encYVal.textContent = `×${sens.currentY}`;
    encXHandle?.set(sens.currentX / 5, true);
    encYHandle?.set(sens.currentY / 5, true);

    // 6x6 tipping matrix (y = 5 top -> y = 0 bottom)
    const gridEl = root.querySelector('[data-role="tip-grid"]');
    if (gridEl) {
      const cellsHtml = [];
      for (let y = 5; y >= 0; y--) {
        for (let x = 0; x <= 5; x++) {
          const cell = sens.cells[y][x];
          const isCur = x === sens.currentX && y === sens.currentY;
          const isBase = x === sens.baselineX && y === sens.baselineY;
          const cls = [
            'sc-cell',
            optTone[cell.leaderId] || 'opt-a',
            cell.isBoundary ? 'is-edge' : '',
            isBase ? 'is-base' : '',
            isCur ? 'is-cur' : '',
          ]
            .filter(Boolean)
            .join(' ');
          cellsHtml.push(
            `<button type="button" class="${cls}" data-sc-x="${x}" data-sc-y="${y}" aria-pressed="${isCur}" title="${esc(sens.axisX.label)} ×${x}, ${esc(sens.axisY.label)} ×${y}: ${esc(cell.leaderName)} #1 (${cell.leaderScore}, +${cell.margin} over ${esc(cell.runnerUpShort)})">${esc(cell.leaderShort)}</button>`
          );
        }
      }
      gridEl.innerHTML = cellsHtml.join('');
    }

    const legEl = root.querySelector('[data-role="opt-legend"]');
    if (legEl) {
      legEl.innerHTML = domain.options
        .map((o, i) => {
          const cnt = sens.leaderCounts[o.id] || 0;
          return `<span class="sc-leg-item"><i class="sc-swatch opt-${i === 0 ? 'a' : i === 1 ? 'b' : 'c'}"></i>${esc(o.short)} ${cnt}/36</span>`;
        })
        .join('');
    }

    const shiftEl = root.querySelector('[data-role="stage-shift"]');
    if (shiftEl) shiftEl.textContent = `${stagedShift > 0 ? '+' : ''}${stagedShift} WK`;

    root.querySelectorAll('[data-stage-ov]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Boolean(stagedOverlaps[btn.dataset.stageOv])));
    });

    // Compare strip
    const baseOpt = domain.options.slice().sort((a, b) => {
      const sa = computeRankings({ ...state, weights: domain.defaultWeights }).find((r) => r.id === a.id)?.score || 0;
      const sb = computeRankings({ ...state, weights: domain.defaultWeights }).find((r) => r.id === b.id)?.score || 0;
      return sb - sa;
    })[0];
    const baseLeadRank = computeRankings({ ...state, weights: domain.defaultWeights })[0];

    const setTxt = (sel, txt) => {
      const el = root.querySelector(sel);
      if (el) el.textContent = txt;
    };
    setTxt('[data-role="cmp-base-lead"]', `${baseLeadRank.short} ${baseLeadRank.score}`);
    setTxt('[data-role="cmp-base-date"]', `${liveSched.baseline.goLiveLabel} · ${liveSched.baseline.marginText}`);
    setTxt('[data-role="cmp-live-lead"]', `${liveRanks[0].short} ${liveRanks[0].score}`);
    setTxt('[data-role="cmp-live-date"]', `${liveSched.scenario.goLiveLabel} · ${liveSched.scenario.marginText}`);
    setTxt('[data-role="cmp-stg-lead"]', `${stgRanks[0].short} ${stgRanks[0].score}`);
    setTxt('[data-role="cmp-stg-date"]', `${stgSched.scenario.goLiveLabel} · ${stgSched.scenario.marginText}`);

    const differs =
      JSON.stringify(stagedWeights) !== JSON.stringify(state.weights) ||
      stagedShift !== state.pilotShiftWeeks ||
      stagedOverlaps.parallelTraining !== state.overlaps.parallelTraining ||
      stagedOverlaps.earlyMigration !== state.overlaps.earlyMigration;

    const headMode = root.querySelector('[data-role="head-mode"]');
    if (headMode) headMode.textContent = differs ? 'DELTA READY' : 'MATCHES LIVE';

    const noteEl = root.querySelector('[data-role="sc-note"]');
    if (noteEl) {
      if (acceptFlash) {
        noteEl.textContent = acceptFlash;
      } else if (differs) {
        const flip = stgRanks[0].id !== liveRanks[0].id ? `Flips #1 → ${stgRanks[0].name}` : `${stgRanks[0].name} ${stgRanks[0].score}`;
        noteEl.textContent = `Staged delta: ${flip} · ${stgSched.scenario.goLiveLabel}. Human Accept required.`;
      } else {
        noteEl.textContent = `Synced with live board (${baseOpt ? `${liveRanks[0].name} #1` : 'ready'}).`;
      }
    }

    root.querySelectorAll('[data-act="accept-scenario"]').forEach((btn) => {
      btn.disabled = !differs;
    });

    // Compact
    setTxt('[data-role="c-axes"]', `${sens.axisX.label}×${sens.currentX} · ${sens.axisY.label}×${sens.currentY}`);
    setTxt(
      '[data-role="c-delta"]',
      differs ? `Staged: ${stgRanks[0].short} ${stgRanks[0].score} (${stgSched.scenario.goLiveLabel})` : `Synced · ${liveRanks[0].short} ${liveRanks[0].score}`
    );
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'scenario', opts)) return;

    const cell = e.target.closest('[data-sc-x]');
    if (cell) {
      stagedWeights = {
        ...stagedWeights,
        [axisXId]: Number(cell.dataset.scX),
        [axisYId]: Number(cell.dataset.scY),
      };
      blip(560 + Number(cell.dataset.scX) * 40, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const cycleX = e.target.closest('[data-act="cycle-x"]');
    if (cycleX) {
      const crits = store.getDomain().criteria;
      const idx = crits.findIndex((c) => c.id === axisXId);
      let next = crits[(idx + 1) % crits.length].id;
      if (next === axisYId) next = crits[(idx + 2) % crits.length].id;
      axisXId = next;
      blip(660, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const cycleY = e.target.closest('[data-act="cycle-y"]');
    if (cycleY) {
      const crits = store.getDomain().criteria;
      const idx = crits.findIndex((c) => c.id === axisYId);
      let next = crits[(idx + 1) % crits.length].id;
      if (next === axisXId) next = crits[(idx + 2) % crits.length].id;
      axisYId = next;
      blip(620, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const stepShift = e.target.closest('[data-stage-shift]');
    if (stepShift) {
      stagedShift = Math.max(-2, Math.min(8, stagedShift + Number(stepShift.dataset.stageShift)));
      blip(580, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const stgOv = e.target.closest('[data-stage-ov]');
    if (stgOv) {
      const k = stgOv.dataset.stageOv;
      stagedOverlaps = { ...stagedOverlaps, [k]: !stagedOverlaps[k] };
      blip(stagedOverlaps[k] ? 740 : 480, 0.025, 'square', 0.025);
      renderState();
      return;
    }

    const bump = e.target.closest('[data-c-bump]');
    if (bump) {
      const id = bump.dataset.cBump === 'x' ? axisXId : axisYId;
      stagedWeights = { ...stagedWeights, [id]: ((stagedWeights[id] ?? 1) + 1) % 6 };
      blip(640, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const syncBtn = e.target.closest('[data-act="sync-live"]');
    if (syncBtn) {
      syncStagedFromLive();
      blip(500, 0.025, 'square', 0.025);
      renderState();
      return;
    }

    const restBtn = e.target.closest('[data-act="restore-base"]');
    if (restBtn) {
      const domain = store.getDomain();
      stagedWeights = { ...domain.defaultWeights };
      stagedShift = 0;
      stagedOverlaps = { parallelTraining: false, earlyMigration: false };
      blip(460, 0.03, 'square', 0.03);
      renderState();
      return;
    }

    const acceptBtn = e.target.closest('[data-act="accept-scenario"]');
    if (acceptBtn && !acceptBtn.disabled) {
      const entry = store.applyScenario({
        weights: stagedWeights,
        pilotShiftWeeks: stagedShift,
        overlaps: stagedOverlaps,
      });
      acceptFlash = `Accepted as rev ${pad2(entry.rev)} — board & memory synced.`;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        acceptFlash = '';
        renderState();
      }, 2800);
      arp([523.25, 659.25, 783.99], 55);
      renderState();
    }
  };

  const onKeyDown = (e) => {
    const cell = e.target.closest('[data-sc-x]');
    if (!cell) return;
    let x = Number(cell.dataset.scX);
    let y = Number(cell.dataset.scY);
    if (e.key === 'ArrowRight') x = Math.min(5, x + 1);
    else if (e.key === 'ArrowLeft') x = Math.max(0, x - 1);
    else if (e.key === 'ArrowUp') y = Math.min(5, y + 1);
    else if (e.key === 'ArrowDown') y = Math.max(0, y - 1);
    else return;
    e.preventDefault();
    stagedWeights = { ...stagedWeights, [axisXId]: x, [axisYId]: y };
    blip(580, 0.018, 'square', 0.025);
    renderState();
    requestAnimationFrame(() => root.querySelector(`[data-sc-x="${x}"][data-sc-y="${y}"]`)?.focus());
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  const unsub = store.subscribe((_st, actionType) => {
    if (actionType === 'domain' || actionType === 'restore-snapshot' || actionType === 'apply-scenario') {
      syncStagedFromLive();
    }
    renderState();
  });

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      clearTimeout(flashTimer);
      cleanupEncoders();
      unsub();
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      root.remove();
    },
  };
}

/* ==========================================================================
   09 · DEPENDENCY PATCH BAY (Tall Graphite TRS Causal Routing Rack)
   ========================================================================== */
export function mountDependencyPatchBay(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let selectedRouteId = 'rt-conflict-mig';
  let selectedNodeId = null;

  const root = document.createElement('section');
  root.className = `w graphite inst inst-patchbay${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'patchbay';
  root.setAttribute('aria-label', '09 Dependency Patch Bay');

  const Y_SLOTS = [28, 84, 140, 196];

  const buildShell = () => {
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>09 · Dependency Patch Bay</strong>
          <span data-role="head-blocked">READ-ONLY TRACE</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'patchbay')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate pb-rack-plate">
          <div class="pb-rack-grid">
            <div class="pb-col" data-role="in-col" role="group" aria-label="Upstream inputs"></div>
            <div class="bezel pb-bay-bezel">
              <div class="glass pb-bay-glass">
                <svg class="pb-svg" viewBox="0 0 132 224" preserveAspectRatio="none" data-role="cable-svg" role="img" aria-label="Causal dependency routes between inputs and outputs"></svg>
              </div>
            </div>
            <div class="pb-col" data-role="out-col" role="group" aria-label="Downstream consequences"></div>
          </div>
        </div>

        <div class="plate pb-lcd-plate">
          <div class="lcd pb-lcd">
            <div class="pb-lcd-top">
              <span class="legend" data-role="trace-title">ROUTE · CONFLICT → SCOPE RISK</span>
              <span class="tag" data-role="trace-status">BLOCKED</span>
            </div>
            <p class="pb-lcd-copy inst-selectable" data-role="trace-copy"></p>
            <div class="pb-lcd-foot">
              <span class="legend" data-role="trace-hint">Inspects routes without mutating board state</span>
              <div class="pb-lcd-nav">
                <button type="button" class="inst-rcap hollow" style="--sz:22px" data-step-route="-1" aria-label="Previous dependency route"><span>◀</span></button>
                <button type="button" class="inst-rcap hollow" style="--sz:22px" data-step-route="1" aria-label="Next dependency route"><span>▶</span></button>
                <button type="button" class="m6-pill-btn" data-act="inspect-source">Source ↗</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <span class="pip" data-role="c-pip" aria-hidden="true"></span>
            <span class="tag" data-role="c-blocked">2 BLOCKED</span>
            <span class="inst-compact-title" data-role="c-route">Conflict → Scope Risk</span>
          </div>
          <div class="inst-compact-actions">
            <button type="button" class="inst-rcap" data-step-route="-1" aria-label="Previous route"><span>◀</span></button>
            <button type="button" class="inst-rcap" data-step-route="1" aria-label="Next route"><span>▶</span></button>
          </div>
        </div>
      </div>
    `;
    scheduleNest(root);
  };

  const renderState = () => {
    const graph = store.getDependencyGraph();
    syncPinBtn(root, store, 'patchbay');

    if (!graph.routes.some((r) => r.id === selectedRouteId)) {
      selectedRouteId = graph.routes[0]?.id || null;
    }

    const activeRoutes = selectedNodeId
      ? graph.routes.filter((r) => r.from === selectedNodeId || r.to === selectedNodeId)
      : graph.routes.filter((r) => r.id === selectedRouteId);
    const activeSet = new Set(activeRoutes.map((r) => r.id));
    const litNodes = new Set();
    activeRoutes.forEach((r) => {
      litNodes.add(r.from);
      litNodes.add(r.to);
    });

    const headBlocked = root.querySelector('[data-role="head-blocked"]');
    if (headBlocked) {
      headBlocked.textContent = graph.blockedCount > 0 ? `${graph.blockedCount} BLOCKED` : 'ALL CLEAR';
    }

    const inIdx = new Map(graph.inputs.map((n, i) => [n.id, i]));
    const outIdx = new Map(graph.outputs.map((n, i) => [n.id, i]));

    const inCol = root.querySelector('[data-role="in-col"]');
    if (inCol) {
      inCol.innerHTML = graph.inputs
        .map(
          (n) => `
          <button type="button" class="pb-jack is-${esc(n.status)}${litNodes.has(n.id) ? ' is-lit' : ''}" data-pb-node="${esc(n.id)}" aria-pressed="${selectedNodeId === n.id}">
            <div class="pb-jack-copy">
              <span class="pb-port">${esc(n.port)}</span>
              <strong>${esc(n.label)}</strong>
              <span class="pb-val">${esc(n.value)}</span>
            </div>
            <span class="pb-socket" aria-hidden="true"><i></i></span>
          </button>`
        )
        .join('');
    }

    const outCol = root.querySelector('[data-role="out-col"]');
    if (outCol) {
      outCol.innerHTML = graph.outputs
        .map(
          (n) => `
          <button type="button" class="pb-jack is-out is-${esc(n.status)}${litNodes.has(n.id) ? ' is-lit' : ''}" data-pb-node="${esc(n.id)}" aria-pressed="${selectedNodeId === n.id}">
            <span class="pb-socket" aria-hidden="true"><i></i></span>
            <div class="pb-jack-copy">
              <span class="pb-port">${esc(n.port)}</span>
              <strong>${esc(n.label)}</strong>
              <span class="pb-val">${esc(n.value)}</span>
            </div>
          </button>`
        )
        .join('');
    }

    // SVG causal patch cables — ONLY real causal edges from computeDependencyGraph
    const svg = root.querySelector('[data-role="cable-svg"]');
    if (svg) {
      const colorMap = {
        blocked: '#ff6e42',
        mitigated: '#f0c27a',
        active: '#a9d6f2',
        nominal: '#7f8994',
      };
      // Draw inactive routes first, selected routes on top
      const ordered = graph.routes.slice().sort((a, b) => Number(activeSet.has(a.id)) - Number(activeSet.has(b.id)));
      svg.innerHTML = ordered
        .map((r) => {
          const y1 = Y_SLOTS[inIdx.get(r.from) ?? 0];
          const y2 = Y_SLOTS[outIdx.get(r.to) ?? 0];
          const isLit = activeSet.has(r.id);
          const stroke = colorMap[r.status] || '#7f8994';
          const dash = r.status === 'blocked' ? ' stroke-dasharray="5 3"' : '';
          const d = `M 4 ${y1} C 50 ${y1}, 82 ${y2}, 128 ${y2}`;
          return `
            <g class="pb-cable${isLit ? ' is-lit' : ''}" data-pb-route="${esc(r.id)}" tabindex="0" role="button" aria-label="${esc(r.label)} (${esc(r.status)})">
              <path d="${d}" fill="none" stroke="transparent" stroke-width="14"/>
              <path d="${d}" fill="none" stroke="${stroke}" stroke-width="${isLit ? 2.8 : 1.4}" stroke-opacity="${isLit ? 1 : 0.34}"${dash} stroke-linecap="round"/>
              <circle cx="4" cy="${y1}" r="${isLit ? 3.4 : 2.2}" fill="${stroke}" opacity="${isLit ? 1 : 0.45}"/>
              <circle cx="128" cy="${y2}" r="${isLit ? 3.4 : 2.2}" fill="${stroke}" opacity="${isLit ? 1 : 0.45}"/>
            </g>`;
        })
        .join('');
    }

    // LCD trace readout
    const primaryRoute = activeRoutes[0] || graph.routes[0];
    if (primaryRoute) {
      const tTitle = root.querySelector('[data-role="trace-title"]');
      const tStatus = root.querySelector('[data-role="trace-status"]');
      const tCopy = root.querySelector('[data-role="trace-copy"]');
      if (tTitle) {
        tTitle.textContent = selectedNodeId
          ? `NODE TRACE · ${activeRoutes.length} ROUTE${activeRoutes.length === 1 ? '' : 'S'}`
          : `ROUTE · ${primaryRoute.label.toUpperCase()}`;
      }
      if (tStatus) {
        tStatus.textContent = primaryRoute.status.toUpperCase();
        tStatus.className = `tag ${primaryRoute.status === 'blocked' ? 'orange' : primaryRoute.status === 'mitigated' ? 'ochre' : 'navy'}`;
      }
      if (tCopy) {
        tCopy.textContent =
          selectedNodeId && activeRoutes.length > 1
            ? activeRoutes.map((r) => `• ${r.consequence}`).join(' ')
            : primaryRoute.consequence;
      }

      const cPip = root.querySelector('[data-role="c-pip"]');
      if (cPip) cPip.className = `pip ${graph.blockedCount > 0 ? 'hot' : 'navy'}`;
      const cBlk = root.querySelector('[data-role="c-blocked"]');
      if (cBlk) {
        cBlk.textContent = graph.blockedCount > 0 ? `${graph.blockedCount} BLOCKED` : 'CLEAR';
        cBlk.className = `tag ${graph.blockedCount > 0 ? 'orange' : 'navy'}`;
      }
      const cRoute = root.querySelector('[data-role="c-route"]');
      if (cRoute) cRoute.textContent = primaryRoute.label;
    }
  };

  const stepRoute = (dir) => {
    const routes = store.getDependencyGraph().routes;
    if (!routes.length) return;
    selectedNodeId = null;
    const idx = Math.max(0, routes.findIndex((r) => r.id === selectedRouteId));
    selectedRouteId = routes[(idx + dir + routes.length) % routes.length].id;
    blip(620, 0.02, 'square', 0.025);
    renderState();
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'patchbay', opts)) return;

    const nodeBtn = e.target.closest('[data-pb-node]');
    if (nodeBtn) {
      const nid = nodeBtn.dataset.pbNode;
      selectedNodeId = selectedNodeId === nid ? null : nid;
      blip(680, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const cable = e.target.closest('[data-pb-route]');
    if (cable) {
      selectedNodeId = null;
      selectedRouteId = cable.dataset.pbRoute;
      blip(720, 0.02, 'square', 0.025);
      renderState();
      return;
    }

    const stepBtn = e.target.closest('[data-step-route]');
    if (stepBtn) {
      stepRoute(Number(stepBtn.dataset.stepRoute) || 1);
      return;
    }

    const inspectBtn = e.target.closest('[data-act="inspect-source"]');
    if (inspectBtn) {
      const graph = store.getDependencyGraph();
      const route = graph.routes.find((r) => r.id === selectedRouteId) || graph.routes[0];
      const inp = graph.inputs.find((n) => n.id === route?.from);
      if (inp?.sourceInstrument && typeof opts.onInspect === 'function') {
        opts.onInspect(inp.sourceInstrument);
      }
      blip(760, 0.025, 'square', 0.025);
    }
  };

  const onKeyDown = (e) => {
    const cable = e.target.closest('[data-pb-route]');
    if (!cable) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectedNodeId = null;
      selectedRouteId = cable.dataset.pbRoute;
      renderState();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepRoute(1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepRoute(-1);
    }
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      root.remove();
    },
  };
}

/* ==========================================================================
   10 · PROJECT MEMORY (Square Aluminium Tape-Reel Memory Bank — 12 Wind Reel)
   ========================================================================== */
export function mountProjectMemory(container, store, options = {}) {
  let opts = { compact: false, ...options };
  let draggingReel = false;
  let lastAngle = 0;
  let accumAngle = 0;

  const root = document.createElement('section');
  root.className = `w inst inst-memory${opts.compact ? ' is-compact' : ''}`;
  root.dataset.r = '12';
  root.dataset.instrument = 'memory';
  root.setAttribute('aria-label', '10 Project Memory');

  const getActiveEntry = () => {
    const state = store.getState();
    const list = state.memory;
    if (!list.length) return { entry: null, index: 0 };
    const idx = state.inspectedMemoryId
      ? list.findIndex((m) => m.id === state.inspectedMemoryId)
      : list.length - 1;
    const safeIdx = idx >= 0 ? idx : list.length - 1;
    return { entry: list[safeIdx], index: safeIdx };
  };

  const selectByIndex = (idx, fromUser = true) => {
    const list = store.getState().memory;
    if (!list.length) return;
    const clamped = Math.max(0, Math.min(list.length - 1, idx));
    const entry = list[clamped];
    store.inspectMemory(entry.id);
    if (fromUser) blip(460 + clamped * 65, 0.025, 'square', 0.03);
  };

  const buildShell = () => {
    root.innerHTML = `
      <header class="w-head">
        <div class="inst-code">
          <strong>10 · Memory</strong>
          <span data-role="head-rev">REV 04/04</span>
        </div>
        <div class="inst-head-right">
          ${renderPinBtn(store, 'memory')}
        </div>
      </header>

      <div class="grid inst-full-deck" data-nest>
        <div class="plate pm-reel-plate">
          <button type="button" class="pm-reel-btn" data-role="reel-btn" role="slider" aria-label="Wind tape reel to scrub revisions" aria-valuemin="1" aria-valuemax="4" aria-valuenow="4">
            <svg class="pm-reel-svg" viewBox="0 0 160 160" aria-hidden="true">
              <!-- Outer detent ring -->
              <circle cx="80" cy="80" r="74" fill="none" stroke="#b6bbc0" stroke-width="1.5"/>
              <g data-role="reel-ticks"></g>
              <!-- Static bevel carries depth; inner rotor turns cleanly -->
              <circle cx="80" cy="80" r="56" fill="#232629"/>
              <circle cx="80" cy="80" r="46" fill="none" stroke="#474c52" stroke-width="10" data-role="tape-ring"/>
              <g class="pm-reel-rotor" data-role="reel-rotor">
                <circle cx="80" cy="80" r="40" fill="#d8dce0" stroke="#8e9296" stroke-width="1.5"/>
                <!-- 3 machined flange cutouts -->
                <path d="M80 46 A34 34 0 0 1 109 63 L93 72 A16 16 0 0 0 80 64 Z" fill="#2d2f32"/>
                <path d="M109 97 A34 34 0 0 1 51 97 L67 88 A16 16 0 0 0 93 88 Z" fill="#2d2f32"/>
                <path d="M51 63 A34 34 0 0 1 80 46 L80 64 A16 16 0 0 0 67 72 Z" fill="#2d2f32"/>
                <!-- Hub & index marker -->
                <circle cx="80" cy="80" r="14" fill="#fbfbfc" stroke="#8e9296" stroke-width="1.5"/>
                <circle cx="80" cy="80" r="5" fill="#2d2f32"/>
                <rect x="78.5" y="42" width="3" height="12" rx="1.5" fill="#ee5a32"/>
              </g>
            </svg>
          </button>

          <div class="pm-rev-dots" data-role="rev-dots" role="group" aria-label="Revision detents"></div>
        </div>

        <div class="plate pm-glass-plate">
          <div class="bezel">
            <div class="glass pm-glass-inner">
              <div class="pm-rev-head">
                <span class="pm-rev-code" data-role="rev-code">REV 04 · T4</span>
                <span class="legend" style="display:inline-flex;align-items:center;gap:5px;color:#dfe4e8" data-role="rev-pin-state">
                  <i class="pip sm ochre" aria-hidden="true"></i>Pinned
                </span>
              </div>
              <div class="pm-rev-label" data-role="rev-label">Parallel training accepted</div>
              <p class="pm-rev-summary inst-selectable" data-role="rev-summary"></p>
              <div class="pm-diff-bar" data-role="diff-bar">
                <span>COMPARE VS LIVE</span>
                <span data-role="diff-text">MATCHES LIVE</span>
              </div>
            </div>
          </div>
        </div>

        <div class="plate pm-foot-plate">
          <button type="button" class="btn sm" data-act="snap"><span>+ Snapshot</span></button>
          <button type="button" class="btn dark sm" data-act="restore" data-role="restore-btn"><span>Restore as New Rev</span></button>
        </div>
      </div>

      <div class="grid inst-compact-deck" data-nest>
        <div class="plate inst-compact-row">
          <div class="inst-compact-stat">
            <svg width="26" height="26" viewBox="0 0 160 160" aria-hidden="true" style="flex:none">
              <circle cx="80" cy="80" r="72" fill="#232629"/>
              <g class="pm-reel-rotor" data-role="c-rotor">
                <circle cx="80" cy="80" r="56" fill="#d8dce0"/>
                <circle cx="80" cy="80" r="14" fill="#2d2f32"/>
                <rect x="76" y="28" width="8" height="24" rx="4" fill="#ee5a32"/>
              </g>
            </svg>
            <span class="tag navy" data-role="c-rev">REV 04/04</span>
            <span class="inst-compact-title" data-role="c-label">Parallel training accepted</span>
          </div>
          <div class="inst-compact-actions">
            <button type="button" class="inst-rcap" data-step-rev="-1" aria-label="Previous revision"><span>◀</span></button>
            <button type="button" class="inst-rcap" data-step-rev="1" aria-label="Next revision"><span>▶</span></button>
            <button type="button" class="inst-rcap dark" data-act="restore" title="Restore inspected revision as new rev" aria-label="Restore as new revision"><span>↻</span></button>
          </div>
        </div>
      </div>
    `;
    scheduleNest(root);
  };

  const renderState = () => {
    const state = store.getState();
    const list = state.memory;
    const { entry, index } = getActiveEntry();
    if (!entry) return;

    syncPinBtn(root, store, 'memory');

    const headRev = root.querySelector('[data-role="head-rev"]');
    if (headRev) headRev.textContent = `REV ${pad2(entry.rev)}/${pad2(list.length)}`;

    // Rotate SVG spool & update detent ticks
    const frac = list.length > 1 ? index / (list.length - 1) : 1;
    const deg = -135 + frac * 270;
    const rotor = root.querySelector('[data-role="reel-rotor"]');
    if (rotor) rotor.style.transform = `rotate(${deg}deg)`;
    const cRotor = root.querySelector('[data-role="c-rotor"]');
    if (cRotor) cRotor.style.transform = `rotate(${deg}deg)`;

    const tapeRing = root.querySelector('[data-role="tape-ring"]');
    if (tapeRing) tapeRing.setAttribute('stroke-width', String(6 + frac * 8));

    const ticksG = root.querySelector('[data-role="reel-ticks"]');
    if (ticksG) {
      ticksG.innerHTML = list
        .map((m, i) => {
          const f = list.length > 1 ? i / (list.length - 1) : 0.5;
          const a = (-135 + f * 270) * (Math.PI / 180);
          const x1 = (80 + Math.sin(a) * 66).toFixed(1);
          const y1 = (80 - Math.cos(a) * 66).toFixed(1);
          const x2 = (80 + Math.sin(a) * 74).toFixed(1);
          const y2 = (80 - Math.cos(a) * 74).toFixed(1);
          const active = i === index;
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${active ? '#ee5a32' : '#5b6065'}" stroke-width="${active ? 2.6 : 1.5}"/>`;
        })
        .join('');
    }

    const reelBtn = root.querySelector('[data-role="reel-btn"]');
    if (reelBtn) {
      reelBtn.setAttribute('aria-valuemin', '1');
      reelBtn.setAttribute('aria-valuemax', String(list.length));
      reelBtn.setAttribute('aria-valuenow', String(index + 1));
      reelBtn.setAttribute('aria-valuetext', `Revision ${entry.rev}: ${entry.label}`);
    }

    const dotsEl = root.querySelector('[data-role="rev-dots"]');
    if (dotsEl) {
      dotsEl.innerHTML = list
        .map(
          (m, i) =>
            `<button type="button" class="pm-rev-dot" data-rev-idx="${i}" aria-pressed="${i === index}">R${pad2(m.rev)}</button>`
        )
        .join('');
    }

    // Dark glass readout + Compare vs Live delta
    const codeEl = root.querySelector('[data-role="rev-code"]');
    if (codeEl) codeEl.textContent = `REV ${pad2(entry.rev)} · T${entry.turn || 1}`;
    const pinEl = root.querySelector('[data-role="rev-pin-state"]');
    if (pinEl) {
      pinEl.innerHTML = entry.pinned
        ? `<i class="pip sm ochre" aria-hidden="true"></i>Locked`
        : `<i class="pip sm gray" aria-hidden="true"></i>Log`;
    }
    const labEl = root.querySelector('[data-role="rev-label"]');
    if (labEl) labEl.textContent = entry.label;
    const sumEl = root.querySelector('[data-role="rev-summary"]');
    if (sumEl) sumEl.textContent = entry.summary;

    const cmp = store.compareWithMemory(entry.id);
    const diffEl = root.querySelector('[data-role="diff-text"]');
    let differs = false;
    if (cmp && diffEl) {
      const snapW = JSON.stringify(entry.snapshot.weights);
      const liveW = JSON.stringify(state.weights);
      const snapOv = JSON.stringify(entry.snapshot.overlaps);
      const liveOv = JSON.stringify(state.overlaps);
      differs =
        snapW !== liveW ||
        entry.snapshot.selectedOptionId !== state.selectedOptionId ||
        entry.snapshot.pilotShiftWeeks !== state.pilotShiftWeeks ||
        snapOv !== liveOv;

      if (!differs) {
        diffEl.textContent = 'MATCHES LIVE STATE';
        diffEl.style.color = 'var(--glass)';
      } else {
        const parts = [];
        if (cmp.leaderChanged) {
          parts.push(`${cmp.snapRankings[0].short} → ${cmp.liveRankings[0].short}`);
        } else {
          parts.push(`${cmp.snapRankings[0].short} ${cmp.snapRankings[0].score} vs ${cmp.liveRankings[0].score}`);
        }
        if (cmp.goLiveDeltaDays !== 0) {
          parts.push(`GO-LIVE ${cmp.goLiveDeltaDays > 0 ? '+' : ''}${cmp.goLiveDeltaDays}d`);
        }
        diffEl.textContent = parts.join(' · ');
        diffEl.style.color = 'var(--ochre-s)';
      }
    }

    root.querySelectorAll('[data-act="restore"]').forEach((btn) => {
      btn.disabled = !differs;
      btn.classList.toggle('dark', differs);
      btn.classList.remove('orange');
    });

    // Compact
    const cRev = root.querySelector('[data-role="c-rev"]');
    if (cRev) cRev.textContent = `REV ${pad2(entry.rev)}/${pad2(list.length)}`;
    const cLab = root.querySelector('[data-role="c-label"]');
    if (cLab) cLab.textContent = entry.label;
  };

  const getPointerAngle = (e, el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const onPointerDown = (e) => {
    const reel = e.target.closest('[data-role="reel-btn"]');
    if (!reel) return;
    if (e.button !== undefined && e.button !== 0) return;
    draggingReel = true;
    lastAngle = getPointerAngle(e, reel);
    accumAngle = 0;
    reel.focus({ preventScroll: true });
    if (reel.setPointerCapture) {
      try { reel.setPointerCapture(e.pointerId); } catch {}
    }
  };

  const onPointerMove = (e) => {
    if (!draggingReel) return;
    const reel = root.querySelector('[data-role="reel-btn"]');
    if (!reel) return;
    const ang = getPointerAngle(e, reel);
    let delta = ang - lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    lastAngle = ang;
    accumAngle += delta;

    const stepRad = 0.52; // ~30 deg per revision detent
    if (Math.abs(accumAngle) >= stepRad) {
      const dir = Math.sign(accumAngle);
      accumAngle -= dir * stepRad;
      const { index } = getActiveEntry();
      selectByIndex(index + dir, true);
    }
  };

  const onPointerUp = () => {
    draggingReel = false;
  };

  const onWheel = (e) => {
    if (!e.target.closest('[data-role="reel-btn"]')) return;
    e.preventDefault();
    const { index } = getActiveEntry();
    selectByIndex(index + (e.deltaY > 0 ? 1 : -1), true);
  };

  const onKeyDown = (e) => {
    if (!e.target.closest('[data-role="reel-btn"]')) return;
    const list = store.getState().memory;
    const { index } = getActiveEntry();
    let target = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') target = index + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') target = index - 1;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = list.length - 1;
    if (target === null) return;
    e.preventDefault();
    selectByIndex(target, true);
  };

  const onClick = (e) => {
    if (handlePinClick(e, store, 'memory', opts)) return;

    const revDot = e.target.closest('[data-rev-idx]');
    if (revDot) {
      selectByIndex(Number(revDot.dataset.revIdx), true);
      return;
    }

    const stepRev = e.target.closest('[data-step-rev]');
    if (stepRev) {
      const { index } = getActiveEntry();
      selectByIndex(index + Number(stepRev.dataset.stepRev), true);
      return;
    }

    const snapBtn = e.target.closest('[data-act="snap"]');
    if (snapBtn) {
      const entry = store.commitSnapshot();
      store.inspectMemory(entry.id);
      blip(780, 0.035, 'square', 0.03);
      return;
    }

    const restoreBtn = e.target.closest('[data-act="restore"]');
    if (restoreBtn && !restoreBtn.disabled) {
      const { entry } = getActiveEntry();
      if (!entry) return;
      store.restoreSnapshot(entry.id);
      arp([440, 554.4, 659.3], 55);
    }
  };

  container.innerHTML = '';
  container.appendChild(root);
  buildShell();
  renderState();

  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  root.addEventListener('wheel', onWheel, { passive: false });
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('click', onClick);
  const unsub = store.subscribe(renderState);

  const setCompact = (flag) => {
    opts.compact = Boolean(flag);
    root.classList.toggle('is-compact', opts.compact);
    scheduleNest(root);
  };

  return {
    update(nextOpts) {
      if (nextOpts && typeof nextOpts.compact === 'boolean') setCompact(nextOpts.compact);
      renderState();
    },
    setCompact,
    destroy() {
      unsub();
      root.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('click', onClick);
      root.remove();
    },
  };
}

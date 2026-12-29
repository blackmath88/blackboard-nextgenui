/* ==========================================================================
   PANEL / Teenage Wasteboard · Mission 06 ("Return to Instruments")
   Quiet Local Review Feedback Component (Zero-Dependency Pure ESM)
   Storage key: `bb-m06-feedback-v1` (strictly isolated from Studio feedback).
   Exports:
     - STORAGE_KEY
     - loadFeedback(), saveFeedback(data), getFeedbackSummary()
     - renderFeedbackBar(specimenId, label)
     - wireFeedbackBars(root)
     - updateFeedbackBadges(root)
     - exportFeedbackJson(), copyFeedbackJson(), openFeedbackModal()
   ========================================================================== */

export const STORAGE_KEY = 'bb-m06-feedback-v1';

const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined';
let memoryFallback = { version: 1, updatedAt: null, items: {} };

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function currentPageTag() {
  if (!HAS_DOM) return 'unknown';
  return (
    document.documentElement.dataset.page ||
    (window.location && window.location.pathname.split('/').pop()) ||
    'index.html'
  );
}

export function loadFeedback() {
  if (!HAS_DOM) return memoryFallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, updatedAt: null, items: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.items !== 'object') {
      return { version: 1, updatedAt: null, items: {} };
    }
    return parsed;
  } catch {
    return memoryFallback;
  }
}

export function saveFeedback(data) {
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    items: data.items || {},
  };
  memoryFallback = payload;
  if (HAS_DOM) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore private-mode storage quota errors.
    }
  }
  return payload;
}

export function isItemPopulated(item) {
  if (!item) return false;
  return Boolean(item.verdict || item.favourite || (item.comment && item.comment.trim().length > 0));
}

export function getFeedbackSummary(data = loadFeedback()) {
  const entries = Object.values(data.items || {}).filter(isItemPopulated);
  return {
    total: entries.length,
    keep: entries.filter((x) => x.verdict === 'keep').length,
    improve: entries.filter((x) => x.verdict === 'improve').length,
    reject: entries.filter((x) => x.verdict === 'reject').length,
    favourite: entries.filter((x) => x.favourite).length,
    commented: entries.filter((x) => x.comment && x.comment.trim().length > 0).length,
  };
}

export function exportFeedbackJson() {
  const data = loadFeedback();
  const items = Object.values(data.items || {})
    .filter(isItemPopulated)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((item) => ({
      id: item.id,
      label: item.label || undefined,
      page: item.page || undefined,
      verdict: item.verdict || undefined,
      favourite: item.favourite ? true : undefined,
      comment: item.comment && item.comment.trim() ? item.comment.trim() : undefined,
      updatedAt: item.updatedAt || undefined,
    }));

  return JSON.stringify(
    {
      mission: '06-return-to-instruments',
      storageKey: STORAGE_KEY,
      exportedAt: new Date().toISOString(),
      counts: getFeedbackSummary(data),
      items,
    },
    null,
    2
  );
}

export async function copyFeedbackJson() {
  const json = exportFeedbackJson();
  if (!HAS_DOM) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(json);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = json;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function renderFeedbackBar(specimenId, label = '') {
  const safeId = escapeAttr(specimenId);
  const safeLabel = escapeAttr(label || specimenId);
  return (
    `<div class="m6-fb" data-fb-id="${safeId}" data-fb-label="${safeLabel}" role="region" aria-label="Review feedback for ${safeLabel}">` +
      `<span class="m6-fb-id">${safeId}</span>` +
      `<div class="m6-fb-group" role="group" aria-label="Verdict for ${safeLabel}">` +
        `<button type="button" class="m6-fb-btn" data-fb-verdict="keep" aria-pressed="false"><i class="pip dark" aria-hidden="true"></i>Keep</button>` +
        `<button type="button" class="m6-fb-btn" data-fb-verdict="improve" aria-pressed="false"><i class="pip ochre" aria-hidden="true"></i>Improve</button>` +
        `<button type="button" class="m6-fb-btn" data-fb-verdict="reject" aria-pressed="false"><i class="pip hot" aria-hidden="true"></i>Reject</button>` +
        `<button type="button" class="m6-fb-btn" data-fb-fav="true" aria-pressed="false"><i class="pip gray" aria-hidden="true"></i>Favourite</button>` +
      `</div>` +
      `<input type="text" class="m6-fb-input" data-fb-comment aria-label="Note for ${safeLabel}" placeholder="Quick review note for ${safeLabel}…">` +
    `</div>`
  );
}

export function updateFeedbackBadges(root = HAS_DOM ? document : null) {
  if (!HAS_DOM || !root) return;
  const summary = getFeedbackSummary();
  root.querySelectorAll('[data-fb-count]').forEach((el) => {
    el.textContent = String(summary.total);
    el.dataset.nonzero = String(summary.total > 0);
    el.title = `Keep ${summary.keep} · Improve ${summary.improve} · Reject ${summary.reject} · Fav ${summary.favourite}`;
  });
}

function paintBar(bar, item) {
  const verdict = item?.verdict || null;
  const fav = Boolean(item?.favourite);
  bar.querySelectorAll('[data-fb-verdict]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.fbVerdict === verdict));
  });
  const favBtn = bar.querySelector('[data-fb-fav]');
  if (favBtn) favBtn.setAttribute('aria-pressed', String(fav));
  const input = bar.querySelector('[data-fb-comment]');
  if (input && document.activeElement !== input) {
    input.value = item?.comment || '';
  }
}

let modalEl = null;

function ensureModal() {
  if (!HAS_DOM) return null;
  if (modalEl && document.body.contains(modalEl)) return modalEl;

  const scrim = document.createElement('div');
  scrim.className = 'm6-fb-scrim';
  scrim.setAttribute('role', 'dialog');
  scrim.setAttribute('aria-modal', 'true');
  scrim.setAttribute('aria-label', 'Mission 06 Feedback JSON Export');
  scrim.innerHTML =
    `<div class="m6-fb-dlg">` +
      `<div class="m6-fb-dlg-grid">` +
        `<header class="plate m6-fb-dlg-head">` +
          `<span class="legend">Mission 06 Review Feedback · JSON Export</span>` +
          `<button type="button" class="m6-pill-btn" data-fb-modal="close">Close</button>` +
        `</header>` +
        `<div class="plate m6-fb-dlg-body">` +
          `<span class="legend dim" data-fb-modal-meta></span>` +
          `<textarea readonly aria-label="Feedback JSON"></textarea>` +
        `</div>` +
        `<footer class="plate m6-fb-dlg-foot">` +
          `<div class="row" style="gap:8px">` +
            `<button type="button" class="btn navy sm" data-fb-modal="copy"><span>Copy JSON</span></button>` +
            `<button type="button" class="btn sm" data-fb-modal="download"><span>Download .json</span></button>` +
          `</div>` +
          `<button type="button" class="btn ghost sm" data-fb-modal="clear"><span>Clear all</span></button>` +
        `</footer>` +
      `</div>` +
    `</div>`;

  scrim.addEventListener('click', async (e) => {
    if (e.target === scrim) {
      scrim.classList.remove('open');
      return;
    }
    const act = e.target.closest('[data-fb-modal]')?.dataset.fbModal;
    if (!act) return;
    if (act === 'close') {
      scrim.classList.remove('open');
    } else if (act === 'copy') {
      const ok = await copyFeedbackJson();
      const btnSpan = scrim.querySelector('[data-fb-modal="copy"] span');
      if (btnSpan) {
        btnSpan.textContent = ok ? 'Copied' : 'Select & Copy';
        setTimeout(() => { btnSpan.textContent = 'Copy JSON'; }, 1400);
      }
    } else if (act === 'download') {
      const blob = new Blob([exportFeedbackJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'blackboard-mission-06-feedback.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (act === 'clear') {
      saveFeedback({ version: 1, items: {} });
      wireFeedbackBars(document);
      openFeedbackModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && scrim.classList.contains('open')) {
      scrim.classList.remove('open');
    }
  });

  document.body.appendChild(scrim);
  modalEl = scrim;
  return modalEl;
}

export function openFeedbackModal() {
  if (!HAS_DOM) return;
  const scrim = ensureModal();
  if (!scrim) return;
  const summary = getFeedbackSummary();
  const meta = scrim.querySelector('[data-fb-modal-meta]');
  if (meta) {
    meta.textContent = `${summary.total} rated · Keep ${summary.keep} · Improve ${summary.improve} · Reject ${summary.reject} · Favourite ${summary.favourite}`;
  }
  const ta = scrim.querySelector('textarea');
  if (ta) ta.value = exportFeedbackJson();
  scrim.classList.add('open');
  scrim.querySelector('[data-fb-modal="copy"]')?.focus();
}

export function wireFeedbackBars(root = HAS_DOM ? document : null) {
  if (!HAS_DOM || !root) return;

  const hydrateAll = () => {
    const data = loadFeedback();
    root.querySelectorAll('[data-fb-id]').forEach((bar) => {
      paintBar(bar, data.items[bar.dataset.fbId]);
    });
    updateFeedbackBadges(document);
  };

  root.querySelectorAll('[data-fb-id]').forEach((bar) => {
    if (bar.dataset.fbWired === 'true') return;
    bar.dataset.fbWired = 'true';

    const id = bar.dataset.fbId;
    const label = bar.dataset.fbLabel || id;

    const mutate = (updater) => {
      const data = loadFeedback();
      const prev = data.items[id] || {
        id,
        label,
        verdict: null,
        favourite: false,
        comment: '',
        page: currentPageTag(),
        updatedAt: null,
      };
      const next = { ...prev, label, page: currentPageTag(), updatedAt: new Date().toISOString() };
      updater(next);
      if (isItemPopulated(next)) {
        data.items[id] = next;
      } else {
        delete data.items[id];
      }
      saveFeedback(data);
      paintBar(bar, data.items[id]);
      updateFeedbackBadges(document);
    };

    bar.addEventListener('click', (e) => {
      const vBtn = e.target.closest('[data-fb-verdict]');
      if (vBtn) {
        const val = vBtn.dataset.fbVerdict;
        mutate((item) => {
          item.verdict = item.verdict === val ? null : val;
        });
        return;
      }
      const fBtn = e.target.closest('[data-fb-fav]');
      if (fBtn) {
        mutate((item) => {
          item.favourite = !item.favourite;
        });
      }
    });

    const input = bar.querySelector('[data-fb-comment]');
    if (input) {
      input.addEventListener('input', () => {
        mutate((item) => {
          item.comment = input.value;
        });
      });
    }
  });

  // Wire global export/copy buttons in review nav shells once
  root.querySelectorAll('[data-fb-export]').forEach((btn) => {
    if (btn.dataset.fbWired === 'true') return;
    btn.dataset.fbWired = 'true';
    btn.addEventListener('click', () => openFeedbackModal());
  });

  root.querySelectorAll('[data-fb-copy]').forEach((btn) => {
    if (btn.dataset.fbWired === 'true') return;
    btn.dataset.fbWired = 'true';
    btn.addEventListener('click', async () => {
      const ok = await copyFeedbackJson();
      const orig = btn.textContent;
      btn.textContent = ok ? 'Copied JSON' : 'Copy failed';
      setTimeout(() => { btn.textContent = orig; }, 1400);
    });
  });

  if (!window.__m6FeedbackStorageBound) {
    window.__m6FeedbackStorageBound = true;
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) hydrateAll();
    });
  }

  hydrateAll();
}

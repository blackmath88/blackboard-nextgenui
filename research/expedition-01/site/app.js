import {
  boundary,
  vignette,
  fixture,
  compare,
  valid,
  labels,
  names,
  project,
  reply,
  permitted,
  presentation,
  profiles,
  reverse,
} from './contract.js'
const $ = (s) => document.querySelector(s)
const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const button = (action, text, cls = '', state = '') =>
  `<button data-act="${action}" class="${cls}" ${state}>${text}</button>`
const link = (id, text, cls = '') =>
  `<a class="${cls}" href="${id.includes('/') ? id : '#' + id}">${text}</a>`
const studies = {
  beside: ['Beside', 'Keep a comparison in reach while the conversation continues.'],
  surround: ['Surround', 'Pin an instrument and move the discussion to another topic.'],
  inline: ['Inline', 'Change the live answer and compare it with the original.'],
  canvas: ['Canvas', 'Arrange the related evidence and scores in space.'],
  document: ['Living document', 'Turn a discussion into a brief that changes with the evidence.'],
  room: ['Project room', 'Continue a second conversation from a shared decision.'],
}
const groups = [
  ['Field studies', { start: 'Start here', languages: 'Visual languages', evaluation: 'Evaluation' }],
  ['Six experiences', Object.fromEntries(Object.entries(studies).map(([id, [name]]) => [id, name]))],
  [
    'Scenarios',
    {
      conversation: 'Empty conversation',
      journey: 'Summer journey',
      technology: 'A request in flight',
      evidence: 'Source withdrawal',
      project: 'Project timeline',
      'visualization/#report': 'Report builder',
    },
  ],
  [
    'Laboratory',
    {
      'visualization/': 'Visual library',
      'motion/': 'Explanations',
      preferences: 'Preferences',
      architecture: 'Architecture',
    },
  ],
]
const titles = Object.assign(
  { neutral: 'Neutral', editorial: 'Editorial', instruments: 'Instruments' },
  ...groups.map((g) => g[1]),
)
const drafts = new Map()
const fresh = () => ({
  values: fixture,
  rev: 0,
  events: [],
  decisions: [],
  threads: [[], [], []],
  thread: 0,
  share: true,
  hidden: false,
  pinned: false,
  opened: false,
  profile: 'Visual',
  prefs: {},
  notes: '',
  style: 'Auto',
  train: 60,
  quiet: true,
  place: 1,
  positions: [
    [5, 10],
    [53, 23],
    [9, 58],
  ],
  topic: false,
})
const key = 'blackboard-review-v1'
const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
let width = 42
let st = load(key, fresh()),
  feedback = load(key + '.notes', {}),
  route,
  preview = false,
  mode = '',
  zoom = 1
function sound(s) {
  return (
    valid(s?.values) &&
    Number.isSafeInteger(s.rev) &&
    s.events?.length === s.rev &&
    Array.isArray(s.events) &&
    s.events.every(
      (e) => Number.isSafeInteger(e?.rev) && valid(e.before) && valid(e.after) && typeof e.text === 'string',
    ) &&
    Array.isArray(s.decisions) &&
    s.decisions.every((d) => valid(d?.values) && Number.isSafeInteger(d.rev)) &&
    Array.isArray(s.threads) &&
    s.threads.length === 3 &&
    s.threads.every(
      (t) =>
        Array.isArray(t) &&
        t.every(
          (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((v) => typeof v === 'string'),
        ),
    ) &&
    [0, 1].includes(s.thread) &&
    Object.hasOwn(profiles, s.profile) &&
    typeof s.profile === 'string' &&
    typeof s.prefs === 'object' &&
    s.prefs !== null &&
    Object.keys(s.prefs).every((k) => ['figure', 'evidence', 'motion'].includes(k)) &&
    ['Auto', 'Neutral', 'Editorial', 'Instruments'].includes(s.style) &&
    Number.isInteger(s.train) &&
    s.train >= 30 &&
    s.train <= 100 &&
    [0, 1, 2].includes(s.place) &&
    Array.isArray(s.positions) &&
    s.positions.length === 3 &&
    s.positions.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  )
}
if (!sound(st)) st = fresh()
if (
  !feedback ||
  typeof feedback !== 'object' ||
  Object.values(feedback).some((f) => !f || typeof f.verdict !== 'string' || typeof f.note !== 'string')
)
  feedback = {}
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(st))
    localStorage.setItem(key + '.notes', JSON.stringify(feedback))
  } catch {
    $('#crumb').textContent = 'Storage unavailable • this tab only'
  }
}
function change(values, text, undoOf = null) {
  if (!valid(values)) return
  st.events.push({ rev: ++st.rev, before: st.values, after: values, text, undoOf })
  st.values = values
  preview = false
  $('#notice').textContent = text + ' ' + compare(values).reason
}
function heading(kicker, title, body = '') {
  return `<div class="eyebrow">${kicker}</div><h1>${title}</h1>${body ? `<p class="lede">${body}</p>` : ''}`
}
const rows = (items) =>
  Object.entries(items)
    .map(([id, [title, subtitle]], i) =>
      link(
        id,
        `<span>0${i + 1}</span>${items === studies ? vignette(i) : ''}<b>${title}</b><span>${subtitle}</span><b>↗</b>`,
        'list',
      ),
    )
    .join('')
const field = (label, values, current, act) =>
  `<label>${label} <select data-field="${act}">${values.map((x) => `<option ${x === current ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`
const choice = (action, label, checked) =>
  `<label class="check"><input type="checkbox" data-field="${action}" ${checked ? 'checked' : ''}> ${label}</label>`
const outcome = () => compare(st.values)
const settings = () => presentation(st.profile, st.prefs)
function chart() {
  const { scores, reason } = outcome(),
    [p, q, a, b, c, d] = st.values
  if (!p && !q) return '<p role="status">No score. Set at least one weight above zero.</p>'
  if (settings().figure === 'Text')
    return `<p>${reason} Old Mill scores ${scores[0]} and Harbour Hall scores ${scores[1]} out of 100.</p>`
  if (settings().figure === 'Table')
    return `<table><thead><tr><th>Venue</th><th>Price ×${p}</th><th>Quiet ×${q}</th><th>Score</th></tr></thead><tbody><tr><th>Old Mill</th><td>${a}</td><td>${b}</td><td>${scores[0]}</td></tr><tr><th>Harbour Hall</th><td>${c}</td><td>${d}</td><td>${scores[1]}</td></tr></tbody></table>`
  return `<div class="chart">${scores.map((score, i) => `<div class="bar"><div class="line"><strong>${names[i]}</strong><b>${score}</b></div><div class="track" aria-hidden="true"><i style="width:${(20 * st.values[2 + 2 * i] * p) / (p + q)}%"></i><i style="width:${(20 * st.values[3 + 2 * i] * q) / (p + q)}%"></i></div></div>`).join('')}<div class="legend"><i></i>Price<i></i>Quiet<span>Points out of 100</span></div></div>`
}
const range = (i) =>
  `<label class="range">${labels[i]}<input aria-label="${labels[i]}" type="range" min="${i < 2 ? 0 : 1}" max="${i < 2 ? 3 : 5}" value="${st.values[i]}" data-value="${i}"><output>${i < 2 ? '×' : ''}${st.values[i]}</output></label>`
function controls() {
  return `<div class="controls">${range(0)}${range(1)}</div><details id="ratings" ${settings().evidence ? 'open' : ''}><summary>Ratings & calculation</summary>${[2, 3, 4, 5].map(range).join('')}<p>Synthetic venue survey · 1–5, higher is better. Multiply each rating by its priority, divide the sum by total priority and multiply by 20. Scores are rounded for display.</p></details>`
}
function options() {
  if (!preview) return ''
  const choices = reverse(st.values)
  return `<div class="alternatives"><strong>${choices.length ? 'Closest reversal · ' + choices[0].distance + ' steps' : 'No strict reversal from these scores'}</strong><p>Preview only. Apply a pair of weights to your draft.</p>${choices.map(({ p, q }) => button('apply:' + p + q, `Price ×${p} · Quiet ×${q} →`)).join('')}${button('discard', 'Discard')}</div>`
}
function lastEdit() {
  const undone = new Set(st.events.map((e) => e.undoOf))
  return st.events.findLast((e) => !e.undoOf && !undone.has(e.rev) && String(e.before) !== String(e.after))
}
const latest = () => st.decisions.at(-1)
const record = () =>
  `<section class="record"><div class="eyebrow">Accepted decision</div>${latest() ? `<h3>${compare(latest().values).winner}</h3><p>Revision ${latest().rev} · Price ×${latest().values[0]} · Quiet ×${latest().values[1]}<br>${compare(latest().values).reason}</p>${button('restore', 'Restore as draft')}` : '<p>No decision yet. Choose Accept winner to keep a result while you try other priorities.</p>'}</section>`
const history = () =>
  `<details id="history"><summary>Revision history (${st.events.length})</summary>${
    st.events
      .slice()
      .reverse()
      .map((e) => `<p>r${e.rev} · ${esc(e.text)} ${button('recover:' + e.rev, 'Revisit')}</p>`)
      .join('') || '<p>Start by adjusting a priority.</p>'
  }</details>`
function instrument(short = false) {
  const saved = String(latest()?.values) === String(st.values)
  return `<section class="instrument"><div class="line"><div class="eyebrow">Venue study &nbsp; / &nbsp; ${saved ? 'Accepted' : 'Draft'} · r${st.rev}</div>${short ? '' : button('hide', 'Close')}</div><div data-chart>${chart()}</div>${controls()}<h3 data-reason>${outcome().reason}</h3><div class="row">${button('reverse', 'Find reversal')}${button('undo', 'Undo', '', lastEdit() ? '' : 'disabled')}${button('accept', saved ? 'Accepted' : 'Accept winner', 'primary', !names.includes(outcome().winner) || saved ? 'disabled' : '')}</div>${options()}</section>`
}
function thread() {
  return st.threads[route === 'conversation' ? 2 : route === 'room' ? st.thread : 0]
}
function turns() {
  return `<div class="turns">${thread()
    .map(([user, answer]) => `<p class="bubble">${esc(user)}</p><p>${esc(answer)}</p>`)
    .join('')}</div>`
}
function composer() {
  return `<form id="ask"><label for="question">Local replies · venue questions only</label><div class="row"><input id="question" autocomplete="off" required maxlength="240" placeholder="Ask about the venues…"><button class="primary">Ask</button></div></form><div class="row">${button('why', 'Why did it change?', 'text')}${choice('share', 'Use draft', st.share)}</div>`
}
function intro() {
  if (route === 'room' && st.thread === 1)
    return `<p class="bubble">Which room should the crew prepare?</p><p>${latest() ? 'The project chose ' + compare(latest().values).winner + ' at revision ' + latest().rev + '. The working comparison can still change.' : 'There is no accepted venue. Keep the crew on standby.'}</p>`
  return `<p class="bubble">Where should we hold the concert?</p><p>Old Mill started ahead, 80 to 60. How much does a quiet room matter?</p>`
}
function chat() {
  return `<section class="chat">${intro()}${turns()}${composer()}${st.hidden && route !== 'canvas' ? button('show', 'Reopen comparison') : ''}</section>`
}
function documentStudy() {
  return `<article class="paper"><div class="line">Concert series &nbsp; / &nbsp; Venue brief <div class="row">${button('read', mode === 'read' ? 'Edit' : 'Read')}${button('present', mode === 'present' ? 'Edit' : 'Present')}${button('print', 'Print / PDF')}</div></div>
 ${heading('01 &nbsp; / &nbsp; Site selection', 'How much is a quiet room worth?', '“Where should we hold the concert?” Two rooms have made the shortlist. The survey rates each on affordability and quiet.')}
 <div class="articleGrid"><div>
 <figure><figcaption>Fig. 1 &nbsp; / &nbsp; The cost of quiet</figcaption><div data-chart>${chart()}</div><div class="edit">${controls()}</div></figure>
 <h2 data-reason>${outcome().reason}</h2>
 <p>At equal priority, Old Mill and Harbour Hall score ${(st.values[2] + st.values[3]) * 10} and ${(st.values[4] + st.values[5]) * 10}. ${st.values[0] + st.values[1] ? 'Price carries ' + Math.round((100 * st.values[0]) / (st.values[0] + st.values[1])) + '% of your current comparison.' : 'No priority is active.'}</p>
 <div class="row edit">${button('reverse', 'Find reversal')}${button('equal', 'Give both equal weight')}${button('undo', 'Undo', '', lastEdit() ? '' : 'disabled')}${button('accept', String(latest()?.values) === String(st.values) ? 'Accepted' : 'Accept winner', 'primary', names.includes(outcome().winner) && String(latest()?.values) !== String(st.values) ? '' : 'disabled')}${options()}</div>
 </div><aside>${record()}<div class="edit">${history()}${turns()}${composer()}</div></aside></div>${boundary(st.values)}</article>`
}
function canvas() {
  return `<div class="work"><div><div class="row">${button('out', '−')}${Math.round(zoom * 100)}% ${button('in', '+')}${button('arrange', 'Arrange')}</div><div class="compactCanvas">${[0, 1].map((i) => range(i).replace('data-value', 'data-mirror')).join('')}<p>${outcome().reason}</p><small>Swipe across the board to explore all three sheets.</small></div><div class="map"><div class="plane" style="--scale:${zoom}">
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[0, 2].map((i) => `<line x1="${st.positions[i][0] + 16}" y1="${st.positions[i][1] + 9}" x2="${st.positions[1][0] + 16}" y2="${st.positions[1][1] + 9}" stroke="currentColor" stroke-width=".35"/>`).join('')}</svg>
 ${['Survey', 'Priorities', 'Draft scores'].map((label, i) => `<section style="left:${st.positions[i][0]}%;top:${st.positions[i][1]}%"><button data-drag="${i}" aria-label="Move ${label} with arrow keys">⠿ &nbsp; ${label}</button>${[`<div class="survey"><b>Venue</b><b>Price</b><b>Quiet</b><span>Old Mill</span><span>${st.values[2]}</span><span>${st.values[3]}</span><span>Harbour Hall</span><span>${st.values[4]}</span><span>${st.values[5]}</span></div><small>1–5 · Higher is better</small>`, range(0) + range(1), `<p>Old Mill · ${outcome().scores[0] ?? '–'}<br>Harbour Hall · ${outcome().scores[1] ?? '–'}</p><strong>${outcome().reason}</strong>`][i]}</section>`).join('')}</div></div><small>Drag headings or use arrow keys to move the sheets.</small></div><div class="canvasTalk">${chat()}<div class="row canvasActions">${button('reverse', 'Find reversal')}${button('undo', 'Undo', '', lastEdit() ? '' : 'disabled')}${button('accept', 'Accept winner', 'primary', names.includes(outcome().winner) && String(st.values) !== String(latest()?.values) ? '' : 'disabled')}</div>${options()}${record()}</div></div>`
}
function experience() {
  const visible = !st.hidden ? instrument() : ''
  if (route === 'document') return documentStudy()
  if (route === 'canvas') return canvas()
  if (route === 'surround')
    return `<div class="orbit"><aside>${record()}${button('pin', st.pinned ? 'Unpin comparison' : 'Pin comparison')}${button('topic', st.topic ? 'Return to venues' : 'Discuss timing')}${st.topic ? '<p>Sound check at 18:00. Doors at 19:00.</p>' : ''}</aside>${chat()}${st.topic && !st.pinned ? '' : visible}</div>`
  if (route === 'inline')
    return `<div class="stream">${intro()}${visible || button('show', 'Reopen comparison')}${turns()}${composer()}${record()}</div>`
  if (route === 'room')
    return `<div class="project-room"><aside><h2>Concert</h2>${['Venue choice', 'Production'].map((x, i) => button('thread:' + i, x, st.thread === i ? 'primary' : '')).join('')}${record()}${history()}<label>Private note<textarea maxlength="500" id="note">${esc(st.notes)}</textarea></label><small>Excluded from replies</small></aside>${chat()}${visible}</div>`
  return `<label class="resize">Conversation width <input type="range" min="29" max="54" value="${width}" data-field="width"></label><div class="split" style="--split:${width}%"><div>${chat()}${record()}${history()}</div><div>${visible}</div></div>`
}

const houses = [
  ['Beech', 35, 2, 39, 40],
  ['Reed', 55, 4, 73, 20],
  ['Dune', 85, 5, 20, 12],
]
function journey() {
  const ok = ([, mins, level]) => mins <= st.train && (!st.quiet || level >= 4)
  const eligible = houses.filter(ok)
  return `${heading('Summer journey · synthetic', 'A quiet house near Copenhagen', '“How far do we need to travel for a quiet week?”')}<div class="work"><div class="region"><svg viewBox="0 0 100 65" aria-label="Illustrative rail connections" role="img"><path d="M56 65 Q80 57 80 45T92 20L98 0H0V65" fill="#e0ebe6"/>${houses.map(([, , , x, y], i) => `<path d="M61 54 L${x} ${y}" stroke="${ok(houses[i]) ? '#335aac' : '#757b80'}" stroke-width=".6" stroke-dasharray="${ok(houses[i]) ? 'none' : '1 1'}"/>`).join('')}</svg><b>Copenhagen</b>${houses.map(([name, , , x, y], i) => `<button data-act="place:${i}" style="left:${x}%;top:${(y / 65) * 100}%" class="${st.place === i ? 'primary' : ''}">${name}</button>`).join('')}</div>
 <section><label>Maximum rail time · ${st.train} min<input type="range" min="30" max="100" step="1" value="${st.train}" data-field="train"></label>${choice('quiet', 'Quiet only · at least 4/5', st.quiet)}
 <h2>${eligible.length} of 3 match</h2>${houses.map((h, i) => `<div class="line">${button('place:' + i, h[0], 'text')}<span>${h[1]} min · ${h[2]}/5 · ${ok(h) ? 'In' : 'Out'}</span></div>`).join('')}<p>${houses[st.place][0]} ${ok(houses[st.place]) ? 'meets both current requirements.' : houses[st.place][1] > st.train ? 'needs a longer journey.' : 'falls below your quiet threshold.'}</p><small>Illustrative locations and travel times</small><p><a href="visualization/#place">Explore the travel diagrams ↗</a></p></section></div>`
}
const maps = {
  technology: [
    'A request in flight',
    'Trace a request, restart a Worker and inspect which state survives.',
    'motion/',
  ],
  evidence: [
    'What did we lose?',
    'Withdraw a source and revisit the evidence behind a claim.',
    'visualization/#evidence',
  ],
  project: [
    'What is holding us up?',
    'Trace the plan from dependencies to a timeline and supporting evidence.',
    'visualization/#project',
  ],
}
const path = [
  ['document', 'Read the brief. Choose a square below the first figure, then ask why.'],
  ['beside', 'Find the nearest reversal. Apply one pair of weights and accept the winner.'],
  ['room', 'Switch to Production. Can you tell which decision the crew should use?'],
  ['languages', 'Try the same change on fresh values. Compare a sheet with an article.'],
  ['evaluation', 'Review your reactions and save a local copy.'],
]
let guided = false
function guide() {
  if (!guided) return ''
  const i = path.findIndex(([id]) => id === route)
  if (i < 0) return ''
  const next = path[i + 1]
  return `<aside class="guide"><div><b>Walkthrough · ${i + 1} of ${path.length}</b> ${path[i][1]}</div><div class="row">${next ? link(next[0], 'Next →') : ''}${button('stopGuide', next ? 'Exit' : 'Finish', 'text')}</div></aside>`
}
function page() {
  if (route in studies)
    return `<div class="toolbar">${field(
      'Experience',
      Object.values(studies).map((s) => s[0]),
      studies[route][0],
      'study',
    )}${field('Language', ['Auto', 'Neutral', 'Editorial', 'Instruments'], st.style, 'style')}</div>${experience()}`
  if (route in maps) {
    const [title, copy, target] = maps[route]
    return heading('Interactive scenario', title, copy) + link(target, 'Open laboratory ↗', 'primary')
  }
  switch (route) {
    case 'journey':
      return journey()
    case 'start':
      return `<div class="cover"><section>${heading('Expedition 01 &nbsp; / &nbsp; Field studies', 'A conversation you can change.', '“Where should we hold the concert?”')}<p>The cheaper room led at the start. Give quiet more weight, then ask why the result changed.</p>${link('document', 'Open the living brief →', 'primary')} ${button('guide', 'Guide me', 'text')}<p><small>Synthetic examples · Local replies · No sign-in</small></p></section><div class="sample"><div class="eyebrow">Try it &nbsp; / &nbsp; Change a priority</div><div data-chart>${chart()}</div>${range(0)}${range(1)}<p data-reason>${outcome().reason}</p></div></div><div class="line"><h2>Six ways to work</h2>${link('evaluation', 'Compare all →')}</div>${rows(studies)}`
    case 'languages':
      return (
        heading(
          'Visual languages',
          'Same question, different tools.',
          'Change the shared draft here, or open a standalone study below. Each begins at 80–60 and resets when you leave.',
        ) +
        field(
          'Language',
          ['Neutral', 'Editorial', 'Instruments'],
          st.style === 'Auto' ? 'Neutral' : st.style,
          'style',
        ) +
        `<div class="work">${instrument(true)}<aside>${rows({ neutral: ['Neutral', 'Drag along the priority plot. Can you still find the approved scores?'], editorial: ['Editorial', 'Adjust a rating in the figure. Inspect the claim, then print the result.'], instruments: ['Instruments', 'Try the physical controls. Does the gesture help you see the trade-off?'] })}</aside></div>`
      )
    case 'preferences':
      return (
        heading(
          'Personalisation',
          'How do you like to read?',
          'Choose a synthetic profile. Overrides follow this browser and never expand access.',
        ) +
        `<div class="work"><section>${field('Profile', Object.keys(profiles), st.profile, 'profile')}<h2>${st.profile}</h2>${field('View', ['Chart', 'Table', 'Text'], settings().figure, 'figure')}${choice('evidence', 'Show rating detail', settings().evidence)}${choice('motion', 'Allow chart motion', settings().motion)}<p>Overrides · ${Object.keys(st.prefs).join(', ') || 'none'}. Other choices follow the profile. System motion limits take precedence.</p>${button('defaults', 'Use profile defaults')}</section>${instrument(true)}</div>`
      )
    case 'conversation':
      return `<div class="stream">${heading('Local rules · synthetic', 'What shall we compare?')}${turns()}${st.opened && !st.hidden ? instrument() : button('compare', st.opened ? 'Reopen comparison' : 'Compare the concert venues')}${composer()}${record()}<details id="packet"><summary>Inspect current reply context</summary><pre>${esc(JSON.stringify(project(st), null, 2))}</pre></details></div>`
    case 'architecture':
      return (
        heading(
          'Architecture',
          'Where does the decision live?',
          'The draft is shared by these six studies in this browser. Each edit adds a revision. Only Accept winner captures an immutable copy in this local example.',
        ) +
        `<div class="work"><div>${record()}${history()}${link('durable/', 'Explore shared state ↗', 'primary')}</div><section><h2>What a reply can see</h2>${choice('share', 'Use draft', st.share)}<pre>${esc(JSON.stringify(project(st), null, 2))}</pre><p>Local rules can show a comparison or propose weights. They cannot accept a decision. Browser storage is editable and offers no identity guarantee.</p></section></div>`
      )
    case 'evaluation':
      return (
        heading(
          'Review route',
          'One task, six forms.',
          'Set Price to 1 and Quiet to 2. Ask why, save the winner and reopen the project. Use Review to mark what you would keep.',
        ) +
        `<table><thead><tr><th>Study</th><th>Best fit</th><th>Watch for</th></tr></thead><tbody>${Object.entries(
          studies,
        )
          .map(
            ([id, [title]], i) =>
              `<tr><td>${link(id, title)}</td><td>${['Neutral', 'Instruments', 'Neutral', 'Neutral', 'Editorial', 'Neutral'][i]}</td><td>${['Split width', 'Side panel density', 'Scrolling', 'Spatial navigation', 'Reading rhythm', 'Thread context'][i]}</td></tr>`,
          )
          .join(
            '',
          )}</tbody></table><details id="method"><summary>How to compare the studies</summary><p>Hold the venue and ratings fixed. Set equal priorities for a tie at 70, then move quiet to 2 for a reversal. Record where you first noticed the change, whether you could explain it and how you recovered the previous result.</p><p>Beside keeps both views present. Inline trades visibility for reading space. Surround keeps controls within reach at larger widths. Canvas tests whether relationships justify panning. The brief makes the conclusion portable. Project room tests what another thread can recover.</p><p>These are local prototypes. Independent browser checks covered revision recovery, permission boundaries and all 15 nonzero weight pairs. No real users or physical devices were tested.</p></details><h2>Your reactions</h2>${
          Object.entries(feedback)
            .filter(([id]) => Object.hasOwn(titles, id))
            .map(
              ([id, f]) =>
                `<p>${link(id, titles[id])} · ${f.star ? '★ ' : ''}${esc(f.verdict)} · ${esc(f.note)}</p>`,
            )
            .join('') || '<p>Reviews stay in this browser.</p>'
        }${button('export', 'Export feedback JSON')}`
      )
    default:
      return `<div class="line"><a href="#languages">← Visual languages</a><a href="./${route}/" target="_blank" rel="noopener">Full page ↗</a></div><iframe sandbox="allow-scripts allow-modals" title="${route} study" src="./${route}/"></iframe>`
  }
}
function render() {
  const active = document.activeElement,
    older = drafts.get(thread()) || ''
  const restore = [...document.querySelectorAll('details[open]')].map((d) => d.id)
  const mapPosition = [$('.map')?.scrollLeft || 0, $('.map')?.scrollTop || 0]
  const focus = active?.id
    ? '#' + CSS.escape(active.id)
    : ['data-value', 'data-mirror', 'data-field', 'data-act', 'data-drag']
        .map((a) =>
          active?.hasAttribute(a) ? '[' + a + '="' + CSS.escape(active.getAttribute(a)) + '"]' : '',
        )
        .find(Boolean)
  const previous = [...document.querySelectorAll('.track i')].map((i) => i.style.width)
  const style =
    st.style === 'Auto'
      ? route === 'document'
        ? 'Editorial'
        : route === 'surround'
          ? 'Instruments'
          : 'Neutral'
      : st.style
  document.body.className = [route, style, mode].join(' ')
  $('#nav').innerHTML = groups
    .map(
      ([name, items]) =>
        `<div class="eyebrow">${name}</div>${Object.entries(items)
          .map(([id, title]) =>
            link(id, title + (id.includes('/') ? ' ↗' : ''), id === route ? 'current' : ''),
          )
          .join('')}`,
    )
    .join('')
  $('#nav .current')?.setAttribute('aria-current', 'page')
  $('#reset').hidden = ['neutral', 'editorial', 'instruments'].includes(route)
  $('#crumb').textContent = titles[route] || 'Independent study'
  $('#main').innerHTML = guide() + page()
  $('.map')?.scrollTo(...mapPosition)
  if (focus) $(focus)?.focus({ preventScroll: true })
  if ($('.turns')) $('.turns').scrollTop = $('.turns').scrollHeight
  if ($('#question')) $('#question').value = older
  for (const id of restore) if (id && $('#' + id)) $('#' + id).open = true
  if (settings().motion && !matchMedia('(prefers-reduced-motion:reduce)').matches)
    document.querySelectorAll('.track i').forEach((el, i) => {
      if (previous[i] && previous[i] !== el.style.width)
        el.animate([{ width: previous[i] }, { width: el.style.width }], { duration: 180, easing: 'ease-out' })
    })
  save()
}
function navigate() {
  const id = location.hash.slice(1)
  route =
    (Object.hasOwn(titles, id) && !id.includes('/')) || ['neutral', 'editorial', 'instruments'].includes(id)
      ? id
      : 'start'
  mode = ''
  preview = false
  $('#menu').setAttribute('aria-expanded', 'false')
  $('#main').focus({ preventScroll: true })
  $('#main').replaceChildren()
  render()
  scrollTo(0, 0)
}
onhashchange = navigate
$('#menu').onclick = () =>
  $('#menu').setAttribute('aria-expanded', String($('#menu').getAttribute('aria-expanded') !== 'true'))
$('#reset').onclick = () => {
  if (confirm('Reset all shared studies, drafts and decisions? Your reviews stay.')) {
    drafts.clear()
    st = fresh()
    zoom = 1
    guided = false
    width = 42
    navigate()
  }
}
$('#feedback').onclick = () => {
  const f = feedback[route] || {}
  $('#dialog').innerHTML =
    `<form method="dialog" id="review"><h2 id="reviewTitle">Review · ${titles[route] || 'Visual study'}</h2>${field('Reaction', ['Undecided', 'Keep', 'Change', 'Reject'], f.verdict, 'verdict')}${choice('favourite', 'Favourite', f.star)}<label>Comment<textarea maxlength="2000">${esc(f.note || '')}</textarea></label><div class="row"><button class="primary">Save locally</button><button type="button" data-act="close">Cancel</button></div></form>`
  $('#dialog').showModal()
}
function ask(text, submitted = false) {
  const answer = reply(text, project(st))
  if (!permitted(answer, st.rev)) return
  thread().push([text, answer.text])
  preview = answer.action === 'preview'
  if (route === 'conversation' && (answer.action === 'show' || preview)) st.opened = true
  if (route === 'surround' && answer.action === 'show') st.topic = false
  if (preview) {
    st.hidden = false
    st.topic = false
  }
  if (submitted) drafts.delete(thread())
  if ($('#question')) $('#question').value = ''
}
document.addEventListener('submit', (e) => {
  if (e.target.id === 'review') {
    e.preventDefault()
    feedback[route] = {
      verdict: $('#review select').value,
      star: $('#review input').checked,
      note: $('#review textarea').value,
    }
    $('#dialog').close()
    save()
    if (route !== 'evaluation') return
  } else if (e.target.id === 'ask') {
    e.preventDefault()
    const q = $('#question').value.trim()
    if (!q) return
    ask(q, true)
  }
  render()
})
document.addEventListener('input', (e) => {
  if (e.target.dataset.field === 'width') {
    width = +e.target.value
    $('.split').style.setProperty('--split', width + '%')
  }
  if (e.target.id === 'question') drafts.set(thread(), e.target.value)
  if (e.target.id === 'note') {
    st.notes = e.target.value
    save()
  }
  if (e.target.hasAttribute('data-value') || e.target.hasAttribute('data-mirror'))
    e.target.nextElementSibling.textContent = e.target.value
})
document.addEventListener('change', (e) => {
  const el = e.target,
    field = el.dataset.field,
    value = el.type === 'checkbox' ? el.checked : el.value
  if (el.hasAttribute('data-value') || el.hasAttribute('data-mirror')) {
    const i = +(el.dataset.value ?? el.dataset.mirror)
    change(st.values.with(i, +value), `${labels[i]} moved from ${st.values[i]} to ${value}.`)
  } else if (field === 'study') {
    location.hash = Object.keys(studies).find((id) => studies[id][0] === value)
    return
  } else if (field === 'profile') {
    st.profile = value
    st.prefs = {}
  } else if (['figure', 'motion', 'evidence'].includes(field)) st.prefs[field] = value
  else if (['quiet', 'train', 'share', 'style'].includes(field)) {
    st[field] = field === 'train' ? +value : value
    if (field === 'share') preview = false
  } else return
  if (field === 'profile' || field === 'evidence') $('#ratings')?.removeAttribute('open')
  render()
})
document.addEventListener('click', (e) => {
  if (e.target.closest('#nav a')) $('#menu').setAttribute('aria-expanded', 'false')
  const el = e.target.closest('[data-act]')
  if (!el) return
  const [act, n] = el.dataset.act.split(':')
  switch (act) {
    case 'guide':
      guided = true
      location.hash = 'document'
      return
    case 'stopGuide':
      guided = false
      break
    case 'close':
      $('#dialog').close()
      return
    case 'why':
      ask('Why did it change?')
      break
    case 'compare':
      st.hidden = false
      if (!st.opened) {
        st.opened = true
        ask('Compare the concert venues.')
      }
      break
    case 'thread':
      st.thread = +n
      break
    case 'topic':
      st.topic = !st.topic
      break
    case 'pin':
      st.pinned = !st.pinned
      break
    case 'place':
      st.place = +n
      break
    case 'reverse':
      preview = true
      break
    case 'discard':
      preview = false
      break
    case 'apply':
      change([+n[0], +n[1], ...st.values.slice(2)], `Applied price ×${n[0]} and quiet ×${n[1]}.`)
      break
    case 'weight':
      change(
        [+n[0], +n[1], ...st.values.slice(2)],
        `Set price ×${n[0]} and quiet ×${n[1]} from the priority map.`,
      )
      break
    case 'equal':
      change([1, 1, ...st.values.slice(2)], 'Gave both equal weight.')
      break
    case 'undo':
      if (lastEdit()) change(lastEdit().before, 'Reversed edit r' + lastEdit().rev + '.', lastEdit().rev)
      break
    case 'recover':
      change(st.events.find((e) => e.rev === +n).after, `Revisited r${n}.`)
      break
    case 'restore':
      change(latest().values, 'Restored the accepted values.')
      break
    case 'accept':
      if (!names.includes(outcome().winner) || String(latest()?.values) === String(st.values)) return
      st.decisions.push({ values: st.values, rev: st.rev + 1 })
      change(st.values, 'Accepted ' + outcome().winner + '.')
      break
    case 'hide':
      st.hidden = true
      break
    case 'show':
      st.hidden = false
      break
    case 'defaults':
      st.prefs = {}
      $('#ratings')?.removeAttribute('open')
      break
    case 'read':
    case 'present':
      mode = mode === act ? '' : act
      break
    case 'print':
      print()
      return
    case 'out':
      zoom = Math.max(0.6, zoom - 0.1)
      break
    case 'in':
      zoom = Math.min(1.6, zoom + 0.1)
      break
    case 'arrange':
      zoom = 1
      st.positions = fresh().positions
      break
    case 'export': {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(feedback, null, 2)], { type: 'application/json' }),
      )
      a.download = 'reactions.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      return
    }
  }
  render()
})
function move(i, x, y) {
  st.positions[i] = [Math.max(0, Math.min(57, x)), Math.max(0, Math.min(64, y))]
}
let drag
document.addEventListener('pointerdown', (e) => {
  if (e.target.hasAttribute('data-drag')) {
    const i = +e.target.dataset.drag
    drag = [i, e.clientX, e.clientY, ...st.positions[i]]
    e.target.setPointerCapture(e.pointerId)
  }
})
document.addEventListener('pointermove', (e) => {
  if (!drag) return
  const [i, x, y, a, b] = drag,
    r = $('.plane').getBoundingClientRect()
  move(i, a + ((e.clientX - x) * 100) / r.width, b + ((e.clientY - y) * 100) / r.height)
  const panel = $('[data-drag="' + i + '"]').parentElement
  panel.style.left = st.positions[i][0] + '%'
  panel.style.top = st.positions[i][1] + '%'
  document.querySelectorAll('.plane line').forEach((line, index) => {
    const source = st.positions[index * 2]
    for (const [key, value] of Object.entries({
      x1: source[0] + 16,
      y1: source[1] + 9,
      x2: st.positions[1][0] + 16,
      y2: st.positions[1][1] + 9,
    }))
      line.setAttribute(key, String(value))
  })
})
document.addEventListener('lostpointercapture', () => {
  if (drag) {
    drag = null
    render()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#menu').setAttribute('aria-expanded', 'false')
  if (!e.target.hasAttribute('data-drag') || !e.key.startsWith('Arrow')) return
  e.preventDefault()
  const i = +e.target.dataset.drag,
    [x, y] = st.positions[i]
  move(
    i,
    x + (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0),
    y + (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0),
  )
  render()
})
navigate()

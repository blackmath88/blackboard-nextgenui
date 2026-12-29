// Recovered BB01-N state transitions with guarded restoration and revoked answers.
import { reverse, valid } from './field.mjs'
export function vector(rev, w) {
  return [...w, ...SOURCES[rev].venues.flatMap((v) => [v.price, v.quiet])]
}
export function alternatives(s) {
  return s.withdrawn[s.rev] ? [] : reverse(vector(s.rev, s.applied))
}
const weights = (w) => Array.isArray(w) && w.length === 2 && valid([...w, 1, 1, 1, 1])
export {
  fresh,
  createProject,
  send,
  compare,
  apply,
  setPreview,
  accept,
  undo,
  discard,
  canAccept,
  publishR2,
  withdraw,
  SOURCES,
  wText,
  explain,
}
const SOURCES = {
  R1: {
    rev: 'R1',
    label: 'Venue survey R1',
    note: 'Initial synthetic ratings (1–5).',
    venues: [
      { id: 'mill', name: 'Old Mill', price: 5, quiet: 2 },
      { id: 'harbour', name: 'Harbour Hall', price: 2, quiet: 5 },
    ],
  },
  R2: {
    rev: 'R2',
    label: 'Venue survey R2',
    note: 'Harbour Hall price rating revised from 2 to 4.',
    venues: [
      { id: 'mill', name: 'Old Mill', price: 5, quiet: 2 },
      { id: 'harbour', name: 'Harbour Hall', price: 4, quiet: 5 },
    ],
  },
}
const CRIT = [
  ['price', 'Price'],
  ['quiet', 'Quiet'],
]
const STALE = 'Rejected: this action was based on an outdated view. The view has been refreshed.'
function fresh() {
  return {
    v: 1,
    project: null,
    active: 'c1',
    chats: [
      {
        id: 'c1',
        name: 'Venue planning',
        msgs: [],
        draft: '',
        scroll: 0,
        suggest: 'Which venue should we book for the team offsite?',
      },
      {
        id: 'c2',
        name: 'Logistics',
        msgs: [],
        draft: '',
        scroll: 0,
        suggest: 'What has the project decided so far?',
      },
    ],
    rev: 'R1',
    revs: ['R1'],
    withdrawn: {},
    applied: [2, 1],
    preview: null,
    hist: [],
    ver: 1,
    decisions: [],
    objection: { id: 'O1', text: 'Step-free access at Old Mill is unconfirmed.', resolved: false },
    ui: { open: false, pinned: false, turn: null },
    seq: 1,
  }
}
function deepFreeze(o) {
  Object.values(o).forEach((v) => {
    if (v && typeof v === 'object') deepFreeze(v)
  })
  return Object.freeze(o)
}
function ok(msg) {
  return { ok: true, msg: msg || '' }
}
function fail(msg) {
  return { ok: false, msg }
}
function parseWeight(raw) {
  if (!['number', 'string'].includes(typeof raw)) return null
  const t = String(raw).trim()
  return /^[0-3]$/.test(t) ? Number(t) : null
}
function compare(rev, w) {
  if (!Object.hasOwn(SOURCES, rev) || !weights(w)) throw Error('Invalid comparison')
  const sw = w[0] + w[1]
  const rows = SOURCES[rev].venues.map((v) => {
    const sum = v.price * w[0] + v.quiet * w[1]
    return {
      id: v.id,
      name: v.name,
      price: v.price,
      quiet: v.quiet,
      sum,
      score: sw ? Math.round((20 * sum) / sw) : null,
    }
  })
  const max = Math.max(...rows.map((r) => r.sum)),
    top = rows.filter((r) => r.sum === max)
  const reason = sw === 0 ? 'zero' : top.length > 1 ? 'tie' : null
  return { rev, weights: w.slice(), rows, winner: reason ? null : top[0], reason }
}
function wText(w) {
  return 'price ×' + w[0] + ', quiet ×' + w[1]
}
function explain(S) {
  if (S.withdrawn[S.rev])
    return (
      'Evidence from source ' +
      S.rev +
      ' has been withdrawn, so I will not recommend a venue and new acceptance is disabled.'
    )
  const c = compare(S.rev, S.applied),
    a = c.rows[0],
    t = 'Using applied priorities (' + wText(S.applied) + ') on source ' + S.rev + ': '
  if (c.reason === 'zero') return t + 'both weights are 0, so there is no basis for a winner.'
  if (c.reason === 'tie')
    return (
      t +
      'both venues total exactly ' +
      a.sum +
      ' (' +
      a.score +
      '/100 each). That is a tie, so there is no winner.'
    )
  const w = c.winner,
    l = c.rows.find((r) => r !== w)
  const k = CRIT.map((cr, i) => ({
    n: cr[1],
    key: cr[0],
    i,
    g: (w[cr[0]] - l[cr[0]]) * S.applied[i],
  })).sort((x, y) => y.g - x.g)[0]
  return (
    w.name +
    ' leads ' +
    w.score +
    ' to ' +
    l.score +
    '. ' +
    k.n +
    ' tips the balance. Its rating of ' +
    w[k.key] +
    ' beats ' +
    l[k.key] +
    ' for ' +
    l.name +
    '. At ' +
    wText(S.applied) +
    ', the exact weighted totals are ' +
    w.sum +
    ' and ' +
    l.sum +
    ' (' +
    S.rev +
    ').'
  )
}
function knowledge(S) {
  const d = S.decisions.length
    ? S.decisions
        .map((x) => x.id + ' accepted ' + x.winner + ' (' + x.rev + ', ' + wText(x.weights) + ')')
        .join('; ')
    : 'no accepted decision yet'
  return 'Shared project knowledge: ' + d + '. Open objection: ' + S.objection.text
}
function createProject(S, name) {
  const n = String(name).trim()
  if (!n || n.length > 60) return fail('Enter a project name of 1–60 characters.')
  S.project = { name: n }
  return ok('Project created.')
}
function send(S, chatId, text) {
  const ch = S.chats.find((c) => c.id === chatId)
  if (!ch) return fail('Unknown chat.')
  const t = String(text).trim()
  if (!t) return fail('Write a message before sending.')
  if (t.length > 2000) return fail('Messages are limited to 2000 characters.')
  ch.msgs.push({ id: 'm' + S.seq++, role: 'user', text: t })
  // Opening the comparison takes focus on a phone, so everyday words like book must not do it.
  const inst = /\b(venues?|old mill|harbour|compar\w*|priorit\w*|weights?|scores?|revers\w*|flip)\b/i.test(t)
  const known = /decid|decision|objection|access|agreed/i.test(t)
  const related =
    inst || (/why|change|which|how|ahead|lead|tie|what if|price|quiet/i.test(t) && ch.msgs.some((m) => m.inst))
  const body = known
    ? knowledge(S)
    : related
      ? explain(S)
      : 'I can compare the venues or recall our decision. Other topics are outside this scripted study.'
  const r = {
    id: 'm' + S.seq++,
    role: 'assistant',
    text: body,
    inst,
    rev: related && !known ? S.rev : null,
  }
  ch.msgs.push(r)
  ch.draft = ''
  return Object.assign(ok(), { reply: r })
}
function setPreview(S, r0, r1) {
  const a = parseWeight(r0),
    b = parseWeight(r1)
  if (a === null || b === null)
    return fail('Weights must be whole numbers from 0 to 3. Preview unchanged.')
  if (S.withdrawn[S.rev]) return fail('Source withdrawn.')
  S.ver++
  S.preview = a === S.applied[0] && b === S.applied[1] ? null : [a, b]
  return ok()
}
function discard(S) {
  if (!S.preview) return fail('No preview to discard.')
  S.preview = null
  S.ver++
  return ok('Preview discarded.')
}
function apply(S, tok) {
  if (tok !== S.ver) return fail(STALE)
  if (!S.preview) return fail('Nothing to apply.')
  S.hist.push(S.applied)
  S.applied = S.preview
  S.preview = null
  S.ver++
  return ok('Applied ' + wText(S.applied) + '.')
}
function undo(S, tok) {
  if (tok !== S.ver) return fail(STALE)
  if (!S.hist.length) return fail('Nothing to undo.')
  S.applied = S.hist.pop()
  S.preview = null
  S.ver++
  return ok('Restored ' + wText(S.applied) + '.')
}
function canAccept(S) {
  if (S.preview) return fail('Apply or discard the preview first; previews cannot be accepted.')
  if (S.withdrawn[S.rev])
    return fail('Evidence for ' + S.rev + ' is withdrawn; new acceptance is disabled.')
  const c = compare(S.rev, S.applied)
  if (!c.winner)
    return fail(
      c.reason === 'zero' ? 'No winner: all weights are 0.' : 'No winner: the exact sums tie.',
    )
  const d = S.decisions.find(
    (x) => x.rev === S.rev && x.weights[0] === S.applied[0] && x.weights[1] === S.applied[1],
  )
  if (d) return fail('Already accepted with these inputs as ' + d.id + '.')
  return Object.assign(ok(), { c })
}
function accept(S, tok, chatId, when) {
  if (tok !== S.ver) return fail(STALE)
  if (!S.project || S.active !== chatId) return fail('Wrong chat')
  const g = canAccept(S)
  if (!g.ok) return g
  const d = deepFreeze({
    id: 'D' + (S.decisions.length + 1),
    question: 'Which venue should we book?',
    winner: g.c.winner.name,
    rows: g.c.rows.map((r) => ({
      name: r.name,
      price: r.price,
      quiet: r.quiet,
      sum: r.sum,
      score: r.score,
    })),
    weights: S.applied.slice(),
    rev: S.rev,
    source: SOURCES[S.rev].label,
    chat: chatId,
    acceptedAt: when || new Date().toISOString(),
  })
  S.decisions.push(d)
  S.ver++
  return ok('Accepted ' + d.winner + ' as ' + d.id + '.')
}
function publishR2(S, tok) {
  if (tok !== S.ver) return fail(STALE)
  if (S.revs.includes('R2')) return fail('R2 is already published.')
  S.revs.push('R2')
  S.rev = 'R2'
  S.preview = null
  S.hist = []
  S.ver++
  return ok('Survey R2 published. Review the new scores.')
}
function withdraw(S, tok) {
  if (tok !== S.ver) return fail(STALE)
  if (S.withdrawn[S.rev]) return fail('Already withdrawn.')
  S.withdrawn[S.rev] = true
  S.preview = null
  S.hist = []
  for (const c of S.chats)
    for (const m of c.msgs)
      if (m.rev === S.rev) m.text = 'Survey ' + S.rev + ' was withdrawn. Earlier analysis hidden.'
  S.ver++
  return ok('Evidence ' + S.rev + ' withdrawn. Accepted decisions keep their summary.')
}
// Treat local storage as untrusted. Rebuild decision rows and known labels
// rather than using copied HTML, scores or project-wide text from a chat.
export function revive(o) {
  const s = fresh()
  function check(pass) {
    if (!pass) throw Error('Unreadable workspace')
  }
  const str = (t, n) => typeof t === 'string' && t.length <= n
  check(
    o?.v === 1 &&
      Object.hasOwn(SOURCES, o.rev) &&
      weights(o.applied) &&
      (o.preview === null || weights(o.preview)) &&
      Array.isArray(o.hist) &&
      o.hist.every(weights) &&
      Number.isSafeInteger(o.ver) &&
      o.ver > 0 &&
      Number.isSafeInteger(o.seq) &&
      o.seq > 0 &&
      Array.isArray(o.chats) &&
      o.chats.length === 2 &&
      Array.isArray(o.decisions) &&
      s.chats.some((c) => c.id === o.active) &&
      o.withdrawn &&
      o.ui,
  )
  if (o.project !== null) check(str(o.project?.name, 60) && createProject(s, o.project.name).ok)
  s.rev = o.rev
  if (o.rev === 'R2') s.revs.push('R2')
  for (const id of Object.keys(o.withdrawn)) {
    check(s.revs.includes(id) && o.withdrawn[id] === true)
    s.withdrawn[id] = true
  }
  check(!s.withdrawn[s.rev] || (!o.preview && !o.hist.length))
  const seen = new Set()
  for (const [i, ch] of s.chats.entries()) {
    const c = o.chats[i]
    check(
      c?.id === ch.id &&
        Array.isArray(c.msgs) &&
        c.msgs.length % 2 === 0 &&
        str(c.draft, 2000) &&
        Number.isFinite(c.scroll) &&
        c.scroll >= 0,
    )
    ch.scroll = c.scroll
    ch.draft = c.draft
    ch.msgs = c.msgs.map((m, i) => {
      check(
        m?.role === (i % 2 ? 'assistant' : 'user') &&
          str(m.text, m.role === 'user' ? 2000 : 12000) &&
          str(m.id, 20) &&
          /^m[1-9]\d*$/.test(m.id) &&
          Number(m.id.slice(1)) < o.seq &&
          !seen.has(m.id),
      )
      seen.add(m.id)
      const rev = m.rev ?? null
      check(rev === null || s.revs.includes(rev))
      if (m.model != null) check(m.role === 'assistant' && str(m.model, 120) && rev !== null)
      return {
        id: m.id,
        role: m.role,
        model: m.role === 'assistant' && str(m.model, 120) ? m.model : null,
        text: s.withdrawn[rev]
          ? 'Survey ' + rev + ' was withdrawn. Earlier analysis hidden.'
          : m.text,
        rev,
        inst: m.role === 'assistant' && m.inst === true,
      }
    })
  }
  for (const d of o.decisions) {
    check(
      s.revs.includes(d?.rev) &&
        weights(d.weights) &&
        str(d.acceptedAt, 40) &&
        d.acceptedAt &&
        s.chats.some((c) => c.id === d.chat),
    )
    const temp = { ...s, withdrawn: {}, rev: d.rev, applied: d.weights, active: d.chat }
    check(accept(temp, temp.ver, d.chat, d.acceptedAt).ok)
    const rebuilt = s.decisions.at(-1)
    check(
      rebuilt.winner === d.winner &&
        rebuilt.id === d.id &&
        JSON.stringify(rebuilt.rows) === JSON.stringify(d.rows),
    )
  }
  const target = o.ui.turn
  if (target)
    check(
      s.chats.find((c) => c.id === target.chat)?.msgs.some((m) => m.id === target.msg && m.inst),
    )
  s.ui = {
    open: !!target && o.ui.open === true,
    pinned: o.ui.pinned === true,
    turn: target ? { chat: target.chat, msg: target.msg } : null,
  }
  for (const k of ['active', 'applied', 'preview', 'ver', 'hist', 'seq']) s[k] = o[k]
  return s
}
// Explicit on-device requests never include project labels, private chat
// history, form drafts from other chats or any uncommitted weights.
export function context(s) {
  const last = s.decisions.at(-1)
  const decision = last
    ? 'Latest accepted decision ' + last.id + ' · ' + last.winner + ' (' + last.rev + ').'
    : 'No accepted decision.'
  if (s.withdrawn[s.rev]) return 'Survey withdrawn. Do not rank the venues. ' + decision
  const result = compare(s.rev, s.applied)
  return [
    'Synthetic survey ' + s.rev + '. Higher ratings are better. Applied ' + wText(s.applied) + '.',
    ...result.rows.map(
      (r) =>
        r.name +
        ' price ' +
        r.price +
        '/5, quiet ' +
        r.quiet +
        '/5, sum ' +
        r.sum +
        ', score ' +
        (r.score === null ? 'undefined' : r.score + '/100') +
        '.',
    ),
    result.winner ? 'Leader ' + result.winner.name + '.' : 'No winner (' + result.reason + ').',
    decision,
    s.objection.text,
  ].join(' ')
}

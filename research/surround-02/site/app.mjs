// The recovered BB01-N browser host, integrated with the earlier venue study.
import {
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
  prepare,
  setMemory,
  leaveOut,
  revive,
  alternatives,
  vector,
} from './core.mjs'
import { drawPlot } from './crossover.mjs'
const local = new URL(location.href).searchParams.get('local') === '1'
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
let request = null
const BASE = 'ge03.neutral.v1'
// Every project is its own record. Nothing is read from one while another is open.
const keyOf = (hash) => {
  const n = /^#p([2-9]|[1-9]\d)$/.exec(hash)
  return n ? BASE + '.p' + n[1] : BASE
}
let KEY = keyOf(location.hash)
let S,
  raw = null,
  memory = false,
  blocked = '',
  invalid = false
function load() {
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    memory = true
  }
  try {
    return raw === null ? fresh() : revive(JSON.parse(raw))
  } catch {
    blocked = 'Stored study unreadable. Reset to start again.'
    return fresh()
  }
}
function save() {
  if (memory) return true
  if (blocked) {
    noteStore()
    return false
  }
  try {
    const data = JSON.stringify(S)
    if (localStorage.getItem(KEY) !== raw)
      blocked = 'Changed in another tab. Reload before editing.'
    else {
      localStorage.setItem(KEY, data)
      raw = data
      return true
    }
  } catch {
    blocked = 'Could not save. Reload to recover the last saved version.'
  }
  noteStore()
  return false
}
const $ = (id) => document.getElementById(id)
function h(t, a, ...k) {
  const e = document.createElement(t)
  for (const [x, y] of Object.entries(a || {})) {
    if (y == null || y === false) continue
    if (x.slice(0, 2) === 'on') e.addEventListener(x.slice(2), y)
    else if (x === 'class') e.className = y
    else e.setAttribute(x, y === true ? '' : String(y))
  }
  for (const c of k.flat()) {
    if (c != null && c !== false) e.append(c)
  }
  return e
}
const mq = window.matchMedia('(max-width: 959px)')
// Between phone and desktop the notebook folds first, so the conversation keeps its measure.
const mid = window.matchMedia('(max-width: 1199px)')
let opener = null,
  drawer = null,
  status = { msg: '', ok: true }
function chat() {
  return S.chats.find((c) => c.id === S.active)
}
function noteStore() {
  $('storeNote').textContent = blocked || (memory ? 'Storage unavailable · temporary session' : '')
  $('body').inert = !!blocked
  $('body').classList.toggle('locked', !!blocked)
  $('leftBtn').hidden = !S.project
}
function run(fn) {
  stopRequest()
  const before = structuredClone(S)
  const r = fn()
  status = { msg: r.msg, ok: r.ok }
  if (!save()) {
    S = before
    status = { msg: blocked, ok: false }
    renderAll()
    return status
  }
  invalid = false
  renderAll()
  return r
}
function renderAll() {
  const act = document.activeElement && document.activeElement.id
  $('title').textContent = S.project ? S.project.name : 'Blackboard'
  noteStore()
  $('body').classList.toggle('starting', !S.project)
  const top = $('log')?.scrollTop
  renderLeft()
  renderCenter(false)
  renderRight()
  if (top !== undefined) $('log').scrollTop = top
  const f = act && $(act)
  if (f && !f.disabled) f.focus({ preventScroll: true })
  else if (act && S.ui.open) {
    if (['pubBtn', 'wdBtn', 'acceptBtn'].includes(act)) {
      $('right').scrollTop = 0
      $('instTitle').focus()
    } else ($('w0') || $('instTitle')).focus()
  }
  syncDrawers()
}
function renderLeft() {
  const L = $('left')
  if (!S.project) {
    L.replaceChildren(
      h('h2', {}, 'Start'),
      h(
        'p',
        { class: 'muted' },
        'Name a project. Two private chats and shared, reviewed knowledge are created for it. All data is synthetic and stays in this browser.',
      ),
    )
    return
  }
  const cur = S.rev
  L.replaceChildren(
    h(
      'button',
      { class: 'btn narrow', id: 'leftClose', onclick: () => closeDrawer() },
      'Close panel',
    ),
    h('h2', { class: 'projectName' }, 'Project notebook'),
    h('h3', {}, 'Reviewed knowledge'),
    S.decisions.length
      ? h(
          'ul',
          { class: 'plain' },
          S.decisions.map((d) =>
            h(
              'li',
              {},
              h('span', { class: 'tag' }, d.id + ' · accepted'),
              ' ',
              h('strong', {}, d.winner),
              S.withdrawn[d.rev]
                ? ' · ' + d.rev + ' withdrawn'
                : ' — ' +
                    d.rows.map((r) => r.name + ' ' + r.score).join(' vs ') +
                    ' /100 · ' +
                    wText(d.weights) +
                    ' · source ' +
                    d.rev,
              d.rev !== cur ? h('div', { class: 'muted' }, 'Review against ' + cur + '.') : null,
            ),
          ),
        )
      : h('p', { class: 'muted' }, 'No accepted decisions yet.'),
    S.decisions.length && S.ui.turn
      ? h(
          'button',
          {
            class: 'btn link',
            id: 'inspect',
            onclick: (e) => {
              $('left').classList.remove('open')
              openInst(S.ui.turn.chat, S.ui.turn.msg, e.currentTarget)
            },
          },
          'Review evidence →',
        )
      : '',
    h('h3', {}, 'Open objection'),
    h(
      'ul',
      { class: 'plain' },
      h('li', {}, h('span', { class: 'tag open' }, 'Unresolved'), ' ', S.objection.text),
    ),
    h('h3', {}, 'Chats'),
    h(
      'div',
      { class: 'chats', role: 'list' },
      S.chats.map((c) =>
        h(
          'div',
          { role: 'listitem' },
          h(
            'button',
            {
              class: 'btn',
              id: 'chat-' + c.id,
              'aria-current': c.id === S.active ? 'true' : null,
              onclick: () => switchChat(c.id),
            },
            c.name + (c.draft ? ' · draft' : ''),
          ),
        ),
      ),
    ),
    h('h3', {}, 'Projects'),
    projectList(),
  )
}
function projects() {
  const list = []
  try {
    for (let n = 1; n < 100; n++) {
      const text = localStorage.getItem(n === 1 ? BASE : BASE + '.p' + n)
      if (text === null) continue
      let name = 'Unreadable project'
      try {
        name = String(JSON.parse(text).project?.name ?? 'Unnamed project')
      } catch {}
      list.push({ n, name })
    }
  } catch {}
  return list
}
function goProject(n) {
  const hash = n === 1 ? '' : '#p' + n
  if (hash === location.hash) return
  history.pushState(null, '', location.pathname + location.search + hash)
  enterProject()
}
function enterProject() {
  stopRequest()
  KEY = keyOf(location.hash)
  blocked = ''
  invalid = false
  opener = null
  status = { msg: '', ok: true }
  S = load()
  $('left').classList.remove('open')
  $('center').replaceChildren()
  renderAll()
  ;($('draft') || $('pname'))?.focus()
}
function projectList() {
  const all = projects()
  const free = Array.from({ length: 99 }, (_, i) => i + 1).find((n) => !all.some((p) => p.n === n))
  if (memory) return h('p', { class: 'muted' }, 'One temporary project while storage is unavailable.')
  return h(
    'div',
    { class: 'chats', role: 'list' },
    all.map((p) =>
      h(
        'div',
        { role: 'listitem' },
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            id: 'project-' + p.n,
            'aria-current': keyOf(p.n === 1 ? '' : '#p' + p.n) === KEY ? 'true' : null,
            onclick: () => goProject(p.n),
          },
          p.name,
        ),
      ),
    ),
    S.project && free
      ? h(
          'div',
          { role: 'listitem' },
          h(
            'button',
            { class: 'btn link', type: 'button', id: 'newProject', onclick: () => goProject(free) },
            'New project',
          ),
        )
      : null,
  )
}
function renderCenter(full) {
  const C = $('center')
  if (!S.project) {
    if (C.querySelector('#setup')) return
    const inp = h('input', {
      type: 'text',
      id: 'pname',
      value: 'Autumn team offsite',
      maxlength: '60',
      'aria-describedby': 'perr',
    })
    C.replaceChildren(
      h(
        'div',
        { class: 'setup', id: 'setup' },
        h('div', { class: 'who' }, 'Blackboard   /   Venue study'),
        h('h2', {}, 'Where should we meet?'),
        h(
          'p',
          {},
          'Compare Old Mill and Harbour Hall, weigh the trade-offs, then revisit your decision when the survey changes.',
        ),
        h(
          'p',
          { class: 'muted' },
          (local ? 'On-device answers' : 'Scripted replies') +
            ' · Synthetic survey · This browser only',
        ),
        local
          ? h(
              'p',
              { class: 'muted' },
              'For follow-up questions, the model on this Mac also receives recent turns from the same chat. You can see them before you ask, and turn this off.',
            )
          : null,
        h(
          'form',
          {
            onsubmit: (e) => {
              e.preventDefault()
              const r = run(() => createProject(S, inp.value))
              if (!r.ok) $('perr').textContent = r.msg
              else {
                renderCenter(true)
                $('draft').focus()
              }
            },
          },
          h('label', { for: 'pname' }, 'Project name'),
          inp,
          h('p', { id: 'perr', class: 'status bad', role: 'alert' }),
          h('button', { class: 'btn primary', id: 'pcreate' }, 'Create project'),
        ),
        projects().length ? [h('h3', {}, 'Open a project'), projectList()] : null,
      ),
    )
    return
  }
  const ch = chat()
  if (full || !C.querySelector('#log')) {
    const ta = h('textarea', {
      id: 'draft',
      maxlength: '2000',
      placeholder: 'Ask about the venues…',
      rows: '2',
      'aria-label': 'Message to ' + ch.name,
      oninput: (e) => {
        stopRequest()
        chat().draft = e.target.value
        save()
        renderLeft()
        fillInputs()
      },
    })
    ta.value = ch.draft
    const log = h('div', { id: 'log', tabindex: '0', 'aria-label': 'Conversation', role: 'region' })
    log.addEventListener('scroll', () => {
      if (log.isConnected && chat() === ch) {
        ch.scroll = Math.max(0, log.scrollTop)
        save()
      }
    })
    C.replaceChildren(
      h(
        'div',
        { class: 'chathead' },
        h('h2', { id: 'chatName' }, ch.name),
        h(
          'p',
          {},
          'Private messages · Shared priorities and decisions · ' +
            (local ? 'On-device answers' : 'Scripted replies'),
        ),
      ),
      log,
      h(
        'div',
        { class: 'composer' },
        h(
          'div',
          { class: 'measure' },
          local ? h('div', { id: 'memory' }) : null,
          h(
            'form',
            {
              onsubmit: (e) => {
                e.preventDefault()
                doSend()
              },
            },
            ta,
            h('button', { class: 'btn primary', id: 'sendBtn' }, local ? 'Ask Mac' : 'Send'),
          ),
          h('p', { id: 'sendErr', class: 'status bad', role: 'status' }),
        ),
      ),
    )
    fillLog()
    log.scrollTop = ch.scroll || 0
  } else fillLog()
  fillInputs()
}
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
function fillInputs() {
  const box = $('memory')
  if (!box) return
  const ch = chat(),
    p = prepare(S, $('draft').value.trim()),
    sent = p.request.history,
    expanded = $('inputs')?.open,
    top = $('inputList')?.scrollTop ?? 0
  const paused = S.withdrawn[S.rev]
  const note = paused
    ? 'Survey withdrawn. Nothing is sent.'
    : ch.memory === 'on'
      ? sent.length
        ? 'Sends your question, the board and ' + plural(sent.length, 'earlier turn') + ' from this chat.'
        : 'Sends your question and the board. No earlier turns to send yet.'
      : ch.memory === 'off'
        ? 'No history. Sends your question and the board. Later questions will not include this exchange.'
        : 'This chat started without history. Sends only your question and the board.'
  const change = (on) => () => {
    run(() => setMemory(S, ch.id, on))
    $('memoryBtn').focus()
  }
  const left = [
    'Messages and drafts in ' + S.chats.filter((c) => c !== ch).map((c) => c.name).join(', '),
    'Project names and other projects',
    S.preview ? 'Priorities you have not applied' : null,
    ch.memory !== 'on' && p.total ? plural(p.total, 'earlier turn') + ' in this chat' : null,
    p.older ? plural(p.older, 'older turn') + ' that did not fit' : null,
    ch.memory === 'on' && p.excluded
      ? plural(p.excluded, 'turn') + ' asked without history, left out by you or based on withdrawn evidence'
      : null,
  ].filter(Boolean)
  box.replaceChildren(
    h(
      'div',
      { class: 'memory' },
      h('p', { id: 'memoryNote', role: 'status' }, note),
      h(
        'button',
        {
          class: 'btn quiet',
          type: 'button',
          id: 'memoryBtn',
          'aria-describedby': 'memoryNote',
          onclick: change(ch.memory !== 'on'),
        },
        ch.memory === 'on'
          ? 'Ask without history'
          : ch.memory === 'off'
            ? 'Use history again'
            : p.total
              ? 'Include ' + plural(p.total, 'earlier turn')
              : 'Use history',
      ),
    ),
    paused
      ? ''
      : h(
          'details',
          { id: 'inputs' },
          h('summary', {}, 'What this Mac receives'),
          h(
            'div',
            { id: 'inputList', tabindex: '0', role: 'region', 'aria-label': 'Model input' },
            h('h3', {}, 'Earlier turns · ' + sent.length + ' of ' + p.total),
            sent.length
              ? h(
                  'ol',
                  { class: 'plain' },
                  sent.map((t, i) =>
                    h(
                      'li',
                      {},
                      h('p', {}, h('strong', {}, 'You. '), t.question),
                      h('p', {}, h('strong', {}, 'Answer. '), t.answer),
                      h(
                        'button',
                        {
                          class: 'btn link',
                          type: 'button',
                          id: 'omit-' + p.ids[i],
                          'aria-label': 'Leave out the turn “' + t.question.slice(0, 60) + '”',
                          onclick: () => {
                            run(() => leaveOut(S, ch.id, p.ids[i]))
                            $('inputs').querySelector('summary').focus()
                          },
                        },
                        'Leave out',
                      ),
                    ),
                  ),
                )
              : h('p', { class: 'muted' }, 'None.'),
            p.shortened
              ? h('p', { class: 'muted' }, plural(p.shortened, 'long turn') + ' shortened, marked with ….')
              : null,
            h('h3', {}, 'Board'),
            h('p', { id: 'inputBoard' }, p.request.context),
            h('h3', {}, 'Not sent'),
            h('ul', { class: 'plain' }, left.map((t) => h('li', {}, t))),
          ),
        ),
  )
  if (expanded && $('inputs')) {
    $('inputs').open = true
    $('inputList').scrollTop = top
  }
}
function fillLog() {
  const ch = chat(),
    log = $('log')
  log.replaceChildren(
    h(
      'div',
      { class: 'measure' },
      ch.msgs.length
        ? h(
            'ol',
            { class: 'msgs' },
            ch.msgs.map((m) =>
              h(
                'li',
                { class: 'msg ' + m.role },
                h(
                  'div',
                  { class: 'who' },
                  m.role === 'user'
                    ? 'You'
                    : m.model
                      ? 'On-device · ' +
                        m.model +
                        (m.turns ? ' · used ' + plural(m.turns, 'earlier turn') : '')
                      : 'Assistant · scripted',
                ),
                h('p', {}, m.text),
                m.inst
                  ? h(
                      'button',
                      {
                        class: 'btn link',
                        id: 'open-' + m.id,
                        'aria-expanded': String(S.ui.open && S.ui.turn && S.ui.turn.msg === m.id),
                        'aria-controls': 'right',
                        onclick: (e) => openInst(ch.id, m.id, e.currentTarget),
                      },
                      S.ui.open && S.ui.turn && S.ui.turn.msg === m.id
                        ? 'Comparison open'
                        : 'Open venue comparison',
                    )
                  : null,
              ),
            ),
          )
        : h(
            'div',
            { class: 'welcome' },
            h(
              'div',
              { class: 'who' },
              S.active === 'c1' ? 'Venue study   /   01' : 'Handover   /   02',
            ),
            h(
              'h2',
              {},
              S.active === 'c1' ? 'Which venue fits our plans?' : 'What did we agree on?',
            ),
            h(
              'p',
              {},
              S.active === 'c1'
                ? 'Explore the trade-off between price and a quiet room.'
                : 'Review the project decision and the question still open.',
            ),
            starter(ch),
          ),
    ),
  )
}
function starter(ch) {
  return h(
    'button',
    {
      class: 'chip',
      type: 'button',
      id: 'chip',
      onclick: () => {
        const t = $('draft')
        if (!t.value) {
          t.value = ch.suggest
          ch.draft = ch.suggest
          save()
          renderLeft()
          fillInputs()
        }
        t.focus()
      },
    },
    ch.suggest + ' ↗',
  )
}
function stopRequest(message = 'Request stopped. Draft kept.') {
  if (!request) return
  request.abort()
  request = null
  $('sendBtn').textContent = 'Ask Mac'
  $('sendErr').textContent = message
}
async function doSend() {
  const ta = $('draft')
  const question = ta.value.trim()
  if (request) {
    stopRequest()
    return
  }
  let generated, turns
  if (local) {
    if (blocked || S.withdrawn[S.rev]) {
      $('sendErr').textContent = blocked || 'Survey withdrawn. On-device answers paused. Draft kept.'
      return
    }
    if (!loopback || !question || question.length > 2000 || invalid) {
      $('sendErr').textContent = !loopback
        ? 'On-device mode requires the local launcher.'
        : invalid
          ? 'Correct the priorities first.'
          : 'Ask a question of up to 2,000 characters.'
      return
    }
    const { active, ver } = S
    const { request: input } = prepare(S, question)
    turns = input.history.length
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => {
      if (request === controller) stopRequest('Timed out. No answer was saved.')
    }, 90000)
    $('sendBtn').textContent = 'Stop'
    $('sendErr').textContent = 'Waiting for this Mac…'
    try {
      const response = await fetch('/answer', {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(input),
      })
      if (!response.ok) throw Error()
      const result = await response.json()
      if (
        typeof result.answer !== 'string' ||
        !result.answer.trim() ||
        result.answer.length > 12000 ||
        typeof result.model !== 'string' ||
        !result.model.trim() ||
        result.model.length > 120
      )
        throw Error()
      if (request !== controller) return
      if (
        active !== S.active ||
        ver !== S.ver ||
        blocked ||
        ta.value.trim() !== question ||
        !ta.isConnected
      ) {
        stopRequest('Context changed. No answer was saved.')
        return
      }
      generated = result
    } catch {
      if (request === controller)
        stopRequest('On-device answer unavailable. Draft kept. Nothing was substituted.')
      return
    } finally {
      clearTimeout(timeout)
      if (request === controller) {
        request = null
        $('sendBtn').textContent = 'Ask Mac'
      }
    }
  }
  const r = send(S, S.active, question)
  if (r.ok && generated)
    Object.assign(r.reply, {
      text: generated.answer,
      model: generated.model,
      rev: S.rev,
      turns,
    })

  if (!r.ok) {
    $('sendErr').textContent = r.msg
    return
  }
  $('sendErr').textContent = ''
  ta.value = ''
  if (r.reply.inst && (!S.ui.pinned || !S.ui.open)) {
    S.ui.open = true
    S.ui.turn = { chat: S.active, msg: r.reply.id }
    opener = null
  }
  save()
  renderAll()
  const log = $('log')
  log.scrollTop = log.scrollHeight
  chat().scroll = log.scrollTop
  save()
  if (drawer === 'right') $('instTitle').focus()
  else ta.focus()
}
function switchChat(id) {
  stopRequest()
  const log = $('log')
  if (log) chat().scroll = log.scrollTop
  S.active = id
  if (!S.ui.pinned || mq.matches) S.ui.open = false
  invalid = false
  status = { msg: '', ok: true }
  save()
  renderLeft()
  renderCenter(true)
  renderRight()
  $('left').classList.remove('open')
  syncDrawers()
  $('draft').focus()
}
function openInst(chatId, msgId, btn) {
  stopRequest()
  $('right').scrollTop = 0
  S.ui.open = true
  S.ui.turn = { chat: chatId, msg: msgId }
  opener = btn ? btn.id : null
  save()
  renderAll()
  const t = $('instTitle')
  if (t) t.focus()
}
function closeInst() {
  stopRequest()
  invalid = false
  S.ui.open = false
  S.ui.pinned = false
  save()
  renderAll()
  const back = (opener && $(opener)) || (S.ui.turn && $('open-' + S.ui.turn.msg)) || $('draft')
  if (back && !back.closest('[inert]')) back.focus()
  else $('draft').focus()
}
function renderRight() {
  invalid = false
  const R = $('right'),
    show = !!(S.project && S.ui.open)
  R.hidden = !show
  $('body').classList.toggle('inst', show)
  if (!show) {
    R.replaceChildren()
    R.scrollTop = 0
    return
  }
  const tc = S.chats.find((c) => c.id === S.ui.turn.chat),
    wv = S.preview || S.applied,
    src = SOURCES[S.rev]
  const w0 = h('input', {
    type: 'number',
    id: 'w0',
    min: '0',
    max: '3',
    step: '1',
    inputmode: 'numeric',
    value: String(wv[0]),
    oninput: onW,
  })
  const w1 = h('input', {
    type: 'number',
    id: 'w1',
    min: '0',
    max: '3',
    step: '1',
    inputmode: 'numeric',
    value: String(wv[1]),
    oninput: onW,
  })
  R.replaceChildren(
    h(
      'div',
      { class: 'rail' },
      h(
        'div',
        {},
        h('h2', { id: 'instTitle', tabindex: '-1' }, 'Venue comparison'),
        h(
          'p',
          { class: 'muted' },
          'Survey ' + src.rev + '   /   ' + (tc ? tc.name : 'Venue study'),
        ),
      ),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'btn',
            id: 'pinBtn',
            'aria-pressed': String(S.ui.pinned),
            onclick: () => {
              S.ui.pinned = !S.ui.pinned
              save()
              renderRight()
              $('pinBtn').focus()
            },
          },
          S.ui.pinned ? 'Pinned' : 'Pin',
        ),
        h('button', { class: 'btn', id: 'closeBtn', onclick: closeInst }, 'Close'),
      ),
    ),
    !S.withdrawn[S.rev]
      ? h(
          'fieldset',
          {},
          h('legend', {}, 'Priorities · 0–3'),
          h('label', { for: 'w0' }, 'Price', w0),
          h('label', { for: 'w1' }, 'Quiet', w1),
          h('p', { id: 'werr', class: 'status bad', role: 'alert' }),
        )
      : '',
    h('div', { id: 'res' }),
    h('h3', {}, 'Evidence'),
    h(
      'p',
      {},
      h('strong', {}, src.label),
      ' — ' +
        (S.withdrawn[S.rev]
          ? 'Withdrawn.'
          : S.rev === 'R2' && S.withdrawn.R1
            ? 'Replacement survey.'
            : src.note),
    ),
    h(
      'div',
      { class: 'row' },
      !S.revs.includes('R2')
        ? h(
            'button',
            {
              class: 'btn',
              id: 'pubBtn',
              'data-ver': S.ver,
              onclick: (e) => run(() => publishR2(S, +e.currentTarget.dataset.ver)),
            },
            'Update to R2',
          )
        : null,
      !S.withdrawn[S.rev]
        ? h(
            'button',
            {
              class: 'btn',
              id: 'wdBtn',
              'data-ver': S.ver,
              onclick: (e) => run(() => withdraw(S, +e.currentTarget.dataset.ver)),
            },
            'Withdraw evidence ' + S.rev,
          )
        : null,
    ),

    h('p', { id: 'imsg', class: 'status' + (status.ok ? '' : ' bad'), role: 'status' }, status.msg),
  )
  renderRes()
}
function onW() {
  stopRequest()
  const r = setPreview(S, $('w0').value, $('w1').value)
  invalid = !r.ok
  $('imsg').textContent = ''
  $('werr').textContent = r.ok ? '' : r.msg
  save()
  renderRes()
}
function renderRes() {
  const X = $('res')
  if (!X) return
  const expanded = $('cross')?.open
  if (invalid) {
    X.replaceChildren()
    return
  }
  const prev = !!S.preview,
    w = S.preview || S.applied,
    wd = S.withdrawn[S.rev],
    g = canAccept(S)
  const parts = wd
    ? []
    : [
        h(
          'p',
          { class: 'mode' + (prev ? ' preview' : '') },
          prev
            ? 'Preview of ' + wText(w) + ' — not applied. Applied: ' + wText(S.applied) + '.'
            : 'Applied · ' + wText(w),
        ),
      ]
  if (wd)
    parts.push(
      h('p', { class: 'contrast' }, 'Evidence from ' + S.rev + ' was withdrawn and is hidden.'),
    )
  else {
    const c = compare(S.rev, w)
    parts.push(
      h(
        'div',
        { class: 'chart' + (prev ? ' preview' : ''), 'aria-hidden': 'true' },
        c.rows.map((r) =>
          h(
            'div',
            { class: 'bar-row' },
            h(
              'div',
              { class: 'bar-label' },
              r.name,
              h('strong', {}, r.score === null ? 'No score' : r.score + ' / 100'),
            ),
            h(
              'div',
              { class: 'track' },
              h('div', { class: 'bar', style: 'width:' + (r.score || 0) + '%' }),
            ),
          ),
        ),
      ),
      h(
        'table',
        {},
        h(
          'caption',
          {},
          (prev ? 'Preview' : 'Applied') +
            ' · source ' +
            S.rev +
            ' · Ratings 1–5, higher is better',
        ),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            ['Venue', 'Price', 'Quiet', 'Sum', 'Score'].map((t) => h('th', { scope: 'col' }, t)),
          ),
        ),
        h(
          'tbody',
          {},
          c.rows.map((r) =>
            h(
              'tr',
              {},
              h('th', { scope: 'row' }, r.name),
              h('td', {}, r.price),
              h('td', {}, r.quiet),
              h('td', {}, r.sum),
              h('td', {}, r.score === null ? '—' : r.score),
            ),
          ),
        ),
      ),
      h(
        'p',
        { class: 'result', id: 'result' },
        c.winner
          ? c.winner.name + ' leads by ' + Math.abs(c.rows[0].score - c.rows[1].score) + ' points.'
          : c.reason === 'zero'
            ? 'No winner: all weights are 0.'
            : 'No winner: exact sums tie.',
      ),
    )
  }
  if (!wd)
    parts.push(
      h(
        'div',
        { class: 'row edit' },
        h(
          'button',
          {
            class: 'btn',
            id: 'applyBtn',
            disabled: !prev,
            'data-ver': S.ver,
            onclick: (e) => run(() => apply(S, +e.currentTarget.dataset.ver)),
          },
          'Apply',
        ),
        h(
          'button',
          { class: 'btn', id: 'discardBtn', disabled: !prev, onclick: () => run(() => discard(S)) },
          'Discard',
        ),
        h(
          'button',
          {
            class: 'btn',
            id: 'undoBtn',
            disabled: !S.hist.length,
            'data-ver': S.ver,
            onclick: (e) => run(() => undo(S, +e.currentTarget.dataset.ver)),
          },
          'Undo',
        ),
      ),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'btn primary',
            id: 'acceptBtn',
            disabled: !g.ok,
            'aria-describedby': 'acchelp',
            'data-ver': S.ver,
            onclick: (e) => run(() => accept(S, +e.currentTarget.dataset.ver, S.active)),
          },
          g.ok ? 'Accept ' + g.c.winner.name : 'Accept decision',
        ),
      ),
      h(
        'p',
        { class: 'muted', id: 'acchelp' },
        g.ok ? 'Saves the decision and its ' + S.rev + ' evidence for both chats.' : g.msg,
      ),
    )
  S.decisions.forEach((d) => {
    let t = S.withdrawn[d.rev]
      ? d.id + ' · Accepted ' + d.winner + ' on ' + d.rev + '. Evidence withdrawn.'
      : d.id +
        ' accepted under ' +
        d.rev +
        ': ' +
        d.winner +
        ' (' +
        d.rows.map((r) => r.name + ' ' + r.score).join(' vs ') +
        ', ' +
        wText(d.weights) +
        ').'
    if (d.rev !== S.rev) {
      if (wd) t += ' Current evidence ' + S.rev + ' is withdrawn.'
      else {
        const n = compare(S.rev, d.weights)
        t +=
          ' Same priorities on ' +
          S.rev +
          ': ' +
          (n.winner ? n.winner.name : 'no winner') +
          ' (' +
          n.rows.map((r) => r.name + ' ' + r.score).join(' vs ') +
          ')' +
          ((n.winner && n.winner.name) !== d.winner
            ? ' — differs from the accepted decision.'
            : ' — consistent.')
      }
    }
    parts.push(h('p', { class: 'contrast' }, t))
  })
  if (!wd) {
    const picks = alternatives(S)
    const plot = h('div', { id: 'plot', 'aria-hidden': 'true' })
    const details = h(
      'details',
      { id: 'cross' },
      h('summary', {}, 'What would reverse the result?'),
      h(
        'p',
        { class: 'muted' },
        'Score = 20 × weighted sum ÷ total weight, rounded to the nearest point. Lines show all possible shares, while ticks mark selectable ones.',
      ),
      h(
        'p',
        { class: 'muted' },
        'Solid line · Old Mill. Dashed line · Harbour Hall. The marker follows the displayed priorities.',
      ),
      plot,
      h(
        'p',
        {},
        picks.length
          ? 'Nearest changes from applied priorities · ' + picks[0].distance + ' steps'
          : 'No strict reversal from these priorities.',
      ),
      picks.map(({ p, q }) =>
        h(
          'button',
          {
            class: 'btn pick',
            onclick: () => {
              $('w0').value = p
              $('w1').value = q
              onW()
              $('w0').focus()
            },
          },
          'Try ' + wText([p, q]),
        ),
      ),
    )
    details.addEventListener('toggle', () => {
      if (details.open) {
        drawPlot(plot, vector(S.rev, w))
        if (!expanded) details.scrollIntoView({ block: 'nearest' })
      }
    })
    parts.push(details)
  }
  X.replaceChildren(...parts)
  if (expanded && $('cross')) $('cross').open = true
}
new ResizeObserver(() => {
  if ($('cross')?.open) drawPlot($('plot'), vector(S.rev, S.preview || S.applied))
}).observe($('right'))
function syncDrawers() {
  const nar = mq.matches && !blocked,
    lo = $('left').classList.contains('open'),
    folded = mid.matches && !blocked,
    ro = nar && S.ui.open && S.project
  drawer = folded && lo ? 'left' : ro ? 'right' : null
  $('backdrop').classList.toggle('on', !!drawer)
  $('leftBtn').setAttribute('aria-expanded', String(lo))
  $('center').inert = !!drawer
  document.querySelector('.top').inert = !!drawer
  $('left').inert = folded && !lo
  $('right').inert = folded && lo
}
function openLeft() {
  opener = 'leftBtn'
  $('left').classList.add('open')
  syncDrawers()
  const f = $('leftClose')
  if (f) f.focus()
}
function closeDrawer(silent) {
  if ($('left').classList.contains('open')) {
    $('left').classList.remove('open')
    syncDrawers()
    if (!silent) $('leftBtn').focus()
    return
  }
  if (S.ui.open) closeInst()
}
$('leftBtn').addEventListener('click', openLeft)
$('backdrop').addEventListener('click', () => closeDrawer())
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !$('resetDlg').open &&
    (drawer || (S.ui.open && $('right').contains(document.activeElement)))
  ) {
    e.preventDefault()
    closeDrawer()
  }
})
for (const query of [mq, mid]) query.addEventListener('change', () => {
  $('left').classList.remove('open')
  syncDrawers()
  if (drawer === 'right') $('instTitle').focus()
  else $('draft')?.focus()
})
$('resetBtn').addEventListener('click', () => {
  $('resetDlg').returnValue = 'cancel'
  $('resetDlg').showModal()
})
$('resetDlg').addEventListener('close', () => {
  if ($('resetDlg').returnValue === 'reset') {
    stopRequest()
    if (!memory) {
      try {
        if (localStorage.getItem(KEY) !== raw) {
          blocked = 'Reload before resetting a changed study.'
          noteStore()
          return
        }
        localStorage.removeItem(KEY)
      } catch {
        return
      }
    }
    raw = null
    blocked = ''
    invalid = false
    S = fresh()
    opener = null
    status = { msg: '', ok: true }
    $('center').replaceChildren()
    save()
    renderAll()
    const p = $('pname')
    if (p) p.focus()
  } else $('resetBtn').focus()
})
window.addEventListener('popstate', enterProject)
S = load()
noteStore()
renderAll()
if (drawer === 'right') $('instTitle').focus()
window.addEventListener('storage', (e) => {
  if ((e.key === KEY || e.key === null) && e.newValue !== raw) {
    stopRequest()
    blocked = 'Workspace changed in another tab. Reload before editing.'
    noteStore()
    syncDrawers()
  }
})

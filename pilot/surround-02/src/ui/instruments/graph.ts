import { html, svg, type TemplateResult } from 'lit-html'
import { workdays } from '../../core/calendar.ts'
import type { State } from '../../core/journal.ts'
import { taskOf, type Op, type Task } from '../../core/model.ts'
import { cycles, downstream, forecast } from '../../core/schedule.ts'
import type { UiState } from '../ui-state.ts'

export interface GraphCallbacks {
  readonly onSelectTask: (taskId: string | null) => void
  readonly onHoverTask: (taskId: string | null) => void
  readonly onCommitEdit: (op: Op, announceText?: string) => void
  readonly onSetConnectFrom: (taskId: string | null) => void
}

const PAD = 12
const LINE_H = 14

/** Column per task: as late as what waits on it allows, so an arrow rarely has to pass a third task. Cycles are safe. */
const computeLayers = (tasks: ReadonlyArray<Task>): Map<string, number> => {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const early = new Map<string, number>(), late = new Map<string, number>()
  const seen = new Set<string>()
  const depth = (id: string): number => {
    const known = early.get(id)
    if (known !== undefined) return known
    if (seen.has(id)) return 0
    seen.add(id)
    const d = Math.max(0, ...byId.get(id)!.after.filter((a) => byId.has(a)).map((a) => depth(a) + 1))
    early.set(id, d)
    return d
  }
  for (const t of tasks) depth(t.id)
  const order = [...tasks].sort((x, y) => early.get(y.id)! - early.get(x.id)!)
  for (const t of order) {
    const waiting = tasks.filter((s) => s.after.includes(t.id) && late.has(s.id)).map((s) => late.get(s.id)! - 1)
    late.set(t.id, Math.max(early.get(t.id)!, waiting.length ? Math.min(...waiting) : 0))
  }
  return late
}

/** Whole words on as many lines as they need, at most three. */
const wrap = (name: string, chars: number): string[] => {
  const lines: string[] = []
  for (const w of name.split(/(?<=-)|\s+/)) {
    const prev = lines.at(-1)
    const joined = prev === undefined ? w : prev.endsWith('-') ? prev + w : `${prev} ${w}`
    if (prev !== undefined && joined.length <= chars) lines[lines.length - 1] = joined
    else lines.push(w)
  }
  return lines.length > 3 ? [...lines.slice(0, 2), `${lines[2]!.slice(0, chars - 1)}…`] : lines
}

export const graphKeySentence = (state: State, selectedTask: string | null): { text: string; isLate: boolean } => {
  const cyc = cycles(state.draft)
  if (cyc.length > 0) {
    const names = cyc[0]!.map((id) => taskOf(state.draft, id)?.name ?? id).join(' → ')
    return { text: `Kreis: ${names}. Eine Abhängigkeit muss entfernt werden.`, isLate: true }
  }
  if (selectedTask) {
    const t = taskOf(state.draft, selectedTask)
    if (t) {
      const down = downstream(state.draft, selectedTask)
      if (down.size === 0) return { text: `Auf ${t.name} wartet derzeit keine weitere Aufgabe.`, isLate: false }
      return {
        text: `${down.size} ${down.size === 1 ? 'Aufgabe wartet' : 'Aufgaben warten'} auf ${t.name}.`,
        isLate: false,
      }
    }
  }
  const f = forecast(state.draft)
  const missing = state.draft.tasks.filter((t) => t.scope === 'release' && t.days === null)
  if (missing.length > 0) {
    return { text: `Schätzung fehlt bei: ${missing.map((t) => t.name).join(', ')}.`, isLate: false }
  }
  return {
    text: `Kritische Kette: ${f.critical.map((id) => taskOf(state.draft, id)?.name ?? id).join(' → ') || 'keine'}.`,
    isLate: false,
  }
}

export const renderGraphInstrument = (
  state: State,
  ui: UiState,
  cb: GraphCallbacks,
): TemplateResult => {
  const tasks = state.draft.tasks.filter((t) => t.scope === 'release')
  if (tasks.length === 0) return html`<p class="plan-hint">Noch keine Aufgaben im Plan.</p>`

  const f = forecast(state.draft)
  const cyc = cycles(state.draft)
  const cycleSet = new Set(cyc.flat())
  const criticalSet = new Set(f.critical)
  const layers = computeLayers(tasks)
  const maxLayer = Math.max(0, ...layers.values())

  const byLayer: Task[][] = Array.from({ length: maxLayer + 1 }, () => [])
  for (const t of tasks) byLayer[layers.get(t.id) ?? 0]!.push(t)

  const maxRows = Math.max(1, ...byLayer.map((c) => c.length))
  const room = ui.room.get('graph') ?? 600
  const cols = maxLayer + 1
  // Left to right when the boxes stay readable, otherwise top to bottom.
  const down = (room - PAD * 2 - maxLayer * 40) / cols < 132
  const gap = down ? 12 : 40
  const across = down ? maxRows : cols
  const nodeW = Math.round(Math.min(216, Math.max(132, (room - PAD * 2 - gap * (across - 1)) / across)))
  const names = new Map(tasks.map((t) => [t.id, wrap(t.name, Math.floor((nodeW - 18) / 6.3))]))
  const nodeH = 26 + LINE_H * Math.max(...[...names.values()].map((l) => l.length))
  const pos = new Map<string, { x: number; y: number }>()
  byLayer.forEach((col, li) => col.forEach((t, ri) => pos.set(t.id, down
    ? { x: PAD + ri * (nodeW + gap), y: PAD + li * (nodeH + 30) }
    : { x: PAD + li * (nodeW + gap), y: PAD + ri * (nodeH + 16) })))

  const svgW = PAD * 2 + across * nodeW + (across - 1) * gap
  const svgH = PAD * 2 + (down ? cols * nodeH + maxLayer * 30 : maxRows * nodeH + (maxRows - 1) * 16)

  const activeId = ui.selectedTask
  const activeDown = activeId ? downstream(state.draft, activeId) : null

  const toggleDependency = (predId: string, succId: string, mode: 'add' | 'remove') => {
    const succ = taskOf(state.draft, succId)
    if (!succ || predId === succId) return
    const nextAfter = mode === 'add'
      ? (succ.after.includes(predId) ? succ.after : [...succ.after, predId])
      : succ.after.filter((a) => a !== predId)
    const predName = taskOf(state.draft, predId)?.name ?? predId
    cb.onCommitEdit(
      { op: 'after', task: succId, after: nextAfter },
      mode === 'add'
        ? `Abhängigkeit hinzugefügt: ${succ.name} wartet auf ${predName}.`
        : `Abhängigkeit entfernt: ${succ.name} wartet nicht mehr auf ${predName}.`,
    )
  }

  return html`
    <div class="graph-scroll">
      <svg
        class="graph-svg"
        width="${svgW}"
        height="${svgH}"
        viewBox="0 0 ${svgW} ${svgH}"
        role="group"
        aria-label="Abhängigkeitsgraph, Pfeile bedeuten muss vorher fertig sein"
      >
        <defs>
          <marker id="arrow-muted" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="rgb(150,150,150)" />
          </marker>
          <marker id="arrow-accent" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="rgb(37,88,142)" />
          </marker>
          <marker id="arrow-late" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="rgb(162,42,42)" />
          </marker>
        </defs>

        <!-- Edges: pred -> succ -->
        ${tasks.flatMap((succ) =>
          succ.after.map((predId) => {
            const p1 = pos.get(predId)
            const p2 = pos.get(succ.id)
            if (!p1 || !p2) return ''
            const inCycle = cycleSet.has(predId) && cycleSet.has(succ.id)
            const onCritical = criticalSet.has(predId) && criticalSet.has(succ.id)
            const kept = !activeId || predId === activeId || (activeDown?.has(predId) && activeDown?.has(succ.id))
            const x1 = down ? p1.x + nodeW / 2 : p1.x + nodeW
            const y1 = down ? p1.y + nodeH : p1.y + nodeH / 2
            const x2 = down ? p2.x + nodeW / 2 : p2.x - 2
            const y2 = down ? p2.y - 2 : p2.y + nodeH / 2
            const pathD = down
              ? `M ${x1} ${y1} C ${x1} ${y1 + 16}, ${x2} ${y2 - 16}, ${x2} ${y2}`
              : x2 >= x1
                ? `M ${x1} ${y1} C ${x1 + 20} ${y1}, ${x2 - 20} ${y2}, ${x2} ${y2}`
                : `M ${x1} ${y1} C ${x1 + 24} ${y1 - 26}, ${x2 - 24} ${y2 - 26}, ${x2} ${y2}`
            const stroke = inCycle ? 'rgb(162,42,42)' : onCritical ? 'rgb(37,88,142)' : 'rgb(160,160,160)'
            const marker = inCycle ? 'url(#arrow-late)' : onCritical ? 'url(#arrow-accent)' : 'url(#arrow-muted)'
            return svg`
              <path
                d="${pathD}"
                fill="none"
                stroke="${stroke}"
                stroke-width="${inCycle || onCritical ? '1.8' : '1.2'}"
                opacity="${kept ? '1' : '0.22'}"
                marker-end="${marker}"
              />
            `
          }),
        )}

        <!-- Nodes -->
        ${tasks.map((t) => {
          const p = pos.get(t.id)!
          const inCycle = cycleSet.has(t.id)
          const onCritical = criticalSet.has(t.id)
          const missingEst = t.days === null
          const isSelected = ui.selectedTask === t.id
          const isHovered = ui.hoveredTask === t.id
          const kept = !activeId || t.id === activeId || Boolean(activeDown?.has(t.id))
          const isConnectSource = ui.graphConnectFrom === t.id
          const stroke = inCycle
            ? 'rgb(162,42,42)'
            : isSelected || onCritical || isHovered
              ? 'rgb(37,88,142)'
              : 'rgb(185,185,185)'

          return svg`
            <g
              class="graph-node"
              data-task="${t.id}"
              tabindex="0"
              role="button"
              aria-pressed="${isSelected}"
              aria-label="${t.name}${missingEst ? ', Schätzung fehlt' : `, ${workdays(t.days!)}`}"
              opacity="${kept ? '1' : '0.28'}"
              @click=${() => {
                if (ui.graphConnectFrom && ui.graphConnectFrom !== t.id) {
                  toggleDependency(ui.graphConnectFrom, t.id, 'add')
                  cb.onSetConnectFrom(null)
                } else {
                  cb.onSelectTask(isSelected ? null : t.id)
                }
              }}
              @keydown=${(e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  cb.onSelectTask(isSelected ? null : t.id)
                }
              }}
              @mouseenter=${() => cb.onHoverTask(t.id)}
              @mouseleave=${() => cb.onHoverTask(null)}
            >
              <rect
                x="${p.x}"
                y="${p.y}"
                width="${nodeW}"
                height="${nodeH}"
                rx="8"
                fill="${isSelected ? 'rgb(238,243,248)' : '#ffffff'}"
                stroke="${stroke}"
                stroke-width="${isSelected || inCycle || onCritical ? '1.8' : '1.1'}"
                stroke-dasharray="${missingEst ? '4 3' : 'none'}"
              />
              ${names.get(t.id)!.map((line, i) => svg`<text x="${p.x + 9}" y="${p.y + 17 + i * LINE_H}" font-size="12" font-weight="500" fill="rgb(13,13,13)">${line}</text>`)}
              <text x="${p.x + 9}" y="${p.y + nodeH - 8}" font-size="11" fill="${missingEst || inCycle ? 'rgb(162,42,42)' : 'rgb(89,89,89)'}" class="tabular">
                ${missingEst ? 'Schätzung fehlt' : `${workdays(t.days!)}${t.who ? ` · ${t.who}` : ''}`}
              </text>

              <!-- Drag/click edge handle on right side -->
              <circle
                cx="${down ? p.x + nodeW / 2 : p.x + nodeW}"
                cy="${down ? p.y + nodeH : p.y + nodeH / 2}"
                r="5"
                fill="${isConnectSource ? 'rgb(37,88,142)' : '#ffffff'}"
                stroke="rgb(37,88,142)"
                stroke-width="1.4"
                style="cursor: crosshair"
                @pointerdown=${(e: PointerEvent) => {
                  e.stopPropagation()
                  cb.onSetConnectFrom(t.id)
                  const onUp = (ue: PointerEvent) => {
                    window.removeEventListener('pointerup', onUp)
                    const el = document.elementFromPoint(ue.clientX, ue.clientY)?.closest('[data-task]') as HTMLElement | null
                    const targetId = el?.getAttribute('data-task')
                    if (targetId && targetId !== t.id) {
                      toggleDependency(t.id, targetId, 'add')
                      cb.onSetConnectFrom(null)
                    }
                  }
                  window.addEventListener('pointerup', onUp)
                }}
              >
                <title>Abhängigkeit von ${t.name} ziehen</title>
              </circle>
            </g>
          `
        })}
      </svg>
    </div>

    ${ui.graphConnectFrom ? html`
      <p class="plan-hint">Zielaufgabe anklicken, die auf ${taskOf(state.draft, ui.graphConnectFrom)?.name} warten soll.
        <button type="button" class="text-act is-muted" @click=${() => cb.onSetConnectFrom(null)}>Abbrechen</button>
      </p>
    ` : ''}

    <form
      class="graph-form"
      @submit=${(e: SubmitEvent) => {
        e.preventDefault()
        const form = e.currentTarget as HTMLFormElement
        const pred = (form.elements.namedItem('pred') as HTMLSelectElement).value
        const succ = (form.elements.namedItem('succ') as HTMLSelectElement).value
        if (pred && succ && pred !== succ) toggleDependency(pred, succ, 'add')
      }}
    >
      <label class="sr-only" for="graph-pred">Muss vorher fertig sein</label>
      <select id="graph-pred" name="pred" class="small-select">
        ${tasks.map((t) => html`<option value="${t.id}">${t.name}</option>`)}
      </select>
      <span class="graph-arrow-lbl">vor</span>
      <label class="sr-only" for="graph-succ">Wartet darauf</label>
      <select id="graph-succ" name="succ" class="small-select">
        ${tasks.map((t, i) => html`<option value="${t.id}" ?selected=${i === 1}>${t.name}</option>`)}
      </select>
      <button type="submit" class="step-btn">Verbinden</button>
      <button
        type="button"
        class="step-btn"
        @click=${(e: Event) => {
          const form = (e.currentTarget as HTMLElement).closest('form')!
          const pred = (form.elements.namedItem('pred') as HTMLSelectElement).value
          const succ = (form.elements.namedItem('succ') as HTMLSelectElement).value
          if (pred && succ) toggleDependency(pred, succ, 'remove')
        }}
      >Lösen</button>
    </form>
  `
}

export const renderGraphTextAlt = (state: State): TemplateResult => html`
  <table class="alt-table">
    <thead>
      <tr><th>Aufgabe</th><th>Muss vorher fertig sein</th><th>Schätzung</th></tr>
    </thead>
    <tbody>
      ${state.draft.tasks.filter((t) => t.scope === 'release').map((t) => html`
        <tr data-task="${t.id}">
          <td>${t.name}</td>
          <td>${t.after.length ? t.after.map((id) => taskOf(state.draft, id)?.name ?? id).join(', ') : 'keine'}</td>
          <td>${t.days === null ? 'fehlt' : workdays(t.days)}</td>
        </tr>
      `)}
    </tbody>
  </table>
`

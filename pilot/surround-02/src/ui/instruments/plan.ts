import { html, svg, type TemplateResult } from 'lit-html'
import { addDays, daysBetween, long, mondayOf, onWorkday, short, workdays } from '../../core/calendar.ts'
import { applyOp, type State } from '../../core/journal.ts'
import type { Op, Plan, Task } from '../../core/model.ts'
import { forecast } from '../../core/schedule.ts'
import type { UiState } from '../ui-state.ts'

export interface PlanCallbacks {
  readonly onSelectTask: (taskId: string | null) => void
  readonly onHoverTask: (taskId: string | null) => void
  readonly onPreview: (op: Op | null, keyboardTask?: string | null) => void
  readonly onCommitEdit: (op: Op, announceText?: string) => void
}

let WORKDAY_W = 36 // Set once per render from the room there is.
const WEEKEND_GAP = 6
const ROW_H = 44
const HEADER_H = 50
const SLACK_H = 26
const PAD_L = 8
const PAD_R = 12

/** Build an ordered list of working days from `origin` (a Monday) covering `count` workdays. */
const buildWorkdays = (origin: string, count: number): string[] => {
  const days: string[] = []
  let d = origin
  for (let i = 0; i < count; i++) {
    days.push(d)
    d = addDays(d, 1)
  }
  return days
}

/** X coordinate of the left edge of workday index `idx` (0-based from a Monday). */
const xForIndex = (idx: number): number => {
  const weeks = Math.floor(idx / 5)
  return PAD_L + idx * WORKDAY_W + weeks * WEEKEND_GAP
}

const xForDate = (origin: string, date: string): number => {
  const idx = daysBetween(origin, onWorkday(date))
  return xForIndex(idx)
}

const barRightX = (origin: string, endDate: string): number => xForDate(origin, endDate) + WORKDAY_W

/** Effective plan including any live hypothetical drag/keyboard preview. */
export const previewPlanOf = (state: State, previewOp: Op | null): Plan => {
  if (!previewOp) return state.draft
  return applyOp(state.draft, previewOp, { name: 'Vorschau', date: state.seed.today })
}

export const planKeySentence = (state: State, previewOp: Op | null): { text: string; isLate: boolean } => {
  const p = previewPlanOf(state, previewOp)
  const f = forecast(p)
  if (f.end === null) {
    if (f.problems.some((x) => x.kind === 'cycle')) return { text: 'Die Abhängigkeiten laufen im Kreis, deshalb gibt es keinen Termin.', isLate: true }
    if (f.problems.some((x) => x.kind === 'estimate')) return { text: 'Mindestens einer Aufgabe fehlt eine Schätzung.', isLate: false }
    if (f.problems.some((x) => x.kind === 'out-of-scope')) return { text: 'Eine Aufgabe wartet auf Arbeit aus einer späteren Version.', isLate: true }
    if (f.problems.some((x) => x.kind === 'no-milestone')) return { text: 'Noch kein zugesagter Termin im Plan.', isLate: false }
    return { text: 'Noch keine Aufgaben für den Termin.', isLate: false }
  }
  const m = p.milestone
  if (!m || f.slack === null) return { text: `Prognose: fertig am ${long(f.end)}.`, isLate: false }
  if (f.slack < 0) {
    return {
      text: `${workdays(f.slack)} zu spät: fertig am ${long(f.end)}, zugesagt ist ${long(m.date)}.`,
      isLate: true,
    }
  }
  if (f.slack === 0) {
    return { text: `Fertig am ${long(f.end)}, kein Puffer bis ${m.name}.`, isLate: false }
  }
  return {
    text: `${workdays(f.slack)} Puffer: fertig am ${long(f.end)}, zugesagt ist ${long(m.date)}.`,
    isLate: false,
  }
}

export const renderPlanInstrument = (
  state: State,
  ui: UiState,
  cb: PlanCallbacks,
): TemplateResult => {
  const livePlan = previewPlanOf(state, ui.planPreviewOp)
  const acceptedForecast = forecast(state.accepted)
  const liveForecast = forecast(livePlan)
  const releaseTasks = livePlan.tasks.filter((t) => t.scope === 'release')

  if (releaseTasks.length === 0) {
    return html`<p class="plan-hint">Noch keine Aufgaben in dieser Version.</p>`
  }

  // Fixed origin so the milestone line never shifts horizontally while dragging.
  const fixedDates = [
    state.seed.today,
    ...state.accepted.tasks.map((t) => t.start),
    ...state.draft.tasks.map((t) => t.start),
  ]
  const earliest = fixedDates.reduce((a, b) => (a < b ? a : b))
  const origin = mondayOf(onWorkday(earliest))

  const allEnds: string[] = [addDays(origin, 9)]
  if (livePlan.milestone) allEnds.push(onWorkday(livePlan.milestone.date))
  for (const b of acceptedForecast.bars.values()) allEnds.push(b.end)
  for (const b of liveForecast.bars.values()) allEnds.push(b.end)
  const latest = allEnds.reduce((a, b) => (a > b ? a : b))
  const totalDays = Math.ceil((daysBetween(origin, onWorkday(latest)) + 1) / 5) * 5
  const days = buildWorkdays(origin, totalDays)
  // Whole weeks of the plan as it stands, never of a drag in progress, so the promised date keeps its place.
  const draftForecast = ui.planPreviewOp ? forecast(state.draft) : liveForecast
  const lastFixed = [...draftForecast.bars.values(), ...acceptedForecast.bars.values()].map((b) => b.end).concat(livePlan.milestone ? [onWorkday(livePlan.milestone.date)] : []).reduce((a, b) => (a > b ? a : b), origin)
  const weeks = Math.max(2, Math.ceil((daysBetween(origin, lastFixed) + 1) / 5))
  const room = ui.room.get('plan') ?? 338
  WORKDAY_W = Math.min(60, Math.max(9, Math.floor((room - PAD_L - PAD_R - weeks * WEEKEND_GAP) / (weeks * 5))))
  const everyDay = WORKDAY_W >= 24

  const svgW = xForIndex(totalDays - 1) + WORKDAY_W + PAD_R
  const rowsTop = HEADER_H
  const slackTop = rowsTop + releaseTasks.length * ROW_H + 6
  const svgH = slackTop + SLACK_H + 8

  const milestone = livePlan.milestone
  const milestoneX = milestone ? barRightX(origin, milestone.date) : null
  const taskRowIndex = new Map<string, number>()
  releaseTasks.forEach((t, i) => taskRowIndex.set(t.id, i))

  const activeTaskId = ui.selectedTask ?? ui.planKeyboardTask
  const selectedTaskObj: Task | undefined = activeTaskId ? livePlan.tasks.find((t) => t.id === activeTaskId) : undefined

  /** Where the bar stands, which can be later than the entered earliest day. */
  const startOf = (t: Task): string => draftForecast.bars.get(t.id)?.start ?? t.start

  const startDrag = (e: PointerEvent, task: Task) => {
    if (e.button !== 0) return
    if (e.pointerType === 'touch' && !(e.target as Element).matches('.bar-hit, .bar-forecast')) { cb.onSelectTask(task.id); return }
    const bar = liveForecast.bars.get(task.id)
    if (!bar) return
    e.preventDefault()
    const target = e.currentTarget as SVGGElement
    target.setPointerCapture(e.pointerId)
    target.focus({ preventScroll: true })
    cb.onSelectTask(task.id)

    const startX = e.clientX
    const dayW = WORKDAY_W
    const origStart = bar.start
    let lastDelta = 0
    let cancelled = false

    const onKeyDown = (ke: KeyboardEvent) => {
      if (ke.key === 'Escape') {
        cancelled = true
        cleanup()
        cb.onPreview(null, null)
      }
    }

    const onMove = (me: PointerEvent) => {
      if (cancelled) return
      const dx = me.clientX - startX
      const delta = Math.round(dx / (dayW + WEEKEND_GAP / 5))
      if (delta !== lastDelta) {
        lastDelta = delta
        const nextStart = addDays(origStart, delta)
        cb.onPreview({ op: 'start', task: task.id, start: nextStart }, null)
      }
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKeyDown)
      if (target.hasPointerCapture(e.pointerId)) {
        target.releasePointerCapture(e.pointerId)
      }
    }

    const onCancel = () => {
      cancelled = true
      cleanup()
      cb.onPreview(null, null)
    }

    const onUp = () => {
      cleanup()
      if (cancelled) return
      const finalDelta = lastDelta
      cb.onPreview(null, null)
      if (finalDelta !== 0) {
        const nextStart = addDays(origStart, finalDelta)
        cb.onCommitEdit(
          { op: 'start', task: task.id, start: nextStart },
          `${task.name} auf ${short(nextStart)} verschoben.`,
        )
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKeyDown)
  }

  const onBarKeyDown = (e: KeyboardEvent, task: Task) => {
    const isPrev = ui.planPreviewOp && 'task' in ui.planPreviewOp && ui.planPreviewOp.task === task.id
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const dir = e.key === 'ArrowRight' ? 1 : -1
      cb.onSelectTask(task.id)
      if (e.shiftKey) {
        const baseDays = isPrev && ui.planPreviewOp!.op === 'days'
          ? (ui.planPreviewOp!.days ?? 1)
          : (task.days ?? 1)
        const nextDays = Math.max(1, Math.min(250, baseDays + dir))
        cb.onPreview({ op: 'days', task: task.id, days: nextDays }, task.id)
      } else {
        const baseStart = isPrev && ui.planPreviewOp!.op === 'start'
          ? ui.planPreviewOp!.start
          : startOf(task)
        const nextStart = addDays(baseStart, dir)
        cb.onPreview({ op: 'start', task: task.id, start: nextStart }, task.id)
      }
    } else if (e.key === 'Enter' && isPrev && ui.planPreviewOp) {
      e.preventDefault()
      const op = ui.planPreviewOp
      cb.onPreview(null, null)
      const msg = op.op === 'start'
        ? `${task.name} auf ${short(op.start)} verschoben.`
        : op.op === 'days' && op.days !== null
          ? `${task.name}, Dauer auf ${workdays(op.days)} geändert.`
          : undefined
      cb.onCommitEdit(op, msg)
    } else if (e.key === 'Escape' && isPrev) {
      e.preventDefault()
      e.stopPropagation()
      cb.onPreview(null, null)
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      cb.onSelectTask(task.id)
    }
  }

  // Slack / Overrun bar geometry
  let slackVisual: TemplateResult | null = null
  if (milestone && milestoneX !== null && liveForecast.end !== null && liveForecast.slack !== null) {
    const endX = barRightX(origin, liveForecast.end)
    if (liveForecast.slack > 0) {
      slackVisual = svg`
        <g class="slack-stretch">
          <rect x="${endX}" y="${slackTop}" width="${Math.max(2, milestoneX - endX)}" height="16" rx="3" fill="url(#plan-hatch)" stroke="rgb(37,88,142)" stroke-width="1" />
          <text x="${endX - 8}" y="${slackTop + 12}" text-anchor="end" font-size="11" fill="rgb(37,88,142)" class="tabular">${workdays(liveForecast.slack)} Puffer</text>
        </g>
      `
    } else if (liveForecast.slack < 0) {
      const overW = Math.max(14, endX - milestoneX)
      slackVisual = svg`
        <g class="overrun-stretch">
          <rect x="${milestoneX}" y="${slackTop}" width="${overW}" height="16" rx="3" fill="rgba(162,42,42,0.14)" stroke="rgb(162,42,42)" stroke-width="1.2" />
          <path d="M ${milestoneX + 5} ${slackTop + 4} L ${milestoneX + 10} ${slackTop + 8} L ${milestoneX + 5} ${slackTop + 12}" fill="none" stroke="rgb(162,42,42)" stroke-width="1.5" />
          <text x="${milestoneX - 8}" y="${slackTop + 12}" text-anchor="end" font-size="11" font-weight="600" fill="rgb(162,42,42)" class="tabular">${workdays(liveForecast.slack)} zu spät</text>
        </g>
      `
    } else {
      slackVisual = svg`
        <text x="${milestoneX - 6}" y="${slackTop + 12}" text-anchor="end" font-size="11" fill="rgb(89,89,89)" class="tabular">Kein Puffer</text>
      `
    }
  }

  const isPreviewing = ui.planPreviewOp !== null

  return html`
    <div class="plan-scroll">
      <svg
        class="plan-svg tabular"
        width="${svgW}"
        height="${svgH}"
        viewBox="0 0 ${svgW} ${svgH}"
        role="group"
        aria-label="Zeitplan nach Arbeitstagen"
      >
        <defs>
          <pattern id="plan-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(37,88,142,0.35)" stroke-width="1.4" />
          </pattern>
        </defs>

        <!-- Working day columns and weekend gaps -->
        ${days.map((d, idx) => {
          const x = xForIndex(idx)
          const isFriday = idx % 5 === 4
          return svg`
            <g>
              ${everyDay || idx % 5 === 0 ? svg`<line x1="${x}" y1="${HEADER_H - 6}" x2="${x}" y2="${svgH - 4}" stroke="rgb(238,238,238)" stroke-width="1" />` : ''}
              ${everyDay ? svg`
                <text x="${x + WORKDAY_W / 2}" y="11" text-anchor="middle" font-size="10.5" fill="rgb(115,115,115)">${short(d).slice(0, 2)}</text>
                <text x="${x + WORKDAY_W / 2}" y="25" text-anchor="middle" font-size="11.5" fill="${d === state.seed.today ? 'rgb(13,13,13)' : 'rgb(89,89,89)'}" font-weight="${d === state.seed.today ? '600' : '400'}">${+d.slice(8)}.</text>
              ` : idx % 5 === 0 && (WORKDAY_W >= 12 || idx % 10 === 0) ? svg`<text x="${x + 2}" y="25" font-size="11" fill="rgb(89,89,89)">${short(d).slice(3)}</text>` : ''}
              ${isFriday && idx < days.length - 1 ? svg`
                <rect x="${x + WORKDAY_W}" y="${HEADER_H - 4}" width="${WEEKEND_GAP}" height="${svgH - HEADER_H}" fill="rgb(244,244,244)" />
              ` : ''}
            </g>
          `
        })}

        <!-- Dependency lines -->
        ${releaseTasks.flatMap((t) => {
          const toBar = liveForecast.bars.get(t.id)
          const toRow = taskRowIndex.get(t.id)
          if (!toBar || toRow === undefined) return []
          return t.after.map((predId) => {
            const fromBar = liveForecast.bars.get(predId)
            const fromRow = taskRowIndex.get(predId)
            if (!fromBar || fromRow === undefined) return ''
            const x1 = barRightX(origin, fromBar.end)
            const y1 = rowsTop + fromRow * ROW_H + 28
            const x2 = xForDate(origin, toBar.start)
            const y2 = rowsTop + toRow * ROW_H + 28
            const midX = x1 + Math.max(6, (x2 - x1) / 2)
            return svg`
              <path
                d="M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}"
                fill="none"
                stroke="rgb(190,190,190)"
                stroke-width="1.2"
              />
            `
          })
        })}

        <!-- Promised milestone line + flag (fixed) -->
        ${milestone && milestoneX !== null ? svg`
          <g data-milestone="${milestone.name}">
            <line
              x1="${milestoneX}"
              y1="32"
              x2="${milestoneX}"
              y2="${svgH - 4}"
              stroke="${(liveForecast.slack ?? 0) < 0 ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}"
              stroke-width="1.5"
              stroke-dasharray="4 3"
            />
            <path
              d="M ${milestoneX} 32 L ${milestoneX + 9} 36 L ${milestoneX} 40 Z"
              fill="${(liveForecast.slack ?? 0) < 0 ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}"
            />
            <text
              x="${milestoneX + (milestoneX > 130 ? -6 : 13)}"
              y="41"
              text-anchor="${milestoneX > 130 ? 'end' : 'start'}"
              font-size="11"
              font-weight="600"
              fill="${(liveForecast.slack ?? 0) < 0 ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}"
            >${milestone.name} ${short(milestone.date)}</text>
          </g>
        ` : ''}

        <!-- Task rows: agreed outline + forecast solid bar -->
        ${releaseTasks.map((t, rowIdx) => {
          const yRow = rowsTop + rowIdx * ROW_H
          const yBar = yRow + 20
          const accBar = acceptedForecast.bars.get(t.id)
          const curBar = liveForecast.bars.get(t.id)
          const isSelected = ui.selectedTask === t.id
          const isHovered = ui.hoveredTask === t.id
          const isCritical = liveForecast.critical.includes(t.id)
          const isLateBar = Boolean(curBar && milestone && curBar.end > milestone.date)

          const accX = accBar ? xForDate(origin, accBar.start) : null
          const accW = accBar ? Math.max(12, barRightX(origin, accBar.end) - accX!) : null
          const curX = curBar ? xForDate(origin, curBar.start) : xForDate(origin, t.start)
          const curW = curBar ? Math.max(12, barRightX(origin, curBar.end) - curX) : WORKDAY_W

          const fill = curBar
            ? isLateBar
              ? 'rgb(162, 42, 42)'
              : isCritical || isSelected
                ? 'rgb(37, 88, 142)'
                : 'rgb(89, 89, 89)'
            : 'none'

          return svg`
            <g
              class="plan-task-bar ${isPreviewing ? 'is-dragging' : ''}"
              data-task="${t.id}"
              tabindex="0"
              role="slider"
              aria-label="${t.name}, Beginn ${short(curBar?.start ?? t.start)}, ${t.days === null ? 'Schätzung fehlt' : workdays(t.days)}"
              aria-valuetext="${short(curBar?.start ?? t.start)}"
              @pointerdown=${(e: PointerEvent) => startDrag(e, t)}
              @keydown=${(e: KeyboardEvent) => onBarKeyDown(e, t)}
              @mouseenter=${() => cb.onHoverTask(t.id)}
              @mouseleave=${() => cb.onHoverTask(null)}
              @focus=${() => cb.onSelectTask(t.id)}
            >
              <!-- The whole row can be grabbed with a mouse. A finger has to start on the bar, so the page still scrolls. -->
              <rect class="row-hit" x="0" y="${yRow}" width="${svgW}" height="${ROW_H}" fill="transparent" />
              <rect class="bar-hit" x="${curX - 6}" y="${yBar - 6}" width="${curW + 12}" height="28" fill="transparent" />
              <!-- Readable task label above the bar -->
              <text
                class="plan-label"
                x="${PAD_L}"
                y="${yRow + 14}"
                font-size="12"
                font-weight="${isSelected || isHovered ? '600' : '500'}"
                fill="${isSelected || isHovered ? 'rgb(37,88,142)' : 'rgb(13,13,13)'}"
              >${t.name}${t.who ? ` · ${t.who}` : ''}${t.days === null ? ' (Schätzung fehlt)' : ''}</text>

              <!-- Agreed bar: thin outline -->
              ${accX !== null && accW !== null ? svg`
                <rect
                  x="${accX}"
                  y="${yBar}"
                  width="${accW}"
                  height="16"
                  rx="4"
                  fill="none"
                  stroke="rgb(160,160,160)"
                  stroke-width="1.2"
                />
              ` : ''}

              <!-- Forecast bar: solid (or dashed open outline when estimate missing) -->
              <rect
                class="bar-forecast"
                x="${curX}"
                y="${yBar}"
                width="${curW}"
                height="16"
                rx="4"
                fill="${fill}"
                fill-opacity="${curBar ? (isHovered ? '0.88' : '0.95') : '0'}"
                stroke="${curBar ? (isSelected ? 'rgb(13,13,13)' : 'none') : 'rgb(162,42,42)'}"
                stroke-width="${curBar ? (isSelected ? '1.5' : '0') : '1.4'}"
                stroke-dasharray="${curBar ? 'none' : '4 3'}"
              />
            </g>
          `
        })}

        <!-- Slack or overrun strip -->
        ${slackVisual ?? ''}
      </svg>
    </div>

    ${ui.planNote ? html`<p class="plan-hint" role="status">${ui.planNote}</p>` : ''}

    ${ui.planKeyboardTask && ui.planPreviewOp ? html`
      <p class="plan-hint">Vorschau aktiv: Enter übernimmt, Escape verwirft.</p>
    ` : ''}

    ${selectedTaskObj ? html`
      <div class="plan-controls">
        <span class="plan-sel-name">${selectedTaskObj.name}</span>
        <div class="plan-stepper-group">
          <button
            type="button"
            class="step-btn"
            aria-label="Einen Arbeitstag früher beginnen"
            @click=${() => {
              const next = addDays(startOf(selectedTaskObj), -1)
              cb.onCommitEdit({ op: 'start', task: selectedTaskObj.id, start: next }, `${selectedTaskObj.name} auf ${short(next)} verschoben.`)
            }}
          >−1 Tag</button>
          <button
            type="button"
            class="step-btn"
            aria-label="Einen Arbeitstag später beginnen"
            @click=${() => {
              const next = addDays(startOf(selectedTaskObj), 1)
              cb.onCommitEdit({ op: 'start', task: selectedTaskObj.id, start: next }, `${selectedTaskObj.name} auf ${short(next)} verschoben.`)
            }}
          >+1 Tag</button>

          ${selectedTaskObj.days === null ? html`
            <form
              class="estimate-inline"
              @submit=${(e: SubmitEvent) => {
                e.preventDefault()
                const input = (e.currentTarget as HTMLFormElement).querySelector('input')
                const val = Number(input?.value)
                if (Number.isInteger(val) && val >= 1) {
                  cb.onCommitEdit({ op: 'days', task: selectedTaskObj.id, days: val }, `Schätzung für ${selectedTaskObj.name}: ${workdays(val)}.`)
                }
              }}
            >
              <input type="number" min="1" max="250" class="small-input" placeholder="Tage" aria-label="Schätzung in Arbeitstagen" />
              <button type="submit" class="step-btn">Schätzen</button>
            </form>
          ` : html`
            <span class="tabular" aria-label="Dauer" aria-live="off">${workdays(selectedTaskObj.days).replace('Arbeits', '').replace('tag', 'Tag')}</span>
            <button
              type="button"
              class="step-btn"
              aria-label="Dauer um 1 Tag verkürzen"
              ?disabled=${selectedTaskObj.days <= 1}
              @click=${() => {
                const next = Math.max(1, selectedTaskObj.days! - 1)
                cb.onCommitEdit({ op: 'days', task: selectedTaskObj.id, days: next }, `${selectedTaskObj.name}, Dauer: ${workdays(next)}.`)
              }}
            >−</button>
            <button
              type="button"
              class="step-btn"
              aria-label="Dauer um 1 Tag verlängern"
              @click=${() => {
                const next = selectedTaskObj.days! + 1
                cb.onCommitEdit({ op: 'days', task: selectedTaskObj.id, days: next }, `${selectedTaskObj.name}, Dauer: ${workdays(next)}.`)
              }}
            >+</button>
          `}
        </div>
      </div>
    ` : html`
      <p class="plan-hint"><span class="not-phone">Balken ziehen oder mit den Pfeiltasten verschieben, mit Shift die Dauer.</span><span class="only-phone">Balken ziehen oder antippen.</span> Feiertage sind nicht eingerechnet.</p>
    `}
  `
}

export const renderPlanTextAlt = (state: State, previewOp: Op | null): TemplateResult => {
  const livePlan = previewPlanOf(state, previewOp)
  const accF = forecast(state.accepted)
  const curF = forecast(livePlan)
  return html`
    <table class="alt-table">
      <thead>
        <tr>
          <th>Aufgabe</th>
          <th>Wer</th>
          <th>Zugesagt</th>
          <th>Prognose</th>
          <th>Dauer</th>
        </tr>
      </thead>
      <tbody>
        ${livePlan.tasks.filter((t) => t.scope === 'release').map((t) => {
          const a = accF.bars.get(t.id)
          const b = curF.bars.get(t.id)
          return html`
            <tr data-task="${t.id}">
              <td>${t.name}</td>
              <td>${t.who ?? 'niemand'}</td>
              <td>${a ? `${short(a.start)}–${short(a.end)}` : 'nicht im Plan'}</td>
              <td>${b ? `${short(b.start)}–${short(b.end)}` : 'offen'}</td>
              <td>${t.days === null ? 'fehlt' : workdays(t.days)}</td>
            </tr>
          `
        })}
      </tbody>
    </table>
  `
}

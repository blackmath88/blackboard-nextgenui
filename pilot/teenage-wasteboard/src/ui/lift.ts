// S3 · The measured lift. Mounted on the inline specimen in the chat (keyed per view, inserted when the reply
// places or updates a view): measures the inline rect and the board slot rect and animates the board panel from the
// first to the last (FLIP), then reports Message.Landed. The model decides *whether* to lift (model.ui.lifting);
// this only measures and moves pixels. Reduced motion never mounts this (placement + announcement instead).
import { Effect, Schema as S } from 'effect'
import * as Mount from 'foldkit/mount'
import { Message } from '../app.ts'

export const LIFT_MS = 680
const EASE = 'cubic-bezier(.2,.8,.2,1)'

const travel = (inline: Element, viewId: string): Promise<void> => {
  const panel = document.querySelector<HTMLElement>(`.po[data-view="${CSS.escape(viewId)}"]`)
  const from = inline.querySelector('.pv') ?? inline
  if (!panel) return Promise.resolve()
  const first = from.getBoundingClientRect()
  const last = panel.getBoundingClientRect()
  // A hidden slot (narrow tab layout) or a zero rect: place without travel.
  if (last.width === 0 || last.height === 0 || first.width === 0) return Promise.resolve()
  const scale = first.width / last.width
  const dx = first.left - last.left
  const dy = first.top - last.top
  const board = panel.closest<HTMLElement>('.board')
  panel.classList.add('flying')
  board?.classList.add('flying')
  inline.classList.add('departed')
  const anim = panel.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, transformOrigin: '0 0', opacity: 0.92 },
      { transform: 'translate(0, 0) scale(1)', transformOrigin: '0 0', opacity: 1 },
    ],
    { duration: LIFT_MS, easing: EASE },
  )
  const done = () => {
    panel.classList.remove('flying')
    board?.classList.remove('flying')
  }
  return anim.finished.then(done, done)
}

export const LiftToBoard = Mount.define('LiftToBoard', {
  args: { view: S.String },
  messages: [Message.Landed],
  execute: ({ element, view }) =>
    Effect.promise(() => travel(element, view).catch(() => undefined)).pipe(Effect.as(Message.Landed({ view }))),
})

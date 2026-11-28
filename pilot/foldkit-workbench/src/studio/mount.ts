import { Effect } from 'effect'
import { Mount } from 'foldkit'
import { Message } from './message.js'

/** Distance from the bottom (px) within which the transcript counts as "at the newest message". */
export const FollowSlack = 72

/**
 * Transcript scroll anchoring.
 *
 * - While the reader is at the newest message, the transcript follows the
 *   streamed reply.
 * - Once they scroll up to read older messages, nothing moves under them: the
 *   reply keeps streaming below and a "Neueste Nachricht" button appears
 *   (`data-away` on the list, see CSS). The button, or scrolling back down,
 *   resumes following.
 * - Sending a message always returns to the newest message.
 *
 * Scroll position is presentation state that belongs to the DOM, so it lives
 * here and not in the Model.
 */
export const FollowStudioChat = Mount.define('FollowChat', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      const jump = element.parentElement?.querySelector<HTMLElement>('.jump') ?? null
      let following = true
      let jumping = false
      const distance = () => element.scrollHeight - element.clientHeight - element.scrollTop
      const mark = () => {
        if (following || distance() < FollowSlack) element.removeAttribute('data-away')
        else element.setAttribute('data-away', '')
      }
      // Geometry at the last moment we looked. A scroll event that arrives with changed geometry was
      // caused by layout (resize, re-wrapping, the browser's own scroll anchoring), not by the reader.
      let seen = { height: element.scrollHeight, box: element.clientHeight, width: element.clientWidth }
      const reflowed = () => {
        const now = { height: element.scrollHeight, box: element.clientHeight, width: element.clientWidth }
        const changed = now.height !== seen.height || now.box !== seen.box || now.width !== seen.width
        seen = now
        return changed
      }
      const track = () => {
        // A smooth jump passes through "away" positions; it must not cancel itself.
        if (jumping) { if (distance() < FollowSlack) jumping = false; else return }
        if (reflowed() && following) { toEnd(false); mark(); return }
        following = distance() < FollowSlack
        mark()
      }
      const toEnd = (smooth: boolean) => {
        const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        element.scrollTo({ top: element.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' })
      }
      const onMutation = (records: MutationRecord[]) => {
        // The reader's own message always brings the transcript back to the end.
        const sent = records.some((r) => Array.from(r.addedNodes).some((n) => n instanceof HTMLElement && n.classList.contains('user')))
        if (sent) following = true
        if (following) toEnd(false)
        reflowed()
        mark()
      }
      const onJump = () => {
        following = true
        jumping = true
        setTimeout(() => { jumping = false }, 900)
        toEnd(true)
        mark()
      }
      const observer = new MutationObserver(onMutation)
      observer.observe(element, { childList: true, characterData: true, subtree: true })
      // A layout change (split view, composer growth, rotation) must not strand a reader who was at the end.
      const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (following) toEnd(false); reflowed(); mark() }) : null
      resize?.observe(element)
      element.addEventListener('scroll', track, { passive: true })
      jump?.addEventListener('click', onJump)
      toEnd(false)
      return () => {
        observer.disconnect()
        resize?.disconnect()
        element.removeEventListener('scroll', track)
        jump?.removeEventListener('click', onJump)
      }
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

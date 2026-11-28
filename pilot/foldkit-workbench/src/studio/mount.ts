import { Effect } from 'effect'
import { Mount } from 'foldkit'
import { Message } from './message.js'

/**
 * Chat scrolling that never fights the reader.
 *
 * - Follows the stream only while the reader is at the end.
 * - A new question from the reader always brings the end into view.
 * - Scrolling up stops following; `data-away` lets the jump button appear.
 * - When the list is hidden (phone: Blackboard view) and shown again, the
 *   previous position is restored instead of jumping to the top.
 */
export const FollowStudioChat = Mount.define('FollowChat', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      let following = true
      let saved = 0
      let userCount = element.querySelectorAll(':scope > .msg.user').length
      const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      const mark = () => {
        if (following) element.removeAttribute('data-away')
        else element.setAttribute('data-away', '')
      }
      const track = () => {
        if (element.clientHeight === 0) return
        following = element.scrollHeight - element.clientHeight - element.scrollTop < 64
        saved = element.scrollTop
        mark()
      }
      // Programmatic scrolls are instant: a smooth scroll emits intermediate positions that would read as the reader leaving the end.
      const toEnd = (_smooth: boolean) => {
        void reduced
        element.scrollTop = element.scrollHeight
      }
      const changed = () => {
        const users = element.querySelectorAll(':scope > .msg.user').length
        if (users > userCount) {
          following = true
          toEnd(true)
        } else if (following) {
          toEnd(false)
        }
        userCount = users
        mark()
      }
      const observer = new MutationObserver(changed)
      observer.observe(element, { childList: true, characterData: true, subtree: true })
      let lastHeight = element.clientHeight
      const resized = new ResizeObserver(() => {
        const height = element.clientHeight
        if (lastHeight === 0 && height > 0) {
          if (following) toEnd(false)
          else element.scrollTop = saved
        }
        lastHeight = height
      })
      resized.observe(element)
      element.addEventListener('scroll', track, { passive: true })
      toEnd(false)
      return () => {
        observer.disconnect()
        resized.disconnect()
        element.removeEventListener('scroll', track)
      }
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

/** Composer grows with its text up to a limit, also when the draft is cleared or restored. */
export const AutoGrow = Mount.define('AutoGrow', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLTextAreaElement)) return () => {}
      let last = ''
      const fit = () => {
        if (element.value === last && element.style.height) return
        last = element.value
        element.style.height = 'auto'
        element.style.height = `${Math.min(element.scrollHeight, 240)}px`
      }
      // The runtime sets `value` as a property (no event), so check once per frame while focused or changed.
      let frame = 0
      const loop = () => { fit(); frame = requestAnimationFrame(loop) }
      frame = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(frame)
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

/** Keep the focused Blackboard tab visible when it changes or the strip overflows. */
export const RevealActiveTab = Mount.define('RevealActiveTab', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      let last: Element | null = null
      // Roving focus: after ←/→/Home/End the active tab takes DOM focus; after Alt+←/→ focus follows the moved pane.
      let intent: { follow: 'active' } | { follow: 'pane'; paneId: string } | null = null
      const onKey = (event: KeyboardEvent) => {
        const tab = (event.target as HTMLElement | null)?.closest?.('.tab') as HTMLElement | null
        if (!tab) return
        if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) intent = { follow: 'pane', paneId: tab.dataset['pane'] ?? '' }
        else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) intent = { follow: 'active' }
      }
      element.addEventListener('keydown', onKey, true)
      const refocus = () => {
        if (!intent) return
        const target = intent.follow === 'active'
          ? element.querySelector<HTMLElement>('.tab.on')
          : Array.from(element.querySelectorAll<HTMLElement>('.tab')).find((t) => t.dataset['pane'] === (intent as { paneId: string }).paneId)
        intent = null
        if (target && document.activeElement !== target) target.focus()
      }
      const reveal = () => {
        refocus()
        const on = element.querySelector('.tab.on')
        if (!on || on === last) return
        last = on
        const tab = on as HTMLElement
        const left = tab.offsetLeft - 16
        const right = tab.offsetLeft + tab.offsetWidth + 36
        if (left < element.scrollLeft) element.scrollLeft = left
        else if (right > element.scrollLeft + element.clientWidth) element.scrollLeft = right - element.clientWidth
      }
      const mark = () => {
        if (element.scrollLeft > 2) element.setAttribute('data-scrolled', '')
        else element.removeAttribute('data-scrolled')
      }
      const observer = new MutationObserver(() => { reveal(); mark() })
      observer.observe(element, { subtree: true, attributes: true, attributeFilter: ['class', 'data-pane'], childList: true })
      // Hidden (phone chat view) → shown: offsets were zero, reveal again.
      const resized = new ResizeObserver(() => { last = null; reveal(); mark() })
      resized.observe(element)
      element.addEventListener('scroll', mark, { passive: true })
      reveal()
      mark()
      return () => { observer.disconnect(); resized.disconnect(); element.removeEventListener('scroll', mark); element.removeEventListener('keydown', onKey, true) }
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

/**
 * Keep the rail toggle's aria-expanded truthful: whether the rail is visible depends on the window width (overlay
 * below 1180 px, where railOpen=false opens it) and on the studio's class, so it is read from layout, not the model.
 */
export const TrackRailExpanded = Mount.define('TrackRailExpanded', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      const studio = element.closest('.studio')
      const sync = () => {
        const rail = studio?.querySelector<HTMLElement>('.rail')
        const visible = !!rail && getComputedStyle(rail).visibility !== 'hidden'
        element.setAttribute('aria-expanded', String(visible))
      }
      const query = matchMedia('(max-width: 1180px)')
      const observer = new MutationObserver(sync)
      if (studio) observer.observe(studio, { attributes: true, attributeFilter: ['class'] })
      query.addEventListener('change', sync)
      window.addEventListener('resize', sync, { passive: true })
      sync()
      return () => { observer.disconnect(); query.removeEventListener('change', sync); window.removeEventListener('resize', sync) }
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

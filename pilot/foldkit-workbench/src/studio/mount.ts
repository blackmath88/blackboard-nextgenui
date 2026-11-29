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
      const latestUser = () => [...element.querySelectorAll<HTMLElement>(':scope > .msg.user')].at(-1)?.dataset['messageId']
      let lastUserId = latestUser()
      const mark = () => {
        if (following) element.removeAttribute('data-away')
        else element.setAttribute('data-away', '')
      }
      let geometry = { height: element.scrollHeight, box: element.clientHeight, width: element.clientWidth }
      const changedGeometry = () => {
        const next = { height: element.scrollHeight, box: element.clientHeight, width: element.clientWidth }
        const changed = next.height !== geometry.height || next.box !== geometry.box || next.width !== geometry.width
        geometry = next
        return changed
      }
      const track = () => {
        if (element.clientHeight === 0) return
        if (changedGeometry() && following) { toEnd(false); mark(); return }
        following = element.scrollHeight - element.clientHeight - element.scrollTop < 64
        saved = element.scrollTop
        mark()
      }
      // Programmatic scrolls are instant: a smooth scroll emits intermediate positions that would read as the reader leaving the end.
      const toEnd = (_smooth: boolean) => {
        element.scrollTop = element.scrollHeight
      }
      const changed = () => {
        const users = element.querySelectorAll(':scope > .msg.user').length
        const userId = latestUser()
        if (users > userCount || (userId && userId !== lastUserId)) {
          following = true
          toEnd(true)
        } else if (following) {
          toEnd(false)
        }
        userCount = users
        lastUserId = userId
        changedGeometry()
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
        if (following && height > 0) toEnd(false)
        changedGeometry()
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

/**
 * Keep the focused Blackboard tab visible when it changes or the strip overflows.
 *
 * Roving focus: the view moves `tabindex="0"` and the selection with ←/→/Home/End (and Alt+←/→ moves the tab
 * itself); the DOM focus has to follow, or the keyboard is left on a tab that is no longer the tab stop. Only a
 * key pressed on a tab arms this, briefly — a pointer click, the chooser menu or a streaming answer never move focus.
 */
export const RevealActiveTab = Mount.define('RevealActiveTab', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      let last: Element | null = null
      let armedUntil = 0
      const keydown = (event: KeyboardEvent) => {
        const onTab = event.target instanceof HTMLElement && event.target.closest('[role="tab"]') !== null
        const moves = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) && !event.metaKey && !event.ctrlKey && !event.shiftKey
        if (onTab && moves) armedUntil = performance.now() + 500
      }
      const follow = () => {
        if (performance.now() > armedUntil) return
        const on = element.querySelector<HTMLElement>('.tab.on')
        const active = document.activeElement
        // Only while the keyboard is still in the strip (or lost its element to the re-render).
        if (!on || on === active || !(active === null || active === document.body || element.contains(active))) return
        armedUntil = 0
        on.focus({ preventScroll: true })
      }
      const reveal = () => {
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
      const observer = new MutationObserver(() => { follow(); reveal(); mark() })
      observer.observe(element, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true })
      // Hidden (phone chat view) → shown: offsets were zero, reveal again.
      const resized = new ResizeObserver(() => { last = null; reveal(); mark() })
      resized.observe(element)
      element.addEventListener('scroll', mark, { passive: true })
      // Capture: armed before the tab's own handler runs, whether the view re-renders synchronously or later.
      element.addEventListener('keydown', keydown, true)
      reveal()
      mark()
      return () => { observer.disconnect(); resized.disconnect(); element.removeEventListener('scroll', mark); element.removeEventListener('keydown', keydown, true) }
    }),
    cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

/** The same split can become a vertical stack at the board container breakpoint. */
export const OrientSplit = Mount.define('OrientSplit', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(Effect.sync(() => {
    if (!(element instanceof HTMLElement) || !element.parentElement) return () => {}
    const parent = element.parentElement
    const orient = () => element.setAttribute('aria-orientation', getComputedStyle(parent).gridTemplateColumns.trim().split(/\s+/).length === 1 ? 'horizontal' : 'vertical')
    const observer = new ResizeObserver(orient)
    observer.observe(parent)
    orient()
    return () => observer.disconnect()
  }), cleanup => Effect.sync(cleanup)).pipe(Effect.as(Message.Saved())),
})

/** Keyboard navigation for the representation chooser; Foldkit owns menu state. */
export const FocusTabMenu = Mount.define('FocusTabMenu', {
  messages: [Message.Saved],
  execute: ({ element }) => Effect.acquireRelease(
    Effect.sync(() => {
      if (!(element instanceof HTMLElement)) return () => {}
      const items = () => [...element.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
      const toggle = document.querySelector<HTMLButtonElement>('.tab-menu-toggle')
      const first = element.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? items()[0]
      first?.focus()
      const keydown = (event: KeyboardEvent) => {
        const all = items(), current = all.indexOf(document.activeElement as HTMLButtonElement)
        const index = event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : event.key === 'ArrowDown' ? (current + 1) % all.length : event.key === 'ArrowUp' ? (current - 1 + all.length) % all.length : -1
        if (index >= 0) { event.preventDefault(); all[index]?.focus() }
        if (event.key === 'Escape') toggle?.focus()
        if (event.key === 'Tab') toggle?.click()
      }
      element.addEventListener('keydown', keydown)
      return () => {
        element.removeEventListener('keydown', keydown)
        if (!document.activeElement || document.activeElement === document.body || element.contains(document.activeElement)) toggle?.focus()
      }
    }), cleanup => Effect.sync(cleanup),
  ).pipe(Effect.as(Message.Saved())),
})

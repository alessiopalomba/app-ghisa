import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { confirmLeave } from '../../shared/hooks/unsaved'
import { swipeTarget } from '../../shared/model/sections'

const EDGE = 24 // px: a swipe that starts at the edge is the browser's own back/forward gesture
const MIN_DISTANCE = 70
const MAX_MILLIS = 700

/** True if the element, or a parent, scrolls sideways: a swipe there belongs to it, not to the tab change. */
function scrollsSideways(el: Element | null): boolean {
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowX
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollWidth > node.clientWidth) return true
  }
  return false
}

/** Whether a touch that starts here may change tab: not at the edges, not on fields, charts or sideways-scrolling areas. */
export function canSwipeFrom(target: EventTarget | null, x: number, width = window.innerWidth): boolean {
  if (x < EDGE || x > width - EDGE) return false
  const el = target instanceof Element ? target : null
  if (el?.closest('input, textarea, select, [contenteditable], [data-no-swipe], .recharts-wrapper')) return false
  return !scrollsSideways(el)
}

/** The horizontal distance and speed of a finished touch say whether it was a deliberate swipe, and which way: 1 next, -1 back. */
export function swipeDirection(dx: number, dy: number, millis: number): 1 | -1 | null {
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.6 || millis > MAX_MILLIS) return null
  return dx < 0 ? 1 : -1
}

/** Swiping left or right with a finger changes section, like the tabs of an iPhone app. */
export function useSwipeTabs(): void {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    let start: { x: number; y: number; at: number } | null = null
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      start =
        e.touches.length === 1 && canSwipeFrom(e.target, t.clientX)
          ? { x: t.clientX, y: t.clientY, at: Date.now() }
          : null
    }
    const onEnd = (e: TouchEvent) => {
      if (!start) return
      const t = e.changedTouches[0]
      const direction = swipeDirection(t.clientX - start.x, t.clientY - start.y, Date.now() - start.at)
      start = null
      const to = direction && swipeTarget(pathname, direction)
      if (!to || !confirmLeave()) return
      document.documentElement.dataset.swipe = direction === 1 ? 'next' : 'back' // read by the page animation in styles/components.css
      navigate(to)
      window.setTimeout(() => delete document.documentElement.dataset.swipe, 500)
    }
    const cancel = () => {
      start = null
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', cancel, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', cancel)
    }
  }, [pathname, navigate])
}

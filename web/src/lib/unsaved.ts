/**
 * Forms with changes not yet saved, and the warning before leaving them. The router here has no blocker, so links,
 * swipes, the back gesture and closing the page are each asked at their source.
 */
import { useEffect } from 'react'

const LEAVE = 'Hai modifiche non salvate. Vuoi uscire lo stesso?'
const SAVING = 'Sto ancora salvando. Vuoi uscire lo stesso?'
/** Each open form with something to lose, and whether it is on its way to the server. */
const dirty = new Map<symbol, boolean>()
/** Where in the history the unsaved form is, to go back there when the user stays. */
let at = 0
let returning = false

const index = () => (window.history.state as { idx?: number } | null)?.idx ?? 0

export function useUnsaved(unsaved: boolean, saving = false): void {
  useEffect(() => {
    if (!unsaved && !saving) return
    const form = Symbol()
    dirty.set(form, saving)
    at = index()
    return () => {
      dirty.delete(form)
    }
  }, [unsaved, saving])
}

/** True when there is nothing to lose, or the user says to leave anyway. */
export const confirmLeave = (): boolean =>
  dirty.size === 0 || window.confirm([...dirty.values()].every(Boolean) ? SAVING : LEAVE)

// Before React sees the click: an in-app link to another page.
document.addEventListener(
  'click',
  (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
    if (!link || link.target || link.hasAttribute('download')) return
    if (link.origin !== window.location.origin || link.pathname === window.location.pathname) return
    if (confirmLeave()) return
    e.preventDefault()
    e.stopPropagation()
  },
  true,
)

// Registered at import, so it runs before the router's own listener.
window.addEventListener('popstate', (e) => {
  if (returning) {
    returning = false
    e.stopImmediatePropagation()
    return
  }
  const delta = at - index()
  if (delta === 0 || confirmLeave()) return
  e.stopImmediatePropagation()
  returning = true
  window.history.go(delta)
})

window.addEventListener('beforeunload', (e) => {
  if (dirty.size > 0) e.preventDefault()
})

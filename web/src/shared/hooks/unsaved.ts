/**
 * Forms with changes not yet saved, and the warning before leaving them. The router here has no blocker, so links,
 * swipes, the back gesture and closing the page are each asked at their source.
 */
import { useEffect, useRef } from 'react'

const LEAVE = 'Hai modifiche non salvate. Vuoi uscire lo stesso?'
const SAVING = 'Sto ancora salvando. Vuoi uscire lo stesso?'
/** Each open form with something to lose, and whether it is on its way to the server. */
const dirty = new Map<symbol, { saving: boolean; discard?: () => void }>()
/** Where in the history the unsaved form is, to go back there when the user stays. */
let at = 0
let returning = false

const index = () => (window.history.state as { idx?: number } | null)?.idx ?? 0

export function useUnsaved(unsaved: boolean, saving = false, discard?: () => void): void {
  // The last one given, without registering the form again at every render.
  const drop = useRef(discard)
  drop.current = discard
  useEffect(() => {
    if (!unsaved && !saving) return
    const form = Symbol()
    dirty.set(form, { saving, discard: () => drop.current?.() })
    at = index()
    return () => {
      dirty.delete(form)
    }
  }, [unsaved, saving])
}

/** Forgets the open forms without asking: what they would save is gone. */
export function abandonUnsaved(): void {
  dirty.clear()
}

/** True when there is nothing to lose, or the user says to leave anyway. */
export function confirmLeave(): boolean {
  if (dirty.size === 0) return true
  const forms = [...dirty.values()]
  if (!window.confirm(forms.every((f) => f.saving) ? SAVING : LEAVE)) return false
  // What is on its way to the server is kept: it may still fail.
  for (const form of forms) if (!form.saving) form.discard?.()
  // Answered once: a full page load must not ask again (beforeunload).
  dirty.clear()
  return true
}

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

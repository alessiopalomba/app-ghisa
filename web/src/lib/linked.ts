/**
 * "Cambia anche questo" (ADR 0035): after a save, the pages tell the backend how things were; what depends on them
 * waits here for the sheet. The rules live in the backend (LinkedRules), nothing is decided here.
 */
import { useSyncExternalStore } from 'react'
import { sendJson } from './api'
import type { LinkedChange, LinkedRequest, LinkedResult } from './types'
import { zoned } from './week'

export interface Pending {
  change: LinkedRequest
  item: LinkedChange
}

const API = '/api/linked-changes'
const NONE: Pending[] = []

let pending = NONE
/** What the user already answered while the sheet was open: it does not come back. */
let answered = new Set<string>()
const listeners = new Set<() => void>()

function set(next: Pending[]) {
  pending = next.length > 0 ? next : NONE
  if (pending === NONE) answered = new Set()
  for (const listener of listeners) listener()
}

export function usePending(): Pending[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => pending,
  )
}

const entries = (change: LinkedRequest, items: LinkedChange[]) =>
  items.filter((item) => !answered.has(item.id)).map((item) => ({ change, item }))

/** Called once a save went through. */
export function followChange(change: Partial<LinkedRequest> & Pick<LinkedRequest, 'kind'>): void {
  const request = change as LinkedRequest
  sendJson<LinkedResult>('POST', API, request)
    .then(({ items }) => {
      const fresh = entries(request, items ?? [])
      const ids = new Set(fresh.map((p) => p.item.id))
      set([...pending.filter((p) => !ids.has(p.item.id)), ...fresh])
    })
    // The save went through; without an answer there is only nothing to propose.
    .catch(() => {})
}

export function dismiss(id: string): void {
  answered.add(id)
  set(pending.filter((p) => p.item.id !== id))
}

export function dismissAll(): void {
  set(NONE)
}

/** "Aggiorna": the backend writes it only if it still reads as shown. */
export async function applyChange({ change, item }: Pending): Promise<void> {
  const { items, followUp } = await sendJson<LinkedResult>('POST', zoned(`${API}/apply`), {
    change,
    id: item.id,
    to: item.to,
  })
  answered.add(item.id)
  // What came from the same save is replaced by how it reads now.
  set([...pending.filter((p) => p.change !== change), ...entries(change, items)])
  if (followUp) followChange(followUp)
}

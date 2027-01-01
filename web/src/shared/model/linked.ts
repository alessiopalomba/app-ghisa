/**
 * "Cambia anche questo" (ADR 0035): after a save, the pages tell the backend how things were; what depends on them
 * waits here for the sheet. The rules live in the backend (LinkedRules), nothing is decided here.
 */
import { useSyncExternalStore } from 'react'
import { sendJson } from '../api/api'
import type { LinkedChange, LinkedRequest, LinkedResult } from '../types/types'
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
/** Grows when the whole sheet is closed: an answer still on its way then brings nothing back. */
let closed = 0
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
  // The guided setup is filling an empty app, one step at a time: nothing opens over it.
  if (window.location.pathname.startsWith('/guida')) return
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
  closed++
  set(NONE)
}

/** What is still waiting from another save, worked out again: a write may have moved it. */
async function refresh(change: LinkedRequest): Promise<void> {
  const before = closed
  const { items } = await sendJson<LinkedResult>('POST', API, change)
  if (closed === before) replace(change, items)
}

function replace(change: LinkedRequest, items: LinkedChange[]) {
  set([...pending.filter((p) => p.change !== change), ...entries(change, items)])
}

/** "Aggiorna": the backend writes it only if it still reads as shown. */
export async function applyChange({ change, item }: Pending): Promise<void> {
  const before = closed
  const { items, followUp } = await sendJson<LinkedResult>('POST', zoned(`${API}/apply`), {
    change,
    id: item.id,
    from: item.from,
    to: item.to,
  })
  if (closed !== before) return
  answered.add(item.id)
  // What came from the same save is replaced by how it reads now.
  replace(change, items)
  const others = new Set(pending.map((p) => p.change).filter((other) => other !== change))
  // The write went through: a failed refresh only leaves the entry as it was, checked again on «Aggiorna».
  for (const other of others) await refresh(other).catch(() => {})
  if (followUp) followChange(followUp)
}

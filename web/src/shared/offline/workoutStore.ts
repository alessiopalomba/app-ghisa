/** What the phone keeps: the workout in progress and the finished ones not yet received by the backend. */
import { useSyncExternalStore } from 'react'
import { countSets, type Finished, type LiveWorkout, toPutBody } from '../model/workout'
import { markWorkout } from './offlineCopy'

/** `owner` is who finished it (null with the login off); `error` is set when the backend refused it for good. */
export interface Pending {
  id: string
  owner: string | null
  body: ReturnType<typeof toPutBody>
  /** Where it is sent with a PUT; without one it is a finished workout. Runs and the morning routine set it. */
  path?: string
  error?: string
}

const ACTIVE = 'ghisa.workout'
const OUTBOX = 'ghisa.outbox'
const FINISHED = 'ghisa.finished'
const listeners = new Set<() => void>()
const emit = () =>
  listeners.forEach((listener) => {
    listener()
  })

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener) // another tab
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** Parses a key only when its text changes, so React gets the same object back. */
function reader<T>(key: string, empty: T, upgrade: (stored: T) => T = (stored) => stored): () => T {
  let text: string | null = null
  let value = empty
  return () => {
    let now: string | null = null
    try {
      now = localStorage.getItem(key)
    } catch {
      // Storage blocked: nothing kept.
    }
    if (now !== text) {
      text = now
      try {
        value = now ? upgrade(JSON.parse(now) as T) : empty
      } catch {
        value = empty
      }
    }
    return value
  }
}

/** False when the phone refuses to store (full, or blocked). */
function write(key: string, value: unknown): boolean {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return false
  }
  emit()
  return true
}

/** A workout started before exercises had a key gets one, so that removing an exercise does not shift the fields on screen. */
const withKeys = (workout: LiveWorkout | null) =>
  workout && {
    ...workout,
    exercises: workout.exercises.map((e, i) => (e.key ? e : { ...e, key: `old-${i}` })),
  }

export const readActive = reader<LiveWorkout | null>(ACTIVE, null, withKeys)
export const readOutbox = reader<Pending[]>(OUTBOX, [])
type StoredFinished = { owner: string | null; finished: Finished }
const readStoredFinished = reader<StoredFinished | null>(FINISHED, null)
export const useActiveWorkout = () => useSyncExternalStore(subscribe, readActive)
export const useOutbox = () => useSyncExternalStore(subscribe, readOutbox)

export function readFinished(owner: string | null): Finished | undefined {
  const stored = readStoredFinished()
  return stored?.owner === owner ? stored.finished : undefined
}

export function useSavedFinished(owner: string | null): Finished | undefined {
  return useSyncExternalStore(subscribe, () => readFinished(owner))
}

export function saveFinished(finished: Finished, owner: string | null): boolean {
  return write(FINISHED, { finished, owner })
}

export function clearFinished(id?: string, owner?: string | null): void {
  const stored = readStoredFinished()
  if (!stored || (id && stored.finished.id !== id) || (owner !== undefined && stored.owner !== owner)) return
  write(FINISHED, null)
}

export function saveActive(workout: LiveWorkout | null): boolean {
  void markWorkout(isUnderWay(workout))
  return write(ACTIVE, workout)
}
export const saveOutbox = (items: Pending[]) => write(OUTBOX, items.length > 0 ? items : null)

/** Queues something else than a workout: the same id again takes the place of the first of the same owner. */
export function queuePut(
  id: string,
  owner: string | null,
  path: string,
  body: { title: string; [key: string]: unknown },
): boolean {
  return saveOutbox([
    ...readOutbox().filter((p) => p.id !== id || p.owner !== owner),
    { id, owner, path, body: body as unknown as Pending['body'] },
  ])
}

/** Queues the workout and only then forgets it as "in progress". */
export function finishWorkout(workout: LiveWorkout, owner: string | null, now: Date): boolean {
  const queued = saveOutbox([
    ...readOutbox().filter((p) => p.id !== workout.id),
    { id: workout.id, owner, body: toPutBody(workout, now) },
  ])
  if (queued) saveActive(null)
  return queued
}

/** With nothing ticked or changed there is nothing to lose: the workout is made again the next time it is opened. */
export const isUnderWay = (workout: LiveWorkout | null): workout is LiveWorkout =>
  workout != null && (countSets(workout).done > 0 || !!workout.edited)

/** A workout started before the owner was stored belongs to whoever is here. */
export const isOwn = (workout: LiveWorkout, owner: string | null) =>
  workout.owner === undefined || workout.owner === owner

export function hasUnsent(owner: string | null): boolean {
  const active = readActive()
  return (isUnderWay(active) && isOwn(active, owner)) || readOutbox().some((p) => p.owner === owner || p.owner === null)
}

export function clearWorkouts(): void {
  saveActive(null)
  saveOutbox([])
  clearFinished()
}

/**
 * Sends the queued workouts. It does not use sendJson: a 401 there reloads the page. The PUT replaces the workout,
 * so sending one twice does not duplicate it.
 */
import { csrfHeaders } from '../api/csrf'
import { invalidateApi } from '../hooks/useApi'
import type { DailyCheck } from '../types/types'
import { dropCopies, keepCopy, readCopy } from './offlineCopy'
import { type Pending, readOutbox, saveOutbox } from './workoutStore'

export interface SendResult {
  sent: number
  /** How many of those sent are finished workouts. */
  workouts: number
  workoutIds: string[]
  needsLogin: boolean
}

const REFUSED: Record<number, string> = {
  400: 'Ghisa non accetta i dati di questo allenamento.',
  409: 'Ghisa ha già un allenamento importato con lo stesso codice.',
}

let running: Promise<SendResult> | null = null

/** One run at a time: a second call gets the run already going. */
export function sendWorkouts(): Promise<SendResult> {
  running ??= run().finally(() => {
    running = null
  })
  return running
}

async function run(): Promise<SendResult> {
  const result: SendResult = { sent: 0, workouts: 0, workoutIds: [], needsLogin: false }
  if (!readOutbox().some((p) => !p.error)) return result
  try {
    // Asking who we are also renews the anti-forgery cookie the PUT needs.
    const me = await fetch('/api/me')
    if (me.status === 401) {
      dropCopies()
      return { ...result, needsLogin: true }
    }
    if (!me.ok) return result
    const owner = ((await me.json()) as { email: string | null }).email
    // One failing over and over must not hold back the ones behind it; a newer version of it is another one.
    const tried = new Set<string>()
    const next = () => readOutbox().find((p) => !p.error && p.owner === owner && !tried.has(JSON.stringify(p)))
    for (let item = next(); item; item = next()) {
      tried.add(JSON.stringify(item))
      const response = await fetch(item.path ?? `/api/workouts/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...csrfHeaders() },
        body: JSON.stringify(item.body),
      })
      if (response.ok) {
        if (item.path?.startsWith(`${CHECKS}/`)) await keepSentCheck(response)
        if (!saveOutbox(readOutbox().filter((p) => !isSame(p, item)))) break
        result.sent += 1
        if (!item.path) {
          result.workouts += 1
          result.workoutIds.push(item.id)
        }
      } else if (response.status in REFUSED) {
        if (!mark(item, await reason(response))) break
      } else if (response.status === 401) {
        result.needsLogin = true
        dropCopies()
        break
      } // anything else: try again later
    }
  } catch {
    // No network, or the backend is off: it stays queued.
  }
  if (result.sent > 0) invalidateApi()
  return result
}

async function reason(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null
  return typeof body?.message === 'string' && body.message ? body.message : REFUSED[response.status]
}

/** Still what was sent: one saved again meanwhile under the same id has yet to go. */
const isSame = (a: Pending, b: Pending) =>
  a.id === b.id && a.owner === b.owner && a.path === b.path && JSON.stringify(a.body) === JSON.stringify(b.body)

const CHECKS = '/api/week/checks'

/** The copy on the phone learns what was just sent: if reading again fails, it must not bring back the old check. */
async function keepSentCheck(response: Response): Promise<void> {
  const check = (await response.json().catch(() => null)) as DailyCheck | null
  const kept = readCopy<DailyCheck[]>(CHECKS)
  if (check?.date && Array.isArray(kept)) keepCopy(CHECKS, [check, ...kept.filter((c) => c.date !== check.date)])
}

/** Keeps a refused workout with why it was refused; with no reason it goes back in the queue. */
export function mark(item: Pending, error: string | undefined): boolean {
  return saveOutbox(readOutbox().map((p) => (isSame(p, item) ? { ...p, error } : p)))
}

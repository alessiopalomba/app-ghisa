/** The weekly program, the morning routine and the runs (ADR 0033). Times are the wall-clock times of the phone. */

import { formatNumber } from '../format/format'
import type { Pending } from '../offline/workoutStore'
import type { AgendaItem, Run, RunKind, Session, SessionKind } from '../types/types'
import { dayKey, parseDay } from './calendar'

export const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
export const zoned = (path: string) => `${path}?zone=${encodeURIComponent(ZONE)}`
export const AGENDA = zoned('/api/week/agenda')

export const WEEKDAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
export const KINDS: Record<SessionKind, string> = {
  ROUTINE: 'Scheda',
  RUN: 'Corsa',
  MORNING: 'Routine del mattino',
  REST: 'Riposo',
}
export const RUN_KINDS: Record<RunKind, string> = {
  EASY: 'Lento',
  INTERVALS: 'Ripetute',
  TEMPO: 'Medio',
  LONG: 'Lungo',
  OTHER: 'Altro',
}

export const hhmm = (time: string) => time.slice(0, 5)

/** "giovedì" within a week, "giovedì 14 gennaio" further away; "oggi" and "domani" when they are. */
export function dayName(date: string, today = dayKey(new Date())): string {
  const away = Math.round((parseDay(date).getTime() - parseDay(today).getTime()) / 86_400_000)
  if (away === 0) return 'oggi'
  if (away === 1) return 'domani'
  if (away === -1) return 'ieri'
  return parseDay(date).toLocaleDateString(
    'it-IT',
    Math.abs(away) < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' },
  )
}

/** "5:30 /km", or null without both. */
export function pace(seconds: number | null, meters: number | null): string | null {
  if (!seconds || !meters) return null
  const perKm = Math.round(seconds / (meters / 1000))
  return `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, '0')} /km`
}

/** "5 km · 30 min", with what there is. */
export function amounts(seconds: number | null, meters: number | null): string {
  return [meters && `${formatNumber(meters / 1000)} km`, seconds && `${formatNumber(seconds / 60)} min`]
    .filter(Boolean)
    .join(' · ')
}

export function sessionName(session: Session, title?: string | null): string {
  if (session.kind === 'ROUTINE') return title ?? 'Scheda non più disponibile'
  if (session.kind === 'RUN') return `Corsa${session.runKind ? ` · ${RUN_KINDS[session.runKind].toLowerCase()}` : ''}`
  return KINDS[session.kind]
}

export const runText = (run: Run) =>
  [RUN_KINDS[run.kind], amounts(run.durationSeconds, run.distanceMeters), pace(run.durationSeconds, run.distanceMeters)]
    .filter(Boolean)
    .join(' · ')

/**
 * The first strength session or run still to do from `from` on. Undefined also when it cannot be known: while a workout
 * waits on the phone the agenda is the old one, and may still give the routine just done as the next.
 */
export function nextWorkout(items: AgendaItem[], from: string, outbox: Pending[]): AgendaItem | undefined {
  const next = items
    .filter(
      (i) => (i.session.kind === 'ROUTINE' || i.session.kind === 'RUN') && i.status === 'PENDING' && i.date >= from,
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.session.time.localeCompare(b.session.time))[0]
  const routine = next?.session.routineId
  const stale = routine && outbox.some((p) => !p.path && (p.body as { routineId?: string }).routineId === routine)
  return stale ? undefined : next
}

/** Made up after all: nothing left to say about where it moved. */
export const doneWhereMoved = (items: AgendaItem[], moved: AgendaItem) =>
  items.some((i) => i.status === 'DONE' && i.date === moved.movedTo && i.session.routineId === moved.session.routineId)

export const nextWorkoutText = (item: AgendaItem) =>
  `Prossimo allenamento: ${dayName(item.date)}, «${sessionName(item.session, item.title)}».`

const morningDay = (path: string) => /^\/api\/week\/morning\/days\/([0-9-]+)/.exec(path)?.[1]

/** What still waits on the phone counts as done, so that without network the page does not ask for it again. */
export function withQueued(items: AgendaItem[], outbox: Pending[]): AgendaItem[] {
  const result = [...items]
  const mark = (match: (item: AgendaItem) => boolean, all = false) => {
    for (let i = 0; i < result.length; i++) {
      if (result[i].status === 'DONE' || !match(result[i])) continue
      result[i] = { ...result[i], status: 'DONE' }
      if (!all) return
    }
  }
  for (const { path, body } of outbox) {
    const queued = body as unknown as { date?: string; startTime?: string; routineId?: string }
    const morning = path && morningDay(path)
    if (morning) mark((i) => i.date === morning && i.session.kind === 'MORNING', true)
    else if (path?.startsWith('/api/week/runs/')) mark((i) => i.date === queued.date && i.session.kind === 'RUN')
    else if (!path && queued.startTime) {
      const date = dayKey(new Date(queued.startTime))
      mark((i) => i.date === date && i.session.routineId === queued.routineId)
    }
  }
  return result
}

import { amounts, hhmm, sessionName, WEEKDAYS } from '../../../shared/model/week'
import type { MorningExercise, Session } from '../../../shared/types/types'

export const dayLabel = (weekday: number | null) => (weekday == null ? 'Tutti i giorni' : WEEKDAYS[weekday - 1])

export const exerciseLine = (e: MorningExercise) => `${e.name} ${e.sets} × ${e.reps ?? `${e.seconds} s`}`

export interface Change {
  id: string
  weekday: number | null
  what: 'Aggiunta' | 'Cambiata' | 'Tolta'
  from: string | null
  to: string | null
}

type Title = (routineId: string) => string | undefined

const line = (s: Session, title: Title) =>
  [
    `${hhmm(s.time)} ${sessionName(s, s.routineId ? title(s.routineId) : null)}`,
    amounts(s.durationSeconds, s.distanceMeters),
    s.notes,
  ]
    .filter(Boolean)
    .join(' · ')

const same = (a: Session, b: Session) =>
  (Object.keys({ ...a, ...b }) as (keyof Session)[]).every((k) => (a[k] ?? null) === (b[k] ?? null))

/** What the new program changes, in the order of the week; a session is followed by its code. */
export function changes(before: Session[], after: Session[], title: Title): Change[] {
  const old = new Map(before.map((s) => [s.id, s]))
  const kept = new Set(after.map((s) => s.id))
  const list: Change[] = []
  for (const s of after) {
    const was = old.get(s.id)
    if (!was) list.push({ id: s.id, weekday: s.weekday, what: 'Aggiunta', from: null, to: line(s, title) })
    else if (!same(was, s)) {
      // A new day is said with the old one, or the move would not be seen.
      const moved = was.weekday !== s.weekday ? `${dayLabel(was.weekday)} ` : ''
      list.push({ id: s.id, weekday: s.weekday, what: 'Cambiata', from: moved + line(was, title), to: line(s, title) })
    }
  }
  for (const s of before)
    if (!kept.has(s.id)) list.push({ id: s.id, weekday: s.weekday, what: 'Tolta', from: line(s, title), to: null })
  return list.sort((a, b) => (a.weekday ?? 0) - (b.weekday ?? 0))
}

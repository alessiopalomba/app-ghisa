import { parseNumber } from '../../../shared/model/nutrition'
import { hhmm, WEEKDAYS } from '../../../shared/model/week'
import type { RunKind, Session, SessionKind } from '../../../shared/types/types'

/** A session as it is typed: numbers stay text until saved. */
export interface Draft {
  id: string
  /** '' = every day. */
  weekday: string
  time: string
  kind: SessionKind
  routineId: string
  runKind: RunKind
  minutes: string
  km: string
  notes: string
}

export const newSession = (over: Partial<Draft> = {}): Draft => ({
  id: crypto.randomUUID(),
  weekday: '1',
  time: '18:00',
  kind: 'ROUTINE',
  routineId: '',
  runKind: 'EASY',
  minutes: '',
  km: '',
  notes: '',
  ...over,
})

export const toDraft = (s: Session): Draft => ({
  id: s.id,
  weekday: s.weekday == null ? '' : String(s.weekday),
  time: hhmm(s.time),
  kind: s.kind,
  routineId: s.routineId ?? '',
  runKind: s.runKind ?? 'EASY',
  minutes: s.durationSeconds == null ? '' : String(Math.round(s.durationSeconds / 60)),
  km: s.distanceMeters == null ? '' : String(s.distanceMeters / 1000).replace('.', ','),
  notes: s.notes ?? '',
})

/** The session to send, or what is wrong with it. */
export function toSession(d: Draft): Session | string {
  if (!d.time) return 'Manca un orario.'
  if (d.kind === 'ROUTINE' && !d.routineId) return 'Scegli la scheda di ogni sessione di forza.'
  const run = d.kind === 'RUN'
  const minutes = run ? parseNumber(d.minutes) : null
  const km = run ? parseNumber(d.km) : null
  if (minutes != null && !(minutes >= 1 && minutes <= 1440)) return 'Minuti: da 1 a 1440.'
  if (km != null && !(km >= 0.1 && km <= 1000)) return 'Chilometri: da 0,1 a 1000.'
  return {
    id: d.id,
    weekday: d.weekday === '' ? null : Number(d.weekday),
    time: d.time,
    kind: d.kind,
    routineId: d.kind === 'ROUTINE' ? d.routineId : null,
    runKind: run ? d.runKind : null,
    durationSeconds: minutes == null ? null : Math.round(minutes * 60),
    distanceMeters: km == null ? null : Math.round(km * 1000),
    notes: d.notes.trim() || null,
  }
}

export interface Choice {
  id: string
  title: string
}

/** The days of the week the program is grouped by; `null` = every day. */
export const DAYS: (number | null)[] = [null, 1, 2, 3, 4, 5, 6, 7]
export const dayTitle = (day: number | null) => (day == null ? 'Tutti i giorni' : WEEKDAYS[day - 1])
/** Whether that day has more than one strength session, those of every day counted. */
export const twoStrengthOn = (draft: Draft[], day: number) =>
  draft.filter((d) => d.kind === 'ROUTINE' && (d.weekday === '' || d.weekday === String(day))).length > 1
/** 1 = Monday. */
export const weekdayToday = () => ((new Date().getDay() + 6) % 7) + 1
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

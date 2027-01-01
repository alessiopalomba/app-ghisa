import { dayName, hhmm, sessionName } from '../../../shared/model/week'
import type { AgendaItem, DailyCheck, TodayAction, Verdict } from '../../../shared/types/types'

export const SCALES = [
  { key: 'sleep', label: 'Sonno', low: 'pessimo', high: 'ottimo' },
  { key: 'energy', label: 'Energia', low: 'a terra', high: 'al massimo' },
  { key: 'soreness', label: 'Dolori muscolari', low: 'nessuno', high: 'forti' },
] as const

export const VERDICTS: Record<Verdict, string> = {
  NORMAL: 'Giornata normale',
  LIGHT: 'Vai leggero',
  REST: 'Meglio riposare',
}

export type Values = Pick<DailyCheck, 'sleep' | 'energy' | 'soreness' | 'note'>

export interface Change extends TodayAction {
  text: string
  time: string
}

export function changes(actions: TodayAction[], items: AgendaItem[], today: string): Change[] {
  return actions.flatMap((a) => {
    const item = items.find((i) => i.date === today && i.session.id === a.sessionId)
    if (!item) return []
    const name = sessionName(item.session, item.title)
    const time = hhmm(item.session.time)
    const text = a.action === 'SKIP' || !a.to ? `Salta «${name}»` : `Sposta «${name}» a ${dayName(a.to)} alle ${time}`
    return [{ ...a, text, time }]
  })
}

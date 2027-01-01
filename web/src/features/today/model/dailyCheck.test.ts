import { describe, expect, it } from 'vitest'
import type { AgendaItem, TodayAction } from '../../../shared/types/types'
import { changes } from './dailyCheck'

const action = (sessionId: string, type: TodayAction['action'] = 'SKIP', to: string | null = null): TodayAction => ({
  action: type,
  date: '2027-01-01',
  sessionId,
  to,
})

const item = (id: string, date = '2027-01-01'): AgendaItem => ({
  date,
  movedFrom: null,
  movedTo: null,
  recover: null,
  recoverOn: null,
  recovery: false,
  session: {
    distanceMeters: null,
    durationSeconds: null,
    id,
    kind: 'ROUTINE',
    notes: null,
    routineId: id,
    runKind: null,
    time: '18:30',
    weekday: 1,
  },
  status: 'PENDING',
  title: 'Giorno A',
})

describe('changes', () => {
  it('keeps only today’s known sessions and describes skip actions', () => {
    expect(
      changes([action('known'), action('missing')], [item('known'), item('other', '2027-01-02')], '2027-01-01'),
    ).toEqual([{ ...action('known'), text: 'Salta «Giorno A»', time: '18:30' }])
  })

  it('describes a move with the selected day and session time', () => {
    const [result] = changes([action('known', 'MOVE', '2027-01-02')], [item('known')], '2027-01-01')
    expect(result).toMatchObject({ text: expect.stringContaining('Sposta «Giorno A» a '), time: '18:30' })
  })
})

import { describe, expect, it } from 'vitest'
import { type Draft, toSession, twoStrengthOn } from './weekRules'

const draft = (over: Partial<Draft> = {}): Draft => ({
  id: 's-1',
  weekday: '2',
  time: '18:00',
  kind: 'RUN',
  routineId: '',
  runKind: 'EASY',
  minutes: '30',
  km: '5,2',
  notes: '  tranquilla  ',
  ...over,
})

describe('week rules', () => {
  it('converts typed run amounts and trims notes before saving', () => {
    expect(toSession(draft())).toEqual({
      id: 's-1',
      weekday: 2,
      time: '18:00',
      kind: 'RUN',
      routineId: null,
      runKind: 'EASY',
      durationSeconds: 1800,
      distanceMeters: 5200,
      notes: 'tranquilla',
    })
  })

  it('reports the existing validation text for a strength session without a routine', () => {
    expect(toSession(draft({ kind: 'ROUTINE', routineId: '' }))).toBe('Scegli la scheda di ogni sessione di forza.')
  })

  it('counts daily strength sessions on each matching weekday', () => {
    const sessions = [draft({ kind: 'ROUTINE', weekday: '' }), draft({ kind: 'ROUTINE', weekday: '3' })]
    expect(twoStrengthOn(sessions, 3)).toBe(true)
    expect(twoStrengthOn(sessions, 2)).toBe(false)
  })
})

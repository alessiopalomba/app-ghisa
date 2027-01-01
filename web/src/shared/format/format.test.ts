import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateCompact,
  formatDaysAgo,
  formatDuration,
  formatRest,
  formatSet,
  formatVolume,
} from './format'

describe('format', () => {
  it('shows large volumes in tonnes and small ones in kilos', () => {
    expect(formatVolume(57664)).toBe('57,7 t')
    expect(formatVolume(945)).toBe('945 kg')
  })
  it('shows a calendar day as that day whatever the time zone', () => {
    expect(formatDate('2026-11-16')).toContain('16')
  })
  it('groups thousands also on four digits', () => {
    expect(formatVolume(8764)).toBe('8.764 kg')
  })
  it('formats durations and timers', () => {
    expect(formatDuration(0)).toBe('–')
    expect(formatDuration(55)).toBe('55 min')
    expect(formatDuration(125)).toBe('2 h 5 min')
    expect(formatRest(150)).toBe('2:30')
    expect(formatRest(60)).toBe('1:00')
  })
  it('formats a set by what it has', () => {
    expect(formatSet({ weightKg: 92.5, reps: 8, durationSeconds: null })).toBe('8 × 92,5 kg')
    expect(formatSet({ weightKg: null, reps: 12, durationSeconds: null })).toBe('12 rip.')
    expect(formatSet({ weightKg: null, reps: null, durationSeconds: 45 })).toBe('45 s')
    expect(formatSet({ weightKg: null, reps: null, durationSeconds: null })).toBe('–')
  })
})
describe('formatDaysAgo and formatDateCompact', () => {
  it('says oggi, ieri, then the number of days, never "1 giorni"', () => {
    expect(formatDaysAgo(0)).toBe('oggi')
    expect(formatDaysAgo(1)).toBe('ieri')
    expect(formatDaysAgo(30)).toBe('30 giorni fa')
  })

  it('drops the year for a date of this year only', () => {
    const now = new Date(2026, 11, 24)
    expect(formatDateCompact('2026-12-23', now)).toBe('23 dic')
    expect(formatDateCompact('2025-12-23', now)).toBe('23 dic 2025')
  })
})

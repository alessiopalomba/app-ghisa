import { describe, expect, it, vi } from 'vitest'
import type { Plan } from '../../../shared/types/types'
import { downloadPlanIcs, planToIcs } from './ics'

const plan = (name: string, phaseName: string, notes: string | null = 'dolore al ginocchio'): Plan => ({
  id: 'p',
  name,
  goal: 'massa',
  daysPerWeek: 4,
  startsOn: '2026-12-01',
  endsOn: '2027-01-04',
  status: 'ACTIVE',
  phases: [
    {
      id: 'f-1',
      position: 0,
      kind: 'ACCUMULATION',
      name: phaseName,
      weeks: 4,
      notes,
      startsOn: '2026-12-01',
      endsOn: '2026-12-28',
      state: 'CURRENT',
      daysLeft: 4,
      routineIds: [],
    },
    {
      id: 'f-2',
      position: 1,
      kind: 'DELOAD',
      name: 'Scarico',
      weeks: 1,
      notes: null,
      startsOn: '2026-12-29',
      endsOn: '2027-01-04',
      state: 'UPCOMING',
      daysLeft: 11,
      routineIds: [],
    },
  ],
})
const NOW = new Date('2026-12-24T19:00:00Z')

describe('planToIcs', () => {
  it('is a calendar with one all-day event per phase, ending the day after the last day', () => {
    const ics = planToIcs(plan('Anno', 'Volume'), NOW)

    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261201\r\nDTEND;VALUE=DATE:20261229\r\n')
    expect(ics).toContain('DTSTART;VALUE=DATE:20261229\r\nDTEND;VALUE=DATE:20270105\r\n')
    expect(ics).toContain('DTSTAMP:20261224T190000Z')
    expect(ics).toContain('UID:f-1@ghisa')
    expect(ics).toContain('SUMMARY:Ghisa: Volume (Accumulo)')
    expect(ics).toContain('fase 2 di 2')
  })

  it('uses CRLF everywhere and never a bare line feed', () => {
    expect(planToIcs(plan('Anno', 'Volume'), NOW).replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('keeps notes, and so anything about health, out of the file', () => {
    expect(planToIcs(plan('Anno', 'Volume', 'rientro dopo la lesione al bicipite femorale'), NOW)).not.toMatch(
      /lesione|bicipite|ginocchio/,
    )
  })

  it('escapes commas, semicolons and backslashes in names', () => {
    const ics = planToIcs(plan('A;B', 'Gambe, spalle\\core'), NOW)

    expect(ics).toContain('SUMMARY:Ghisa: Gambe\\, spalle\\\\core (Accumulo)')
    expect(ics).toContain('X-WR-CALNAME:Ghisa - A\\;B')
  })

  it('folds long lines at 75 bytes without cutting a character', () => {
    const ics = planToIcs(plan('Anno', 'è'.repeat(60)), NOW)

    const lines = ics.split('\r\n')
    expect(Math.max(...lines.map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75)
    expect(ics.replace(/\r\n /g, '')).toContain(`SUMMARY:Ghisa: ${'è'.repeat(60)} (Accumulo)`)
  })
})

describe('downloadPlanIcs', () => {
  it('offers the file as ghisa-piano.ics and frees the temporary address', () => {
    const create = vi.fn(() => 'blob:x')
    const revoke = vi.fn()
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadPlanIcs(plan('Anno', 'Volume'))

    expect(create).toHaveBeenCalledTimes(1)
    expect((create.mock.calls[0] as unknown as [Blob])[0].type).toBe('text/calendar;charset=utf-8')
    expect(click).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:x')
    click.mockRestore()
    vi.unstubAllGlobals()
  })
})

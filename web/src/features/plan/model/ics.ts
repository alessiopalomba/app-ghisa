import { addDays } from '../../../shared/model/calendar'
import { KIND_LABEL } from '../../../shared/model/plan'
import type { Plan } from '../../../shared/types/types'

/** Text values in iCalendar escape backslash, semicolon, comma and line breaks (RFC 5545, 3.3.11). */
const escapeText = (text: string): string =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

const compact = (day: string): string => day.replaceAll('-', '')

/** Lines longer than 75 bytes continue on the next line after a space (RFC 5545, 3.1); never cut inside a character. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74
    if (encoder.encode(current + char).length > limit) {
      parts.push(current)
      current = ''
    }
    current += char
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/**
 * The plan as a calendar file: one all-day event per phase, to import by hand into Google Calendar or any other. Only the phase name,
 * its kind and the plan name go in: no notes, no injuries, nothing about health. `DTEND` of an all-day event is the day after the last.
 */
export function planToIcs(plan: Plan, now: Date): string {
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ghisa//Piano//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(`Ghisa - ${plan.name}`)}`,
  ]
  for (const [index, phase] of plan.phases.entries()) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${phase.id}@ghisa`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(phase.startsOn)}`,
      `DTEND;VALUE=DATE:${compact(addDays(phase.endsOn, 1))}`,
      `SUMMARY:${escapeText(`Ghisa: ${phase.name} (${KIND_LABEL[phase.kind]})`)}`,
      `DESCRIPTION:${escapeText(`Piano «${plan.name}», fase ${index + 1} di ${plan.phases.length}`)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return `${lines.map(fold).join('\r\n')}\r\n`
}

/** Starts the download of the plan as a `.ics` file. */
export function downloadPlanIcs(plan: Plan): void {
  const url = URL.createObjectURL(new Blob([planToIcs(plan, new Date())], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'ghisa-piano.ics'
  link.click()
  URL.revokeObjectURL(url)
}

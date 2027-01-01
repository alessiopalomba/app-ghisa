const number = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1, useGrouping: 'always' })
const integer = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' })

export const formatNumber = (value: number): string => number.format(value)
export const formatInteger = (value: number): string => integer.format(value)
export const formatKg = (value: number): string => `${number.format(value)} kg`

/** Large volumes read better in tonnes: 57.664 kg -> "57,7 t". */
export const formatVolume = (kg: number): string => (kg >= 10000 ? `${number.format(kg / 1000)} t` : formatKg(kg))

/** A date-only string ("2026-11-16") is a calendar day, not an instant: read it in the local zone so it never shifts. */
export function toDate(iso: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso)
}

export function formatDate(iso: string): string {
  return toDate(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatShortDate(iso: string): string {
  return toDate(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
}

/** "oggi", "ieri", "5 giorni fa": never "1 giorni fa". */
export function formatDaysAgo(days: number): string {
  return days <= 0 ? 'oggi' : days === 1 ? 'ieri' : `${days} giorni fa`
}

/** A date without the year when it is this year ("23 dic"), so it fits a small tile; with the year otherwise. */
export function formatDateCompact(iso: string, now: Date = new Date()): string {
  return toDate(iso).getFullYear() === now.getFullYear() ? formatShortDate(iso) : formatDate(iso)
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '–'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours > 0 ? `${hours} h ${rest} min` : `${rest} min`
}

/** Rest in seconds as m:ss, the way a timer shows it. */
export function formatRest(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** "8 × 92,5 kg", "45 s", or "–" for a set with neither. */
export function formatSet(set: {
  weightKg: number | null
  reps: number | null
  durationSeconds: number | null
}): string {
  if (set.weightKg != null && set.reps != null) return `${set.reps} × ${formatKg(set.weightKg)}`
  if (set.reps != null) return `${set.reps} rip.`
  if (set.durationSeconds != null) return `${set.durationSeconds} s`
  return '–'
}

export const todayIso = (): string => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

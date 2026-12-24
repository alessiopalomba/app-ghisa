import { Activity, CalendarDays, CalendarRange, ClipboardList, Dumbbell, HeartPulse, LayoutDashboard, Ruler, Sparkles, Sun, type LucideIcon } from 'lucide-react'

export type Section = { to: string; label: string; icon: LucideIcon }

/** Every section, in the order of the desktop navigation bar. */
export const SECTIONS: Section[] = [
  { to: '/', label: 'Oggi', icon: Sun },
  { to: '/panoramica', label: 'Panoramica', icon: LayoutDashboard },
  { to: '/allenamenti', label: 'Allenamenti', icon: CalendarDays },
  { to: '/esercizi', label: 'Esercizi', icon: Dumbbell },
  { to: '/muscoli', label: 'Muscoli', icon: Activity },
  { to: '/piano', label: 'Piano', icon: CalendarRange },
  { to: '/schede', label: 'Schede', icon: ClipboardList },
  { to: '/corpo', label: 'Corpo', icon: Ruler },
  { to: '/infortuni', label: 'Infortuni', icon: HeartPulse },
  { to: '/chiedi', label: 'Chiedi a Claude', icon: Sparkles },
]

const section = (to: string): Section => SECTIONS.find((s) => s.to === to)!

/** The tab bar of the phone: four sections, plus "Altro" for the rest (iOS shows five tabs at most). */
export const TABS: Section[] = [section('/'), section('/piano'), section('/schede'), { ...section('/chiedi'), label: 'Claude' }]
export const MORE: Section[] = ['/panoramica', '/allenamenti', '/esercizi', '/muscoli', '/corpo', '/infortuni'].map(section)

/** The order a swipe walks through: the tabs first, then the sections behind "Altro". */
const SWIPE_ORDER = [...TABS, ...MORE].map((s) => s.to)

/** Where a swipe goes from this page: step 1 = next, -1 = previous; null at the ends and on pages that are not a section. */
export function swipeTarget(pathname: string, step: 1 | -1): string | null {
  const index = SWIPE_ORDER.indexOf(pathname)
  return index < 0 ? null : (SWIPE_ORDER[index + step] ?? null)
}

/** True when the page is one of the sections behind "Altro", or a detail page of one of them (a workout, an exercise). */
export function isInMore(pathname: string): boolean {
  return MORE.some((s) => pathname === s.to || pathname.startsWith(`${s.to}/`))
}

import {
  CalendarRange,
  ClipboardList,
  Dumbbell,
  HeartPulse,
  LayoutDashboard,
  type LucideIcon,
  Ruler,
  Sparkles,
  Sun,
  UserRound,
  Utensils,
} from 'lucide-react'

/** `also` lists the other pages that belong to the section (its sub-views): they light it up and swipe from it like the page itself. */
export type Section = { to: string; label: string; icon: LucideIcon; also?: string[] }

/** The three views of the same training data, shown in one section with a switch at the top. */
export const PROGRESS_VIEWS = [
  { to: '/panoramica', label: 'Panoramica' },
  { to: '/allenamenti', label: 'Allenamenti' },
  { to: '/muscoli', label: 'Muscoli' },
]

/** Every section, in the order of the desktop navigation bar. */
export const SECTIONS: Section[] = [
  { to: '/', label: 'Oggi', icon: Sun, also: ['/mattino', '/corsa'] },
  { to: '/panoramica', label: 'Progressi', icon: LayoutDashboard, also: PROGRESS_VIEWS.slice(1).map((v) => v.to) },
  { to: '/esercizi', label: 'Esercizi', icon: Dumbbell },
  { to: '/piano', label: 'Piano', icon: CalendarRange },
  { to: '/schede', label: 'Schede', icon: ClipboardList },
  { to: '/corpo', label: 'Corpo', icon: Ruler },
  { to: '/cibo', label: 'Cibo', icon: Utensils },
  { to: '/infortuni', label: 'Infortuni', icon: HeartPulse },
  { to: '/profilo', label: 'Profilo', icon: UserRound },
  { to: '/chiedi', label: 'Chiedi a Claude', icon: Sparkles },
]

const section = (to: string): Section => SECTIONS.find((s) => s.to === to)!

/** The tab bar of the phone: four sections, plus "Altro" for the rest (iOS shows five tabs at most). */
export const TABS: Section[] = [
  section('/'),
  section('/piano'),
  section('/schede'),
  { ...section('/chiedi'), label: 'Claude' },
]
export const MORE: Section[] = ['/panoramica', '/esercizi', '/corpo', '/cibo', '/infortuni', '/profilo'].map(section)

/** The order a swipe walks through: the tabs first, then the sections behind "Altro". */
const SWIPE_ORDER = [...TABS, ...MORE].map((s) => s.to)

/** Sections that are only the administrator's: the others do not see them in the bars. Body measurements come only from Hevy. */
export const ADMIN_SECTIONS = ['/chiedi', '/corpo']

/** Where a swipe goes from this page: step 1 = next, -1 = previous; null at the ends and on pages that are not a section. */
export function swipeTarget(pathname: string, step: 1 | -1, admin = true): string | null {
  const order = admin ? SWIPE_ORDER : SWIPE_ORDER.filter((to) => !ADMIN_SECTIONS.includes(to))
  const index = order.indexOf(SECTIONS.find((s) => s.to === pathname || s.also?.includes(pathname))?.to ?? pathname)
  return index < 0 ? null : (order[index + step] ?? null)
}

/** The section a page belongs to (itself, a sub-view or a detail page), if any. */
export function sectionOf(pathname: string): Section | undefined {
  return SECTIONS.find((s) => isInSection(s, pathname))
}

/** True when the page is one of the sections behind "Altro", or a detail page of one of them (a workout, an exercise). */
export function isInMore(pathname: string): boolean {
  return MORE.some((s) => isInSection(s, pathname))
}

/** True when the page is the section, one of its sub-views, or a detail page of either (a workout, an exercise). */
export function isInSection(section: Section, pathname: string): boolean {
  return [section.to, ...(section.also ?? [])].some(
    (to) => pathname === to || (to !== '/' && pathname.startsWith(`${to}/`)),
  )
}

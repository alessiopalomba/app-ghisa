import type { ComponentType } from 'react'
import { FoodIcon, type IconProps, ProfileIcon, ProgressIcon, TodayIcon, TrainingIcon } from '../components/icons'

/** A way to look at a section, chosen with the switch at the top of the page. */
export type View = { to: string; label: string; admin?: boolean }

/** `also` lists the sub-pages of a section that live at another address: they light it up and swipe from it like the page itself. */
export type Section = { to: string; label: string; icon: ComponentType<IconProps>; views?: View[]; also?: string[] }

/** The same five for everyone, in the order of the tab bar, the desktop bar and the swipe. */
export const SECTIONS: Section[] = [
  { to: '/', label: 'Oggi', icon: TodayIcon },
  {
    to: '/schede',
    label: 'Allenamento',
    icon: TrainingIcon,
    views: [
      { to: '/schede', label: 'Schede' },
      { to: '/piano/settimana', label: 'Settimana' },
      { to: '/piano', label: 'Piano a fasi', admin: true },
    ],
    also: ['/mattino', '/corsa', '/allenati'],
  },
  {
    to: '/cibo',
    label: 'Cibo',
    icon: FoodIcon,
    views: [
      { to: '/cibo', label: 'Diario' },
      { to: '/cibo/obiettivo', label: 'Obiettivo calorie' },
      { to: '/cibo/integratori', label: 'Integratori' },
    ],
  },
  {
    to: '/panoramica',
    label: 'Progressi',
    icon: ProgressIcon,
    views: [
      { to: '/panoramica', label: 'Riepilogo' },
      { to: '/allenamenti', label: 'Storico' },
      { to: '/esercizi', label: 'Esercizi' },
    ],
    also: ['/muscoli', '/corpo'],
  },
  { to: '/profilo', label: 'Profilo', icon: ProfileIcon, also: ['/infortuni'] },
]

const pages = (s: Section): string[] => [s.to, ...(s.views ?? []).map((v) => v.to), ...(s.also ?? [])]

/** Where a swipe goes from this page: step 1 = next, -1 = previous; null at the ends and on pages that are not a section. */
export function swipeTarget(pathname: string, step: 1 | -1): string | null {
  const index = SECTIONS.findIndex((s) => pages(s).includes(pathname))
  return index < 0 ? null : (SECTIONS[index + step]?.to ?? null)
}

/** True when the page is the section, one of its views or sub-pages, or a detail page of them (a workout, an exercise). */
export function isInSection(section: Section, pathname: string): boolean {
  return pages(section).some((to) => pathname === to || (to !== '/' && pathname.startsWith(`${to}/`)))
}

/** The section a page belongs to, if any. */
export function sectionOf(pathname: string): Section | undefined {
  return SECTIONS.find((s) => isInSection(s, pathname))
}

/** True for a page reached from the bar or the switch of its section: any other one has a way back. */
export function isTopPage(pathname: string): boolean {
  return SECTIONS.some((s) => s.to === pathname || s.views?.some((v) => v.to === pathname))
}

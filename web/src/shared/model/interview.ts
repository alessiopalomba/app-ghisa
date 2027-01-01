/**
 * The coach interview (ADR 0037): what each screen asks, the suggestions (fixed rules, no Claude) and what the single
 * confirm sends. Choices and free text are kept apart while typing, and joined into one line only at the end.
 */

import { INJURY_KINDS } from '../format/labels'
import type { Profile } from '../types/profile'
import type { Injury, InjuryInput, InjuryKind, Session } from '../types/types'
import { hhmm, WEEKDAYS } from './week'

export interface Choice {
  picked: string[]
  other: string
}

export interface Ache {
  has: 'no' | 'yes' | null
  bodyArea: string
  /** Null until chosen: nothing is preselected. */
  kind: InjuryKind | null
  /** The area was written, not picked among the chips. */
  typed?: boolean
  currentCondition: string
  startedOn: string
  muscleGroups: string[]
}

export interface Answers {
  goal: Choice
  weekdays: number[]
  time: string
  minutes: number
  equipment: Choice
  ache: Ache
  allergies: Choice
  kitchen: Choice
  budget: Choice
  foodTastes: Choice
  preferences: string
}

export const NONE = 'Nessuna'
export const GOALS = ['Più forza', 'Più massa', 'Perdere grasso', 'Stare in forma']
export const MINUTES = [30, 45, 60, 75, 90]
export const EQUIPMENT = ['Palestra completa', 'Manubri', 'Bilanciere', 'Elastici', 'Corpo libero']
export const ALLERGIES = [NONE, 'Lattosio', 'Glutine', 'Frutta a guscio', 'Uova', 'Pesce', 'Crostacei', 'Soia']
export const TOOLS = ['Fornelli', 'Forno', 'Microonde', 'Friggitrice ad aria']
export const COOKING = ['Poco tempo per cucinare', 'Mezz’ora per pasto', 'Cucino con calma']
export const BUDGETS = ['Spesa contenuta', 'Spesa nella media', 'Nessun limite particolare']
export const TASTES = ['Mangio di tutto', 'Vegetariano', 'Vegano', 'Poca carne rossa']
export const BODY_AREAS = ['Spalla', 'Schiena', 'Ginocchio', 'Gomito', 'Polso', 'Anca', 'Caviglia']

export const TOPICS = [
  {
    id: 'goal',
    fields: ['goal'],
    short: 'Obiettivo',
    question: 'Cosa vuoi ottenere?',
    why: 'Serve a capire su cosa puntare.',
  },
  {
    id: 'days',
    fields: ['weekdays', 'time'],
    short: 'Giorni',
    question: 'Quando ti alleni?',
    why: 'Per organizzare la settimana sui giorni veri. La corsa non conta qui.',
  },
  {
    id: 'session',
    fields: ['minutes', 'equipment', 'preferences'],
    short: 'Seduta',
    question: 'Quanto, e con cosa?',
    why: 'Così non ti propongo schede troppo lunghe o con attrezzi che non hai.',
  },
  {
    id: 'ache',
    fields: ['ache'],
    short: 'Fastidi',
    question: 'Ti fa male qualcosa?',
    why: 'Per tenerne conto quando ti alleni.',
  },
  {
    id: 'allergies',
    fields: ['allergies'],
    short: 'Allergie',
    question: 'Hai allergie?',
    why: 'Perché non ti venga consigliato ciò che ti fa male.',
  },
  {
    id: 'kitchen',
    fields: ['kitchen', 'budget'],
    short: 'Cucina e spesa',
    question: 'Cucina e spesa',
    why: 'Un consiglio sul cibo vale solo se lo puoi preparare e comprare.',
  },
  {
    id: 'tastes',
    fields: ['foodTastes'],
    short: 'Gusti',
    question: 'Cosa ti piace mangiare?',
    why: 'Quello che mangi volentieri è quello che continui a mangiare.',
  },
] as const

export type Topic = (typeof TOPICS)[number]
export type TopicId = Topic['id']

export interface Draft {
  /** 0 is the introduction, then one screen for each topic, then the summary. */
  at: number
  answers: Partial<Answers>
  done: Partial<Record<TopicId, 'yes' | 'skip'>>
}

export const START: Draft = { at: 0, answers: {}, done: {} }

/** A saved line back into the choices it contains and the rest, left as written («1,5» is not a separator). */
export function split(value: string | null | undefined, options: readonly string[]): Choice {
  const picked: string[] = []
  let other = ''
  // Parts at the even places, the separators as written at the odd ones.
  const parts = (value ?? '').split(/(,\s+)/)
  for (let i = 0; i < parts.length; i += 2) {
    const option = options.find((o) => o.toLowerCase() === parts[i].toLowerCase())
    if (option) picked.push(option)
    else other += (other && parts[i - 1]) + parts[i]
  }
  return { picked, other }
}

export const join = ({ picked, other }: Choice): string | null =>
  [...picked, other.trim()].filter(Boolean).join(', ') || null

/** Spread over the week with a rest day in between where it fits; three days is the normal case. */
export const SPREAD: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
}

const FROM_DIET: Record<string, string> = { CUT: 'Perdere grasso', BULK: 'Più massa' }

/** The food goal the words of the interview point to; '' when they say nothing or both things. */
export function dietFor(goal: string | null | undefined): 'CUT' | 'MAINTAIN' | 'BULK' | '' {
  const { picked } = split(goal, GOALS)
  const cut = picked.includes('Perdere grasso')
  const bulk = picked.includes('Più massa')
  if (cut !== bulk) return cut ? 'CUT' : 'BULK'
  return !cut && picked.length === 1 && picked[0] === 'Stare in forma' ? 'MAINTAIN' : ''
}

export function suggest(profile: Profile, sessions: Session[], diet: string | null, today: string): Answers {
  // Runs are not training days.
  const strength = sessions.filter((s) => s.kind === 'ROUTINE')
  const planned = [...new Set(strength.flatMap((s) => (s.weekday == null ? [] : [s.weekday])))].sort()
  const time = profile.trainingTime ?? strength[0]?.time
  const goal = split(profile.goal, GOALS)
  if (!profile.goal && diet && FROM_DIET[diet]) goal.picked = [FROM_DIET[diet]]
  return {
    goal,
    weekdays:
      profile.trainingWeekdays ??
      (planned.length > 0 && !profile.daysPerWeek ? planned : SPREAD[profile.daysPerWeek ?? 3]),
    time: time ? hhmm(time) : '',
    minutes: profile.minutesPerSession ?? 60,
    equipment: split(profile.equipment, EQUIPMENT),
    // Health is never assumed.
    ache: { has: null, bodyArea: '', kind: null, currentCondition: '', startedOn: today, muscleGroups: [] },
    allergies: split(profile.allergies, ALLERGIES),
    kitchen: split(profile.kitchen, [...TOOLS, ...COOKING]),
    budget: split(profile.budget, BUDGETS),
    foodTastes: split(profile.foodTastes, TASTES),
    preferences: profile.preferences ?? '',
  }
}

export const openFor = (injuries: Injury[], area: string) =>
  injuries.find((i) => i.status !== 'RESOLVED' && i.bodyArea.toLowerCase() === area.trim().toLowerCase())

/** What is chosen, else what is already noted for that area. */
export const chosenKind = (ache: Ache, injuries: Injury[]): InjuryKind | undefined =>
  ache.kind ?? openFor(injuries, ache.bodyArea)?.kind

/** A choice the user did not touch keeps the saved line exactly as it is. */
function line(saved: string | null | undefined, choice: Choice, options: readonly string[]): string | null {
  return JSON.stringify(split(saved, options)) === JSON.stringify(choice) ? (saved ?? null) : join(choice)
}

/** The longest each line can be, as the server checks it. */
const LIMITS = { goal: 300, equipment: 500, allergies: 500, kitchen: 500, budget: 300, foodTastes: 1000 } as const

/** How many characters over the limit a line would be, choices included. */
export function excess(field: keyof typeof LIMITS, choice: Choice): number {
  return Math.max(0, (join(choice)?.length ?? 0) - LIMITS[field])
}

export const limitOf = (field: keyof typeof LIMITS) => LIMITS[field]

export const tooLong = (topic: Topic, a: Answers): boolean =>
  topic.fields.some((field) => field in LIMITS && excess(field as keyof typeof LIMITS, a[field] as Choice) > 0)

/** What «Conferma» sends: the saved profile with the accepted screens over it, the skipped ones left as they were. */
export function toRequest(
  profile: Profile,
  answers: Answers,
  done: Draft['done'],
  injuries: Injury[] = [],
): { profile: Profile; injury: InjuryInput | null } {
  const next: Profile = { ...profile }
  if (done.goal === 'yes') next.goal = line(profile.goal, answers.goal, GOALS)
  if (done.days === 'yes') {
    next.trainingWeekdays = answers.weekdays.length > 0 ? [...answers.weekdays].sort() : null
    next.daysPerWeek = answers.weekdays.length || null
    next.trainingTime = answers.time || null
  }
  if (done.session === 'yes') {
    next.minutesPerSession = answers.minutes
    next.equipment = line(profile.equipment, answers.equipment, EQUIPMENT)
    next.preferences =
      answers.preferences === (profile.preferences ?? '') ? profile.preferences : answers.preferences.trim() || null
  }
  if (done.allergies === 'yes') next.allergies = line(profile.allergies, answers.allergies, ALLERGIES)
  if (done.kitchen === 'yes') {
    next.kitchen = line(profile.kitchen, answers.kitchen, [...TOOLS, ...COOKING])
    next.budget = line(profile.budget, answers.budget, BUDGETS)
  }
  if (done.tastes === 'yes') next.foodTastes = line(profile.foodTastes, answers.foodTastes, TASTES)
  const { has, bodyArea, currentCondition, startedOn, muscleGroups } = answers.ache
  const injury: InjuryInput | null =
    done.ache === 'yes' && has === 'yes' && bodyArea.trim()
      ? {
          bodyArea: bodyArea.trim(),
          kind: chosenKind(answers.ache, injuries) ?? 'OTHER',
          status: 'ACTIVE',
          description: null,
          currentCondition: currentCondition.trim() || null,
          startedOn,
          muscleGroups,
          estimatedRecoveryDays: null,
          estimateSource: null,
        }
      : null
  return { profile: next, injury }
}

export const italianDate = (day: string) => day.split('-').reverse().join('/')

export const dayNames = (days: number[]) => days.map((d) => WEEKDAYS[d - 1]).join(', ')

/** One line of the summary. */
export function describe(topic: TopicId, a: Answers, injuries: Injury[] = []): string {
  const kind = chosenKind(a.ache, injuries)
  const parts: Record<TopicId, (string | null | false)[]> = {
    goal: [join(a.goal)],
    days: [dayNames(a.weekdays), a.time && `alle ${a.time}`],
    session: [`${a.minutes} minuti`, join(a.equipment), a.preferences.trim()],
    ache: [
      a.ache.has === 'yes' ? `${a.ache.bodyArea}, dal ${italianDate(a.ache.startedOn)}` : 'Niente',
      a.ache.has === 'yes' && `tipo: ${kind ? INJURY_KINDS[kind].toLowerCase() : 'non indicato'}`,
      a.ache.has === 'yes' && a.ache.currentCondition.trim(),
    ],
    allergies: [join(a.allergies)],
    kitchen: [join(a.kitchen), join(a.budget)],
    tastes: [join(a.foodTastes)],
  }
  return parts[topic].filter(Boolean).join(' · ') || 'Nessuna risposta'
}

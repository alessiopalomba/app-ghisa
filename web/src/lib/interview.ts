/**
 * The coach interview (ADR 0037): what each screen asks, the suggestions (fixed rules, no Claude) and what the single
 * confirm sends. Choices and free text are kept apart while typing, and joined into one line only at the end.
 */
import type { Profile } from '../pages/ProfilePage'
import type { InjuryInput, InjuryKind, Session } from './types'
import { hhmm, WEEKDAYS } from './week'

export interface Choice {
  picked: string[]
  other: string
}

export interface Ache {
  has: 'no' | 'yes' | null
  bodyArea: string
  kind: InjuryKind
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
    question: 'In quali giorni ti alleni?',
    why: 'Per organizzare la settimana sui giorni veri. La corsa non conta qui.',
  },
  {
    id: 'session',
    fields: ['minutes', 'equipment', 'preferences'],
    short: 'Seduta',
    question: 'Quanto dura una seduta, e con cosa ti alleni?',
    why: 'Così non ti propongo schede troppo lunghe o con attrezzi che non hai.',
  },
  {
    id: 'ache',
    fields: ['ache'],
    short: 'Fastidi',
    question: 'C’è qualcosa che ti fa male?',
    why: 'Per tenerne conto quando ti alleni.',
  },
  {
    id: 'allergies',
    fields: ['allergies'],
    short: 'Allergie',
    question: 'Hai allergie o intolleranze?',
    why: 'Perché non ti venga consigliato ciò che ti fa male.',
  },
  {
    id: 'kitchen',
    fields: ['kitchen', 'budget'],
    short: 'Cucina e spesa',
    question: 'Come cucini, e quanto vuoi spendere?',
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
  /** Come from the summary: the screen goes back there. */
  review: boolean
  answers: Partial<Answers>
  done: Partial<Record<TopicId, 'yes' | 'skip'>>
}

export const START: Draft = { at: 0, review: false, answers: {}, done: {} }

/** A saved line back into the choices it contains and the rest. */
export function split(value: string | null | undefined, options: readonly string[]): Choice {
  const picked: string[] = []
  const other: string[] = []
  for (const part of (value ?? '').split(/,\s*/).filter(Boolean)) {
    const option = options.find((o) => o.toLowerCase() === part.toLowerCase())
    if (option) picked.push(option)
    else other.push(part)
  }
  return { picked, other: other.join(', ') }
}

export const join = ({ picked, other }: Choice): string | null =>
  [...picked, other.trim()].filter(Boolean).join(', ') || null

/** Spread over the week with a rest day in between where it fits; three days is the normal case. */
const SPREAD: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
}

const FROM_DIET: Record<string, string> = { CUT: 'Perdere grasso', BULK: 'Più massa' }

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
    ache: { has: null, bodyArea: '', kind: 'MUSCLE', currentCondition: '', startedOn: today, muscleGroups: [] },
    allergies: split(profile.allergies, ALLERGIES),
    kitchen: split(profile.kitchen, [...TOOLS, ...COOKING]),
    budget: split(profile.budget, BUDGETS),
    foodTastes: split(profile.foodTastes, TASTES),
    preferences: profile.preferences ?? '',
  }
}

/** What «Conferma» sends: the saved profile with the accepted screens over it, the skipped ones left as they were. */
export function toRequest(
  profile: Profile,
  answers: Answers,
  done: Draft['done'],
): { profile: Profile; injury: InjuryInput | null } {
  const next: Profile = { ...profile }
  if (done.goal === 'yes') next.goal = join(answers.goal)
  if (done.days === 'yes') {
    next.trainingWeekdays = answers.weekdays.length > 0 ? [...answers.weekdays].sort() : null
    next.daysPerWeek = answers.weekdays.length || null
    next.trainingTime = answers.time || null
  }
  if (done.session === 'yes') {
    next.minutesPerSession = answers.minutes
    next.equipment = join(answers.equipment)
    next.preferences = answers.preferences.trim() || null
  }
  if (done.allergies === 'yes') next.allergies = join(answers.allergies)
  if (done.kitchen === 'yes') {
    next.kitchen = join(answers.kitchen)
    next.budget = join(answers.budget)
  }
  if (done.tastes === 'yes') next.foodTastes = join(answers.foodTastes)
  const { has, bodyArea, kind, currentCondition, startedOn, muscleGroups } = answers.ache
  const injury: InjuryInput | null =
    done.ache === 'yes' && has === 'yes' && bodyArea.trim()
      ? {
          bodyArea: bodyArea.trim(),
          kind,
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

export const dayNames = (days: number[]) => days.map((d) => WEEKDAYS[d - 1]).join(', ')

/** One line of the summary. */
export function describe(topic: TopicId, a: Answers): string {
  const parts: Record<TopicId, (string | null | false)[]> = {
    goal: [join(a.goal)],
    days: [dayNames(a.weekdays), a.time && `alle ${a.time}`],
    session: [`${a.minutes} minuti`, join(a.equipment), a.preferences.trim()],
    ache: [
      a.ache.has === 'yes' ? `${a.ache.bodyArea}, dal ${a.ache.startedOn.split('-').reverse().join('/')}` : 'Niente',
      a.ache.has === 'yes' && a.ache.currentCondition.trim(),
    ],
    allergies: [join(a.allergies)],
    kitchen: [join(a.kitchen), join(a.budget)],
    tastes: [join(a.foodTastes)],
  }
  return parts[topic].filter(Boolean).join(' · ') || 'Nessuna risposta'
}

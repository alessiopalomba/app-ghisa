/**
 * The guided setup (ADR 0034): its steps, and what is filled in or still missing, computed from the data. The phone only
 * remembers where one stopped and whether the line on «Oggi» was closed.
 */

import { useApi } from '../hooks/useApi'
import { SUPPLEMENTS } from './supplements'

export const STEPS = [
  {
    id: 'coach',
    title: 'Conosciamoci',
    why: 'Il coach si presenta e ti fa qualche domanda.',
    todo: 'Obiettivo, giorni, fastidi, allergie, cucina e gusti.',
    optional: true,
  },
  {
    id: 'profilo',
    title: 'Il tuo profilo',
    why: 'Sesso, età e altezza servono a calcolare quanto mangiare; esperienza e attrezzatura dicono da dove parti.',
    todo: 'Indica anno di nascita, sesso, altezza, anni di allenamento e attrezzatura.',
  },
  {
    id: 'obiettivo',
    title: 'Il tuo obiettivo',
    why: 'Dice a Ghisa se vuoi perdere grasso, mantenere o mettere massa, e quante calorie puntare ogni giorno.',
    todo: 'Scegli un obiettivo, quanto ti muovi e il peso.',
  },
  {
    id: 'allenamento',
    title: 'Quando ti alleni',
    why: 'Con giorni e orari «Oggi» ti mostra cosa tocca, senza doverci pensare.',
    todo: 'Crea una scheda e mettila nel programma della settimana.',
  },
  {
    id: 'mattino',
    title: 'Routine del mattino',
    why: 'Stretching o addominali appena sveglio: qui scegli gli esercizi, e Ghisa te li ricorda.',
    todo: 'Aggiungi gli esercizi che fai appena sveglio.',
    optional: true,
  },
  {
    id: 'orari',
    title: 'Sveglia e pasti',
    why: 'Sono i punti fermi della tua giornata: servono a sistemare consigli e promemoria attorno a quando mangi.',
    todo: "Indica l'ora della sveglia e quando mangi.",
  },
  {
    id: 'integratori',
    title: 'Integratori',
    why: 'Se ne prendi, Ghisa ti ricorda quali mancano oggi. Se non ne prendi, salta.',
    todo: 'Solo se ne prendi.',
    optional: true,
  },
] as const

export type Step = (typeof STEPS)[number]
export type StepId = Step['id']

export const isOptional = (step: Step): boolean => 'optional' in step

export const STEP_KEY = 'ghisa.setup.step'
export const HIDDEN_KEY = 'ghisa.setup.hidden'
/** «Conferma» was tapped in the coach interview, whatever it answered. */
export const INTERVIEW_KEY = 'ghisa.setup.interview'

/** What the phone refused to keep, for as long as the page lives: else «Esci dalla guida» would come straight back. */
const unkept = new Map<string, string>()

export function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? unkept.get(key) ?? null
  } catch {
    return unkept.get(key) ?? null
  }
}

export function writeFlag(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    unkept.set(key, value)
  }
}

export interface SetupStatus {
  done: Record<StepId, boolean>
  /** The steps still to do among the ones that are not optional. */
  missing: Step[]
  /** A user with nothing at all: the setup starts by itself. */
  fresh: boolean
}

type Fields = Record<string, unknown>

/** The data of an answer that has the expected shape, else undefined: nothing is called missing without knowing. */
function useList(path: string, field?: string): { list?: unknown[]; loading: boolean } {
  const state = useApi<unknown>(path)
  const data = state.status === 'ok' ? state.data : undefined
  const list = field ? (data as Fields | undefined)?.[field] : data
  return { list: Array.isArray(list) ? list : undefined, loading: state.status === 'loading' }
}

export function useSetup(): { status: SetupStatus | null; loading: boolean } {
  const profile = useApi<Fields>('/api/profile')
  const goal = useApi<Fields>('/api/nutrition/goal')
  const times = useApi<{ wakeTime?: string | null; meals?: unknown[] }>('/api/day-times')
  const sessions = useList('/api/week/schedule', 'sessions')
  const morning = useList('/api/week/morning', 'exercises')
  const supplements = useList(SUPPLEMENTS)
  // The server says whether there is any data at all: every table counts.
  const account = useApi<{ empty?: boolean }>('/api/account/data')
  const lists = [sessions, morning, supplements]
  const loading = [profile, goal, times, account].some((s) => s.status === 'loading') || lists.some((l) => l.loading)
  const about = profile.status === 'ok' ? profile.data : undefined
  const aim = goal.status === 'ok' ? goal.data : undefined
  const day = times.status === 'ok' ? times.data : undefined
  if (!about || !('birthYear' in about) || !aim || !('goal' in aim) || !day?.meals || lists.some((l) => !l.list))
    return { status: null, loading }
  const done: Record<StepId, boolean> = {
    coach:
      readFlag(INTERVIEW_KEY) != null ||
      ['trainingWeekdays', 'allergies', 'kitchen', 'budget', 'foodTastes'].some((key) => about[key] != null),
    profilo: ['birthYear', 'sex', 'heightCm', 'trainingYears', 'equipment'].every((key) => about[key] != null),
    obiettivo: aim.goal != null,
    allenamento: (sessions.list as { kind: string }[]).some((s) => s.kind === 'ROUTINE' || s.kind === 'RUN'),
    mattino: morning.list!.length > 0,
    orari: day.wakeTime != null && day.meals.length > 0,
    integratori: supplements.list!.length > 0,
  }
  const fresh = account.status === 'ok' && account.data.empty === true
  return { status: { done, missing: STEPS.filter((s) => !isOptional(s) && !done[s.id]), fresh }, loading }
}

/** The food diary (ADR 0030 of the backend): its types and the little computing done on the phone. */
import { useState } from 'react'
import { toDate } from './format'

/** The note under the food pages. Only the administrator has the coach. */
export const guidance = (admin: boolean) =>
  `Sono indicazioni generali, non consigli medici.${admin ? ' Quando usi il coach, un riassunto va a Claude.' : ''}`

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK'
export const MEALS: Record<MealType, string> = {
  BREAKFAST: 'Colazione',
  LUNCH: 'Pranzo',
  DINNER: 'Cena',
  SNACK: 'Spuntino',
}

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}
export const MACROS = [
  { key: 'kcal', label: 'Calorie', unit: 'kcal' },
  { key: 'protein', label: 'Proteine', unit: 'g' },
  { key: 'carbs', label: 'Carboidrati', unit: 'g' },
  { key: 'fat', label: 'Grassi', unit: 'g' },
] as const

/** A portion: values of the grams eaten. */
export interface Portion extends Macros {
  name: string
  grams: number
}
export interface Entry extends Portion {
  id: string
  date: string
  meal: MealType
}
export interface Day {
  date: string
  entries: Entry[]
  totals: Macros
  targets: Macros | null
}
/** Values per 100 g. */
export interface Food extends Macros {
  id: string
  name: string
}
export interface SavedMeal {
  id: string
  name: string
  items: Portion[]
}

export type GoalType = 'CUT' | 'MAINTAIN' | 'BULK'
export interface GoalInput {
  goal: GoalType
  activityFactor: number
  manualKcal: number | null
  manualProtein: number | null
  manualFat: number | null
  manualCarbs: number | null
  weightKg: number | null
}
export interface GoalView {
  goal: GoalInput | null
  targets: Macros | null
  missing: string[]
  notes: string[]
}

/** "1.200" or "1.200,5": the point of the thousands, as written in Italian. */
const THOUSANDS = '[1-9][0-9]{0,2}(\\.[0-9]{3})+'
export const INTEGER = `\\s*(${THOUSANDS}|[0-9]+)\\s*`
export const DECIMAL = `\\s*(${THOUSANDS}(,[0-9]+)?|[0-9]+([.,][0-9]+)?)\\s*`

/** What was typed; a point also works for the decimals when it cannot be one of the thousands. Null when empty. */
export function parseNumber(text: string): number | null {
  const typed = text.trim()
  if (typed === '') return null
  const plain = new RegExp(`^${THOUSANDS}(,[0-9]+)?$`).test(typed) ? typed.replaceAll('.', '') : typed
  return Number(plain.replace(',', '.'))
}

const round = (value: number) => Math.round(value * 10) / 10
const scale = (values: Macros, by: number): Macros => ({
  kcal: round(values.kcal * by),
  protein: round(values.protein * by),
  carbs: round(values.carbs * by),
  fat: round(values.fat * by),
})

export const portionOf = (food: Food, grams: number): Portion => ({
  name: food.name,
  grams,
  ...scale(food, grams / 100),
})
export const per100 = (portion: Portion) => ({ name: portion.name, ...scale(portion, 100 / portion.grams) })

export function shiftDate(iso: string, days: number): string {
  const date = toDate(iso)
  date.setDate(date.getDate() + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * A form that stays on the phone until it is saved: closing the app, changing page or losing the network loses nothing.
 * The logout removes it with the rest (keys under "ghisa.").
 */
export function useDraft<T>(name: string, initial: T): [T, (value: T) => void, (next?: T) => void] {
  const key = `ghisa.draft.${name}`
  // Null until something is typed: the value then follows `initial`, also when the server's data arrives later.
  const [kept, setKept] = useState<T | null>(() => {
    try {
      const text = localStorage.getItem(key)
      return text ? (JSON.parse(text) as T) : null
    } catch {
      return null
    }
  })
  const set = (next: T) => {
    setKept(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // No room: the form still works, it only does not survive closing the app.
    }
  }
  /** Forgets what is kept and shows `next`, without keeping it: the server's data wins again. */
  const clear = (next?: T) => {
    setKept(next ?? null)
    try {
      localStorage.removeItem(key)
    } catch {
      // Storage blocked: nothing was kept.
    }
  }
  return [kept ?? initial, set, clear]
}

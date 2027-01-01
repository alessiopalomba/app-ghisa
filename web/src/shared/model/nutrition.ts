import { formatInteger } from '../format/format'
import type { components } from '../types/schema'

type Schemas = components['schemas']

/** The food diary (ADR 0030 of the backend): its types and the little computing done on the phone. */
import { useState } from 'react'
import { toDate } from '../format/format'

/** The note under the food pages. Only the administrator has the coach. */
export const guidance = (admin: boolean) =>
  `Sono indicazioni generali, non consigli medici.${admin ? ' Quando usi il coach, un servizio esterno, ne riceve un riassunto.' : ''}`

export type MealType = Schemas['MealEntryDto']['meal']
export const MEALS: Record<MealType, string> = {
  BREAKFAST: 'Colazione',
  LUNCH: 'Pranzo',
  DINNER: 'Cena',
  SNACK: 'Spuntino',
}

export type Macros = Schemas['MacrosDto']
export const MACROS = [
  { key: 'kcal', label: 'Calorie', unit: 'kcal' },
  { key: 'protein', label: 'Proteine', unit: 'g' },
  { key: 'carbs', label: 'Carboidrati', unit: 'g' },
  { key: 'fat', label: 'Grassi', unit: 'g' },
] as const

/** A portion: values of the grams eaten. */
export type Portion = Schemas['MealItemDto']
export type Entry = Schemas['MealEntryDto']
export type Day = Schemas['NutritionDayDto']
/** Values per 100 g. */
export type Food = Schemas['FoodDto']
export type SavedMeal = Schemas['SavedMealDto']

export type GoalType = Schemas['NutritionGoalDto']['goal']
export type GoalInput = Schemas['NutritionGoalDto']
export type GoalView = Schemas['NutritionGoalViewDto']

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

/** Whether a form of {@link useDraft} was left half written. */
export function hasDraft(name: string): boolean {
  try {
    return localStorage.getItem(`ghisa.draft.${name}`) != null
  } catch {
    return false
  }
}

/** Forgets what was left half written, when what it was about is gone. */
export function dropDraft(name: string): void {
  try {
    localStorage.removeItem(`ghisa.draft.${name}`)
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/**
 * A form that stays on the phone until it is saved: closing the app, changing page or losing the network loses nothing.
 * The logout removes it with the rest (keys under "ghisa.").
 */
export function useDraft<T>(name: string | null, initial: T): [T, (value: T) => void, (next?: T) => void] {
  // No name: nothing to keep, only the state.
  const key = name == null ? null : `ghisa.draft.${name}`
  // Null until something is typed: the value then follows `initial`, also when the server's data arrives later.
  const [kept, setKept] = useState<T | null>(() => {
    try {
      const text = key && localStorage.getItem(key)
      return text ? (JSON.parse(text) as T) : null
    } catch {
      return null
    }
  })
  const set = (next: T) => {
    setKept(next)
    try {
      if (key) localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // No room: the form still works, it only does not survive closing the app.
    }
  }
  /** Forgets what is kept and shows `next`, without keeping it: the server's data wins again. */
  const clear = (next?: T) => {
    setKept(next ?? null)
    try {
      if (key) localStorage.removeItem(key)
    } catch {
      // Storage blocked: nothing was kept.
    }
  }
  return [kept ?? initial, set, clear]
}

/** "Restano 800 kcal", "120 kcal in più", or without a goal just what was eaten. */
export function kcalText({ totals, targets }: Day): string {
  if (!targets) return `${formatInteger(totals.kcal)} kcal`
  const left = Math.round(targets.kcal - totals.kcal)
  return left >= 0 ? `Restano ${formatInteger(left)} kcal` : `${formatInteger(-left)} kcal in più`
}

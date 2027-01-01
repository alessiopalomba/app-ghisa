import { MEALS, type MealType } from '../../../shared/model/nutrition'

export const MEAL_FORM = 'segna-pasto'
export const mealOptions = Object.entries(MEALS).map(([value, label]) => ({ value: value as MealType, label }))

export function mealNow(hour = new Date().getHours()): MealType {
  return hour < 11 ? 'BREAKFAST' : hour < 15 ? 'LUNCH' : hour >= 18 && hour < 22 ? 'DINNER' : 'SNACK'
}

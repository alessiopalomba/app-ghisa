import type { MealType } from '../../../shared/model/nutrition'

export function mealNow(hour = new Date().getHours()): MealType {
  return hour < 11 ? 'BREAKFAST' : hour < 15 ? 'LUNCH' : hour >= 18 && hour < 22 ? 'DINNER' : 'SNACK'
}

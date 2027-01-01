export interface Profile {
  goal: string | null
  birthYear: number | null
  sex: 'MALE' | 'FEMALE' | 'OTHER' | null
  heightCm: number | null
  trainingYears: number | null
  daysPerWeek: number | null
  minutesPerSession: number | null
  equipment: string | null
  healthNotes: string | null
  preferences: string | null
  trainingWeekdays: number[] | null
  trainingTime: string | null
  allergies: string | null
  kitchen: string | null
  budget: string | null
  foodTastes: string | null
}

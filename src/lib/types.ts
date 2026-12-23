// Mirrors the DTOs of the backend REST API (app-hevy-insights, ADR 0015). Read-only for now.

export interface WeekSummary { weekStart: string; workouts: number; sets: number; volumeKg: number; durationMinutes: number }
export interface RoutineGap { routineId: string; title: string | null; sessions: number; averageGapDays: number | null }
export interface Overview {
  workouts: number
  sets: number
  totalVolumeKg: number
  averageWorkoutsPerWeek: number
  lastWorkout: string | null
  weeks: WeekSummary[]
  routines: RoutineGap[]
}
export interface WorkoutSummary {
  id: string
  title: string | null
  routineId: string | null
  startTime: string
  endTime: string | null
  durationMinutes: number
  exercises: number
  sets: number
  volumeKg: number
}
export interface SetItem {
  exerciseIndex: number
  templateId: string | null
  exerciseTitle: string | null
  setIndex: number
  type: string
  weightKg: number | null
  reps: number | null
  durationSeconds: number | null
  distanceMeters: number | null
  rpe: number | null
}
export interface WorkoutDetail { summary: WorkoutSummary; sets: SetItem[] }
export interface ExerciseSummary {
  templateId: string
  title: string
  primaryMuscleGroup: string | null
  secondaryMuscleGroups: string[]
  sessions: number
  maxWeightKg: number
  bestOneRepMaxKg: number
  totalVolumeKg: number
  lastDone: string
}
export interface ExercisePoint { date: string; workoutId: string; maxWeightKg: number; oneRepMaxKg: number; volumeKg: number; sets: number }
export interface ExerciseDetail { summary: ExerciseSummary; history: ExercisePoint[]; plannedRestSeconds: number | null }
export interface MuscleVolume { muscleGroup: string; weekStart: string; sets: number; volumeKg: number }
export interface RoutineExercise { index: number; templateId: string | null; title: string | null; restSeconds: number | null; notes: string | null; plannedSets: number }
export interface RoutinePlan { id: string; title: string | null; exercises: RoutineExercise[] }
export interface BodyMeasurement { date: string; values: Record<string, number> }
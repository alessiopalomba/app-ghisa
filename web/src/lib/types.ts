// Mirrors the DTOs of the backend REST API (app-ghisa, ADR 0015). Read-only for now.

export interface WeekSummary {
  weekStart: string
  workouts: number
  sets: number
  volumeKg: number
  durationMinutes: number
}
export interface RoutineGap {
  routineId: string
  title: string | null
  sessions: number
  averageGapDays: number | null
}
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
  source: 'GHISA' | 'HEVY'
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
  /** Only Ghisa workouts have it. */
  completedAt?: string | null
}
export interface WorkoutDetail {
  summary: WorkoutSummary
  sets: SetItem[]
}
/** The sets of an exercise in the latest workout that has it. */
export interface LastSets {
  templateId: string
  workoutId: string
  startTime: string
  sets: SetItem[]
}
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
export interface ExercisePoint {
  date: string
  workoutId: string
  maxWeightKg: number
  oneRepMaxKg: number | null
  volumeKg: number
  sets: number
}
export interface ExerciseDetail {
  summary: ExerciseSummary
  history: ExercisePoint[]
  plannedRestSeconds: number | null
}
export interface MuscleVolume {
  muscleGroup: string
  weekStart: string
  sets: number
  volumeKg: number
}
export interface RoutineExercise {
  index: number
  templateId: string | null
  title: string | null
  restSeconds: number | null
  notes: string | null
  plannedSets: number
}
/** `sourceHevyId` is set on an own routine shown in the place of the Hevy one it was imported from. */
export interface RoutinePlan {
  id: string
  title: string | null
  folderId: number | null
  exercises: RoutineExercise[]
  sourceHevyId?: string | null
}
export interface RoutineFolder {
  id: number
  title: string | null
  index: number | null
}
export interface BodyMeasurement {
  date: string
  values: Record<string, number>
}
export type SignalLevel = 'GOOD' | 'INFO' | 'WARN'
export interface Signal {
  code: string
  level: SignalLevel
  title: string
  detail: string
  templateId: string | null
}
export interface Summary {
  today: string
  lastWorkoutOn: string | null
  daysSinceLastWorkout: number | null
  signals: Signal[]
}

export type InjuryKind = 'MUSCLE' | 'TENDON' | 'JOINT' | 'BONE' | 'OTHER'
export type InjuryStatus = 'ACTIVE' | 'RECOVERING' | 'RESOLVED'
export type EstimateSource = 'DOCTOR' | 'CLAUDE'
export interface InjuryInput {
  bodyArea: string
  kind: InjuryKind
  description: string | null
  currentCondition: string | null
  status: InjuryStatus
  muscleGroups: string[]
  startedOn: string
  estimatedRecoveryDays: number | null
  estimateSource: EstimateSource | null
}
export interface Injury extends InjuryInput {
  id: string
  estimateSetOn: string | null
  expectedReturnOn: string | null
  daysLeft: number | null
  resolvedOn: string | null
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}
export interface ChatReply {
  reply: string
  costUsd: number
  proposedNote?: string | null
  conversationId?: string | null
}
export interface Conversation {
  id: string
  title: string
  updatedAt: string
}
export interface CoachNote {
  id: string
  text: string
  createdAt: string
}
export type CanResume = 'NOT_YET' | 'CAREFULLY' | 'YES'
export interface InjuryAdvice {
  estimatedDays: number | null
  rationale: string
  canResume: CanResume
  returnPlan: string[]
  avoid: string[]
  warnings: string[]
  disclaimer: string
  costUsd: number
}

export interface ExerciseTemplate {
  id: string
  title: string
  type: string
  primaryMuscleGroup: string | null
  secondaryMuscleGroups: string[]
  equipment: string | null
  custom: boolean
}
export interface RoutineEditSet {
  type: string
  weightKg: number | null
  reps: number | null
  repRangeStart: number | null
  repRangeEnd: number | null
  distanceMeters: number | null
  durationSeconds: number | null
  customMetric: number | null
}
export interface RoutineEditExercise {
  templateId: string
  title: string | null
  supersetId: number | null
  restSeconds: number | null
  notes: string[]
  sets: RoutineEditSet[]
}
export interface RoutineProgramItem {
  routine: RoutineEdit | null
  error: string | null
}
export interface RoutineProgram {
  folderId: number
  folderTitle: string
  results: RoutineProgramItem[]
}
/** One routine of an archived phase: its copy is always kept; `movedOnHevy` says whether Hevy has it in the Archivio folder. */
export interface RoutineArchiveItem {
  routineId: string
  title: string
  movedOnHevy: boolean
  gone: boolean
  message: string | null
}
export interface RoutineArchiveResult {
  folderId: number | null
  routines: RoutineArchiveItem[]
}
/** A copy kept in Ghisa when a phase was archived. */
export interface RoutineArchiveEntry {
  id: string
  routineId: string
  title: string
  folderTitle: string | null
  archivedAt: string
  movedOnHevy: boolean
  hiddenInGhisa: boolean
  exercises: RoutineEditExercise[]
}
/** `folder` is only for own routines. */
export interface RoutineEdit {
  id: string
  title: string | null
  updatedAt: string
  folder?: string | null
  exercises: RoutineEditExercise[]
}

/** A routine made in Ghisa (ADR 0029 of the backend). */
export interface OwnSet {
  type: string
  weightKg: number | null
  reps: number | null
  durationSeconds: number | null
  distanceMeters: number | null
}
export interface OwnExercise {
  templateId: string
  title: string
  restSeconds: number | null
  notes: string | null
  sets: OwnSet[]
}
export interface OwnRoutine {
  id: string
  title: string
  folder: string | null
  sourceHevyId: string | null
  updatedAt: string
  exercises: OwnExercise[]
}

export interface RoutineProposal {
  title: string
  rationale: string
  exercises: RoutineEditExercise[]
  unmatched: string[]
  costUsd: number
}

export interface ProgramDay {
  name: string
  exercises: RoutineEditExercise[]
  unmatched: string[]
}
export interface ProgramProposal {
  title: string
  rationale: string
  days: ProgramDay[]
  costUsd: number
}

export type PhaseKind = 'ACCUMULATION' | 'INTENSIFICATION' | 'DELOAD' | 'RETURN' | 'OTHER'
/** DUE: the planned weeks are over but the user has not passed on yet, so it is still the phase followed (ADR 0023). */
export type PhaseState = 'UPCOMING' | 'CURRENT' | 'DUE' | 'ENDED'
export interface PhaseInput {
  kind: PhaseKind
  name: string
  weeks: number
  notes: string | null
}
export interface PlanPhase {
  id: string
  position: number
  kind: PhaseKind
  name: string
  weeks: number
  notes: string | null
  startsOn: string
  endsOn: string
  state: PhaseState
  daysLeft: number
  routineIds: string[]
}
export interface Plan {
  id: string
  name: string
  goal: string | null
  daysPerWeek: number
  startsOn: string
  endsOn: string
  status: 'ACTIVE' | 'ENDED'
  phases: PlanPhase[]
}
/** What passing on from a phase did: `advanced` is true only when the phase was closed. */
export interface PlanAdvance {
  advanced: boolean
  archive: RoutineArchiveResult
  plan: Plan
}
export interface PlanProposal {
  title: string
  rationale: string
  phases: PhaseInput[]
  costUsd: number
}

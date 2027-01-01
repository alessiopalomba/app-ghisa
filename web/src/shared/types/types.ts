// The DTOs of the backend REST API, from schema.d.ts (npm run api:types), under the names the app uses.
import type { components } from './schema'

type Schemas = components['schemas']

export type WeekSummary = Schemas['WeekSummaryDto']
export type RoutineGap = Schemas['RoutineGapDto']
export type Overview = Schemas['OverviewDto']
export type WorkoutSummary = Schemas['WorkoutSummaryDto']
export type SetItem = Schemas['SetDto']
export type WorkoutDetail = Schemas['WorkoutDetailDto']
/** The sets of an exercise in the latest workout that has it. */
export type LastSets = Schemas['LastSetsDto']
export type ExerciseSummary = Schemas['ExerciseSummaryDto']
export type ExercisePoint = Schemas['ExercisePointDto']
export type ExerciseDetail = Schemas['ExerciseDetailDto']
export type MuscleVolume = Schemas['MuscleVolumeDto']
export type RoutineExercise = Schemas['RoutineExerciseDto']
/** `sourceHevyId` is set on an own routine shown in the place of the Hevy one it was imported from. */
export type RoutinePlan = Schemas['RoutineDetailsDto'] & { sourceHevyId?: string | null }
export type RoutineFolder = Schemas['RoutineFolderDto']
export type BodyMeasurement = Schemas['BodyMeasurementDto']
export type SignalLevel = Signal['level']
export type Signal = Schemas['SignalDto']
export type Summary = Schemas['SummaryDto']

export type InjuryKind = InjuryInput['kind']
export type InjuryStatus = InjuryInput['status']
export type EstimateSource = NonNullable<InjuryInput['estimateSource']>
export type InjuryInput = Schemas['InjuryInputDto']
export type Injury = Schemas['InjuryDto']

export type ChatMessage = Omit<Schemas['ChatMessageDto'], 'role'> & { role: 'user' | 'assistant' }
export type ChatReply = Schemas['ChatReplyDto']
export type Conversation = Schemas['ConversationDto']
export type CoachNote = Schemas['CoachNoteDto']
export type CanResume = 'NOT_YET' | 'CAREFULLY' | 'YES'
export type InjuryAdvice = Omit<Schemas['InjuryAdviceDto'], 'canResume'> & { canResume: CanResume }

export type Principle = Schemas['PrincipleDto']
export type StepAdvice = Schemas['StepAdviceDto']
export type MorningAdvice = Schemas['MorningAdviceDto']
export type RunAdvice = Schemas['RunAdviceDto']
export type DailyCheck = Schemas['DailyCheckDto']
export type Verdict = DailyCheck['verdict']
export type HealthKey = Schemas['HealthKeyDto']
export type NewHealthKey = Schemas['NewHealthKeyDto']
export type HealthSummary = Schemas['HealthSummaryDto']
export type TodayAdvice = Schemas['TodayAdviceDto']
export type Debrief = Schemas['DebriefDto']
export type Review = Schemas['ReviewDto']
export type ReviewState = Schemas['ReviewStateDto']
export type TodayAction = Schemas['TodayActionDto']
export type StepSuggestion = Schemas['StepSuggestionDto']

export type ExerciseTemplate = Schemas['ExerciseTemplateDto']
export type ExerciseGuide = Schemas['ExerciseGuideDto']
export type RoutineEditSet = Schemas['RoutineEditSetDto']
export type RoutineEditExercise = Schemas['RoutineEditExerciseDto']
/** What archiving did: the titles of the routines now in the archive. */
export type RoutineArchiveResult = Schemas['RoutineArchiveResultDto']
/** A copy of a Hevy routine kept before routines could be archived in Ghisa: read only. */
export type RoutineArchiveEntry = Schemas['RoutineArchiveDto']
export type ArchivedRoutine = Schemas['ArchivedRoutineDto']
export type PendingImport = Schemas['PendingImportDto']
export type SyncStatus = Schemas['SyncStatusDto']
/** `folder` is only for own routines. */
export type RoutineEdit = Schemas['RoutineEditDto'] & { folder?: string | null }

/** A routine made in Ghisa (ADR 0029 of the backend). */
export type OwnSet = Schemas['OwnRoutineSetDto']
export type OwnExercise = Schemas['OwnRoutineExerciseDto']
export type OwnRoutine = Schemas['OwnRoutineDto']

export type RoutineProposal = Schemas['RoutineProposalDto']

export type ProgramDay = Schemas['ProgramDayDto']
/** What follows from a save (ADR 0035). */
export type LinkedRequest = Schemas['LinkedRequestDto']
export type LinkedChange = Schemas['LinkedChangeDto']
export type LinkedResult = Schemas['LinkedResultDto']
export type ProgramProposal = Schemas['ProgramProposalDto']

export type PhaseKind = PhaseInput['kind']
/** DUE: the planned weeks are over but the user has not passed on yet, so it is still the phase followed (ADR 0023). */
export type PhaseState = PlanPhase['state']
export type PhaseInput = Schemas['PhaseInputDto']
export type PlanPhase = Schemas['PlanPhaseDto']
export type Plan = Schemas['PlanDto']
export type PlanProposal = Schemas['PlanProposalDto']
export type Session = Schemas['SessionDto']
export type SessionKind = Session['kind']
export type AgendaItem = Schemas['AgendaItemDto']
export type Agenda = Schemas['AgendaDto']
export type MorningExercise = Schemas['MorningExerciseDto']
export type Morning = Schemas['MorningDto']
export type Run = Schemas['RunDto']
export type RunKind = Run['kind']
export type DayTimes = Schemas['DayTimesDto']

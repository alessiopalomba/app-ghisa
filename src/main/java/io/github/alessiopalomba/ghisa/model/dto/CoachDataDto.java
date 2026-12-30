package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** Everything the app knows about the user, as handed to the coach services. */
public record CoachDataDto(
        List<WorkoutDetailsDto> workouts,
        List<ExerciseTemplateDto> templates,
        List<RoutineDetailsDto> routines,
        List<RoutineEditDto> loads,
        PlanDto plan,
        List<BodyMeasurementDto> measurements,
        List<InjuryDto> injuries,
        LocalDate today,
        AthleteProfileDto profile,
        List<CoachNoteDto> notes,
        NutritionSummaryDto nutrition,
        List<SupplementSummaryDto> supplements,
        WeekDto week,
        DayTimesDto dayTimes,
        MealPrefsDto mealPrefs) {}

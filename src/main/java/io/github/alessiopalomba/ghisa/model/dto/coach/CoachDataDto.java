package io.github.alessiopalomba.ghisa.model.dto.coach;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekDto;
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
        DayTimesDto dayTimes) {}

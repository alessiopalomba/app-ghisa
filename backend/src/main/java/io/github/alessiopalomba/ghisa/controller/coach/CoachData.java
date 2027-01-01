package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.controller.exercises.ExerciseCatalog;
import io.github.alessiopalomba.ghisa.controller.history.AllWorkouts;
import io.github.alessiopalomba.ghisa.controller.profile.Measurements;
import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.service.coach.CoachNoteService;
import io.github.alessiopalomba.ghisa.service.nutrition.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import io.github.alessiopalomba.ghisa.service.profile.DayTimeService;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineViews;
import io.github.alessiopalomba.ghisa.service.supplements.SupplementIntakeService;
import java.time.ZoneId;
import java.util.List;
import org.springframework.stereotype.Component;

/** Puts together everything the coach is told about the user, as of today in the given time zone. */
@Component
public class CoachData {

    private final Measurements measurements;
    private final AllWorkouts allWorkouts;
    private final InjuryService injuries;
    private final PlanService plans;
    private final ProfileService profiles;
    private final CoachNoteService notes;
    private final OwnRoutineService ownRoutines;
    private final SupplementIntakeService supplementIntakes;
    private final NutritionGoalService nutritionGoals;
    private final FoodDiaryService foodDiary;
    private final ExerciseCatalog catalog;
    private final WeekData week;
    private final DayTimeService dayTimes;

    CoachData(
            Measurements measurements,
            AllWorkouts allWorkouts,
            InjuryService injuries,
            PlanService plans,
            ProfileService profiles,
            CoachNoteService notes,
            OwnRoutineService ownRoutines,
            NutritionGoalService nutritionGoals,
            FoodDiaryService foodDiary,
            SupplementIntakeService supplementIntakes,
            ExerciseCatalog catalog,
            WeekData week,
            DayTimeService dayTimes) {
        this.measurements = measurements;
        this.allWorkouts = allWorkouts;
        this.injuries = injuries;
        this.plans = plans;
        this.profiles = profiles;
        this.notes = notes;
        this.ownRoutines = ownRoutines;
        this.nutritionGoals = nutritionGoals;
        this.foodDiary = foodDiary;
        this.supplementIntakes = supplementIntakes;
        this.catalog = catalog;
        this.week = week;
        this.dayTimes = dayTimes;
    }

    public CoachDataDto get() {
        return get(week.zone(null));
    }

    public CoachDataDto get(ZoneId at) {
        List<OwnRoutineDto> own = ownRoutines.list();
        List<BodyMeasurementDto> measurements = this.measurements.all();
        return new CoachDataDto(
                allWorkouts.byRoutine(),
                catalog.list(),
                OwnRoutineViews.details(own),
                OwnRoutineViews.loads(own),
                plans.active().orElse(null),
                measurements,
                injuries.list(),
                week.today(at),
                profiles.get(),
                notes.list(),
                foodDiary.summary(nutritionGoals.view(measurements)),
                supplementIntakes.summary(),
                week.forCoach(at),
                dayTimes.get());
    }
}

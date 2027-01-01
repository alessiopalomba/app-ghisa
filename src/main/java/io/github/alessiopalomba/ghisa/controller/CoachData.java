package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.service.CoachNoteService;
import io.github.alessiopalomba.ghisa.service.DayTimeService;
import io.github.alessiopalomba.ghisa.service.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.InjuryService;
import io.github.alessiopalomba.ghisa.service.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineViews;
import io.github.alessiopalomba.ghisa.service.PlanService;
import io.github.alessiopalomba.ghisa.service.ProfileService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import io.github.alessiopalomba.ghisa.service.SupplementIntakeService;
import java.time.ZoneId;
import java.util.List;
import org.springframework.stereotype.Component;

/** Puts together everything the coach is told about the user, as of today in the given time zone. */
@Component
class CoachData {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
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
            StoredDataService storedData,
            HevyStoredDataReader reader,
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
        this.storedData = storedData;
        this.reader = reader;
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

    CoachDataDto get() {
        return get(week.zone(null));
    }

    CoachDataDto get(ZoneId at) {
        List<OwnRoutineDto> own = ownRoutines.list();
        List<BodyMeasurementDto> measurements =
                reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT));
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

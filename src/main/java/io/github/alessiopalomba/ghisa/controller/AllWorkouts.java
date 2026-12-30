package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineUnion;
import io.github.alessiopalomba.ghisa.service.OwnWorkoutService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.List;
import org.springframework.stereotype.Component;

/** The one place where the metrics and the coach get the user's workouts from: imported and own (ADR 0028). */
@Component
public class AllWorkouts {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final OwnWorkoutService ownWorkouts;

    private final OwnRoutineService ownRoutines;

    public AllWorkouts(
            StoredDataService storedData,
            HevyStoredDataReader reader,
            OwnWorkoutService ownWorkouts,
            OwnRoutineService ownRoutines) {
        this.storedData = storedData;
        this.reader = reader;
        this.ownWorkouts = ownWorkouts;
        this.ownRoutines = ownRoutines;
    }

    public List<WorkoutDetailsDto> list() {
        return ownWorkouts.mergedWith(reader.workouts(storedData.workoutJson()));
    }

    /** For what counts sessions per routine: an imported copy and its Hevy original are one routine. */
    public List<WorkoutDetailsDto> byRoutine() {
        return OwnRoutineUnion.underSourceRoutine(ownRoutines.list(), list());
    }
}

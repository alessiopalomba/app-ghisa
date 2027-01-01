package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.service.HevyLinks;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineViews;
import io.github.alessiopalomba.ghisa.service.OwnWorkoutService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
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
        // Linked after the merge, so imported and own workouts alike come out under Ghisa's ids (ADR 0042).
        return ownWorkouts.mergedWith(reader.workouts(storedData.workoutJson())).stream()
                .map(HevyLinks::linked)
                .toList();
    }

    /** For what counts sessions per routine: an imported copy and its Hevy original are one routine. */
    public List<WorkoutDetailsDto> byRoutine() {
        return OwnRoutineViews.underOwnRoutine(ownRoutines.all(), list());
    }

    /** The same, with the workouts of archived routines under none: nothing is suggested about them any more. */
    public List<WorkoutDetailsDto> byRoutineInUse() {
        Set<String> archived = ownRoutines.archived().stream()
                .map(a -> a.routine().id().toString())
                .collect(Collectors.toSet());
        return byRoutine().stream()
                .map(w -> w.routineId() != null && archived.contains(w.routineId())
                        ? OwnRoutineViews.underRoutine(w, null)
                        : w)
                .toList();
    }
}

package io.github.alessiopalomba.ghisa.model.dto;

import java.time.Instant;
import java.util.List;

/**
 * The user's new version of a routine. {@code expectedUpdatedAt} is the update time Hevy had when the user
 * started: if Hevy has a newer one the save stops (someone changed the routine meanwhile).
 */
public record RoutineUpdateRequestDto(String title, Instant expectedUpdatedAt, List<RoutineEditExerciseDto> exercises) {

    public RoutineUpdateRequestDto {
        exercises = exercises == null ? List.of() : List.copyOf(exercises);
    }
}

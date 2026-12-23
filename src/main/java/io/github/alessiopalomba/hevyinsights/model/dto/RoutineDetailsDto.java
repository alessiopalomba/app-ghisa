package io.github.alessiopalomba.hevyinsights.model.dto;

import java.util.List;
import java.util.Objects;

/** A stored routine: its title and planned exercises. */
public record RoutineDetailsDto(String id, String title, List<RoutineExerciseDto> exercises) {

    public RoutineDetailsDto {
        Objects.requireNonNull(id, "id");
        exercises = List.copyOf(exercises);
    }
}
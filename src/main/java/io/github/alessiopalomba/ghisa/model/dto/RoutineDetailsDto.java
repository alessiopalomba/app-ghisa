package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import java.util.Objects;

/** A stored routine: its title, the Hevy folder it is in (null: none) and planned exercises. */
public record RoutineDetailsDto(String id, String title, Long folderId, List<RoutineExerciseDto> exercises) {

    public RoutineDetailsDto {
        Objects.requireNonNull(id, "id");
        exercises = List.copyOf(exercises);
    }
}

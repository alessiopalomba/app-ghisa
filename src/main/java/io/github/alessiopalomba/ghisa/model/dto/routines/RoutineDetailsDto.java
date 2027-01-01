package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** A stored routine: its title, the Hevy folder it is in (null: none) and planned exercises. */
public record RoutineDetailsDto(
        String id, @Nullable String title, @Nullable Long folderId, List<RoutineExerciseDto> exercises) {

    public RoutineDetailsDto {
        Objects.requireNonNull(id, "id");
        exercises = List.copyOf(exercises);
    }
}

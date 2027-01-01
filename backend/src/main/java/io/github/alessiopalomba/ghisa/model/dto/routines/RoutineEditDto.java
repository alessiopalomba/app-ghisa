package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** A stored routine with everything the editor needs; {@code updatedAt} is Hevy's, sent back when saving. */
public record RoutineEditDto(
        String id, @Nullable String title, Instant updatedAt, List<RoutineEditExerciseDto> exercises) {

    public RoutineEditDto {
        Objects.requireNonNull(id, "id");
        exercises = List.copyOf(exercises);
    }
}

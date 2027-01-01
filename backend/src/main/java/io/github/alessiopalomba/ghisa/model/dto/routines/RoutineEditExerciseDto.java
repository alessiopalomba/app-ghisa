package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * One exercise of a routine in the editor. {@code title} is only for display (the exercise is the template);
 * {@code notes} are the exercise's notes, one text each.
 */
public record RoutineEditExerciseDto(
        String templateId,
        @Nullable String title,
        @Nullable Integer supersetId,
        @Nullable Integer restSeconds,
        List<String> notes,
        List<RoutineEditSetDto> sets) {

    public RoutineEditExerciseDto {
        notes = notes == null ? List.of() : List.copyOf(notes);
        sets = sets == null ? List.of() : List.copyOf(sets);
    }
}

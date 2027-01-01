package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** One exercise of an own routine; its place in the list is its order. */
public record OwnRoutineExerciseDto(
        String templateId,
        String title,
        @Nullable Integer restSeconds,
        @Nullable String notes,
        List<OwnRoutineSetDto> sets) {

    public OwnRoutineExerciseDto {
        notes = notes == null || notes.isBlank() ? null : notes;
    }
}

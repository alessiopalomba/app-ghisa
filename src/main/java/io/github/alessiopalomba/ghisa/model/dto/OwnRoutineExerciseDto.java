package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** One exercise of an own routine; its place in the list is its order. */
public record OwnRoutineExerciseDto(
        String templateId, String title, Integer restSeconds, String notes, List<OwnRoutineSetDto> sets) {

    public OwnRoutineExerciseDto {
        notes = notes == null || notes.isBlank() ? null : notes;
    }
}

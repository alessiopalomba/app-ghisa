package io.github.alessiopalomba.ghisa.model.dto.routines;

import org.jspecify.annotations.Nullable;

/**
 * One exercise of a routine.
 *
 * @param restSeconds planned rest between sets, as set in the routine (not measured); {@code null} if none
 */
public record RoutineExerciseDto(
        int index,
        @Nullable String templateId,
        @Nullable String title,
        @Nullable Integer restSeconds,
        @Nullable String notes,
        int plannedSets) {}

package io.github.alessiopalomba.hevyinsights.model.dto;

/**
 * One exercise of a routine.
 *
 * @param restSeconds planned rest between sets, as set in the routine (not measured); {@code null} if none
 */
public record RoutineExerciseDto(int index, String templateId, String title, Integer restSeconds, String notes,
        int plannedSets) {
}
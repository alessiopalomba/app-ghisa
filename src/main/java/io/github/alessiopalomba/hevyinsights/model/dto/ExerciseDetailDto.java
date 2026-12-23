package io.github.alessiopalomba.hevyinsights.model.dto;

import java.util.List;

/**
 * Progress of one exercise.
 *
 * @param plannedRestSeconds rest planned in the routines (not measured); {@code null} if no routine has it
 */
public record ExerciseDetailDto(ExerciseSummaryDto summary, List<ExercisePointDto> history,
        Integer plannedRestSeconds) {
}
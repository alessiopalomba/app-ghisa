package io.github.alessiopalomba.ghisa.model.dto.exercises;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Progress of one exercise.
 *
 * @param plannedRestSeconds rest planned in the routines (not measured); {@code null} if no routine has it
 */
public record ExerciseDetailDto(
        ExerciseSummaryDto summary,
        List<ExercisePointDto> history,
        @Nullable Integer plannedRestSeconds) {}
